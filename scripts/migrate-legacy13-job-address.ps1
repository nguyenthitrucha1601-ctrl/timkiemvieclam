$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'sqlserver-runtime.ps1')
$config = Get-LocalSqlServerConfig (Join-Path $projectRoot '.dev\sqlserver\config.json') 'WebsiteTimViecLam'

$builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
$dataSource = [regex]::Match($config.Url, '^jdbc:sqlserver://([^;]+)').Groups[1].Value -replace '^localhost:','127.0.0.1,'
$builder['Data Source'] = "tcp:$dataSource"
$builder['Initial Catalog'] = 'WebsiteTimViecLam'
$builder['User ID'] = $config.User
$builder['Password'] = $config.Password
$builder['Encrypt'] = $true
$builder['TrustServerCertificate'] = $true
$connection = New-Object System.Data.SqlClient.SqlConnection $builder.ConnectionString
try {
    $connection.Open()
    $command = $connection.CreateCommand()
    try {
        $command.CommandText = 'SELECT DB_NAME()'
        if ([string]$command.ExecuteScalar() -ne 'WebsiteTimViecLam') { throw 'Connected database is not WebsiteTimViecLam.' }
        $command.CommandText = 'SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0'
        if ([int]$command.ExecuteScalar() -notin @(13, 15)) { throw 'Expected 13 core tables, optionally with 2 billing tables.' }
        $command.CommandText = @"
IF COL_LENGTH(N'dbo.TinTuyenDung', N'DiaChiChiTiet') IS NULL
BEGIN
    ALTER TABLE dbo.TinTuyenDung ADD DiaChiChiTiet NVARCHAR(190) NULL;
END
"@
        $null = $command.ExecuteNonQuery()
        $command.CommandText = "SELECT COL_LENGTH(N'dbo.TinTuyenDung', N'DiaChiChiTiet')"
        if ($null -eq $command.ExecuteScalar()) { throw 'DiaChiChiTiet migration was not applied.' }
    } finally { $command.Dispose() }
} finally { $connection.Dispose(); $config = $null }
Write-Output 'PASS: TinTuyenDung.DiaChiChiTiet is available (nullable NVARCHAR(190)).'
