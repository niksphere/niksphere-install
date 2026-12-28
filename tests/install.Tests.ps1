#Requires -Modules @{ ModuleName = 'Pester'; ModuleVersion = '5.0.0' }

Describe 'install.ps1' {
    # Scenario: the requested release does not exist, and the server answers with an HTML error page.
    # Invariant: the error names the release and the reason, but does not contain the page.
    It 'reports an unknown release without the error page of the server' {
        Mock Invoke-RestMethod {
            $exception = [System.InvalidOperationException]::new('404 Not Found')
            $record = [System.Management.Automation.ErrorRecord]::new($exception, 'NotFound', 'ObjectNotFound', $null)
            $record.ErrorDetails = [System.Management.Automation.ErrorDetails]::new('<html>Page not found</html>')
            throw $record
        }
        Mock Invoke-WebRequest { throw 'Nothing must be downloaded.' }

        { & (Join-Path $PSScriptRoot '../install.ps1') -Version 'v9.9.9' } |
            Should -Throw "Niksphere CLI release 'v9.9.9' was not found: 404 Not Found"
        Should -Invoke Invoke-WebRequest -Times 0
    }
}
