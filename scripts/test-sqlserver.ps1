param([string]$DemoPassword = 'LocalDemo123!', [switch]$SkipBuild)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $projectRoot 'backend'
$runtimeDir = Join-Path $projectRoot '.dev/sqlserver'
. (Join-Path $PSScriptRoot 'sqlserver-runtime.ps1')
$config = Get-LocalSqlServerConfig (Join-Path $runtimeDir 'test-config.json') 'JobPortalV2SqlTest'
if (Get-NetTCPConnection -LocalPort 8082 -State Listen -ErrorAction SilentlyContinue) { throw 'Cổng kiểm thử 8082 đang được sử dụng.' }
if (-not $SkipBuild) {
    Push-Location $backendDir
    try {
        & (Join-Path $backendDir 'mvnw.cmd') package
        if ($LASTEXITCODE -ne 0) { throw 'Backend tests/build failed.' }
    } finally { Pop-Location }
}
$javaExe = (Get-Command java.exe -ErrorAction Stop).Source
if ($env:JAVA_HOME -and (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin/java.exe'))) { $javaExe = Join-Path $env:JAVA_HOME 'bin/java.exe' }
$nodeExe = (Get-Command node.exe -ErrorAction Stop).Source
$jarPath = Join-Path $backendDir 'target/jobportal-api-1.0.0.jar'
$snapshot = Save-ProcessEnvironment @('DATABASE_URL','DATABASE_USER','DATABASE_PASSWORD','DEMO_PASSWORD','BANK_NAME','BANK_ACCOUNT','BANK_OWNER','BANK_QR_URL','API_BASE','SQLSERVER_TEST')
$process = $null
try {
    $env:DATABASE_URL = $config.Url
    $env:DATABASE_USER = $config.User
    $env:DATABASE_PASSWORD = $config.Password
    $env:DEMO_PASSWORD = $DemoPassword
    $env:BANK_NAME = 'SQL Server Test Bank'
    $env:BANK_ACCOUNT = 'TEST-NO-REAL-PAYMENT'
    $env:BANK_OWNER = 'Acceptance Fixture'
    $env:BANK_QR_URL = ''
    $env:API_BASE = 'http://localhost:8082/api'
    $env:SQLSERVER_TEST = 'true'
    $arguments = @('-Duser.timezone=UTC', '-jar', ('"{0}"' -f $jarPath), '--spring.profiles.active=sqlserver',
        '--server.port=8082', '--app.demo-seed=true', '--SMTP_ENABLED=false', '--debug=false',
        ('"--app.upload-dir={0}"' -f (Join-Path $runtimeDir 'test-uploads')))
    $process = Start-Process -FilePath $javaExe -ArgumentList $arguments -WorkingDirectory $backendDir -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $runtimeDir 'test-backend.out.log') -RedirectStandardError (Join-Path $runtimeDir 'test-backend.err.log')
    foreach ($name in @('DATABASE_URL','DATABASE_USER','DATABASE_PASSWORD')) {
        [Environment]::SetEnvironmentVariable($name, $snapshot[$name], 'Process')
    }
    $deadline = (Get-Date).AddSeconds(30)
    $ready = $false
    do {
        try { $null = Invoke-WebRequest -Uri "$($env:API_BASE)/jobs" -UseBasicParsing -TimeoutSec 2; $ready = $true }
        catch { if ($process.HasExited) { break }; Start-Sleep -Milliseconds 300 }
    } while (-not $ready -and (Get-Date) -lt $deadline)
    if (-not $ready) { throw "SQL Server test backend chưa sẵn sàng. Xem $runtimeDir/test-backend.out.log và test-backend.err.log." }
    & $nodeExe (Join-Path $PSScriptRoot 'smoke.mjs') 2>&1 | Tee-Object -FilePath (Join-Path $runtimeDir 'smoke.log')
    if ($LASTEXITCODE -ne 0) { throw 'API smoke test failed.' }
    & $nodeExe (Join-Path $PSScriptRoot 'sqlserver-check.mjs') 2>&1 | Tee-Object -FilePath (Join-Path $runtimeDir 'api-check.log')
    if ($LASTEXITCODE -ne 0) { throw 'SQL Server acceptance failed.' }
    Write-Output 'SQL Server API acceptance PASS. Test backend stopped after the run; test records remain in JobPortalV2SqlTest.'
} finally {
    if ($process -and -not $process.HasExited) { Stop-Process -Id $process.Id -ErrorAction SilentlyContinue }
    Restore-ProcessEnvironment $snapshot
    $config = $null
}
