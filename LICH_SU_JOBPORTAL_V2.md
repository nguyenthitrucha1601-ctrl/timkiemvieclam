> **Tài liệu lịch sử của bản JobPortal V2 17 bảng.** Phạm vi hiện tại đã chuyển sang `WebsiteTimViecLam` 13 bảng; xem [README](README.md) và [tiến độ hiện tại](TIEN_DO_HOAN_THIEN_JOBPORTAL.md). Không áp dụng schema/migration hoặc kế hoạch V2 nguyên trạng lên database 13 bảng.

# JobPortal V2

Bản web mới cho dự án tuyển dụng. Yêu cầu nghiệp vụ lấy từ [`trang việc làm.md`](../trang%20vi%E1%BB%87c%20l%C3%A0m.md); tài liệu [`THIET_KE_GIAO_DIEN_UIUX.md`](../THIET_KE_GIAO_DIEN_UIUX.md) định hướng màu sắc, chữ và trải nghiệm. Tài liệu `AITaskHub_Architecture.md` thuộc dự án khác nên không được áp dụng.

Tiến độ hoàn thiện và kết quả kiểm thử Đợt 1 nằm trong [TIEN_DO_HOAN_THIEN_JOBPORTAL.md](TIEN_DO_HOAN_THIEN_JOBPORTAL.md). Các lỗi kiểm duyệt tin, validation đăng ký, lưu lịch phỏng vấn, timeout và đăng xuất đã được sửa; khóa NTD tạm ẩn tin và ngừng nhận đơn, mở khóa khôi phục các tin còn đủ điều kiện.

Backend mới dùng Java 17+, Spring Boot và JDBC. Frontend mới dùng React, Vite, React Router và CSS riêng. Hệ thống lưu mật khẩu bằng BCrypt, phiên đăng nhập trong cookie HttpOnly; API kiểm tra vai trò và quyền sở hữu dữ liệu. Script chạy local mặc định dùng SQL Server với database `JobPortalV2`, độc lập với database cũ `WebsiteTimViecLam`. H2 lưu trong `backend/data/` vẫn có thể chọn bằng `-Database h2`.

Giao diện hiện tại bám theo ảnh tham khảo của người dùng: tông xanh lá, thanh tìm kiếm ngang, bộ lọc bên trái, tin tuyển dụng dạng hàng với mức lương và nút lưu, banner hồ sơ và footer sáng. Trang chủ và trang việc làm dùng chung thành phần tìm kiếm để đồng bộ bộ lọc và dữ liệu.

## Chạy bản demo

Yêu cầu Java 17+ và Node.js 20.19+ thuộc nhánh 20, hoặc Node.js 22.12+ (phiên làm việc dùng Node.js 24). Cách nhanh trong PowerShell, từ thư mục `BAOCAO`:

```powershell
# Chạy lần đầu trên máy mới; cần quyền tạo database/login qua Windows Authentication.
.\scripts\setup-sqlserver.ps1
.\start-dev.ps1
```

Script build backend, khởi động hai tiến trình ẩn và ghi log trong `.dev/`. Truy cập **http://localhost:5174**. Mật khẩu demo mặc định khi khởi tạo database mới là `LocalDemo123!`; có thể đặt mật khẩu khác bằng `-DemoPassword`. Biến mật khẩu chỉ áp dụng lần tạo dữ liệu đầu tiên, không đổi mật khẩu các tài khoản đã tồn tại. Chạy `stop-dev.ps1` để dừng hai tiến trình do script quản lý. `setup-sqlserver.ps1` chạy lại không reset dữ liệu; mật khẩu login ứng dụng được lưu bằng Windows DPAPI trong `.dev/sqlserver/config.json`, chỉ tài khoản Windows đã tạo cấu hình giải mã được. Thư mục `.dev/` được bỏ qua bởi Git.

Để chạy H2 thủ công, mở PowerShell tại `BAOCAO`:

```powershell
cd backend
$env:DEMO_SEED = 'true'
$env:DEMO_PASSWORD = 'MatKhauDemoTuChon123!'
.\mvnw.cmd spring-boot:run
```

Mở PowerShell thứ hai:

```powershell
cd frontend
npm install
npm run dev
```

Truy cập `http://localhost:5174`. Dữ liệu demo chỉ được tạo khi database còn trống và `DEMO_SEED=true`.

| Vai trò | Email demo |
| --- | --- |
| Ứng viên | `user@demo.local` |
| Nhà tuyển dụng | `hr@demo.local` |
| Admin | `admin@demo.local` |

Ba tài khoản dùng mật khẩu bạn đặt trong `DEMO_PASSWORD`. Không dùng các tài khoản demo trong môi trường thật.

## Những luồng đã chạy được

