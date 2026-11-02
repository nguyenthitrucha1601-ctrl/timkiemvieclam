> **Tài liệu lịch sử của bản JobPortal V2 17 bảng.** Phạm vi hiện tại đã chuyển sang `WebsiteTimViecLam` 13 bảng; xem [README](README.md) và [tiến độ hiện tại](TIEN_DO_HOAN_THIEN_JOBPORTAL.md). Không áp dụng schema/migration hoặc kế hoạch V2 nguyên trạng lên database 13 bảng.

# Chuyển bản chạy local sang SQL Server — 12/10/2026

Web hiện chạy tại **http://localhost:5174**, backend tại cổng 8081, dùng SQL Server local với database `JobPortalV2`. Database mới có 17 bảng, 3 tài khoản demo và 6 tin tuyển dụng. `WebsiteTimViecLam` và file H2 cũ được giữ nguyên; chưa nhập dữ liệu từ hai nguồn đó vào database mới.

## Thay đổi đã hoàn tất

- Truyền tiêu đề thông báo tiếng Việt qua tham số SQL ở luồng ứng tuyển, cập nhật đơn và kích hoạt gói.
- Giới hạn mức lương/giá phù hợp `DECIMAL(14,0)`. API trả HTTP 400 khi vượt giới hạn hoặc nhận phần thập phân, thay vì lỗi SQL hoặc tự làm tròn/cắt phần lẻ.
- SQL Server lưu thời điểm tạo, kiểm duyệt, phiên đăng nhập và thời hạn gói theo UTC. Một lần kiểm duyệt ghi cùng một thời điểm cho tin và lịch sử. API xuất thời điểm UTC với hậu tố `Z`.
- Lịch phỏng vấn giữ giờ Việt Nam đã nhập; API trả giờ địa phương không có `Z`. Ngày hết hạn tin xét theo ngày Việt Nam. H2 cũ giữ cách lưu thời gian hiện có.
- Sửa lỗi thực thi schema: `email_templates.body` từ `NVARCHAR(6000)` sang `NVARCHAR(MAX)`, vì SQL Server giới hạn `NVARCHAR(n)` ở 4.000 đơn vị UTF-16. API vẫn giới hạn mẫu email ở 6.000 ký tự. Thêm migration V002 cho bảng V2 đã tồn tại.
- Script setup áp dụng schema và migration trong giao dịch, không reset database. Login ứng dụng chỉ có `db_datareader`/`db_datawriter`, không có `db_owner`. Mật khẩu login được tạo ngẫu nhiên, bảo vệ bằng Windows DPAPI và không đưa vào tham số dòng lệnh.
- `start-dev.ps1` mặc định dùng SQL Server; tùy chọn `-Database h2` dùng lại H2. Thư mục upload SQL Server riêng là `backend/data/sqlserver-uploads/`.

## Bằng chứng kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| Backend: `mvnw.cmd -o package` | 80 tests, 0 failures, 0 errors, 0 skipped; build thành công |
| SQL Server thực | Engine `16.0.1000.6`; schema mới 17 bảng tạo thành công |
| API smoke trên database SQL Server kiểm thử | Đạt: ứng tuyển, vai trò, CSRF, quyền CV/upload, báo cáo, nội dung, đổi mật khẩu, thu hồi phiên, thông báo |
| Nghiệm thu SQL Server bổ sung | 7 nhóm luồng; 125 yêu cầu API; 349 kiểm tra đều đạt |
| Tiếng Việt | Hồ sơ/công ty/tin/tiêu đề thông báo và mẫu email 6.000 ký tự giữ đúng nội dung |
| Validation số tiền | Biên tối đa/0 được lưu đúng; vượt giới hạn/phần thập phân bị từ chối ở POST và PUT |
| Thanh toán mô phỏng | Chốt giá/thời hạn theo đơn; ACTIVE/SCHEDULED; chặn xác nhận lại, trùng mã giao dịch và đơn đã hủy |
| Kiểm duyệt | Thời gian tin/lịch sử UTC khớp chính xác; chặn/gỡ chặn, khóa/mở tài khoản, đóng tin đúng quy tắc |
| Lịch phỏng vấn | VIEWED → INTERVIEW → HIRED giữ nguyên giờ/địa điểm đã nhập |
| Migration chạy lại sau khi có dữ liệu | Schema/V001/V002 chạy lại hai lần; số dòng và fingerprint của 17 bảng kiểm thử giữ nguyên |
| Ràng buộc dữ liệu | DBCC CHECKCONSTRAINTS không báo dòng vi phạm ở cả database chạy web và kiểm thử |
| Database cũ | Snapshot số dòng/fingerprint của 13 bảng `WebsiteTimViecLam` trước/sau giống nhau |
| File H2 cũ | SHA256 trước/sau giống nhau |
| Chrome headless và frontend proxy | Trang chủ hiển thị đủ 6 tin demo từ SQL Server, thời gian API có hậu tố UTC |

