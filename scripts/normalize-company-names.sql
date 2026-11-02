-- Đồng bộ tên đơn vị theo trang chính thức; giữ nguyên khóa để không ảnh hưởng dữ liệu liên kết.
SET XACT_ABORT ON;
BEGIN TRANSACTION;

UPDATE CongTy SET TenCongTy=N'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank)'
WHERE MaCongTy=38 AND TenCongTy=N'Ngân hàng TMCP Kỹ Thương Việt Nam (Techcombank Digital)';

UPDATE CongTy SET TenCongTy=N'Tổng Công ty Giải pháp Doanh nghiệp Viettel (Viettel Solutions)',
    DiaChi=N'Số 1 Trần Hữu Dực, phường Từ Liêm, TP. Hà Nội'
WHERE MaCongTy=39 AND TenCongTy=N'Tập đoàn Công nghiệp - Viễn thông Quân đội (Viettel Solutions)';

UPDATE CongTy SET TenCongTy=N'Công ty Cổ phần Tập đoàn Masan (Masan Group)'
WHERE MaCongTy=46 AND TenCongTy=N'Tập đoàn Masan (WinCommerce - Masan Group)';

UPDATE CongTy SET TenCongTy=N'Công ty An ninh mạng Viettel (Viettel Cyber Security)'
WHERE MaCongTy=47 AND TenCongTy=N'Trung tâm Không gian mạng Viettel (Viettel Cyber Security & AI)';

COMMIT TRANSACTION;
SELECT MaCongTy,TenCongTy,DiaChi FROM CongTy WHERE MaCongTy IN (38,39,46,47) ORDER BY MaCongTy;
