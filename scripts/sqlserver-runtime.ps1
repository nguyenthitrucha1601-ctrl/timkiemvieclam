# Shared helpers for the local SQL Server launchers. Credentials never enter CLI arguments.
function Get-LocalSqlServerConfig([string]$path, [string]$database) {
    if (-not (Test-Path -LiteralPath $path)) { throw "Chua co cau hinh SQL Server. Database: $database" }
    $config = Get-Content -LiteralPath $path -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($config.Database -ne $database) { throw "Database trong cau hinh khong khop database yeu cau ($database)." }
    $expectedUser = switch ($database) {
        'WebsiteTimViecLam' { 'JobPortalV2_App' }
        'JobPortalV2' { 'JobPortalV2_App' }
        'JobPortalV2SqlTest' { 'JobPortalV2_TestApp' }
        default { throw "Chi cho phep database hop le ($database)." }
    }
    if ($config.User -ne $expectedUser -or $config.JdbcUrl -notmatch '^jdbc:sqlserver://[^;]+;databaseName=(WebsiteTimViecLam|JobPortalV2|JobPortalV2SqlTest);encrypt=true;trustServerCertificate=true$' -or $Matches[1] -ne $database) {
        throw 'JDBC URL hoac login khong khop database yeu cau; khong khoi dong ung dung.'
    }
    $securePassword = ConvertTo-SecureString $config.PasswordProtected
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try { $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer) }
    return @{ Url=$config.JdbcUrl; User=$config.User; Password=$password }
}

function Save-ProcessEnvironment([string[]]$names) {
    $snapshot = @{}
    foreach ($name in $names) { $snapshot[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
    return $snapshot
}

function Restore-ProcessEnvironment($snapshot) {
    foreach ($name in $snapshot.Keys) { [Environment]::SetEnvironmentVariable($name, $snapshot[$name], 'Process') }
}
