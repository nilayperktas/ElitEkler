param([switch]$Check)

$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$site = 'http://127.0.0.1:5176'
$api = 'http://127.0.0.1:8082/api/branches'
$logDirectory = Join-Path $env:TEMP 'ElitEklerPresentation'

function Test-Url([string]$Url) {
    try {
        $response = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 2
        return $response.StatusCode -eq 200
    } catch {
        return $false
    }
}

try {
    $frontend = Join-Path $project 'SourceCode\frontend'
    $vite = Join-Path $frontend 'node_modules\vite\bin\vite.js'
    $firebaseCli = Join-Path $frontend 'node_modules\firebase-tools\lib\bin\firebase.js'

    if (-not (Test-Path -LiteralPath $vite) -or -not (Test-Path -LiteralPath $firebaseCli)) {
        $npm = Get-Command npm.cmd -ErrorAction SilentlyContinue
        if (-not $npm) { throw 'Install Node.js with npm before running the demo.' }

        Write-Host 'Installing frontend packages. This may take a few minutes...'
        Push-Location -LiteralPath $frontend
        try {
            & $npm.Source ci --include=dev --prefer-offline --no-audit --no-fund
            if ($LASTEXITCODE -ne 0) { throw 'Frontend package installation failed. See the npm output above.' }
        } finally {
            Pop-Location
        }
    }

    if (-not (Test-Url "$site/api/branches")) {

        New-Item -ItemType Directory -Force -Path $logDirectory | Out-Null
        $backendProcess = $null
        $frontendProcess = $null

        if (-not (Test-Url $api)) {
            Write-Host 'Starting Spring Boot and the local services...'
            $script = Join-Path $project 'SourceCode\database\start-local.ps1'
            # The child must use Windows PowerShell modules even when VS Code runs PowerShell 7.
            $scriptPath = $script.Replace("'", "''")
            $backendCommand = '-NoProfile -ExecutionPolicy RemoteSigned -Command "$env:PSModulePath = Join-Path $PSHOME ''Modules''; & ''{0}''"' -f $scriptPath
            $backendProcess = Start-Process -FilePath 'powershell.exe' -WindowStyle Hidden -PassThru `
                -WorkingDirectory $project -ArgumentList $backendCommand `
                -RedirectStandardOutput (Join-Path $logDirectory 'backend.log') `
                -RedirectStandardError (Join-Path $logDirectory 'backend-error.log')
        }

        if (-not (Test-Url $site)) {
            Write-Host 'Starting the website...'
            $node = (Get-Command node.exe).Source
            $frontendProcess = Start-Process -FilePath $node -WindowStyle Hidden -PassThru `
                -WorkingDirectory $frontend -ArgumentList ('"{0}" --host 127.0.0.1 --port 5176 --strictPort' -f $vite) `
                -RedirectStandardOutput (Join-Path $logDirectory 'frontend.log') `
                -RedirectStandardError (Join-Path $logDirectory 'frontend-error.log')
        }

        $ready = $false
        for ($attempt = 0; $attempt -lt 150; $attempt++) {
            if (Test-Url "$site/api/branches") {
                $ready = $true
                break
            }
            if (($backendProcess -and $backendProcess.HasExited) -or
                ($frontendProcess -and $frontendProcess.HasExited)) {
                break
            }
            Start-Sleep -Milliseconds 800
        }
        if (-not $ready) { throw 'The website could not load the menu.' }
    }

    Write-Host "Elit Ekler is ready at $site."
    if (-not $Check) { Start-Process $site }
    exit 0
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    if (Test-Path -LiteralPath $logDirectory) {
        Write-Host "Logs: $logDirectory"
        Get-ChildItem -LiteralPath $logDirectory -Filter '*-error.log' |
            ForEach-Object { Get-Content -LiteralPath $_.FullName -Tail 5 }
    }
    exit 1
}