Thanh toán trong bộ nghiệm thu dùng ngân hàng/tài khoản giả và SMTP tắt, chỉ ghi vào `JobPortalV2SqlTest`. Kết quả này xác nhận hoạt động local, chưa xác nhận SMTP, cổng thanh toán bên ngoài hoặc môi trường production.

## Chạy và dừng

Tại thư mục `BAOCAO`:

```powershell
# Database và cấu hình đã được tạo trên máy này.
.\start-dev.ps1
.\stop-dev.ps1
```

| Vai trò | Email demo |
| --- | --- |
| Ứng viên | `user@demo.local` |
| Nhà tuyển dụng | `hr@demo.local` |
| Admin | `admin@demo.local` |

Mật khẩu demo khi tạo database mới là `LocalDemo123!`. Tham số `-DemoPassword` chỉ áp dụng khi khởi tạo dữ liệu, không đổi mật khẩu tài khoản đã có.

Trên máy mới có SQL Server local, tạo database/cấu hình trước:

```powershell
.\scripts\setup-sqlserver.ps1
.\start-dev.ps1
```

Setup dùng Windows Authentication và cần quyền tạo database/login. Các tên database được phép là `JobPortalV2` và `JobPortalV2SqlTest`. Cấu hình `.dev/sqlserver/config.json` chứa mật khẩu được bảo vệ theo tài khoản Windows đã tạo; thư mục `.dev/` nằm trong `.gitignore`. Setup từ chối đổi thông tin cấu hình hiện có khi server/database/login/JDBC endpoint không khớp.

Chạy lại nghiệm thu với database riêng:

```powershell
.\scripts\setup-sqlserver.ps1 -Database JobPortalV2SqlTest
.\scripts\test-sqlserver.ps1
```

Script test khởi động backend tại cổng 8082, chạy kiểm thử rồi dừng backend đó. Dữ liệu kiểm thử không bị reset khi chạy lại. Muốn quay lại H2 local, dừng phiên đang chạy rồi dùng `start-dev.ps1 -Database h2`.

## Tệp và log

- Bootstrap: `backend/sqlserver/schema.sql`; nâng cấp: `backend/sqlserver/migrations/V001__job_moderation.sql`, `V002__email_template_body.sql`.
- Setup/runtime/test: `scripts/setup-sqlserver.ps1`, `sqlserver-runtime.ps1`, `test-sqlserver.ps1`, `sqlserver-check.mjs`.
- Kiểm thử mới: `MoneyAndNotificationIntegrationTest.java`, `DatabaseTimeIntegrationTest.java`, `SqlServerTimeJsonTest.java`.
- Log backend build/test và SQL API: `.dev/sqlserver/backend-tests.log`, `smoke.log`, `api-check.log`.
- Snapshot bảo toàn dữ liệu/migration: `.dev/sqlserver/legacy-before.txt`, `legacy-after.txt`, `h2-before.txt`, `migration-before.txt`, `migration-after.txt`.
- Ảnh trang chủ: `.dev/sqlserver/home-sqlserver.png`.

`Timkiemvieclam.sql` vẫn là script reset của hệ thống cũ. Hướng dẫn tạo/nâng cấp V2 dùng script setup hoặc schema/migration V2, không dùng script reset cũ.
