param(
    [string]$DemoPassword = 'LocalDemo123!',
    [ValidateSet('sqlserver','h2')][string]$Database = 'sqlserver',
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$backendDir = Join-Path $projectRoot 'backend'
$frontendDir = Join-Path $projectRoot 'frontend'
$runtimeDir = Join-Path $projectRoot '.dev'
$statePath = Join-Path $runtimeDir 'pids.json'
. (Join-Path $projectRoot 'scripts/sqlserver-runtime.ps1')
$javaExe = (Get-Command java.exe -ErrorAction Stop).Source
if ($env:JAVA_HOME -and (Test-Path -LiteralPath (Join-Path $env:JAVA_HOME 'bin/java.exe'))) {
    $javaExe = Join-Path $env:JAVA_HOME 'bin/java.exe'
}
$nodeExe = (Get-Command node.exe -ErrorAction Stop).Source

if (Test-Path -LiteralPath $statePath) {
    $state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
    $runningBackend = Get-CimInstance Win32_Process -Filter "ProcessId=$($state.Backend)"
    $runningFrontend = Get-CimInstance Win32_Process -Filter "ProcessId=$($state.Frontend)"
    if ($state.Root -eq $projectRoot -and $runningBackend -and $runningFrontend -and $runningBackend.CommandLine.Contains($projectRoot) -and $runningFrontend.CommandLine.Contains($projectRoot)) {
        if ($state.Database -ne $Database) { throw 'Phien dang chay dung database khac. Dung bang stop-dev.ps1 truoc.' }
        Write-Output 'WebsiteTimViecLam dang chay: http://localhost:5179'
        return
    }
}

foreach ($port in @(8089, 5179)) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) {
        throw "Cong $port dang duoc su dung. Dung phien dang chay truoc khi khoi dong."
    }
}

if ($DemoPassword.Length -lt 8 -or [Text.Encoding]::UTF8.GetByteCount($DemoPassword) -gt 72) { throw 'DemoPassword can it nhat 8 ky tu.' }
New-Item -ItemType Directory -Path $runtimeDir -Force | Out-Null
$sqlConfig = if ($Database -eq 'sqlserver') { Get-LocalSqlServerConfig (Join-Path $runtimeDir 'sqlserver/config.json') 'WebsiteTimViecLam' }
if (-not $SkipBuild) {
    Push-Location $backendDir
    try {
        & (Join-Path $backendDir 'mvnw.cmd') -q -DskipTests package
        if ($LASTEXITCODE -ne 0) { throw 'Build backend that bai.' }
    } finally { Pop-Location }
}

if (!(Test-Path -LiteralPath (Join-Path $frontendDir 'node_modules/vite/bin/vite.js'))) {
    Push-Location $frontendDir
    try {
        & npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw 'Cai thu vien frontend that bai.' }
    } finally { Pop-Location }
}

