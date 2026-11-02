param(
    [ValidateSet('WebsiteTimViecLam', 'JobPortalV2', 'JobPortalV2SqlTest')][string]$Database = 'WebsiteTimViecLam',
    [string]$Server = 'localhost',
    [string]$JdbcHost = 'localhost',
    [ValidateRange(1,65535)][int]$JdbcPort = 1433
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$runtimeDir = Join-Path $projectRoot '.dev/sqlserver'
$testDatabase = $Database -eq 'JobPortalV2SqlTest'
$loginName = if ($testDatabase) { 'JobPortalV2_TestApp' } else { 'JobPortalV2_App' }
$configPath = Join-Path $runtimeDir $(if ($testDatabase) { 'test-config.json' } else { 'config.json' })
$expectedJdbcUrl = "jdbc:sqlserver://${JdbcHost}:${JdbcPort};databaseName=$Database;encrypt=true;trustServerCertificate=true"
New-Item -ItemType Directory -Path $runtimeDir -Force | Out-Null

function Open-AdminConnection([string]$catalog) {
    $builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
    $builder['Data Source'] = $Server
    $builder['Initial Catalog'] = $catalog
    $builder['Integrated Security'] = $true
    $builder['Encrypt'] = $true
    $builder['TrustServerCertificate'] = $true
    $builder['Connect Timeout'] = 10
    $connection = New-Object System.Data.SqlClient.SqlConnection $builder.ConnectionString
    $connection.Open()
    return $connection
}

function Invoke-Scalar($connection, [string]$sql) {
    $command = $connection.CreateCommand()
    try { $command.CommandText = $sql; return $command.ExecuteScalar() }
    finally { $command.Dispose() }
}

function Invoke-Statement($connection, [string]$sql, $transaction = $null) {
    $command = $connection.CreateCommand()
    try {
        $command.CommandText = $sql
        $command.CommandTimeout = 60
        if ($transaction) { $command.Transaction = $transaction }
        $null = $command.ExecuteNonQuery()
    } finally { $command.Dispose() }
}

$master = Open-AdminConnection 'master'
try {
    if ($Database -eq 'WebsiteTimViecLam' -and [int](Invoke-Scalar $master "SELECT COUNT(*) FROM sys.databases WHERE name=N'WebsiteTimViecLam'") -eq 0) {
        throw 'Chua co database WebsiteTimViecLam. Script nay khong tao/reset schema 13 bang; can database da duoc chuan bi truoc.'
    }
    if ((Invoke-Scalar $master "SELECT CAST(SERVERPROPERTY('IsIntegratedSecurityOnly') AS int)") -eq 1) {
        throw 'SQL Server chưa bật SQL Authentication. Script không thay đổi chế độ xác thực hoặc khởi động lại server.'
    }
    $loginExists = [int](Invoke-Scalar $master "SELECT COUNT(*) FROM sys.server_principals WHERE name=N'$loginName'") -gt 0
    if (Test-Path -LiteralPath $configPath) {
        $config = Get-Content -LiteralPath $configPath -Raw -Encoding UTF8 | ConvertFrom-Json
        if ($config.Database -ne $Database -or $config.Server -ne $Server -or $config.User -ne $loginName -or $config.JdbcUrl -ne $expectedJdbcUrl) {
            throw 'Cấu hình đã lưu không khớp server/database/login; không ghi đè thông tin kết nối.'
        }
        $securePassword = ConvertTo-SecureString $config.PasswordProtected
    } else {
        if ($loginExists) { throw "Login $loginName đã tồn tại nhưng thiếu cấu hình cục bộ; không đổi mật khẩu login hiện có." }
        $passwordBytes = New-Object byte[] 32
        $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $random.GetBytes($passwordBytes) } finally { $random.Dispose() }
        $newPassword = 'Jp2!Aa9' + [Convert]::ToBase64String($passwordBytes)
        $securePassword = ConvertTo-SecureString $newPassword -AsPlainText -Force
        $config = [ordered]@{
            Server = $Server; Database = $Database; User = $loginName
            JdbcUrl = $expectedJdbcUrl
            PasswordProtected = ConvertFrom-SecureString $securePassword
        }
        $config | ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding UTF8
        $newPassword = $null
    }
    if ([int](Invoke-Scalar $master "SELECT COUNT(*) FROM sys.databases WHERE name=N'$Database'") -eq 0) {
        # WebsiteTimViecLam must already exist; only historical V2 databases are created here.
        Invoke-Statement $master "CREATE DATABASE [$Database]"
    }
    if (-not $loginExists) {
        $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
        try {
            $loginPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer).Replace("'", "''")
            Invoke-Statement $master "CREATE LOGIN [$loginName] WITH PASSWORD=N'$loginPassword', CHECK_POLICY=ON, CHECK_EXPIRATION=OFF, DEFAULT_DATABASE=[$Database]"
        } finally {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
            $loginPassword = $null
        }
    }
} finally { $master.Dispose() }

