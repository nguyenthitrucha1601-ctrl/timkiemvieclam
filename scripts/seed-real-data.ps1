param(
    [string]$Server = 'localhost',
    [string]$Database = 'WebsiteTimViecLam'
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$sqlFile = Join-Path $projectRoot 'ThemDuLieuThucTe.sql'

if (-not (Test-Path -LiteralPath $sqlFile)) {
    throw "Khong tim thay file $sqlFile"
}

$builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
$builder['Data Source'] = $Server
$builder['Initial Catalog'] = $Database
$builder['Integrated Security'] = $true
$builder['Encrypt'] = $true
$builder['TrustServerCertificate'] = $true
$builder['Connect Timeout'] = 15

$connection = New-Object System.Data.SqlClient.SqlConnection $builder.ConnectionString
$connection.Open()

try {
    Write-Host "Dang ket noi toi CSDL $Database tren $Server..." -ForegroundColor Cyan

    # Don dep cac ban ghi bo sung cu truoc khi nap lai (giu nguyen du lieu goc 1..5)
    $cleanupSql = @"
        DELETE FROM ThongBao WHERE MaNguoiDung > 5;
        DELETE FROM YeuThich WHERE MaUngVien > 2 OR MaTin > 6;
        DELETE FROM UngTuyen WHERE MaTin > 6 OR MaHoSo > 3;
        DELETE FROM Tin_KyNang WHERE MaTin > 6 OR MaKyNang > 10;
        DELETE FROM TinTuyenDung WHERE MaTin > 6;
        DELETE FROM HoSo WHERE MaUngVien > 2;
        DELETE FROM NhaTuyenDung WHERE MaNTD > 4;
        DELETE FROM UngVien WHERE MaUngVien > 2;
        DELETE FROM NguoiDung WHERE MaNguoiDung > 5;
        DELETE FROM CongTy WHERE MaCongTy > 3;
        DELETE FROM KyNang WHERE MaKyNang > 10;
        DELETE FROM DiaDiem WHERE MaDiaDiem > 5;
        DELETE FROM DanhMucNghe WHERE MaDanhMuc > 7;
"@
    $cleanCmd = $connection.CreateCommand()
    $cleanCmd.CommandText = $cleanupSql
    $cleanCmd.ExecuteNonQuery() | Out-Null
    $cleanCmd.Dispose()

    Write-Host "Da lam sach ban ghi bo sung, bat dau nap du lieu thuc te chuan UTF-8..." -ForegroundColor Yellow

    $content = Get-Content -LiteralPath $sqlFile -Raw -Encoding UTF8
    $batches = [regex]::Split($content, '(?im)^\s*GO\s*(?:--[^\r\n]*)?$')

    foreach ($batch in $batches) {
        $trimmed = $batch.Trim()
        if (-not [string]::IsNullOrWhiteSpace($trimmed)) {
            $cmd = $connection.CreateCommand()
            $cmd.CommandText = $trimmed
            $cmd.CommandTimeout = 120
            try {
                $cmd.ExecuteNonQuery() | Out-Null
            } catch {
                Write-Warning "Loi tai batch:`n$trimmed"
                throw $_
            } finally {
                $cmd.Dispose()
            }
        }
    }

    Write-Host "`n============================================================" -ForegroundColor Green
    Write-Host "  NAP DU LIEU THUC TE THANH CONG! THONG KE 13 BANG:" -ForegroundColor Green
    Write-Host "============================================================" -ForegroundColor Green

    $statCmd = $connection.CreateCommand()
    $statCmd.CommandText = @"
        SELECT t.name AS [Table], p.rows AS [Rows]
        FROM sys.tables t
        JOIN sys.partitions p ON t.object_id = p.object_id AND p.index_id IN (0,1)
        WHERE t.is_ms_shipped = 0
        ORDER BY t.name
"@
    $reader = $statCmd.ExecuteReader()
    while ($reader.Read()) {
        $tbl = $reader['Table'].ToString().PadRight(20)
        $cnt = $reader['Rows'].ToString().PadLeft(6)
        Write-Host "  $tbl : $cnt ban ghi" -ForegroundColor White
    }
    $reader.Close()
    $statCmd.Dispose()

} finally {
    $connection.Dispose()
}
