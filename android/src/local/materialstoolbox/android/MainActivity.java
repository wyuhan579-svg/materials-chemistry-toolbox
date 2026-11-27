package local.materialstoolbox.android;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.util.Log;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.URLUtil;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;
import java.util.Map;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String TAG = "MaterialsToolbox";
    private static final String HOST = "appassets.androidplatform.net";
    private static final String ASSET_PATH = "/assets/toolbox/";
    private static final String HOME = "https://" + HOST + ASSET_PATH + "index.html";
    private static final String CONTENT_POLICY = "default-src 'self'; "
            + "script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
            + "img-src 'self' data: blob:; frame-src 'self'; connect-src 'none'; "
            + "object-src 'none'; base-uri 'none'; form-action 'self'";
    private static final String PNG_PREFIX = "data:image/png;base64,";
    private static final byte[] PNG_SIGNATURE = {(byte) 137, 80, 78, 71, 13, 10, 26, 10};
    private static final int MAX_PNG_BASE64_LENGTH = 16 * 1024 * 1024;
    private static final int SAVE_EXPORT = 401;
    private static final int OPEN_CSV = 402;
    private static final int MAX_CSV_BYTES = 262144;

    private FrameLayout root;
    private ProgressBar progress;
    private LinearLayout errorPanel;
    private TextView errorHint;
    private WebView webView;
    private String retryUrl = HOME;
    private File pendingExport;
    private String pendingCsvKind;
    private int csvGeneration;
    private Object backCallback;
    private boolean backCallbackRegistered;

    @Override
    public void onCreate(Bundle savedState) {
        super.onCreate(savedState);
        root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.surface));
        configureInsets();
        createLoadingViews();
        setContentView(root);

        if (savedState != null) {
            String pendingName = savedState.getString("pendingExport", savedState.getString("pendingPng"));
            if (pendingName != null) {
                File pending = new File(getCacheDir(), pendingName);
                if (pending.isFile()) pendingExport = pending;
            }
            pendingCsvKind = savedState.getString("pendingCsvKind");
        } else {
            File[] stale = getCacheDir().listFiles((dir, name) ->
                    name.startsWith("export-") && (name.endsWith(".png") || name.endsWith(".csv")));
            if (stale != null) {
                for (File item : stale) item.delete();
            }
        }

        if (!createWebView()) return;
        Bundle webState = savedState == null ? null : savedState.getBundle("webState");
        if (webState == null || webView.restoreState(webState) == null) {
            openPage(HOME);
        } else {
            updateBackCallback();
        }
    }

    private void configureInsets() {
        if (Build.VERSION.SDK_INT < 30) return;
        getWindow().setDecorFitsSystemWindows(false);
        root.setOnApplyWindowInsetsListener((view, windowInsets) -> {
            Insets padding = windowInsets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            view.setPadding(padding.left, padding.top, padding.right, padding.bottom);
            return WindowInsets.CONSUMED;
        });
    }

    private void createLoadingViews() {
        progress = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        progress.setIndeterminate(true);
        progress.setIndeterminateTintList(ColorStateList.valueOf(getColor(R.color.accent)));
        progress.setVisibility(View.GONE);
        root.addView(progress, new FrameLayout.LayoutParams(-1, dp(3), Gravity.TOP));

        errorPanel = new LinearLayout(this);
        errorPanel.setOrientation(LinearLayout.VERTICAL);
        errorPanel.setGravity(Gravity.CENTER);
        errorPanel.setPadding(dp(24), dp(24), dp(24), dp(24));
        errorPanel.setVisibility(View.GONE);
        root.addView(errorPanel, new FrameLayout.LayoutParams(-1, -2, Gravity.CENTER));

        TextView title = new TextView(this);
        title.setText(R.string.connection_error);
        title.setTextSize(22);
        title.setTextColor(getColor(R.color.text_primary));
        title.setGravity(Gravity.CENTER);
        errorPanel.addView(title);

        errorHint = new TextView(this);
        errorHint.setTextSize(15);
        errorHint.setTextColor(getColor(R.color.text_secondary));
        errorHint.setGravity(Gravity.CENTER);
        errorHint.setPadding(0, dp(8), 0, dp(18));
        errorPanel.addView(errorHint);

        Button retry = new Button(this);
        retry.setText(R.string.retry);
        retry.setOnClickListener(view -> openPage(retryUrl));
        errorPanel.addView(retry);
    }

    private boolean createWebView() {
        try {
            webView = new WebView(this);
        } catch (RuntimeException unavailable) {
            showError(R.string.unavailable_webview);
            return false;
        }

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        webView.setBackgroundColor(getColor(R.color.surface));
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new ToolboxClient());
        // Only the bundled asset origin can load documents in this WebView.
        webView.addJavascriptInterface(new DiagramExport(), "MaterialsAndroid");
        webView.setDownloadListener((url, agent, disposition, mimeType, size) -> {
            if (isToolboxUri(Uri.parse(webView.getUrl() == null ? "" : webView.getUrl()))) {
                saveImage(url, disposition);
            }
        });
        root.addView(webView, 0, new FrameLayout.LayoutParams(-1, -1));
        return true;
    }

    private void openPage(String url) {
        if (webView == null && !createWebView()) return;
        errorPanel.setVisibility(View.GONE);
        webView.setVisibility(View.VISIBLE);
        progress.setVisibility(View.VISIBLE);
        webView.loadUrl(url);
    }

    private void showError(int hintId) {
        if (webView != null) webView.setVisibility(View.INVISIBLE);
        progress.setVisibility(View.GONE);
        errorHint.setText(hintId);
        errorPanel.setVisibility(View.VISIBLE);
    }

    private static boolean isToolboxUri(Uri uri) {
        return localAssetName(uri) != null;
    }

    private static String localAssetName(Uri uri) {
        String path = uri.getPath();
        if (!"https".equalsIgnoreCase(uri.getScheme()) || !HOST.equalsIgnoreCase(uri.getHost())
                || (uri.getPort() != -1 && uri.getPort() != 443)
                || path == null || !path.startsWith(ASSET_PATH)) return null;
        String name = path.substring(ASSET_PATH.length());
        return name.matches("[a-z][a-z0-9-]*\\.(html|css|js|png|jpg)") ? name : null;
    }

    private final class ToolboxClient extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (isToolboxUri(url)) return false;
            if (request.hasGesture() && "https".equalsIgnoreCase(url.getScheme())) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException missing) {
                    notifyUser(R.string.unavailable_browser);
                }
            }
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String name = localAssetName(request.getUrl());
            if (name != null && "GET".equalsIgnoreCase(request.getMethod())) {
                boolean html = name.endsWith(".html");
                String mime = html ? "text/html" : name.endsWith(".css") ? "text/css" : name.endsWith(".png")
                        ? "image/png" : name.endsWith(".jpg") ? "image/jpeg" : "text/javascript";
                Map<String, String> headers = html
                        ? Collections.singletonMap("Content-Security-Policy", CONTENT_POLICY)
                        : Collections.emptyMap();
                try {
                    return new WebResourceResponse(mime, mime.startsWith("image/") ? null : "UTF-8", 200, "OK", headers,
                            getAssets().open("toolbox/" + name));
                } catch (IOException error) {
                    Log.w(TAG, "Cannot open bundled asset " + name, error);
                }
            }
            if (request.isForMainFrame()) {
                Uri url = request.getUrl();
                Log.w(TAG, "No local response for " + request.getMethod() + " "
                        + url.getScheme() + "://" + url.getHost() + url.getPath());
            }
            return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                    Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
            if (isToolboxUri(Uri.parse(url))) retryUrl = url;
            if (errorPanel.getVisibility() != View.VISIBLE) progress.setVisibility(View.VISIBLE);
        }

        @Override
        public void onPageFinished(WebView view, String url) {
            progress.setVisibility(View.GONE);
            updateBackCallback();
        }

        @Override
        public void doUpdateVisitedHistory(WebView view, String url, boolean isReload) {
            updateBackCallback();
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) {
                Log.w(TAG, "Offline document load error " + error.getErrorCode() + ": " + error.getDescription());
                showError(R.string.connection_hint);
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) {
            if (request.isForMainFrame()) {
                Log.w(TAG, "Offline document returned HTTP " + response.getStatusCode());
                showError(R.string.connection_hint);
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            Log.w(TAG, "WebView renderer exited; crashed=" + detail.didCrash());
            releaseWebView();
            showError(R.string.connection_hint);
            return true;
        }
    }

    public final class DiagramExport {
        @JavascriptInterface
        public void savePng(String url) {
            savePngNamed(url, null);
        }

        @JavascriptInterface
        public void savePngNamed(String url, String suggestedName) {
            if (url == null || !url.startsWith(PNG_PREFIX)
                    || url.length() - PNG_PREFIX.length() > MAX_PNG_BASE64_LENGTH) return;
            String safeName = sanitizePngName(suggestedName);
            runOnUiThread(() -> {
                if (webView == null || webView.getUrl() == null) return;
                if (isToolboxUri(Uri.parse(webView.getUrl()))) saveImage(url, null, safeName);
            });
        }

        @JavascriptInterface
        public void pickCsv(String kind) {
            runOnUiThread(() -> {
                if (kind == null || !kind.equals(currentCsvKind())) return;
                openCsvPicker(kind);
            });
        }

        @JavascriptInterface
        public void saveCsv(String text, String suggestedName) {
            if (text == null || text.length() > MAX_CSV_BYTES) return;
            byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_CSV_BYTES) return;
            runOnUiThread(() -> {
                if (currentCsvKind() == null) return;
                String filename = suggestedName != null && suggestedName.matches("[a-z][a-z0-9-]{0,70}\\.csv")
                        ? suggestedName : "materials-comparison.csv";
                saveDocument(bytes, filename, "text/csv", ".csv");
            });
        }
    }

    private static String sanitizePngName(String suggestedName) {
        if (suggestedName == null) return null;
        String cleaned = suggestedName.trim().replaceAll("[^\\p{L}\\p{N}._-]", "-");
        cleaned = cleaned.replaceAll("-{2,}", "-").replaceAll("^[-.]+|[-.]+$", "");
        if (cleaned.isEmpty()) return null;
        if (!cleaned.toLowerCase(Locale.ROOT).endsWith(".png")) {
            cleaned += ".png";
        }
        if (cleaned.length() > 120) {
            cleaned = cleaned.substring(0, 116) + ".png";
        }
        return cleaned;
    }

    private void saveImage(String url, String disposition) {
        saveImage(url, disposition, null);
    }

    private void saveImage(String url, String disposition, String suggestedName) {
        if (!url.startsWith(PNG_PREFIX) || url.length() - PNG_PREFIX.length() > MAX_PNG_BASE64_LENGTH) {
            notifyUser(R.string.export_error);
            return;
        }

        try {
            byte[] image = Base64.decode(url.substring(PNG_PREFIX.length()), Base64.DEFAULT);
            if (!isPng(image)) throw new IllegalArgumentException("Invalid PNG signature");
            String filename = suggestedName != null
                    ? suggestedName
                    : URLUtil.guessFileName("https://" + HOST + "/materials-diagram.png", disposition, "image/png");
            saveDocument(image, filename, "image/png", ".png");
        } catch (IllegalArgumentException failure) {
            notifyUser(R.string.export_error);
        }
    }

    private void saveDocument(byte[] content, String filename, String mime, String suffix) {
        if (pendingExport != null || pendingCsvKind != null) {
            notifyUser(R.string.document_pending);
            return;
        }
        try {
            pendingExport = File.createTempFile("export-", suffix, getCacheDir());
            try (FileOutputStream output = new FileOutputStream(pendingExport)) {
                output.write(content);
            }
            Intent destination = new Intent(Intent.ACTION_CREATE_DOCUMENT)
                    .setType(mime)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .putExtra(Intent.EXTRA_TITLE, filename);
            startActivityForResult(destination, SAVE_EXPORT);
        } catch (IOException | ActivityNotFoundException | SecurityException failure) {
            if (pendingExport != null) pendingExport.delete();
            pendingExport = null;
            notifyUser(".csv".equals(suffix) ? R.string.csv_export_error : R.string.export_error);
        }
    }

    private String currentCsvKind() {
        if (webView == null || webView.getUrl() == null) return null;
        Uri uri = Uri.parse(webView.getUrl());
        String page = localAssetName(uri);
        if ("index.html".equals(page)) {
            String fragment = uri.getFragment();
            if (fragment != null) {
                int queryStart = fragment.indexOf('?');
                if (queryStart >= 0) fragment = fragment.substring(0, queryStart);
            }
            if ("data-diffusion".equals(fragment)) return "carburizing";
            if ("data-annealing".equals(fragment)) return "recrystallization";
        }
        if ("data-workbench.html".equals(page)) {
            String kind = uri.getQueryParameter("kind");
            if ("carburizing".equals(kind) || "recrystallization".equals(kind)) return kind;
        }
        return null;
    }

    private void openCsvPicker(String kind) {
        if (pendingExport != null || pendingCsvKind != null) {
            notifyUser(R.string.document_pending);
            return;
        }
        Intent picker = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .setType("*/*")
                .addCategory(Intent.CATEGORY_OPENABLE)
                .putExtra(Intent.EXTRA_MIME_TYPES,
                        new String[] {"text/csv", "text/plain", "application/vnd.ms-excel", "application/octet-stream"});
        try {
            pendingCsvKind = kind;
            csvGeneration++;
            startActivityForResult(picker, OPEN_CSV);
        } catch (ActivityNotFoundException | SecurityException failure) {
            pendingCsvKind = null;
            notifyUser(R.string.csv_import_error);
        }
    }

    private void readCsv(Uri source, String kind, int generation) {
        try (InputStream input = getContentResolver().openInputStream(source);
                ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            if (input == null) throw new IOException("CSV input unavailable");
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) != -1) {
                if (read + bytes.size() > MAX_CSV_BYTES) throw new IOException("CSV too large");
                bytes.write(buffer, 0, read);
            }
            String text = new String(bytes.toByteArray(), StandardCharsets.UTF_8);
            runOnUiThread(() -> {
                if (csvGeneration != generation || !kind.equals(currentCsvKind())) return;
                webView.evaluateJavascript("(() => {const frame=document.querySelector('#external iframe');"
                        + "const w=frame?.contentWindow??window;"
                        + "w.dispatchEvent(new w.CustomEvent('materials-csv-import',{detail:{kind:"
                        + JSONObject.quote(kind) + ",text:" + JSONObject.quote(text) + "}}));})()", null);
            });
        } catch (IOException | SecurityException failure) {
            runOnUiThread(() -> notifyUser(R.string.csv_import_error));
        }
    }

    private static boolean isPng(byte[] bytes) {
        if (bytes.length < PNG_SIGNATURE.length) return false;
        for (int i = 0; i < PNG_SIGNATURE.length; i++) {
            if (bytes[i] != PNG_SIGNATURE[i]) return false;
        }
        return true;
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        Uri destination = data == null ? null : data.getData();
        if (request == OPEN_CSV) {
            String kind = pendingCsvKind;
            int generation = csvGeneration;
            pendingCsvKind = null;
            if (result == RESULT_OK && kind != null && destination != null && "content".equals(destination.getScheme())) {
                new Thread(() -> readCsv(destination, kind, generation), "read-toolbox-csv").start();
            }
            return;
        }
        if (request != SAVE_EXPORT) return;
        File file = pendingExport;
        pendingExport = null;
        if (file == null) return;
        if (result == RESULT_OK && destination != null) {
            new Thread(() -> writeExport(file, destination), "save-toolbox-export").start();
        } else {
            file.delete();
        }
    }

    private void writeExport(File file, Uri destination) {
        boolean csv = file.getName().endsWith(".csv");
        int message;
        try (FileInputStream input = new FileInputStream(file);
                OutputStream output = getContentResolver().openOutputStream(destination, "w")) {
            if (output == null) throw new IOException("Output stream unavailable");
            byte[] buffer = new byte[8192];
            int read;
            while ((read = input.read(buffer)) != -1) output.write(buffer, 0, read);
            output.flush();
            message = csv ? R.string.csv_export_done : R.string.export_done;
        } catch (IOException | SecurityException failure) {
            message = csv ? R.string.csv_export_error : R.string.export_error;
        } finally {
            file.delete();
        }
        int result = message;
        runOnUiThread(() -> notifyUser(result));
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        if (webView != null && errorPanel.getVisibility() != View.VISIBLE) {
            Bundle webState = new Bundle();
            webView.saveState(webState);
            state.putBundle("webState", webState);
        }
        if (pendingExport != null) state.putString("pendingExport", pendingExport.getName());
        if (pendingCsvKind != null) state.putString("pendingCsvKind", pendingCsvKind);
    }

    @Override
    protected void onPause() {
        if (webView != null) webView.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
        updateBackCallback();
    }

    @Override
    protected void onDestroy() {
        releaseWebView();
        super.onDestroy();
    }

    private void releaseWebView() {
        if (webView == null) return;
        root.removeView(webView);
        webView.destroy();
        webView = null;
        updateBackCallback();
    }

    private void updateBackCallback() {
        if (Build.VERSION.SDK_INT < 33) return;
        boolean shouldIntercept = webView != null && webView.canGoBack();
        if (shouldIntercept == backCallbackRegistered) return;
        OnBackInvokedDispatcher dispatcher = getOnBackInvokedDispatcher();
        if (backCallback == null) {
            backCallback = (OnBackInvokedCallback) this::handleBack;
        }
        OnBackInvokedCallback callback = (OnBackInvokedCallback) backCallback;
        if (shouldIntercept) {
            dispatcher.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, callback);
        } else {
            dispatcher.unregisterOnBackInvokedCallback(callback);
        }
        backCallbackRegistered = shouldIntercept;
    }

    @Override
    public void onBackPressed() {
        handleBack();
    }

    private void handleBack() {
        if (webView != null && webView.canGoBack()) {
            errorPanel.setVisibility(View.GONE);
            webView.setVisibility(View.VISIBLE);
            webView.goBack();
            updateBackCallback();
        } else {
            finish();
        }
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private void notifyUser(int resource) {
        Toast.makeText(this, resource, Toast.LENGTH_SHORT).show();
    }
}
