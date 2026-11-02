-- Thêm hồ sơ doanh nghiệp thật vào bản demo; không gán các tin tuyển dụng mẫu cho họ.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

UPDATE CongTy
SET TenCongTy=N'Công ty TNHH TI KI', DiaChi=N'Số 208 Cô Bắc, phường Cầu Ông Lãnh, TP. Hồ Chí Minh'
WHERE MaCongTy=41 AND TenCongTy=N'Công ty Cổ phần Tiki (Tiki Corporation)';

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy=N'Công ty Cổ phần Tập đoàn Công nghệ CMC')
    INSERT INTO CongTy(TenCongTy,MoTa,Website,Logo,QuyMo,NganhNghe,DiaChi) VALUES
    (N'Công ty Cổ phần Tập đoàn Công nghệ CMC',N'Tập đoàn công nghệ Việt Nam hoạt động trong lĩnh vực hạ tầng số, công nghệ và chuyển đổi số.',N'https://cmc.com.vn',NULL,N'1000+ nhân viên',N'Công nghệ thông tin',N'CMC Tower, số 11 Duy Tân, phường Cầu Giấy, TP. Hà Nội');

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy=N'Công ty Cổ phần Viễn thông FPT (FPT Telecom)')
    INSERT INTO CongTy(TenCongTy,MoTa,Website,Logo,QuyMo,NganhNghe,DiaChi) VALUES
    (N'Công ty Cổ phần Viễn thông FPT (FPT Telecom)',N'Doanh nghiệp cung cấp dịch vụ viễn thông và Internet tại Việt Nam.',N'https://fpt.vn',N'fpt_telecom.svg',N'1000+ nhân viên',N'Viễn thông và Internet',N'Tầng 2, Tòa nhà FPT Cầu Giấy, số 17 Duy Tân, phường Cầu Giấy, TP. Hà Nội');

IF NOT EXISTS (SELECT 1 FROM CongTy WHERE TenCongTy=N'Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)')
    INSERT INTO CongTy(TenCongTy,MoTa,Website,Logo,QuyMo,NganhNghe,DiaChi) VALUES
    (N'Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)',N'Doanh nghiệp cung cấp giải pháp thanh toán điện tử và dịch vụ tài chính số.',N'https://vnpay.vn',N'vnpay_logo.svg',NULL,N'Công nghệ tài chính',N'Tầng 8, số 22 Láng Hạ, phường Láng, TP. Hà Nội');

COMMIT TRANSACTION;
SELECT MaCongTy,TenCongTy,DiaChi FROM CongTy WHERE TenCongTy IN
(N'Công ty Cổ phần Tập đoàn Công nghệ CMC',N'Công ty Cổ phần Viễn thông FPT (FPT Telecom)',N'Công ty Cổ phần Giải pháp Thanh toán Việt Nam (VNPAY)') ORDER BY MaCongTy;
