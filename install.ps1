param (
    [ValidateSet("stable", "insider")]
    [string]$Channel = "stable",
    [string]$Version = ""
)

# Downloads the Niksphere CLI and lets it install itself. Everything else is done by "nsp self install".
$ErrorActionPreference = "Stop"

$Release = if ($Version) { $Version } else { $Channel }
$Platform = if ("$env:PROCESSOR_ARCHITEW6432 $env:PROCESSOR_ARCHITECTURE" -match "ARM64") { "win-arm64" } else { "win-x64" }

try {
    $Index = Invoke-RestMethod -Uri "https://install.niksphere.de/cli/$Release.txt" -UseBasicParsing
} catch {
    throw "Niksphere CLI release '$Release' was not found: $($_.Exception.Message)"
}
$Entry = $Index -split "\r?\n" | Where-Object { $_ -like "$Platform *" }
if (-not $Entry) { throw "Niksphere CLI release '$Release' has no download for $Platform." }
$null, $Sha256, $Url = $Entry -split " "

$TempDir = Join-Path ([System.IO.Path]::GetTempPath()) "niksphere-install-$([guid]::NewGuid())"
New-Item -ItemType Directory -Path $TempDir | Out-Null
try {
    $Exe = Join-Path $TempDir "nsp.exe"
    Write-Host "Downloading $Url..."
    Invoke-WebRequest -Uri $Url -OutFile $Exe -UseBasicParsing
    if ((Get-FileHash $Exe -Algorithm SHA256).Hash -ne $Sha256) { throw "SHA-256 checksum mismatch for $Url." }

    & $Exe self install
    if ($LASTEXITCODE -ne 0) { throw "The installation failed with exit code $LASTEXITCODE." }
} finally {
    Remove-Item $TempDir -Recurse -Force -ErrorAction SilentlyContinue
}

# A program cannot change the environment of the shell that started it
$InstallDir = Join-Path $env:LOCALAPPDATA "niksphere\bin"
if (($env:Path -split ";") -notcontains $InstallDir) { $env:Path += ";$InstallDir" }
