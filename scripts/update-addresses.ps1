$ErrorActionPreference = 'Stop'
$builder = New-Object System.Data.SqlClient.SqlConnectionStringBuilder
$builder['Data Source'] = 'localhost'
$builder['Initial Catalog'] = 'WebsiteTimViecLam'
$builder['Integrated Security'] = $true
$builder['Encrypt'] = $true
$builder['TrustServerCertificate'] = $true

$conn = New-Object System.Data.SqlClient.SqlConnection $builder.ConnectionString
$conn.Open()

try {
    $sql = @"
UPDATE DiaDiem SET QuanHuyen = N'Quận Ninh Kiều' WHERE QuanHuyen = N'Ninh Kiều';
UPDATE DiaDiem SET QuanHuyen = N'Quận Cầu Giấy' WHERE QuanHuyen = N'Cầu Giấy';
UPDATE DiaDiem SET QuanHuyen = N'Quận Hải Châu' WHERE QuanHuyen = N'Hải Châu';
UPDATE DiaDiem SET QuanHuyen = N'Quận Cái Răng' WHERE QuanHuyen = N'Cái Răng';
UPDATE DiaDiem SET QuanHuyen = N'Quận Bình Thạnh' WHERE QuanHuyen = N'Bình Thạnh';
UPDATE DiaDiem SET QuanHuyen = N'Quận Tân Bình' WHERE QuanHuyen = N'Tân Bình';
UPDATE DiaDiem SET QuanHuyen = N'Quận Ba Đình' WHERE QuanHuyen = N'Ba Đình';
UPDATE DiaDiem SET QuanHuyen = N'Quận Nam Từ Liêm' WHERE QuanHuyen = N'Nam Từ Liêm';
UPDATE DiaDiem SET QuanHuyen = N'Quận Hoàn Kiếm' WHERE QuanHuyen = N'Hoàn Kiếm';
UPDATE DiaDiem SET QuanHuyen = N'Quận Đống Đa' WHERE QuanHuyen = N'Đống Đa';
UPDATE DiaDiem SET QuanHuyen = N'Quận Sơn Trà' WHERE QuanHuyen = N'Sơn Trà';
UPDATE DiaDiem SET QuanHuyen = N'Quận Ngũ Hành Sơn' WHERE QuanHuyen = N'Ngũ Hành Sơn';
UPDATE DiaDiem SET QuanHuyen = N'TP. Thủ Dầu Một' WHERE QuanHuyen = N'Thủ Dầu Một';
UPDATE DiaDiem SET QuanHuyen = N'Quận Bình Thủy' WHERE QuanHuyen = N'Bình Thủy';
UPDATE DiaDiem SET QuanHuyen = N'Quận Hồng Bàng' WHERE QuanHuyen = N'Hồng Bàng';
UPDATE DiaDiem SET QuanHuyen = N'TP. Biên Hòa' WHERE QuanHuyen = N'Biên Hòa';
UPDATE DiaDiem SET QuanHuyen = N'TP. Từ Sơn' WHERE QuanHuyen = N'Từ Sơn';

UPDATE CongTy SET DiaChi = N'Số 285 Đường 30 Tháng 4, Phường Xuân Khánh, Quận Ninh Kiều, TP. Cần Thơ' WHERE MaCongTy = 1;
UPDATE CongTy SET DiaChi = N'Tòa nhà Detech, Số 8 Tôn Thất Thuyết, Phường Mỹ Đình 2, Quận Nam Từ Liêm, Hà Nội' WHERE MaCongTy = 2;
UPDATE CongTy SET DiaChi = N'Tòa nhà Bitexco Financial Tower, Số 2 Hải Triều, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh' WHERE MaCongTy = 3;

UPDATE UngVien SET DiaChi = N'Số 124 Đường 3 Tháng 2, Phường Hưng Lợi, Quận Ninh Kiều, TP. Cần Thơ' WHERE MaUngVien = 1;
UPDATE UngVien SET DiaChi = N'Số 45 Đường Nguyễn Văn Linh, Phường An Khánh, Quận Ninh Kiều, TP. Cần Thơ' WHERE MaUngVien = 2;

UPDATE TinTuyenDung SET DiaChiChiTiet = N'Số 285 Đường 30 Tháng 4, Quận Ninh Kiều, TP. Cần Thơ' WHERE MaTin = 1;
UPDATE TinTuyenDung SET DiaChiChiTiet = N'Tòa nhà Bitexco Tower, Số 2 Hải Triều, Bến Nghé, Quận 1, TP. Hồ Chí Minh' WHERE MaTin = 2;
UPDATE TinTuyenDung SET DiaChiChiTiet = N'Số 8 Tôn Thất Thuyết, Quận Nam Từ Liêm, Hà Nội' WHERE MaTin = 3;
UPDATE TinTuyenDung SET DiaChiChiTiet = N'Số 168 Cầu Giấy, Phường Quan Hoa, Quận Cầu Giấy, Hà Nội' WHERE MaTin = 4;
UPDATE TinTuyenDung SET DiaChiChiTiet = N'Lô 12 KDC Hưng Phú 1, Quận Cái Răng, TP. Cần Thơ' WHERE MaTin = 5;
"@
    $cmd = $conn.CreateCommand()
    $cmd.CommandText = $sql
    $count = $cmd.ExecuteNonQuery()
    Write-Host "Updated specific addresses successfully! Records affected: $count" -ForegroundColor Green
} finally {
    $conn.Dispose()
}
