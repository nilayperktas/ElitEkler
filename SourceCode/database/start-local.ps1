param(
    [string]$PostgresBin = 'C:\Program Files\PostgreSQL\18\bin',
    [string]$JavaHome = $env:JAVA_HOME
)

$ErrorActionPreference = 'Stop'
$dbPort = 55432
$stateDirectory = Join-Path $env:LOCALAPPDATA 'ElitEkler'
$dataDirectory = Join-Path $stateDirectory 'pgdata'
$credentialFile = Join-Path $stateDirectory 'credentials.json'
$backendDirectory = Join-Path $PSScriptRoot '..\backend'
$frontendDirectory = Join-Path $PSScriptRoot '..\frontend'

if (-not (Test-Path -LiteralPath (Join-Path $PostgresBin 'initdb.exe'))) {
    throw 'PostgreSQL tools were not found. Pass the PostgreSQL bin directory with -PostgresBin.'
}
if (-not $JavaHome) {
    $jdkDirectory = Join-Path $env:USERPROFILE '.jdks'
    $JavaHome = (Get-ChildItem -LiteralPath $jdkDirectory -Directory -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'bin\java.exe') } |
        Select-Object -First 1).FullName
}
if (-not $JavaHome -or -not (Test-Path -LiteralPath (Join-Path $JavaHome 'bin\java.exe'))) {
    throw 'Java was not found. Set JAVA_HOME or pass -JavaHome.'
}

New-Item -ItemType Directory -Force -Path $stateDirectory | Out-Null
if (-not (Test-Path -LiteralPath $credentialFile)) {
    if (Test-Path -LiteralPath (Join-Path $dataDirectory 'PG_VERSION')) {
        throw 'The database exists, but its encrypted credentials file is missing.'
    }
    @{
        admin = ConvertFrom-SecureString (ConvertTo-SecureString ([guid]::NewGuid().ToString('N')) -AsPlainText -Force)
        app = ConvertFrom-SecureString (ConvertTo-SecureString ([guid]::NewGuid().ToString('N')) -AsPlainText -Force)
    } | ConvertTo-Json | Set-Content -LiteralPath $credentialFile -Encoding UTF8
}
$credentials = Get-Content -LiteralPath $credentialFile -Raw | ConvertFrom-Json
$adminPassword = [Net.NetworkCredential]::new('', (ConvertTo-SecureString $credentials.admin)).Password
$appPassword = [Net.NetworkCredential]::new('', (ConvertTo-SecureString $credentials.app)).Password

if (-not (Test-Path -LiteralPath (Join-Path $dataDirectory 'PG_VERSION'))) {
    $passwordFile = New-TemporaryFile
    try {
        [IO.File]::WriteAllText($passwordFile.FullName, $adminPassword)
        & "$PostgresBin\initdb.exe" -D $dataDirectory -U elitekler_admin --encoding=UTF8 --locale=C --auth=scram-sha-256 "--pwfile=$($passwordFile.FullName)"
        if ($LASTEXITCODE -ne 0) { throw 'Could not initialize the Elit Ekler database.' }
    } finally {
        Remove-Item -LiteralPath $passwordFile.FullName -Force
    }
}

& "$PostgresBin\pg_ctl.exe" -D $dataDirectory status *> $null
if ($LASTEXITCODE -ne 0) {
    $databaseLog = Join-Path $stateDirectory 'postgres.log'
    & "$PostgresBin\pg_ctl.exe" -D $dataDirectory -l $databaseLog -o "-h 127.0.0.1 -p $dbPort" -w -t 30 start
    if ($LASTEXITCODE -ne 0) { throw "Could not start Elit Ekler PostgreSQL. See $databaseLog." }
}

$env:PGPASSWORD = $adminPassword
$env:ELITEKLER_SETUP_APP_PASSWORD = $appPassword
try {
    @'
\getenv app_password ELITEKLER_SETUP_APP_PASSWORD
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', 'elitekler', :'app_password')
WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'elitekler') \gexec
SELECT 'CREATE DATABASE elitekler_course OWNER elitekler'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'elitekler_course') \gexec
'@ | & "$PostgresBin\psql.exe" -X -w -h 127.0.0.1 -p $dbPort -U elitekler_admin -d postgres -v ON_ERROR_STOP=1 -f -
    if ($LASTEXITCODE -ne 0) { throw 'Could not prepare the Elit Ekler database and user.' }
} finally {
    Remove-Item Env:PGPASSWORD, Env:ELITEKLER_SETUP_APP_PASSWORD -ErrorAction SilentlyContinue
}

$env:JAVA_HOME = $JavaHome
$env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
$env:FIREBASE_PROJECT_ID = 'demo-elit-ekler'
$env:ELITEKLER_ADMIN_UID = 'elitekler-demo-admin'
$env:FIREBASE_CLI_DISABLE_UPDATE_CHECK = 'true'
$env:CI = 'true'
$emulatorUrl = 'http://127.0.0.1:9099/emulator/v1/projects/demo-elit-ekler/config'

function Test-LocalAuth {
    try {
        $result = Invoke-WebRequest -Uri $emulatorUrl -Headers @{ Authorization = 'Bearer owner' } -UseBasicParsing -TimeoutSec 2
        return $result.StatusCode -eq 200
    } catch {
        return $false
    }
}

if (-not (Test-LocalAuth)) {
    $firebaseCli = Join-Path $frontendDirectory 'node_modules\firebase-tools\lib\bin\firebase.js'
    if (-not (Test-Path -LiteralPath $firebaseCli)) {
        throw 'Run npm.cmd install in the frontend directory to install the Firebase CLI.'
    }
    $firebaseConfig = Join-Path $frontendDirectory 'firebase.json'
    $firebaseOut = Join-Path $stateDirectory 'firebase-auth.log'
    $firebaseError = Join-Path $stateDirectory 'firebase-auth-error.log'
    $node = Get-Command node.exe
    $emulator = Start-Process -FilePath $node.Source -WindowStyle Hidden -PassThru -WorkingDirectory $stateDirectory `
        -ArgumentList ('"{0}" emulators:start --only auth --project demo-elit-ekler --config "{1}"' -f $firebaseCli, $firebaseConfig) `
        -RedirectStandardOutput $firebaseOut -RedirectStandardError $firebaseError
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        if (Test-LocalAuth) { break }
        if ($emulator.HasExited) { break }
        Start-Sleep -Milliseconds 500
    }
    if (-not (Test-LocalAuth)) {
        throw "Could not start Firebase Auth Emulator. See $firebaseOut and $firebaseError."
    }
}

$env:DB_URL = "jdbc:postgresql://127.0.0.1:$dbPort/elitekler_course"
$env:DB_USER = 'elitekler'
$env:DB_PASSWORD = $appPassword
Push-Location -LiteralPath $backendDirectory
try {
    .\mvnw.cmd spring-boot:run
    if ($LASTEXITCODE -ne 0) { throw 'Spring Boot did not start successfully.' }
} finally {
    Pop-Location
    Remove-Item Env:DB_PASSWORD -ErrorAction SilentlyContinue
}
