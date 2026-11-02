# TRUCHA — Website tìm kiếm việc làm (SQL Server 13 bảng)

Bản chạy hiện tại trong `BAOCAO` dùng database **`WebsiteTimViecLam`**, giữ nguyên 13 bảng nghiệp vụ đã chốt trong `Timkiemvieclam.sql`. Backend Java 17+ / Spring Boot / JDBC; frontend React / Vite. Yêu cầu nghiệp vụ nằm ở `../trang việc làm.md`; tiến độ hiện tại nằm trong [TIEN_DO_HOAN_THIEN_JOBPORTAL.md](TIEN_DO_HOAN_THIEN_JOBPORTAL.md).

Giao diện hiện tại được dựng lại bằng React/CSS theo các HTML tham khảo Forest Green: trang chủ có hero/tìm kiếm ba ô, ngành nghề, việc làm và doanh nghiệp; dashboard có banner và thống kê thật; NTD có bảng ứng viên theo trạng thái. Trang tìm kiếm, chi tiết, công ty, CV và form đăng tuyển dùng cùng bộ màu/kiểu chữ. Các tệp HTML Stitch giữ vai trò tài liệu tham khảo, không được import vào ứng dụng hoặc quy trình build. Mã giao diện chính: `frontend/src/ForestHome.jsx`, `forest-theme.css` và `LegacyDashboard.jsx`.

Trang `/companies/:id` dùng bố cục hồ sơ công ty theo mẫu người dùng chọn: ảnh bìa văn phòng minh họa, thẻ nhận diện nổi, năm ô thông tin, bốn tab và hai cột nội dung/bản đồ. `CompanyProfile.jsx` và `company-profile.css` dùng API công ty hiện có; địa chỉ trên Google Maps và số việc đều theo dữ liệu thực. Nút lưu công ty lưu trên trình duyệt này, chia sẻ sao chép liên kết. Ảnh bìa nằm trong `frontend/public/images/company-cover.jpg`, độc lập với thư mục tham khảo.

Trang chi tiết việc làm dùng `JobDetailPage.jsx` / `job-detail.css`, bám HTML mẫu 01: khối lương/hạn nộp, menu mục nội dung, các thẻ tổng quan/yêu cầu/quyền lợi/doanh nghiệp/địa điểm, kỹ năng dạng thẻ, sidebar và thanh ứng tuyển khi cuộn. Ngày hiển thị `dd/mm/yyyy`; dữ liệu lấy từ API hiện có. Modal ứng tuyển có trạng thái tải/gửi, giữ nội dung khi lỗi, báo hồ sơ trùng và chống gửi lặp. Đăng nhập từ tin sẽ quay lại tin; các lần đăng nhập thông thường vẫn vào dashboard. Kiểm tra riêng bằng `npm run test:job-detail:ui`, mọi thao tác ghi trong script được mô phỏng.

Trang **Hồ sơ & CV** (`/dashboard?tab=resumes`) bám bố cục mẫu Stitch 06: thẻ chọn hồ sơ, chỉnh tên/trạng thái và vùng kéo thả bên trái, bản xem trước bên phải. PDF được vẽ trực tiếp, có chuyển trang và co theo màn hình; Word có nút tải xuống. Trình xem PDF.js được tải khi cần, worker/font/decoder đóng gói tại local. Sau khi tạo hồ sơ, tải CV qua API đang có; giới hạn PDF/DOC/DOCX 5 MB và quyền đọc file giữ nguyên. Mã chính: `ResumeWorkspace.jsx`, `ResumeFilePreview.jsx`, `ResumePdfViewer.jsx`, `resume-workspace.css`. Chạy kiểm tra riêng bằng `npm run test:resumes:ui` (15 tình huống, mọi ghi nghiệp vụ đều mô phỏng). File mẫu không còn tồn tại sẽ hiện lỗi và cho tải lại; cần upload file thật để xem trước.