$started = @()
$previousEnvironment = Save-ProcessEnvironment @('DEMO_PASSWORD','CI','DATABASE_URL','DATABASE_USER','DATABASE_PASSWORD')
try {
    $env:DEMO_PASSWORD = $DemoPassword
    if (-not $env:SMTP_ENABLED) {
        $daemonFile = Join-Path $projectRoot 'run-backend-daemon.ps1'
        if (Test-Path -LiteralPath $daemonFile) {
            foreach ($line in (Get-Content -LiteralPath $daemonFile)) {
                if ($line -match '^\$env:(SMTP_[A-Z0-9_]+)\s*=\s*"([^"]*)"') {
                    [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
                }
            }
        }
    }
    $jarPath = Join-Path $backendDir 'target/jobportal-api-1.0.0.jar'
    $backendArgs = @('-jar', ('"{0}"' -f $jarPath), '--debug=false', '--server.port=8089',
        '--app.demo-seed=false', '--app.frontend-origin=http://localhost:5179')
    if ($Database -eq 'sqlserver') {
        $env:DATABASE_URL = $sqlConfig.Url
        $env:DATABASE_USER = $sqlConfig.User
        $env:DATABASE_PASSWORD = $sqlConfig.Password
        $backendArgs = @('-Duser.timezone=Asia/Ho_Chi_Minh') + $backendArgs + @('--spring.profiles.active=sqlserver,legacy13',
            ('"--app.upload-dir={0}"' -f (Join-Path $backendDir 'wwwroot/uploads/cv')))
    } else {
        $backendArgs += @('--spring.profiles.active=default', '--spring.datasource.driver-class-name=org.h2.Driver',
            '--spring.datasource.username=sa', '--spring.datasource.password=',
            '"--spring.datasource.url=jdbc:h2:file:./data/jobportal;MODE=MSSQLServer;DATABASE_TO_UPPER=false"',
            ('"--app.upload-dir={0}"' -f (Join-Path $backendDir 'data/uploads')))
    }
    $backend = Start-Process -FilePath $javaExe -ArgumentList $backendArgs -WorkingDirectory $backendDir -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $runtimeDir 'backend.out.log') -RedirectStandardError (Join-Path $runtimeDir 'backend.err.log')
    $started += $backend.Id
    foreach ($name in @('DATABASE_URL','DATABASE_USER','DATABASE_PASSWORD')) {
        [Environment]::SetEnvironmentVariable($name, $previousEnvironment[$name], 'Process')
    }
    $env:CI = 'true'
    $vitePath = Join-Path $frontendDir 'node_modules/vite/bin/vite.js'
    $frontend = Start-Process -FilePath $nodeExe -ArgumentList @(('"{0}"' -f $vitePath), '--host', '127.0.0.1', '--port', '5179', '--strictPort') `
        -WorkingDirectory $frontendDir -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $runtimeDir 'frontend.out.log') -RedirectStandardError (Join-Path $runtimeDir 'frontend.err.log')
    $started += $frontend.Id

    $deadline = (Get-Date).AddSeconds(45)
    do {
        $ready = $false
        try {
            if ($Database -eq 'sqlserver') {
                $healthResponse = Invoke-RestMethod -Uri 'http://localhost:8089/api/health' -TimeoutSec 2
                if ($healthResponse.success -ne $true) { throw 'API health chua san sang.' }
                $health = $healthResponse.data
                if ($health.status -ne 'UP' -or $health.database -ne 'WebsiteTimViecLam' -or @($health.tables.PSObject.Properties | Where-Object { $_.Value -lt 0 }).Count -gt 0) { throw 'CSDL 13 bang chua san sang.' }
            }
            $null = Invoke-WebRequest -Uri 'http://localhost:8089/api/jobs' -UseBasicParsing -TimeoutSec 2
            $null = Invoke-WebRequest -Uri 'http://127.0.0.1:5179' -UseBasicParsing -TimeoutSec 2
            $ready = $true
        } catch { Start-Sleep -Milliseconds 300 }
    } while (!$ready -and (Get-Date) -lt $deadline)
    if (!$ready) { throw "Khong khoi dong duoc web. Xem log trong $runtimeDir." }

    $backendId = (Get-NetTCPConnection -LocalPort 8089 -State Listen | Select-Object -First 1).OwningProcess
    $frontendId = (Get-NetTCPConnection -LocalPort 5179 -State Listen | Select-Object -First 1).OwningProcess
    @{ Root=$projectRoot; Backend=$backendId; Frontend=$frontendId; Database=$Database } | ConvertTo-Json | Set-Content -LiteralPath $statePath -Encoding UTF8
    Write-Output 'WebsiteTimViecLam: http://localhost:5179'
    Write-Output $(if ($Database -eq 'sqlserver') { 'Database: WebsiteTimViecLam (SQL Server, 13 bang)' } else { 'Database: H2 (ban V2 lich su)' })
} catch {
    foreach ($processId in $started) { Stop-Process -Id $processId -ErrorAction SilentlyContinue }
    foreach ($port in @(8089,5179)) {
        $listener = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($listener) {
            $ownedProcess = Get-CimInstance Win32_Process -Filter "ProcessId=$($listener.OwningProcess)"
            if ($ownedProcess -and $ownedProcess.CommandLine.Contains($projectRoot)) { Stop-Process -Id $ownedProcess.ProcessId -ErrorAction SilentlyContinue }
        }
    }
    throw
} finally { Restore-ProcessEnvironment $previousEnvironment; $sqlConfig = $null }