- Tìm kiếm và lọc tin theo từ khóa, địa điểm, ngành, hình thức, kinh nghiệm và mức lương; xem chi tiết tin và công ty.
- Danh sách doanh nghiệp có tìm kiếm, phân trang và số vị trí đang mở.
- Đăng ký/đăng nhập bằng email, tạo/sửa/xóa hồ sơ trực tuyến, upload CV PDF/Word, lưu tin, ứng tuyển và theo dõi trạng thái.
- Xem CV trực tuyến theo bố cục in, in hoặc lưu PDF qua trình duyệt. Quyền xem CV và file đính kèm chỉ cấp cho chủ hồ sơ và nhà tuyển dụng đã nhận đơn của hồ sơ đó.
- Doanh nghiệp cập nhật hồ sơ, nộp GPKD, đăng/sửa/đóng tin, xem ứng viên đã nộp và CV của họ, chuyển trạng thái ứng tuyển theo quy trình.
- Admin xem thống kê, khóa tài khoản, duyệt GPKD, quản lý từ cấm, đóng tin và xử lý báo cáo vi phạm.
- Admin chặn/gỡ chặn tin bằng lý do xử lý, lưu người/thời điểm và lịch sử. NTD không tự mở lại tin bị chặn; gỡ chặn không tự mở tin do NTD đóng hoặc tin hết hạn. Hồ sơ công ty vẫn truy cập được khi NTD bị khóa nhưng không hiển thị các việc của họ.
- Chuông thông báo nội bộ cho hồ sơ ứng tuyển mới và trạng thái được cập nhật.
- Chỉnh sửa thông tin tài khoản, đổi mật khẩu và thu hồi các phiên đăng nhập khác; chuông hiển thị số thông báo chưa đọc.
- Admin cấu hình giá, thời hạn và quyền ưu tiên của gói; quản lý đơn chuyển khoản và kích hoạt sau khi đối chiếu giao dịch. Tin của công ty có gói ưu tiên còn hiệu lực xếp trước; gói hết hạn trở lại tin thường, vẫn giữ tin đang tuyển.
- Gợi ý tin có quyền ưu tiên theo kỹ năng trong hồ sơ. Cách ghép dùng từ khóa, không dùng AI/ML.
- Quản lý và xuất bản bài viết, bật/tắt banner, chỉnh sửa mẫu email cho ứng viên mới và thay đổi trạng thái.

`scripts/smoke.mjs` thử trực tiếp các luồng API chính. Khi backend demo đang chạy:

```powershell
$env:DEMO_PASSWORD = 'MatKhauDemoTuChon123!'
node scripts/smoke.mjs
```

Kiểm thử trình duyệt có thể chạy từ thư mục `frontend` với `npm run test:ui`; đặt `DEMO_PASSWORD` để thử cả màn hình admin/doanh nghiệp. Script dùng Chrome có sẵn trên máy; chỉnh `CHROME_PATH` nếu cần. Hình chụp được lưu trong `frontend/test-artifacts/`.

`backend/src/test/java/vn/jobportal/BillingIntegrationTest.java` kiểm tra đơn chờ chưa cấp ưu tiên, xác nhận không lặp, một mã giao dịch không kích hoạt hai đơn, giá/thời hạn được chốt theo đơn và gói hết hạn không ẩn tin. Chạy `mvnw.cmd test` tại `backend`.

Bộ test backend hiện có 80 ca cho billing, validation/auth, giới hạn số tiền, tiếng Việt, UTC, giữ lịch phỏng vấn, kiểm duyệt/khóa NTD và nâng cấp H2. Từ `frontend`, chạy `npm test` để kiểm tra API timeout/hủy request và đăng xuất; `npm run test:stage1:ui` chạy 6 tình huống trình duyệt với API fixture và Vite riêng, không ghi vào database đang dùng. Chrome được chọn bằng `CHROME_PATH` như UI smoke. Kiểm thử SQL Server local được thực hiện riêng theo hướng dẫn bên dưới; tích hợp dịch vụ ngoài vẫn cần nghiệm thu riêng.

`node scripts/load.mjs` gửi 100 yêu cầu đọc danh sách việc đồng thời. Lần kiểm tra local đạt 100/100 phản hồi thành công; đây là kiểm tra API trên máy phát triển, chưa phải kiểm thử tải của 100 phiên người dùng trên môi trường triển khai.

## SQL Server

Bản V2 có schema riêng gồm 17 bảng trong [`backend/sqlserver/schema.sql`](backend/sqlserver/schema.sql). Script [`setup-sqlserver.ps1`](scripts/setup-sqlserver.ps1) tạo database mới `JobPortalV2`, áp dụng schema/migration trong giao dịch và cấp login ứng dụng quyền đọc/ghi dữ liệu. Database `WebsiteTimViecLam` 13 bảng của bản cũ được giữ nguyên. `start-dev.ps1` đọc cấu hình kết nối đã bảo vệ, chạy profile `sqlserver` và lưu upload trong `backend/data/sqlserver-uploads/`. Profile này không tự sửa schema.

