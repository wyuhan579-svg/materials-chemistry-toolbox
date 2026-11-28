using System;
using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("材料化学工具箱")]
[assembly: AssemblyProduct("材料化学工具箱")]
[assembly: AssemblyVersion("1.15.1.0")]
[assembly: AssemblyFileVersion("1.15.1.0")]

internal static class Launcher
{
    [STAThread]
    private static int Main()
    {
        try
        {
            string root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MaterialsChemistryToolbox");
            string site = Path.Combine(root, "web-1.15.1");
            Directory.CreateDirectory(root);
            if (!Directory.Exists(site))
            {
                string staging = Path.Combine(root, Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(staging);
                try
                {
                    using (var data = Assembly.GetExecutingAssembly().GetManifestResourceStream("web.zip"))
                    using (var zip = new ZipArchive(data, ZipArchiveMode.Read))
                    {
                        foreach (var entry in zip.Entries)
                        {
                            if (entry.FullName != Path.GetFileName(entry.FullName)) throw new InvalidDataException();
                            using (var input = entry.Open())
                            using (var output = File.Create(Path.Combine(staging, entry.Name))) input.CopyTo(output);
                        }
                    }
                    try { Directory.Move(staging, site); }
                    catch (IOException) { if (!Directory.Exists(site)) throw; }
                }
                finally { if (Directory.Exists(staging)) Directory.Delete(staging, true); }
            }
            string url = new Uri(Path.Combine(site, "index.html")).AbsoluteUri;
            foreach (var folder in new[] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles, Environment.SpecialFolder.LocalApplicationData })
            {
                string edge = Path.Combine(Environment.GetFolderPath(folder), "Microsoft", "Edge", "Application", "msedge.exe");
                if (File.Exists(edge))
                {
                    Process.Start(edge, "--app=\"" + url + "\" --user-data-dir=\"" + Path.Combine(root, "EdgeProfile") + "\" --no-first-run");
                    return 0;
                }
            }
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            return 0;
        }
        catch (Exception ex)
        {
            MessageBox.Show(ex.Message, "材料化学工具箱", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return 1;
        }
    }
}
