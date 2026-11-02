$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'sqlserver-runtime.ps1')
$runtimeDir = Join-Path $projectRoot '.dev/sqlserver'
$config = Get-LocalSqlServerConfig (Join-Path $runtimeDir 'config.json') 'WebsiteTimViecLam'
$testDatabase = 'WebsiteTimViecLamSqlTest'
$savedEnvironment = Save-ProcessEnvironment @('LEGACY13_TEST_URL','LEGACY13_TEST_DRIVER','LEGACY13_TEST_USER','LEGACY13_TEST_PASSWORD','LEGACY13_TEST_INIT')
function Open-TestConnection([string]$database) {
    $builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
    $builder['Data Source'] = 'localhost'; $builder['Initial Catalog'] = $database
    $builder['Integrated Security'] = $true; $builder['Encrypt'] = $true; $builder['TrustServerCertificate'] = $true
    $connection = New-Object System.Data.SqlClient.SqlConnection $builder.ConnectionString
    $connection.Open(); return $connection
}
function Execute-TestSql($connection,[string]$sql) {
    $command = $connection.CreateCommand()
    try { $command.CommandText=$sql; $null=$command.ExecuteNonQuery() } finally { $command.Dispose() }
}
$connection = $null
try {
    # Fixed, isolated database name. Never reset or seed WebsiteTimViecLam.
    $connection = Open-TestConnection 'master'
    Execute-TestSql $connection "IF DB_ID(N'WebsiteTimViecLamSqlTest') IS NULL CREATE DATABASE [WebsiteTimViecLamSqlTest]"
    $connection.Dispose(); $connection = Open-TestConnection $testDatabase
    $command = $connection.CreateCommand()
    try { $command.CommandText='SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0'; $tableCount=[int]$command.ExecuteScalar() } finally { $command.Dispose() }
    if ($tableCount -eq 0) {
        $source = Get-Content -LiteralPath (Join-Path $projectRoot 'Timkiemvieclam.sql') -Raw -Encoding UTF8
        $start = $source.IndexOf('CREATE TABLE NguoiDung')
        $end = $source.IndexOf('CREATE INDEX IX_TinTuyenDung_TrangThai')
        if ($start -lt 0 -or $end -le $start) { throw 'Khong xac dinh duoc schema 13 bang trong SQL goc.' }
        # Only CREATE TABLE section; excludes DROP/USE/CREATE DATABASE and sample INSERTs.
        $schema = $source.Substring($start,$end-$start)
        foreach ($batch in [regex]::Split($schema,'(?im)^\s*GO\s*$')) {
            if (-not [string]::IsNullOrWhiteSpace($batch)) { Execute-TestSql $connection $batch }
        }
    } elseif ($tableCount -ne 13 -and $tableCount -ne 15) { throw 'Database test khong dung schema 13 bang cong phan thanh toan. Khong reset database.' }
    Execute-TestSql $connection "IF COL_LENGTH(N'dbo.TinTuyenDung', N'DiaChiChiTiet') IS NULL ALTER TABLE dbo.TinTuyenDung ADD DiaChiChiTiet NVARCHAR(190) NULL"
    $billingSql = Get-Content -LiteralPath (Join-Path $projectRoot 'scripts/enable-legacy-billing.sql') -Raw -Encoding UTF8
    Execute-TestSql $connection $billingSql
    $command = $connection.CreateCommand()
    try {
        $command.CommandText="SELECT COUNT(*) FROM sys.tables WHERE name IN ('NguoiDung','UngVien','CongTy','NhaTuyenDung','HoSo','DanhMucNghe','DiaDiem','TinTuyenDung','KyNang','Tin_KyNang','UngTuyen','YeuThich','ThongBao')"
        if ([int]$command.ExecuteScalar() -ne 13) { throw 'Database test sai schema.' }
        $command.CommandText='SELECT (SELECT COUNT(*) FROM NguoiDung)+(SELECT COUNT(*) FROM CongTy)+(SELECT COUNT(*) FROM DanhMucNghe)+(SELECT COUNT(*) FROM DiaDiem)+(SELECT COUNT(*) FROM KyNang)'
        if ([int]$command.ExecuteScalar() -ne 0) { throw 'Database test co du lieu. Can database test trong; khong tu xoa du lieu.' }
    } finally { $command.Dispose() }
    Execute-TestSql $connection "IF DATABASE_PRINCIPAL_ID(N'JobPortalV2_App') IS NULL CREATE USER [JobPortalV2_App] FOR LOGIN [JobPortalV2_App]; IF IS_ROLEMEMBER('db_datareader',N'JobPortalV2_App')<>1 ALTER ROLE db_datareader ADD MEMBER [JobPortalV2_App]; IF IS_ROLEMEMBER('db_datawriter',N'JobPortalV2_App')<>1 ALTER ROLE db_datawriter ADD MEMBER [JobPortalV2_App];"
    $env:LEGACY13_TEST_URL = $config.Url.Replace('databaseName=WebsiteTimViecLam;','databaseName=WebsiteTimViecLamSqlTest;')
    if ($env:LEGACY13_TEST_URL -notmatch 'databaseName=WebsiteTimViecLamSqlTest;') { throw 'JDBC URL test khong hop le.' }
    $env:LEGACY13_TEST_DRIVER = 'com.microsoft.sqlserver.jdbc.SQLServerDriver'
    $env:LEGACY13_TEST_USER = $config.User; $env:LEGACY13_TEST_PASSWORD = $config.Password; $env:LEGACY13_TEST_INIT = 'never'
    Push-Location (Join-Path $projectRoot 'backend')
    try {
        # Windows PowerShell turns Java stderr warnings into errors under Stop.
        $ErrorActionPreference = 'Continue'
        & .\mvnw.cmd -o '-Dtest=Legacy13IntegrationTest,ApiContractIntegrationTest' test *> (Join-Path $runtimeDir 'legacy13-sql-tests.log')
        $testExitCode = $LASTEXITCODE
        $ErrorActionPreference = 'Stop'
        Get-Content -LiteralPath (Join-Path $runtimeDir 'legacy13-sql-tests.log') -Tail 26
        if ($testExitCode -ne 0) { throw 'SQL Server 13 bang tests failed.' }
    } finally { Pop-Location }
    Write-Output 'PASS: SQL Server 13 bang goc va 2 bang thanh toan, fixtures rollback trong WebsiteTimViecLamSqlTest.'
} finally {
    if ($connection) { $connection.Dispose() }
    Restore-ProcessEnvironment $savedEnvironment; $config = $null
}
