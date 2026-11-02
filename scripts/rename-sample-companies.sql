-- Đổi ba hồ sơ minh họa nội bộ; giữ nguyên mã công ty và các liên kết hiện có.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF (SELECT COUNT(*) FROM CongTy WHERE MaCongTy IN (1, 2, 3)) <> 3
    THROW 51001, 'Khong tim thay du ba cong ty mau.', 1;

IF EXISTS (
    SELECT 1 FROM CongTy WHERE MaCongTy IN (1, 2, 3)
      AND TenCongTy NOT IN (
        N'Công ty ABC Technology', N'Công ty Giáo dục XYZ', N'Công ty Thương mại Việt',
        N'Công ty TNHH Giải pháp Số An Hòa', N'Công ty TNHH Giáo dục Khai Minh', N'Công ty TNHH Thương mại Sông Việt'
      )
)
    THROW 51002, 'Cong ty mau da duoc doi ten boi nguoi dung; khong ghi de.', 1;

UPDATE CongTy SET
    TenCongTy = N'Công ty TNHH Giải pháp Số An Hòa',
    MoTa = N'Phát triển phần mềm quản lý và giải pháp số cho doanh nghiệp.',
    Website = NULL,
    Logo = NULL,
    DiaChi = N'Số 285 Đường 30 Tháng 4, Phường Xuân Khánh, Quận Ninh Kiều, TP. Cần Thơ'
WHERE MaCongTy = 1;

UPDATE CongTy SET
    TenCongTy = N'Công ty TNHH Giáo dục Khai Minh',
    MoTa = N'Đào tạo ngoại ngữ và kỹ năng nghề nghiệp.',
    Website = NULL,
    Logo = NULL,
    DiaChi = N'Số 8 Tôn Thất Thuyết, Phường Mỹ Đình 2, Quận Nam Từ Liêm, Hà Nội'
WHERE MaCongTy = 2;

UPDATE CongTy SET
    TenCongTy = N'Công ty TNHH Thương mại Sông Việt',
    MoTa = N'Kinh doanh và phân phối sản phẩm tiêu dùng.',
    Website = NULL,
    Logo = NULL,
    DiaChi = N'Số 2 Hải Triều, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh'
WHERE MaCongTy = 3;

UPDATE TinTuyenDung SET DiaChiChiTiet = N'Số 285 Đường 30 Tháng 4, Quận Ninh Kiều, TP. Cần Thơ'
WHERE MaTin = 1 AND DiaChiChiTiet LIKE N'%ABC%';
UPDATE TinTuyenDung SET DiaChiChiTiet = N'Số 8 Tôn Thất Thuyết, Quận Nam Từ Liêm, Hà Nội'
WHERE MaTin = 3 AND DiaChiChiTiet LIKE N'%XYZ%';
UPDATE TinTuyenDung SET DiaChiChiTiet = N'Số 168 Cầu Giấy, Phường Quan Hoa, Quận Cầu Giấy, Hà Nội'
WHERE MaTin = 4 AND DiaChiChiTiet LIKE N'%XYZ%';
UPDATE TinTuyenDung SET DiaChiChiTiet = N'Lô 12 KDC Hưng Phú 1, Quận Cái Răng, TP. Cần Thơ'
WHERE MaTin = 5 AND DiaChiChiTiet LIKE N'%ABC%';

UPDATE NguoiDung SET Email = N'nam@trucha.local' WHERE Email = N'nam@abc.com';
UPDATE NguoiDung SET Email = N'hoa@trucha.local' WHERE Email = N'hoa@xyz.com';

COMMIT TRANSACTION;

SELECT MaCongTy, TenCongTy, DiaChi, Website, Logo FROM CongTy WHERE MaCongTy IN (1, 2, 3) ORDER BY MaCongTy;
