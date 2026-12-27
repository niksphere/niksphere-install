$ErrorActionPreference = "Stop"

$InstallDir = Join-Path $env:LOCALAPPDATA "niksphere\bin"
$BaseDir = Join-Path $env:LOCALAPPDATA "niksphere"

Write-Host "Uninstalling Niksphere..."

# 1. Remove files
$ProcessName = "nik"

# $BaseDir also holds data that does not belong to the installation, such as the Engine database and the CLI
# state, so only the files placed by install.ps1 are removed.
$InstalledPaths = @($InstallDir, (Join-Path $BaseDir "uninstall.ps1")) | Where-Object { Test-Path $_ }

if ($InstalledPaths) {
    # Isolate the executable by renaming it to break automatic process restart loops (e.g., from VS Code)
    # This works better than renaming the directory, which can be locked by a file watcher.
    $ExePath = Join-Path $InstallDir "nik.exe"
    if (Test-Path $ExePath) {
        try {
            Rename-Item -Path $ExePath -NewName "nik.delete.exe" -ErrorAction SilentlyContinue
        } catch {}
    }

    if (Get-Process -Name $ProcessName -ErrorAction SilentlyContinue) {
        Write-Host "Stopping running instances of $ProcessName..."
        Stop-Process -Name $ProcessName -Force -ErrorAction SilentlyContinue
        Start-Sleep -Seconds 1
    }

    Remove-Item -Path $InstalledPaths -Recurse -Force
    Write-Host "Niksphere CLI files have been removed."

    if (Get-ChildItem -Path $BaseDir -Force) {
        Write-Host "Other Niksphere data in $BaseDir has been kept."
    } else {
        Remove-Item -Path $BaseDir -Force
    }
} else {
    Write-Host "Niksphere CLI files were not found in $BaseDir."
}

# 2. Remove from PATH
$UserPath = [Environment]::GetEnvironmentVariable("PATH", "User")
if ($UserPath) {
    $PathArray = $UserPath -split ';' | Where-Object { $_ -ne $InstallDir -and $_ -notmatch '^\s*$' }
    $NewPath = $PathArray -join ';'
    
    if ($UserPath -ne $NewPath) {
        [Environment]::SetEnvironmentVariable("PATH", $NewPath, "User")
        Write-Host "Removed directory from User PATH environment variable ($InstallDir)."
    } else {
        Write-Host "Directory was not present in the PATH environment variable."
    }
}

# 3. Remove Windows Registry Entry
$RegPath = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Niksphere CLI"
if (Test-Path $RegPath) {
    Remove-Item -Path $RegPath -Recurse -Force -ErrorAction SilentlyContinue
    Write-Host "Removed Niksphere CLI Windows Registry entry."
}



Write-Host "`n---> UNINSTALL SUCCESSFUL! <---"
Write-Host "Please restart your terminal for the PATH changes to take effect."