$connection = Open-AdminConnection $Database
try {
    $tableCount = [int](Invoke-Scalar $connection 'SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0')
    if ($Database -ne 'WebsiteTimViecLam' -and $tableCount -gt 0 -and [int](Invoke-Scalar $connection "SELECT CASE WHEN COL_LENGTH('dbo.users','password_hash') IS NOT NULL AND COL_LENGTH('dbo.jobs','company_id') IS NOT NULL THEN 1 ELSE 0 END") -ne 1) {
        throw 'Database đích có bảng thuộc schema khác; không áp dụng schema V2 vào database này.'
    }
    $schemaFiles = if ($Database -eq 'WebsiteTimViecLam') {
        $businessTables = [int](Invoke-Scalar $connection "SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0 AND name<>N'sysdiagrams'")
        $requiredTables = [int](Invoke-Scalar $connection "SELECT COUNT(*) FROM sys.tables WHERE name IN ('NguoiDung','UngVien','CongTy','NhaTuyenDung','HoSo','DanhMucNghe','DiaDiem','TinTuyenDung','KyNang','Tin_KyNang','UngTuyen','YeuThich','ThongBao')")
        if ($businessTables -ne 13 -or $requiredTables -ne 13) { throw 'Database khong dung schema 13 bang da chot. Khong sua schema.' }
        @()
    } else { @((Join-Path $projectRoot 'backend/sqlserver/schema.sql')) + @(
        Get-ChildItem -LiteralPath (Join-Path $projectRoot 'backend/sqlserver/migrations') -Filter '*.sql' -File |
            Sort-Object Name | Select-Object -ExpandProperty FullName
    ) }
    $transaction = $connection.BeginTransaction()
    try {
        foreach ($schemaFile in $schemaFiles) {
            $schema = Get-Content -LiteralPath $schemaFile -Raw -Encoding UTF8
            foreach ($batch in [regex]::Split($schema, '(?im)^\s*GO\s*(?:--[^\r\n]*)?$')) {
                if (-not [string]::IsNullOrWhiteSpace($batch)) { Invoke-Statement $connection $batch $transaction }
            }
        }
        Invoke-Statement $connection "IF DATABASE_PRINCIPAL_ID(N'$loginName') IS NULL CREATE USER [$loginName] FOR LOGIN [$loginName]; IF IS_ROLEMEMBER('db_datareader',N'$loginName')<>1 ALTER ROLE db_datareader ADD MEMBER [$loginName]; IF IS_ROLEMEMBER('db_datawriter',N'$loginName')<>1 ALTER ROLE db_datawriter ADD MEMBER [$loginName];" $transaction
        $transaction.Commit()
    } catch { $transaction.Rollback(); throw }
    Write-Output "SQL Server: $Database đã sẵn sàng, $([int](Invoke-Scalar $connection 'SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0')) bảng."
    Write-Output "Đã lưu cấu hình mật khẩu được bảo vệ bằng Windows DPAPI tại $configPath."
} finally { $connection.Dispose() }