Hai trang **Đã ứng tuyển** (`/dashboard?tab=applications`) và **Việc đã lưu** (`/dashboard?tab=saved`) dùng `CandidatePages.jsx` / `candidate-pages.css`, tham khảo nhịp bố cục HTML 05 và thẻ việc làm HTML 07. Đơn ứng tuyển có thống kê, lọc trạng thái, tìm kiếm không dấu, sắp xếp/phân trang và khung chi tiết gồm ngày nộp, trạng thái hiện tại, hồ sơ, ghi chú, lương/hạn nộp của tin và hướng dẫn chuẩn bị theo từng trạng thái. Việc đã lưu có ngày lưu, tóm tắt công việc, lương/địa điểm/loại hình/hạn nộp, lọc/sắp xếp, giữ tin hết hạn/đã đóng và bỏ lưu có xử lý lỗi. Chạy `npm run test:candidate-pages:ui` để kiểm tra 16 tình huống; thao tác ghi được mô phỏng.

API đọc thêm các cột hiện có: `GET /api/candidate/applications` trả `company_id/location/district/work_type/salary_min/salary_max/expires_at/job_availability`; `GET /api/candidate/bookmarks?includeUnavailable=true` trả toàn bộ mục lưu của chính ứng viên kèm `saved_at/availability`. `OPEN/CLOSED/EXPIRED/UNAVAILABLE` được xác định từ trạng thái tin, hạn nộp và tài khoản chủ tin. Không truyền tùy chọn thì danh sách lưu vẫn chỉ trả tin còn tuyển như trước. Tin không còn hiển thị không có nút dẫn vào trang việc làm công khai; hồ sơ/đơn lịch sử vẫn xem được theo quyền. Không đổi schema hoặc tự đổi trạng thái đơn khi tin hết hạn.

Trang **Thông báo** (`/dashboard?tab=notifications`) dùng `NotificationCenter.jsx` / `notification-center.css`, bám form ảnh Dashboard ứng viên mẫu 05: dải xanh, bốn ô thống kê, hộp thư trong thẻ trắng bên trái và các khối tình trạng/đi nhanh/hướng dẫn bên phải. Bộ ảnh hiện có chưa có mẫu riêng cho Thông báo. Hộp thư có lọc đã đọc/chưa đọc và loại, tìm kiếm không dấu, sắp xếp/phân trang, nhóm theo ngày, thời gian gửi và liên kết theo vai trò. Đánh dấu từng mục hoặc tất cả dùng API hiện có; số đếm trên chuông được cập nhật sau khi thành công. Nếu thao tác hàng loạt lỗi giữa chừng, các mục đã xác nhận được giữ là đã đọc, các mục còn lại có thể thử lại/làm mới. Chạy `npm run test:notifications:ui` để kiểm tra 16 tình huống, mọi PATCH trong script được mô phỏng.

Trang **Tài khoản** (`/dashboard?tab=account`) dùng `AccountWorkspace.jsx` / `account-workspace.css`, bám form đánh số và thẻ xem trước của mẫu 06, dải xanh và thẻ của mẫu 05. Có họ tên, email đăng nhập chỉ đọc, số điện thoại tùy chọn; ứng viên có thêm ngày sinh, giới tính và địa chỉ theo schema 13 bảng. Có xem trước khi nhập, chỉ báo chưa lưu và hủy thay đổi. Lưu thông tin đồng bộ họ tên với header/sidebar. Đổi mật khẩu có hiện/ẩn, kiểm tra xác nhận và giới hạn ký tự/UTF-8 theo backend, giữ nội dung khi lỗi, xóa trường mật khẩu sau khi thành công và chống gửi lặp. Cả ba vai trò dùng dữ liệu của chính mình; kiểm tra riêng bằng `npm run test:account:ui` (17 tình huống, mọi thay đổi hồ sơ/mật khẩu trong script được mô phỏng).

`GET /api/auth/profile` đọc `id/email/fullName/phone/role` của tài khoản đang đăng nhập để điền dữ liệu liên hệ; không nhận ID người dùng để chọn hồ sơ khác và không trả mật khẩu. Lưu vẫn dùng PATCH `/api/auth/profile`, đổi mật khẩu dùng POST `/api/auth/password`; schema 13 bảng giữ nguyên.

