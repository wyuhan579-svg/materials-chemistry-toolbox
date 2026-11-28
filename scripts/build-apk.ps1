[CmdletBinding()]
param(
    [switch]$VerifyOnly,
    [string]$Python = 'python',
    [Parameter(Mandatory)][string]$SdkRoot,
    [string]$JdkBin = '',
    [string]$SigningDirectory
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$root = Split-Path -Parent $PSScriptRoot

$project = Join-Path $root 'android'
$sdk = $SdkRoot
$version = ([xml](Get-Content -Raw (Join-Path $project 'AndroidManifest.xml'))).manifest.versionName
$apk = Join-Path $root "outputs/materials-chemistry-toolbox-v$version.apk"
$candidate = $apk
if (-not $VerifyOnly) { New-Item -ItemType Directory -Force (Split-Path -Parent $apk) | Out-Null }

if (-not (Test-Path -LiteralPath $Python)) {
    $pyCmd = Get-Command python -ErrorAction SilentlyContinue
    if (-not $pyCmd) { $pyCmd = Get-Command python3 -ErrorAction SilentlyContinue }
    if ($pyCmd) { $Python = $pyCmd.Source }
    else { throw 'Python executable not found. Pass -Python explicitly.' }
}
if (-not $JdkBin -or -not (Test-Path -LiteralPath (Join-Path $JdkBin 'javac.exe'))) {
    if ($env:JAVA_HOME -and (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin/javac.exe'))) {
        $JdkBin = Join-Path $env:JAVA_HOME 'bin'
    } else {
        $javacCmd = Get-Command javac -ErrorAction SilentlyContinue
        if ($javacCmd) {
            $settings = & java -XshowSettings:properties -version 2>&1 | Out-String
            $javaHomeMatch = [regex]::Match($settings, '(?m)^\s*java\.home\s*=\s*(.+)$')
            $JdkBin = Join-Path $javaHomeMatch.Groups[1].Value.Trim() 'bin'
        }
        else { throw 'JDK bin directory with javac.exe not found. Pass -JdkBin explicitly.' }
    }
}

$jdk = $JdkBin
$java = Join-Path $jdk 'java.exe'
$apksigner = (Get-ChildItem -LiteralPath $sdk -Recurse -Filter 'apksigner.jar' -File | Select-Object -First 1).FullName
$aapt2 = (Get-ChildItem -LiteralPath $sdk -Recurse -Filter 'aapt2.exe' -File | Select-Object -First 1).FullName
$buildTools = Split-Path -Parent $aapt2
$androidJar = @('platforms/android-35/android.jar', 'android-35/android.jar') |
    ForEach-Object { Join-Path $sdk $_ } | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $androidJar) { throw 'Install Android SDK Platform 35.' }

$buildRoot = $null
$build = $null
try {
    if (-not $VerifyOnly) {
        $assets = Join-Path $root 'web'
        if (-not (Test-Path -LiteralPath (Join-Path $assets 'index.html'))) {
            throw 'Missing web/index.html.'
        }
        $buildRoot = New-Item -Path (Join-Path $PSScriptRoot 'apk-build') -ItemType Directory -Force
        $build = New-Item -Path (Join-Path $buildRoot.FullName ([Guid]::NewGuid().ToString('N'))) -ItemType Directory
        $candidate = Join-Path $build.FullName 'verified.apk'
        $classes = New-Item -Path (Join-Path $build.FullName 'classes') -ItemType Directory -Force
        $generated = New-Item -Path (Join-Path $build.FullName 'generated') -ItemType Directory -Force
        $dex = New-Item -Path (Join-Path $build.FullName 'dex') -ItemType Directory -Force
        $compiledResources = Join-Path $build.FullName 'resources.zip'
        $unsigned = Join-Path $build.FullName 'unaligned.apk'
        $aligned = Join-Path $build.FullName 'aligned.apk'

        & $aapt2 compile --dir (Join-Path $project 'res') -o $compiledResources
        & $aapt2 link -I $androidJar --manifest (Join-Path $project 'AndroidManifest.xml') `
            --java $generated.FullName -o $unsigned $compiledResources

        $sources = @(Get-ChildItem -LiteralPath (Join-Path $project 'src'), $generated.FullName `
            -Recurse -Filter '*.java' -File | ForEach-Object FullName)
        & (Join-Path $jdk 'javac.exe') -encoding UTF-8 --release 8 -classpath $androidJar -d $classes.FullName @sources
        $compiledClasses = Join-Path $build.FullName 'app-classes.jar'
        & (Join-Path $jdk 'jar.exe') cf $compiledClasses -C $classes.FullName .
        & $java -cp (Join-Path $buildTools 'lib/d8.jar') com.android.tools.r8.D8 `
            --release --min-api 26 --lib $androidJar --output $dex.FullName $compiledClasses
        & $Python (Join-Path $PSScriptRoot 'package-toolbox.py') --apk $unsigned --dex (Join-Path $dex.FullName 'classes.dex')
        & (Join-Path $buildTools 'zipalign.exe') -f 4 $unsigned $aligned

        $keyDirectory = if ($SigningDirectory) { $SigningDirectory } else { Join-Path $root '.local-signing' }
        if (-not $SigningDirectory) { New-Item -ItemType Directory -Force $keyDirectory | Out-Null }
        $key = Join-Path $keyDirectory 'toolbox-signing.p12'
        $passwordFile = Join-Path $keyDirectory 'toolbox-signing-password.txt'
        if ($SigningDirectory -and (-not (Test-Path -LiteralPath $key) -or -not (Test-Path -LiteralPath $passwordFile))) {
            throw 'The specified signing directory must contain the existing key and its password file.'
        }
        if (-not (Test-Path -LiteralPath $passwordFile)) {
            $password = [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(24))
            Set-Content -LiteralPath $passwordFile -Value $password -NoNewline
        }
        $env:TOOLBOX_KEY_PASSWORD = Get-Content -LiteralPath $passwordFile -Raw
        try {
            if (-not (Test-Path -LiteralPath $key)) {
                & (Join-Path $jdk 'keytool.exe') -genkeypair -alias toolbox -keyalg RSA -keysize 3072 `
                    -sigalg SHA256withRSA -validity 10000 -dname 'CN=Materials Toolbox Android' `
                    -storetype PKCS12 -keystore $key -storepass:env TOOLBOX_KEY_PASSWORD -noprompt
            }
            & $java -jar $apksigner sign --ks $key --ks-key-alias toolbox `
                --ks-pass env:TOOLBOX_KEY_PASSWORD --v4-signing-enabled false --out $candidate $aligned
        } finally {
            Remove-Item Env:TOOLBOX_KEY_PASSWORD -ErrorAction SilentlyContinue
        }
    }

    & $java -jar $apksigner verify --verbose --print-certs $candidate
    & (Join-Path $buildTools 'zipalign.exe') -c 4 $candidate
    & $aapt2 dump badging $candidate
    if (-not $VerifyOnly) {
        Copy-Item -LiteralPath $candidate -Destination $apk -Force
    }
} finally {
    if ($build -and (Test-Path -LiteralPath $build.FullName)) {
        Remove-Item -LiteralPath $build.FullName -Recurse -Force -ErrorAction SilentlyContinue
    }
    if ($buildRoot -and (Test-Path -LiteralPath $buildRoot.FullName) -and -not (Get-ChildItem -LiteralPath $buildRoot.FullName -Force)) {
        Remove-Item -LiteralPath $buildRoot.FullName -Force -ErrorAction SilentlyContinue
    }
}
Get-FileHash -LiteralPath $apk -Algorithm SHA256
Get-Item -LiteralPath $apk | Select-Object Name, Length
