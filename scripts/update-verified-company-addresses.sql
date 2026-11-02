-- Địa chỉ đối chiếu với website chính thức ngày 01/11/2026.
-- Xem COMPANY_MEDIA_AND_ADDRESSES.md để biết nguồn của từng dòng.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

DECLARE @Addresses TABLE (MaCongTy INT PRIMARY KEY, TenCongTy NVARCHAR(255), DiaChi NVARCHAR(190));
INSERT INTO @Addresses VALUES
(34, N'Tập đoàn Công nghệ VNG (VNG Corporation)', N'VNG Campus, lô Z06, Đường số 13, phường Tân Thuận, TP. Hồ Chí Minh'),
(35, N'Công ty TNHH Phần mềm FPT (FPT Software)', N'F-Town 3, lô E3, số 3 Võ Chí Công, Khu Công nghệ cao, phường Tăng Nhơn Phú, TP. Hồ Chí Minh'),
(36, N'Công ty CP Dịch vụ Di động Trực tuyến (MoMo)', N'Tầng 6, Tòa nhà Phú Mỹ Hưng, số 8 Hoàng Văn Thái, phường Tân Mỹ, TP. Hồ Chí Minh'),
(37, N'Công ty TNHH Shopee Việt Nam', N'Tầng 4–6, Tòa nhà Capital Place, số 29 Liễu Giai, phường Ngọc Hà, TP. Hà Nội'),
(38, N'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)', N'Tòa nhà Techcombank, số 6 Quang Trung, phường Cửa Nam, TP. Hà Nội'),
(39, N'Tổng Công ty Giải pháp Doanh nghiệp Viettel (Viettel Solutions)', N'Số 1 Trần Hữu Dực, phường Từ Liêm, TP. Hà Nội'),
(40, N'Công ty Cổ phần Sữa Việt Nam (Vinamilk)', N'Số 10 Tân Trào, phường Tân Phú, quận 7, TP. Hồ Chí Minh'),
(41, N'Công ty TNHH TI KI', N'Số 208 Cô Bắc, phường Cầu Ông Lãnh, TP. Hồ Chí Minh'),
(42, N'KMS Technology Vietnam', N'Số 2 Tân Viên, phường Tân Sơn Hòa, TP. Hồ Chí Minh'),
(43, N'Enouvo Space & Technology Đà Nẵng', N'Tòa nhà Enouvo, 536–538 Ngô Quyền, phường An Hải, TP. Đà Nẵng'),
(44, N'Ngân hàng TMCP Quân Đội (MBBank)', N'Tòa nhà Trụ sở MB, số 18 Lê Văn Lương, phường Yên Hòa, TP. Hà Nội'),
(45, N'Công ty Cổ phần MISA (MISA Joint Stock Company)', N'Tòa nhà MISA, lô 5, Công viên phần mềm Quang Trung, phường Trung Mỹ Tây, TP. Hồ Chí Minh'),
(46, N'Công ty Cổ phần Tập đoàn Masan (Masan Group)', N'Tầng 18, Masan Tower, số 23 Lê Duẩn, phường Sài Gòn, TP. Hồ Chí Minh'),
(47, N'Công ty An ninh mạng Viettel (Viettel Cyber Security)', N'Keangnam Landmark 72, đường Phạm Hùng, quận Nam Từ Liêm, TP. Hà Nội');

IF (SELECT COUNT(*) FROM CongTy c JOIN @Addresses a ON c.MaCongTy = a.MaCongTy AND c.TenCongTy = a.TenCongTy) <> 14
    THROW 51001, 'Danh sách công ty hiện tại không khớp; không cập nhật địa chỉ.', 1;

UPDATE c SET c.DiaChi = a.DiaChi
FROM CongTy c JOIN @Addresses a ON c.MaCongTy = a.MaCongTy AND c.TenCongTy = a.TenCongTy;

COMMIT TRANSACTION;
SELECT MaCongTy, TenCongTy, DiaChi FROM CongTy WHERE MaCongTy BETWEEN 34 AND 47 ORDER BY MaCongTy;