Lượt rà soát giao diện đã đồng bộ các phần còn lệch: đăng nhập/đăng ký có bố cục form rõ hơn, lựa chọn vai trò, hiện/ẩn và xác nhận mật khẩu; form đăng tin có 3 bước và xem trước theo mẫu 04; bảng ứng viên có thống kê thật theo mẫu 08; Admin có danh sách gọn, tìm kiếm và bộ lọc theo nhịp thẻ mẫu 05/07. Hộp thoại chung hỗ trợ Escape, giữ focus, khóa nền khi mở và khóa điều khiển khi gửi. Tin quá hạn hiển thị Hết hạn theo ngày, không sửa trạng thái/hạn trong database. Dashboard được tải khi vào khu quản lý, tách khỏi JavaScript ban đầu của trang công khai. Xem [biên bản rà soát giao diện](NGHIEM_THU_GIAO_DIEN_TRUCHA.md).

## Chạy local

Nguồn ảnh và địa chỉ các doanh nghiệp có thật: [COMPANY_MEDIA_AND_ADDRESSES.md](COMPANY_MEDIA_AND_ADDRESSES.md).

Từ thư mục `BAOCAO`, khi máy đã có database và cấu hình kết nối:

```powershell
.\start-dev.ps1
# Truy cập http://localhost:5174
.\stop-dev.ps1
```

`start-dev.ps1` mặc định chạy SQL Server với profile **`sqlserver,legacy13`**, backend 8081 và frontend 5174. Script kiểm tra database, các bảng và API việc làm trước khi báo sẵn sàng. Upload được lưu trong `backend/wwwroot/uploads/cv/`, được tải qua API kiểm tra quyền; thư mục này không được phục vụ công khai.

Nếu dữ liệu mẫu đã hết hạn và cần một tin riêng cho nghiệm thu, dùng script UAT có kiểm soát. Script chỉ tạo tin khi có cờ `-Apply`, dùng tài khoản nhà tuyển dụng qua API và không sửa/xóa tin cũ:

```powershell
.\scripts\seed-legacy13-uat.ps1       # xem kế hoạch, không ghi dữ liệu
.\scripts\seed-legacy13-uat.ps1 -Apply
```

Sau khi tạo, đặt `LEGACY13_JOB_ID` bằng ID script in ra rồi chạy lại `npm run test:job-detail:ui`. Không dùng script này cho production; hãy tạo một bộ dữ liệu UAT riêng khi triển khai thật.

Để cấu hình kết nối trên máy đã có schema 13 bảng:

```powershell
.\scripts\setup-sqlserver.ps1
```

Setup mặc định chọn `WebsiteTimViecLam`, chỉ cấu hình login/quyền đọc ghi và bảo vệ mật khẩu bằng Windows DPAPI. Không tạo/reset database thật hoặc áp dụng migration V2. Khi cần bật địa chỉ chi tiết theo từng tin, chạy migration cộng thêm `TinTuyenDung.DiaChiChiTiet` (nullable `NVARCHAR(190)`) bằng `scripts/migrate-legacy13-job-address.ps1`; migration idempotent và vẫn giữ 13 bảng. Script cần Windows Authentication với quyền cấu hình login; cấu hình đã lưu không bị ghi đè nếu thông tin kết nối khác. `Timkiemvieclam.sql` chứa lệnh reset database; không chạy toàn bộ file này để khởi động hoặc cập nhật ứng dụng.

