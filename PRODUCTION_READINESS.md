# Checklist nghiệm thu và triển khai production

Phạm vi hiện tại là `WebsiteTimViecLam` với 13 bảng SQL Server. Bản local đã hoàn tất các luồng nghiệp vụ chính; production cần một lượt nghiệm thu và vận hành riêng.

## Đã xác nhận

- Backend H2: 114/114 test đạt.
- Frontend helper: 22/22 test đạt; production build đạt.
- Browser UI: ba vai trò, CV, ứng tuyển, tin đã lưu, thông báo, tài khoản, admin và chi tiết việc làm đã kiểm thử.
- Tin UAT ID 6 được tạo riêng cho nghiệm thu; các script UI không ghi nghiệp vụ vào database.
- API dùng contract `success/message/data/errorCode`; lỗi 5xx không trả SQL hoặc stack trace.
- Upload CV đi qua endpoint kiểm tra quyền; thư mục upload không được phục vụ tĩnh.

## Trước khi đưa lên production

1. Tạo database production riêng, không dùng `WebsiteTimViecLam` local và không chạy `Timkiemvieclam.sql` trên database đang có dữ liệu.
2. Tạo SQL login riêng chỉ có quyền đọc/ghi 13 bảng cần thiết; lưu mật khẩu bằng secret manager hoặc DPAPI, không đặt trong source/log.
3. Đặt `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `app.frontend-origin` và thư mục upload ngoài web root.
4. Tắt demo login, SMTP giả và dữ liệu UAT; dùng `VITE_DEMO_LOGIN` chỉ trong bản demo.
5. Cấu hình HTTPS, cookie Secure/HttpOnly/SameSite, CORS/origin đúng domain và giới hạn kích thước upload ở reverse proxy.
6. Chạy backup trước lần triển khai và kiểm tra file backup bằng `RESTORE VERIFYONLY`.
7. Thử restore trên database staging; kiểm tra 13 bảng, tài khoản bootstrap, file CV và health endpoint.
8. Thiết lập log/monitoring, cảnh báo health 503, dung lượng upload và lỗi database.
9. Chốt chính sách giữ file CV, xóa tài khoản, backup hằng ngày và thời gian khôi phục mục tiêu.

## Backup local SQL Server

Script chỉ backup đúng database `WebsiteTimViecLam`, kiểm tra đủ 13 bảng và tự chạy `RESTORE VERIFYONLY`:

```powershell
.\scripts\backup-legacy13.ps1
.\scripts\backup-legacy13.ps1 -BackupPath 'D:\Backups\WebsiteTimViecLam-predeploy.bak'
```

`BackupPath` phải là đường dẫn mà tài khoản dịch vụ SQL Server có thể ghi. Script không restore, không xóa database và không thay đổi dữ liệu nghiệp vụ.

## Bàn giao demo

```powershell
.\start-dev.ps1
# mở http://localhost:5174
.\stop-dev.ps1
```

Tài khoản demo và tin UAT chỉ dùng cho nghiệm thu local. Trước khi bàn giao production, phải tạo tài khoản quản trị mới, thay mật khẩu mẫu và xóa/đóng tin UAT.
