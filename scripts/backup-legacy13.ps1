param(
    [string]$BackupPath = (Join-Path (Join-Path $PSScriptRoot '..\.dev\backups') ("WebsiteTimViecLam-{0}.bak" -f (Get-Date -Format 'yyyyMMdd-HHmmss')))
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
. (Join-Path $PSScriptRoot 'sqlserver-runtime.ps1')
$config = Get-LocalSqlServerConfig (Join-Path $projectRoot '.dev\sqlserver\config.json') 'WebsiteTimViecLam'

$resolvedBackup = [IO.Path]::GetFullPath($BackupPath)
if ([IO.Path]::GetExtension($resolvedBackup) -ne '.bak') { throw 'BackupPath must end with .bak.' }
$parent = Split-Path -Parent $resolvedBackup
New-Item -ItemType Directory -Force -Path $parent | Out-Null

$builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
$builder['Data Source'] = ([Uri]$config.Url.Replace('jdbc:sqlserver://','http://')).Authority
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
        if ([int]$command.ExecuteScalar() -ne 13) { throw 'Expected exactly 13 application tables.' }
        $escaped = $resolvedBackup.Replace("'", "''")
        $command.CommandText = "BACKUP DATABASE [WebsiteTimViecLam] TO DISK = N'$escaped' WITH COPY_ONLY, INIT, COMPRESSION, CHECKSUM, STATS=10"
        $command.CommandTimeout = 0
        $null = $command.ExecuteNonQuery()
        $command.CommandText = "RESTORE VERIFYONLY FROM DISK = N'$escaped' WITH CHECKSUM"
        $null = $command.ExecuteScalar()
    } finally { $command.Dispose() }
} finally {
    $connection.Dispose(); $config = $null
}

$file = Get-Item -LiteralPath $resolvedBackup
Write-Output "PASS: verified backup $($file.FullName) ($($file.Length) bytes)."
