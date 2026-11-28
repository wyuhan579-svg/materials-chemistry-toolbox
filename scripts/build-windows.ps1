#requires -Version 7.4
[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$web = Join-Path $root 'web'
$source = Join-Path $root 'windows/Launcher.cs'
$compiler = @('Framework64', 'Framework') |
    ForEach-Object { Join-Path $env:WINDIR "Microsoft.NET/$_/v4.0.30319/csc.exe" } |
    Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if (-not $compiler) { throw 'Install .NET Framework 4.8 with the C# compiler.' }
if (-not (Test-Path -LiteralPath (Join-Path $web 'index.html'))) { throw 'Missing web/index.html.' }

$output = New-Item -ItemType Directory -Force -Path (Join-Path $root 'outputs')
$version = ([xml](Get-Content -Raw (Join-Path $root 'android/AndroidManifest.xml'))).manifest.versionName
$target = Join-Path $output.FullName "materials-chemistry-toolbox-v$version.exe"
$temp = New-Item -ItemType Directory -Path (Join-Path $output.FullName ([Guid]::NewGuid().ToString('N')))
$zip = Join-Path $temp.FullName 'web.zip'
$candidate = Join-Path $temp.FullName 'launcher.exe'
try {
    [IO.Compression.ZipFile]::CreateFromDirectory($web, $zip)
    $archive = [IO.Compression.ZipFile]::Open($zip, [IO.Compression.ZipArchiveMode]::Update)
    try {
        foreach ($name in 'LICENSE', 'THIRD_PARTY.md', 'AUTHORS.md') {
            [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, (Join-Path $root $name), $name) | Out-Null
        }
    } finally { $archive.Dispose() }
    & $compiler /nologo /target:winexe /platform:anycpu /optimize+ /r:System.IO.Compression.dll /r:System.Windows.Forms.dll "/resource:$zip,web.zip" "/out:$candidate" $source
    if ($LASTEXITCODE -ne 0) { throw 'C# compilation failed.' }
    if ((Get-Item $candidate).VersionInfo.FileVersion -ne "$version.0") { throw 'Update the launcher version to match the manifest.' }
    [IO.File]::Move($candidate, $target, $true)
    Get-Item -LiteralPath $target
} finally {
    [IO.File]::Delete($zip)
    [IO.File]::Delete($candidate)
    [IO.Directory]::Delete($temp.FullName)
}