Nếu cấu hình thủ công, đặt `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`:

```powershell
$env:SPRING_PROFILES_ACTIVE = 'sqlserver'
$env:DATABASE_URL = 'jdbc:sqlserver://localhost:1433;databaseName=JobPortalV2;encrypt=true;trustServerCertificate=true'
$env:DATABASE_USER = 'your_user'
$env:DATABASE_PASSWORD = 'your_password'
cd backend
.\mvnw.cmd spring-boot:run
```

Kiểm thử SQL Server dùng database và thư mục upload riêng; thao tác thanh toán trong bộ kiểm thử dùng thông tin ngân hàng mô phỏng và SMTP tắt:

```powershell
.\scripts\setup-sqlserver.ps1 -Database JobPortalV2SqlTest
.\scripts\test-sqlserver.ps1
```

Script build/test backend, khởi động API riêng tại cổng 8082, chạy smoke và các ca nghiệm thu SQL Server, rồi dừng API kiểm thử. Dữ liệu kiểm thử giữ trong `JobPortalV2SqlTest`; dữ liệu chạy web nằm ở `JobPortalV2`. Kết quả ghi trong `.dev/sqlserver/`.

Ngày 12/10/2026: 80 kiểm thử backend đạt, smoke API đạt, 7 nhóm nghiệm thu trên SQL Server `16.0.1000.6` đạt với 125 yêu cầu và 349 kiểm tra. Chrome xác nhận trang chủ hiển thị đủ 6 tin demo từ SQL Server. Chi tiết trong [SQLSERVER_V2.md](SQLSERVER_V2.md).

SQL Server lưu thời điểm tạo, kiểm duyệt, phiên đăng nhập và thời hạn gói theo UTC; API xuất thời điểm UTC có hậu tố `Z`. Ngày hết hạn tin và lịch phỏng vấn dùng ngày/giờ Việt Nam; `interview_at` xuất dạng giờ địa phương không có hậu tố `Z`. H2 cũ giữ cách lưu thời gian hiện có, vì vậy việc chuyển dữ liệu cũ sang SQL Server cần quy tắc chuyển đổi thời gian rõ ràng.

Khi nâng cấp database **JobPortal V2** đã tồn tại, chạy [V001 SQL Server](backend/sqlserver/migrations/V001__job_moderation.sql) và [V002 SQL Server](backend/sqlserver/migrations/V002__email_template_body.sql) trong SSMS/sqlcmd, hoặc dùng script setup với cấu hình local đã lưu. V002 cho phép mẫu email chứa đến 6.000 ký tự như API bằng cột `NVARCHAR(MAX)`. H2 tự áp dụng V001 cộng thêm khi khởi động qua `schema.sql`; bản script riêng ở [migration V001 H2](backend/src/main/resources/migrations/h2/V001__job_moderation.sql). Nâng cấp giữ nguyên OPEN/CLOSED và dữ liệu liên quan. Với tin CLOSED cũ, schema cũ không biết ai đóng; admin cần chặn lại những tin xác định từng bị kiểm duyệt.

## Dịch vụ ngoài

Người dùng chưa có tài khoản sandbox/khóa cho MoMo, VNPay, Google/Facebook OAuth, nhà cung cấp OTP hoặc SMTP. MoMo/VNPay và đăng nhập Google/Facebook/OTP chưa được tích hợp. Trang dịch vụ hiển thị rõ trạng thái hiện tại và không tạo giao dịch giả.

Chuyển khoản ngân hàng được mở sau khi cấu hình `BANK_NAME`, `BANK_ACCOUNT`, `BANK_OWNER`, và tùy chọn `BANK_QR_URL` là URL HTTPS của QR do ngân hàng cung cấp. Admin nhập mã giao dịch đã nhận và xác nhận sau khi đối chiếu; hệ thống tự tạo quyền sử dụng gói trong cùng giao dịch database. Đây là luồng đối chiếu thủ công, chưa có webhook tự động từ ngân hàng.

Email tùy chọn đã có điểm nối SMTP: đặt `SMTP_ENABLED=true`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_AUTH=true`, `SMTP_STARTTLS=true` sau khi có dịch vụ. `start-dev.ps1` chạy demo với SMTP tắt; dùng cách chạy thủ công để kiểm tra SMTP khi đã cấu hình. Thông báo trong ứng dụng hoạt động độc lập.

Đặt `COOKIE_SECURE=true` và `FRONTEND_ORIGIN` đúng tên miền khi chạy qua HTTPS. CV và GPKD được lưu ở `backend/data/uploads` mặc định, không nằm trong thư mục frontend công khai.