Yêu cầu runtime: Java 17+, Node.js phù hợp với Vite và SQL Server có SQL Authentication. Nếu chạy backend thủ công, đặt `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, bật cả hai profile `sqlserver,legacy13`, tắt khởi tạo schema.

## Tài khoản dữ liệu mẫu hiện có

| Vai trò | Email | Mật khẩu mẫu |
| --- | --- | --- |
| Ứng viên | `an@gmail.com` | `123456` |
| Nhà tuyển dụng | `nam@trucha.local` | `123456` |
| Admin | `admin@gmail.com` | `123456` |

Thông tin trên áp dụng dữ liệu mẫu gốc hiện có; nếu đã đổi mật khẩu, dùng mật khẩu mới. Backend hỗ trợ đăng nhập dữ liệu mẫu cũ, đăng ký/đổi mật khẩu luôn lưu BCrypt. Phiên ở bộ nhớ máy chủ và cookie HttpOnly; khởi động lại backend yêu cầu đăng nhập lại. Khóa tài khoản thu hồi phiên đang có.

Trang `/login` có nút **Đăng nhập nhanh demo**: mở lựa chọn Ứng viên / Nhà tuyển dụng / Admin và gọi API đăng nhập bằng tài khoản mẫu tương ứng. Nút xuất hiện khi chạy Vite dev với schema 13 bảng; để đưa vào bản build dành cho demo, đặt `VITE_DEMO_LOGIN=true` trước khi build. Đăng nhập thường vẫn dùng được nếu mật khẩu mẫu đã thay đổi.

## Các luồng đã đồng bộ

- Đăng ký ứng viên/nhà tuyển dụng trong giao dịch, đăng nhập, đăng xuất, đổi mật khẩu và sửa họ tên.
- Tìm việc theo từ khóa, công ty, ngành nghề, tỉnh/thành, quận/huyện, loại hình, cấp bậc, lương và kỹ năng; phân trang và xem công ty.
- Chỉ công khai tin đang tuyển, còn hạn và chủ tin đang hoạt động. Dữ liệu mẫu cũ đã hết hạn; tin UAT có tiêu đề `Demo UAT - Kiem thu quy trinh tuyen dung` được tạo riêng cho nghiệm thu và không thay đổi các tin cũ.
- Tạo/sửa hồ sơ có tên, trạng thái công khai/ẩn; upload CV PDF/DOC/DOCX tối đa 5 MB, kiểm tra chữ ký file. Hồ sơ đã ứng tuyển không thể xóa.
- Lưu/bỏ lưu việc, ứng tuyển theo cặp duy nhất `(MaHoSo, MaTin)` đúng schema. Một ứng viên có thể dùng các hồ sơ khác nhau nộp cùng một tin.
- NTD quản lý công ty, đăng/sửa/đóng/mở tin và gán kỹ năng; chỉ quản lý tin của mình. Chỉ NTD sở hữu tin đã nhận đơn và chủ hồ sơ được xem/tải CV.
- Pipeline: `Cho duyet` → `Da xem` → `Phong van` → `Trung tuyen`; có nhánh `Tu choi` từ Đã xem/Phỏng vấn. Ghi chú lưu tại `UngTuyen.GhiChu`, không có cột lịch phỏng vấn riêng.
- Thông báo ứng tuyển mới và đổi trạng thái; đọc/đếm thông báo theo chủ sở hữu.
- Admin quản lý người dùng, đóng/xóa tin, CRUD ngành nghề/địa điểm/kỹ năng. Tin có đơn ứng tuyển không bị xóa để giữ lịch sử; danh mục đang được dùng không thể xóa.

Schema gốc có 13 bảng nghiệp vụ. Tính năng mua gói dùng thêm hai bảng `GoiDichVuDonHang` và `GoiDichVuDangKy`; chạy `sqlcmd -S localhost -E -C -d WebsiteTimViecLam -i scripts/enable-legacy-billing.sql -b` sau khi tạo schema gốc. Gói hiện có trên trang legacy là Nổi Bật 1.500.000 đ/30 ngày và VIP 3.200.000 đ/60 ngày. Trang gói hỗ trợ chuyển khoản Vietcombank và quét VietQR bằng MoMo; cả hai đều là chuyển khoản thủ công, chỉ admin xác nhận sau khi đối chiếu sao kê. Tài khoản nhận tiền trong mã nguồn là tài khoản được cung cấp cho dự án; có thể thay bằng các biến môi trường `BANK_NAME`, `BANK_ACCOUNT`, `BANK_OWNER`. Visa chưa kết nối cổng thanh toán thẻ nên không thu thông tin thẻ. GPKD, CMS, báo cáo vi phạm, snapshot và nội dung CV trực tuyến vẫn không nằm trong schema gốc. Stitch Design chỉ là tài liệu tham khảo giao diện, không thuộc kiến trúc ứng dụng hoặc quy trình build.

## Kiểm thử

```powershell
cd backend
.\mvnw.cmd -o test
cd ..
.\scripts\test-database13.ps1
node scripts/check-api13.mjs
cd frontend
npm test
npm run build
npm run test:legacy13:ui
npm run test:resumes:ui
npm run test:candidate-pages:ui
npm run test:notifications:ui
npm run test:account:ui
npm run test:auth-audit
npm run test:ui-audit
```

- Backend: 114 ca H2 trong bộ nhớ đạt, gồm 19 ca nghiệp vụ schema 13 bảng, 15 nhóm contract/lỗi và 80 ca V2 lịch sử.
- `test-database13.ps1`: 32 ca đạt trên database độc lập **`WebsiteTimViecLamSqlTest`**, đúng 13 bảng, dữ liệu fixture rollback. Script không dùng database thật để kiểm thử ghi và từ chối database test có dữ liệu sẵn. Cần quyền tạo database test qua Windows Authentication.
- `check-api13.mjs`: 52 yêu cầu đọc/đăng nhập/đăng xuất đạt trên database thật; phiên thay đổi trong bộ nhớ.
- Frontend: 22 ca helper API/logout đạt, production build đạt; Chrome kiểm tra 19 màn hình ba vai trò, form đăng tin và desktop/mobile. Dùng `CHROME_PATH` nếu Chrome nằm ở vị trí khác.
- `scripts/snapshot-database13.ps1`: chụp chỉ đọc số dòng/SHA256 của từng bảng, không xuất dữ liệu người dùng. Snapshot trước/sau đồng bộ và kiểm thử giống nhau; file H2 gốc giữ nguyên hash.

Ảnh ở `frontend/test-artifacts/legacy13/`; log backend ở `.dev/step03-all-tests.log`, log SQL Server ở `.dev/sqlserver/legacy13-sql-tests.log`. Các file CV mẫu trong SQL có thể chỉ có tên mà thiếu file vật lý; khi đó API báo 404, có thể tải file mới qua giao diện để demo.

## Tài liệu lịch sử

[LICH_SU_JOBPORTAL_V2.md](LICH_SU_JOBPORTAL_V2.md), `SQLSERVER_V2.md`, báo cáo BA và báo cáo SRS/OOAD V2 ghi nhận bản 17 bảng trước đây. Không dùng schema/migration hoặc kế hoạch đó để thay schema 13 bảng hiện tại. Mã nguồn/test V2 được giữ riêng theo profile, không hoạt động khi bật `legacy13`; `-Database h2` chỉ dành cho bản V2 lịch sử.

Micro-Task 0.3, mô hình miền OOAD 1.1, hồ sơ cá nhân 1.2–1.4, danh mục/địa điểm/kỹ năng 2.1–2.3, hồ sơ công ty 3.1–3.3, luồng việc làm 4.1–4.5, hồ sơ/ứng tuyển 5.1–5.5, thông báo 6.1–6.2 và Admin/tài liệu 7.1–7.3 đã triển khai và kiểm thử; contract JSON hiện có bốn trường `success`, `message`, `data`, `errorCode`. Xem [tài liệu phản hồi/lỗi](API_PHAN_HOI_VA_XU_LY_LOI.md), [mô hình OOAD 13 bảng](OOAD_LEGACY13.md) và [báo cáo/kịch bản bảo vệ](OOAD_LEGACY13_BAO_CAO.md). Frontend tự đọc `data`; tải CV vẫn trả file. Việc tiếp theo là nghiệm thu cuối và chuẩn bị triển khai thật.

Checklist production và quy trình backup nằm trong [PRODUCTION_READINESS.md](PRODUCTION_READINESS.md). Script backup kiểm tra cấu trúc trước khi chạy `BACKUP DATABASE`; không có thao tác restore tự động.
