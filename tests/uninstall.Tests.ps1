#Requires -Modules @{ ModuleName = 'Pester'; ModuleVersion = '5.0.0' }

# Runs uninstall.ps1 against a temporary LOCALAPPDATA. Processes and the registry are mocked, and the PATH
# of the test process is used instead of the user's, so a real installation is never touched.

BeforeAll {
    $source = Get-Content (Join-Path $PSScriptRoot '../uninstall.ps1') -Raw
    $isolated = $source.Replace('"PATH", "User"', '"PATH", "Process"').Replace('$NewPath, "User"', '$NewPath, "Process"')
    if ($isolated -match '"User"') { throw 'uninstall.ps1 still accesses the user environment; adapt the test isolation.' }
    $script:scriptUnderTest = Join-Path $TestDrive 'uninstall-isolated.ps1'
    Set-Content -Path $script:scriptUnderTest -Value $isolated

    function New-TestFile([string]$Path) {
        New-Item -ItemType File -Path $Path -Value 'data' -Force | Out-Null
    }
}

Describe 'uninstall.ps1' {
    BeforeEach {
        $script:savedLocalAppData = $env:LOCALAPPDATA
        $script:savedPath = $env:PATH
        $env:LOCALAPPDATA = Join-Path $TestDrive ([guid]::NewGuid().ToString('N'))
        $script:baseDir = Join-Path $env:LOCALAPPDATA 'niksphere'
        $script:binDir = Join-Path $script:baseDir 'bin'
        $env:PATH = "$($script:savedPath);$($script:binDir)"

        Mock Get-Process { }
        Mock Stop-Process { }
        Mock Start-Sleep { }
        Mock Write-Host { }
        Mock Test-Path { $false } -ParameterFilter { "$Path" -like 'HKCU:*' }

        New-TestFile (Join-Path $script:binDir 'nik.exe')
        New-TestFile (Join-Path $script:baseDir 'uninstall.ps1')
    }

    AfterEach {
        $env:LOCALAPPDATA = $script:savedLocalAppData
        $env:PATH = $script:savedPath
    }

    It 'keeps the Engine database and the CLI state' {
        # Scenario: the Engine and the CLI store their state next to the bin directory of the CLI.
        # Invariant: uninstalling the CLI removes only its own program files and never user data.
        $database = Join-Path $script:baseDir 'Engine/niksphere.db'
        $state = Join-Path $script:baseDir 'cli/state.json'
        New-TestFile $database
        New-TestFile $state

        & $script:scriptUnderTest

        $database | Should -Exist
        $state | Should -Exist
        $script:binDir | Should -Not -Exist
        Join-Path $script:baseDir 'uninstall.ps1' | Should -Not -Exist
    }

    It 'removes the niksphere directory when nothing else is in it' {
        # Scenario: only the CLI was ever installed.
        # Invariant: no empty directory and no PATH entry is left behind.
        & $script:scriptUnderTest

        $script:baseDir | Should -Not -Exist
        ($env:PATH -split ';') | Should -Not -Contain $script:binDir
    }

    It 'keeps the Engine database when the CLI is not installed' {
        # Scenario: the uninstaller runs although only Engine data exists.
        # Invariant: it completes without an error and leaves the data alone.
        Remove-Item $script:baseDir -Recurse -Force
        $database = Join-Path $script:baseDir 'Engine/niksphere.db'
        New-TestFile $database

        { & $script:scriptUnderTest } | Should -Not -Throw

        $database | Should -Exist
    }
}
