> **Tài liệu lịch sử của bản JobPortal V2 17 bảng.** Phạm vi hiện tại đã chuyển sang `WebsiteTimViecLam` 13 bảng; xem [README](README.md) và [tiến độ hiện tại](TIEN_DO_HOAN_THIEN_JOBPORTAL.md). Không áp dụng schema/migration hoặc kế hoạch V2 nguyên trạng lên database 13 bảng.

# HƯỚNG DẪN ĐẶC TẢ & PROMPT TIẾP TỤC PHÁT TRIỂN JOBPORTAL V2

> Tài liệu chuẩn hóa phục vụ phát triển, bàn giao và làm báo cáo đồ án môn học **Phương pháp phát triển phần mềm hướng đối tượng**.  
> **Tài liệu tham chiếu chuẩn OOAD & SRS**: [CHOT_PHAM_VI_THIET_KE_OOAD_VA_DONG_BO_JOBPORTAL_V2.md](CHOT_PHAM_VI_THIET_KE_OOAD_VA_DONG_BO_JOBPORTAL_V2.md) (Chốt phạm vi, SRS, Sơ đồ Use Case, Class, Sequence, ERD 17 bảng và kịch bản bảo vệ).

---

## 1. CẤU TRÚC FILE VÀ KIẾN TRÚC HỆ THỐNG

### 1.1. Kiến trúc tổng thể hệ thống (3-Tier Architecture)

```mermaid
flowchart TD
    subgraph Client["Tầng Giao diện (Presentation Tier)"]
        UI["React 19 + Vite 8 + React Router 7"]
        Guest["Khách vãng lai"] --> UI
        Cand["Ứng viên"] --> UI
        Emp["Nhà tuyển dụng"] --> UI
        Adm["Quản trị viên (Admin)"] --> UI
    end

    subgraph Server["Tầng Ứng dụng & Nghiệp vụ (Application Tier)"]
        API["Spring Boot 4.1.1 (Java 17/21)"]
        AuthServ["Xác thực (BCrypt, Cookie HttpOnly, 72B UTF-8)"]
        JobServ["Quản lý Tin & Bộ lọc tìm kiếm"]
        AppServ["Pipeline Ứng tuyển & Lưu trữ CV"]
        BillServ["Quản lý Gói VIP & Thanh toán"]
        ModServ["Kiểm duyệt Tin & Khóa tài khoản"]
        FileServ["Quản lý File an toàn (CV, GPKD)"]
        MailServ["Sự kiện Email (SMTP Template)"]
        
        UI -->|"RESTful API (/api/*), JSON"| API
        API --- AuthServ
        API --- JobServ
        API --- AppServ
        API --- BillServ
        API --- ModServ
        API --- FileServ
        API --- MailServ
    end

    subgraph Data["Tầng Dữ liệu (Data Tier)"]
        SQL["SQL Server 2022 (17 bảng chuẩn hóa)"]
        H2["H2 Database (In-Memory cho Unit Test)"]
        Storage["Thư mục lưu trữ tệp tin riêng (data/uploads)"]
        
        API -->|"Spring JDBC Template"| SQL
        API -.->|"Profile dev/test"| H2
        FileServ --> Storage
    end
```

### 1.2. Bản đồ cây thư mục dự án

```text
BAOCAO/
├── frontend/                                # Ứng dụng giao diện người dùng (React SPA)
│   ├── src/
│   │   ├── App.jsx                          # Điều hướng chính (12 routes), bảo vệ phiên làm việc
│   │   ├── Dashboards.jsx                   # Bảng điều khiển phân vai trò (Ứng viên, NTD, Admin)
│   │   ├── JobModerationPanel.jsx           # Giao diện kiểm duyệt tin dành riêng cho Admin
│   │   ├── api.js                           # Thư viện gọi HTTP API (Fetch + Timeout 15s + AbortSignal)
│   │   ├── sessionLogout.js                 # Xử lý an toàn khi đăng xuất và kiểm tra phiên
│   │   ├── styles.css                       # Hệ thống CSS giao diện chính
│   │   ├── extra.css                        # CSS bổ sung cho modal kiểm duyệt, badge, form validation
│   │   └── reference-theme.css              # Bảng màu chủ đạo (theme xanh lá hiện đại)
│   ├── tests/                               # Kiểm thử frontend (API timeout, session logout)
│   ├── scripts/                             # Script kiểm thử UI tự động (Playwright/Puppeteer)
│   ├── package.json                         # Khai báo thư viện: React 19, Lucide-react, Vite 8
│   └── vite.config.js                       # Cấu hình proxy chuyển tiếp /api -> localhost:8081
│
├── backend/                                 # Máy chủ API nghiệp vụ (Spring Boot)
│   ├── src/main/java/vn/jobportal/
│   │   ├── JobPortalApplication.java        # Điểm khởi chạy ứng dụng Spring Boot
│   │   ├── AuthController.java              # Đăng ký, đăng nhập, đổi mật khẩu, thông tin cá nhân
│   │   ├── PublicController.java            # Tra cứu việc làm, công ty, bộ lọc, xem chi tiết
│   │   ├── CandidateController.java         # Quản lý CV, nộp đơn ứng tuyển, lưu việc, gợi ý việc
│   │   ├── EmployerController.java          # Hồ sơ công ty, đăng/sửa/đóng tin, duyệt đơn, hẹn phỏng vấn
│   │   ├── AdminController.java             # Quản lý người dùng, duyệt GPKD, kiểm duyệt tin, từ cấm
│   │   ├── BillingController.java           # Bảng giá, đơn mua gói, kích hoạt VIP
│   │   ├── FileController.java              # Tải lên và tải xuống an toàn CV, Giấy phép kinh doanh
│   │   ├── NotificationController.java      # Chuông thông báo, đếm tin chưa đọc
│   │   ├── ReportController.java            # Tiếp nhận và xử lý báo cáo vi phạm tin tuyển dụng
│   │   ├── ContentController.java           # Quản lý tin tức bài viết, banner quảng cáo, mẫu email
│   │   ├── JobVisibility.java               # Quy tắc hiển thị tin thống nhất (OPEN, ALLOWED, ACTIVE)
│   │   ├── ResumeAccessService.java         # Bảo mật quyền xem CV (chỉ chủ sở hữu & NTD nhận đơn)
│   │   └── DemoSeed.java                    # Nạp dữ liệu mẫu ban đầu cho môi trường kiểm thử
│   ├── src/main/resources/
│   │   ├── schema.sql                       # Cấu trúc CSDL dùng cho H2 local
│   │   ├── application.properties           # Cấu hình mặc định hệ thống
│   │   └── application-sqlserver.properties # Cấu hình kết nối SQL Server (port 1433, db JobPortalV2)
│   ├── sqlserver/
│   │   ├── schema.sql                       # Schema 17 bảng chuẩn SQL Server
│   │   └── migrations/                      # Thư mục chứa các script cập nhật cơ sở dữ liệu
│   │       └── V001__job_moderation.sql     # Script bổ sung trường kiểm duyệt và bảng lịch sử
│   ├── src/test/java/vn/jobportal/          # Bộ kiểm thử tích hợp (80 test cases tự động)
│   └── pom.xml                              # Khai báo Maven dependencies (Spring Boot 4.1.1, MSSQL JDBC)
│
├── scripts/                                 # Bộ công cụ tự động hóa & kiểm thử vận hành
│   ├── setup-sqlserver.ps1                  # Tự động tạo DB JobPortalV2 và khởi chạy schema
│   ├── smoke.mjs                            # Kiểm thử luồng nghiệp vụ API khép kín
│   ├── load.mjs                             # Kiểm thử tải đồng thời
│   ├── start-dev.ps1                        # Script 1-click khởi động cả Backend và Frontend
│   └── stop-dev.ps1                         # Dừng các tiến trình đang chạy
│
└── BAOCAO/                                  # Toàn bộ tài liệu báo cáo & kiểm thử
    ├── README.md                            # Hướng dẫn tổng quan cách cài đặt và chạy ứng dụng
    ├── BA_DANH_GIA_HIEN_TRANG_VA_KE_HOACH_JOBPORTAL.md # Báo cáo phân tích nghiệp vụ toàn diện
    ├── TIEN_DO_HOAN_THIEN_JOBPORTAL.md      # Nhật ký tiến độ hoàn thành các hạng mục
    ├── SQLSERVER_V2.md                      # Báo cáo nghiệm thu kết nối và vận hành SQL Server
    ├── KIEM_TRA_SQL.md                      # Báo cáo kiểm tra cấu trúc dữ liệu và bảng
    └── PROMPT_TIEP_TUC_PHAT_TRIEN_JOBPORTAL.md # Tài liệu này
```

---

## 2. CÁC ACTOR CHÍNH VÀ MA TRẬN PHÂN QUYỀN

### 2.1. Định nghĩa 4 Actor trong hệ thống

1. **Khách vãng lai (Guest / Anonymous)**:
   - Người dùng chưa đăng nhập vào hệ thống.
   - Thao tác: Xem trang chủ, tìm kiếm tin tuyển dụng, xem chi tiết việc làm, tra cứu danh bạ doanh nghiệp, xem bảng giá gói tuyển dụng, đọc bài viết hướng dẫn nghề nghiệp.
   - Đăng ký tài khoản mới (vai trò Ứng viên hoặc Nhà tuyển dụng).

2. **Ứng viên (Candidate)**:
   - Người tìm việc có tài khoản hợp lệ.
   - Thao tác:
     - Tạo, chỉnh sửa thông tin CV trực tuyến (Học vấn, Kinh nghiệm, Kỹ năng, Mục tiêu nghề nghiệp).
     - Tải lên tệp CV sẵn có định dạng PDF/DOC/DOCX (giới hạn 5MB, kiểm tra mã tệp an toàn).
     - Tìm kiếm việc làm với bộ lọc nâng cao (mức lương, vị trí, cấp bậc, ngành nghề).
     - Lưu các tin tuyển dụng yêu thích (Bookmarks).
     - Nộp hồ sơ ứng tuyển vào vị trí phù hợp (chống nộp lặp cùng 1 tin).
     - Theo dõi tiến trình ứng tuyển: xem trạng thái đơn, thời gian/địa điểm phỏng vấn do NTD gửi.
     - Nhận thông báo trên hệ thống và email cập nhật.

3. **Nhà tuyển dụng (Employer)**:
   - Đại diện doanh nghiệp đăng tin và tìm kiếm nhân sự.
   - Thao tác:
     - Cập nhật hồ sơ công ty: giới thiệu, quy mô, địa chỉ trụ sở, website.
     - Tải lên Giấy phép kinh doanh (GPKD) để gửi Quản trị viên xét duyệt.
     - Đăng tin tuyển dụng mới (hệ thống tự động lọc từ ngữ vi phạm).
     - Quản lý danh sách tin đã đăng: Đóng tin, mở lại tin (chỉ đối với tin không bị Admin chặn).
     - Tiếp nhận và quản lý hồ sơ ứng viên nộp vào tin của công ty.
     - Xem trực tuyến và tải về CV của ứng viên đã nộp đơn.
     - Cập nhật tiến trình tuyển dụng: Đổi trạng thái (`Đã xem` -> `Hẹn phỏng vấn` -> `Trúng tuyển` / `Từ chối`).
     - Thiết lập lịch hẹn phỏng vấn (ngày giờ, địa điểm/link họp trực tuyến) gửi tới ứng viên.
     - Đăng ký mua các gói dịch vụ tuyển dụng VIP (Featured Job) để tăng độ hiển thị.

4. **Quản trị viên (Admin)**:
   - Người quản lý, kiểm duyệt và vận hành toàn bộ hệ thống.
   - Thao tác:
     - Xem thống kê số lượng người dùng, doanh nghiệp, tin tuyển dụng, đơn ứng tuyển, doanh thu.
     - Kiểm duyệt Giấy phép kinh doanh của doanh nghiệp (Phê duyệt / Từ chối).
     - Kiểm duyệt tin tuyển dụng: Chặn tin vi phạm kèm lý do bắt buộc và lưu lịch sử kiểm duyệt; gỡ chặn tin khi đã khắc phục.
     - Quản lý người dùng: Khóa / mở khóa tài khoản người dùng vi phạm (khi NTD bị khóa, toàn bộ tin của NTD sẽ tạm ẩn và dừng nhận đơn).
     - Quản lý danh mục từ khóa cấm (Blacklist terms) trong tin tuyển dụng.
     - Xử lý các báo cáo vi phạm do người dùng gửi lên.
     - Quản lý gói dịch vụ và xác nhận duyệt thanh toán đơn mua gói VIP của NTD.
     - Quản lý nội dung CMS: Đăng bài viết chia sẻ kinh nghiệm, cấu hình banner quảng cáo, chỉnh sửa mẫu email tự động.

### 2.2. Ma trận phân quyền chi tiết (RBAC Matrix)

| Chức năng / Tài nguyên | Khách (Guest) | Ứng viên (Candidate) | Nhà tuyển dụng (Employer) | Quản trị viên (Admin) |
| :--- | :---: | :---: | :---: | :---: |
| Tìm kiếm việc làm, xem công ty, xem bài viết | ✅ Cho phép | ✅ Cho phép | ✅ Cho phép | ✅ Cho phép |
| Đăng ký tài khoản mới / Đăng nhập | ✅ Cho phép | ❌ Đã đăng nhập | ❌ Đã đăng nhập | ❌ Đã đăng nhập |
| Tạo / sửa / xóa CV trực tuyến | ❌ Không | ✅ CV của mình | ❌ Không | ❌ Không |
| Tải file CV lên hệ thống | ❌ Không | ✅ Cho phép | ❌ Không | ❌ Không |
| Xem / tải nội dung CV | ❌ Không | ✅ CV của mình | ✅ CV nộp vào cty mình | ❌ Không xem tùy tiện |
| Nộp đơn ứng tuyển / Lưu tin (Bookmark) | ❌ Không | ✅ Cho phép | ❌ Không | ❌ Không |
| Quản lý hồ sơ công ty / Nộp GPKD | ❌ Không | ❌ Không | ✅ Công ty của mình | ✅ Xem để phê duyệt |
| Đăng / Sửa / Đóng tin tuyển dụng | ❌ Không | ❌ Không | ✅ Tin của mình | ❌ Không đăng thay |
| Kiểm duyệt tin (Chặn / Gỡ chặn kèm lý do) | ❌ Không | ❌ Không | ❌ Bị chặn thì chịu | ✅ Toàn quyền |
| Duyệt đơn ứng tuyển & Hẹn phỏng vấn | ❌ Không | ❌ Chỉ xem tiến độ | ✅ Đơn vào cty mình | ❌ Không can thiệp |
| Mua gói dịch vụ VIP | ❌ Không | ❌ Không | ✅ Tạo & hủy đơn | ❌ Không mua |
| Xác nhận thanh toán & Kích hoạt gói VIP | ❌ Không | ❌ Không | ❌ Không | ✅ Toàn quyền |
| Khóa / Mở khóa tài khoản người dùng | ❌ Không | ❌ Không | ❌ Không | ✅ Toàn quyền |
| Quản trị Từ cấm, Báo cáo vi phạm, Banner | ❌ Không | ❌ Không | ❌ Không | ✅ Toàn quyền |

---

## 3. NHỮNG TÍNH NĂNG NÊN CÓ (FEATURE MATRIX & USE CASES)

Bảng tổng hợp các tính năng nghiệp vụ chuẩn mực của hệ thống JobPortal:

```mermaid
mindmap
  root((Hệ thống JobPortal V2))
    Xác thực & Bảo mật
      Đăng ký chuẩn hóa UTF-8
      Đăng nhập BCrypt & HttpOnly Cookie
      OAuth2 Google/Facebook
      Xác thực OTP
    Quản lý Tuyển dụng
      Đăng tin kèm bộ lọc từ cấm
      Bộ lọc đa tiêu chí: Lương, Ngành, Vị trí
      Gói VIP Ưu tiên Trang 1
      Tự động về trạng thái thường khi hết hạn
    Quy trình Ứng tuyển
      Tạo CV Online & Upload PDF/Word
      Nộp hồ sơ trực tiếp chống trùng lặp
      Pipeline 5 bước: Chưa xem - Đã xem - Đã duyệt - Phỏng vấn - Kết quả
      Lưu Snapshot CV tại thời điểm nộp
      Hẹn phỏng vấn lưu giữ lịch sử
    Kiểm duyệt & An toàn
      Admin chặn tin kèm lý do & lưu log
      Khóa NTD tạm ẩn tin và ngừng nhận đơn
      Báo cáo tin xấu & Quản lý Blacklist
    Tương tác & Hệ thống
      Chuông thông báo (Polling định kỳ 30s)
      Email tự động qua SMTP
      Thanh toán MoMo/VNPay/QR Sandbox
      Quản lý Banner và Blog tin tức
```

### Chi tiết các nhóm tính năng (Đối chiếu Hiện trạng As-Is vs Hoàn thiện To-Be):

| Mã | Nhóm chức năng | Tên tính năng | Mô tả chi tiết | Hiện trạng mã nguồn (As-Is) |
| :--- | :--- | :--- | :--- | :---: |
| **AUTH-01** | Xác thực | Đăng ký & Đăng nhập | Xác thực đầu vào (họ tên, email, mật khẩu BCrypt tối đa 72 bytes UTF-8); quản lý phiên an toàn qua Cookie HttpOnly. | ✅ Đã có (Đợt 1) |
| **AUTH-02** | Xác thực | Đăng xuất an toàn | Xử lý logic đăng xuất chuẩn, kiểm tra đúng trạng thái phiên qua `/auth/me`, tránh lỗi hiển thị đăng xuất ảo. | ✅ Đã có (Đợt 1) |
| **AUTH-03** | Xác thực | Đăng nhập bên thứ ba (OAuth2) | Đăng nhập nhanh qua Google Gmail và Facebook. | ⏳ Đợt 3 mở rộng |
| **AUTH-04** | Xác thực | Xác thực qua mã OTP | Gửi mã xác nhận OTP qua SMS hoặc Email khi đăng ký / quên mật khẩu. | ⏳ Đợt 3 mở rộng |
| **JOB-01** | Tin tuyển dụng | Tìm kiếm & Lọc tin | Lọc theo ngành nghề, mức lương tối thiểu, địa điểm làm việc, từ khóa. | ✅ Đã có |
| **JOB-02** | Tin tuyển dụng | Đăng & Sửa tin | Nhà tuyển dụng tạo tin, cập nhật yêu cầu, mức lương, hạn nộp hồ sơ. | ✅ Đã có |
| **JOB-03** | Tin tuyển dụng | Lọc từ cấm tự động | Kiểm tra nội dung tin với danh sách Blacklist trước khi lưu vào CSDL. | ✅ Đã có |
| **JOB-04** | Tin tuyển dụng | Quy tắc hiển thị thống nhất | Lọc `status = OPEN`, `moderation_status = ALLOWED`, chưa hết hạn, chủ sở hữu `ACTIVE`; ⏳ Đợt 2: bổ sung lọc công ty `APPROVED`. | ✅ Mức cơ bản (FIX-01, 02) |
| **CV-01** | Hồ sơ & CV | Tạo & In CV trực tuyến | Biểu mẫu nhập học vấn, kinh nghiệm, kỹ năng; hỗ trợ in/xuất file PDF. | ✅ Đã có |
| **CV-02** | Hồ sơ & CV | Tải file CV đính kèm | Hỗ trợ tệp PDF/Word, giới hạn 5MB, kiểm tra MIME-type an toàn. | ✅ Đã có |
| **APP-01** | Ứng tuyển | Nộp đơn trực tiếp | Chọn CV trực tuyến hoặc file đính kèm; kiểm tra chống nộp trùng vào 1 tin (Unique candidate_id + job_id). | ✅ Đã có |
| **APP-02** | Ứng tuyển | Pipeline ứng tuyển 5 bước | Code hiện tại có 5 trạng thái (`NEW, VIEWED, INTERVIEW, REJECTED, HIRED`); ⏳ Đợt 2: bổ sung bước `APPROVED`. | ⏳ Đợt 2 hoàn thiện |
| **APP-03** | Ứng tuyển | Lưu lịch hẹn phỏng vấn | Popup nhập thời gian, địa điểm/link họp; đổi trạng thái không bị mất dữ liệu lịch đã lưu (FIX-04). | ✅ Đã có (FIX-04) |
| **APP-04** | Ứng tuyển | Snapshot CV khi nộp | Chụp lại bản sao CV dạng JSON tại thời điểm nộp đơn, tránh trường hợp ứng viên sửa CV sau này làm sai lệch hồ sơ cũ. | ⏳ Đợt 2 triển khai |
| **MOD-01** | Kiểm duyệt | Admin chặn / gỡ chặn tin | Chặn tin kèm bắt buộc nhập lý do; lưu bảng log lịch sử `job_moderation_history`. NTD không thể tự mở lại tin bị chặn (FIX-01). | ✅ Đã có (FIX-01) |
| **MOD-02** | Kiểm duyệt | Khóa tài khoản NTD | Khóa NTD sẽ tạm ẩn tin và ngừng nhận hồ sơ; mở khóa khôi phục lại các tin đủ điều kiện (FIX-02). | ✅ Đã có (FIX-02) |
| **MOD-03** | Kiểm duyệt | Duyệt Giấy phép kinh doanh | NTD tải GPKD, Admin xem xét và Duyệt / Từ chối hồ sơ doanh nghiệp. | ✅ Đã có |
| **PAY-01** | Gói VIP | Bảng giá & Đơn mua gói | NTD chọn gói (Thời hạn 7/30/90 ngày, quyền lợi VIP tin nổi bật), tạo đơn chờ duyệt. | ✅ Đã có |
| **PAY-02** | Gói VIP | Thanh toán QR / Sandbox | Hiện tại hiển thị ảnh QR từ biến `BANK_QR_URL`; ⏳ Đợt 3: tự động sinh Napas VietQR động theo đơn. | ⏳ Đợt 3 nâng cấp |
| **PAY-03** | Gói VIP | Ưu tiên hiển thị VIP | Tin VIP xuất hiện tại Trang 1 / Top Jobs; khi hết hạn gói tự động chuyển về tin thường. | ⏳ Đợt 2, 3 |
| **SYS-01** | Tương tác | Chuông thông báo | Cập nhật định kỳ qua Polling mỗi 30 giây trong `App.jsx:47`, đánh dấu đã đọc; đếm số tin chưa đọc. | ✅ Đã có (Polling 30s) |
| **SYS-02** | Tương tác | Gửi email tự động qua SMTP | Tự động gửi email thông báo khi có lịch phỏng vấn, kết quả tuyển dụng qua dịch vụ SMTP thực tế. | ⏳ Đợt 3 |
| **SYS-03** | CMS | Bài viết & Banner | Quản lý banner trang chủ, bài viết kinh nghiệm nghề nghiệp. | ✅ Đã có |

---

## 4. NỘI DUNG LÀM & KẾ HOẠCH CHI TIẾT THEO TỪNG TUẦN (WEEKLY ROADMAP)

Lộ trình triển khai dự án được tổ chức theo mô hình **Agile/Scrum rút gọn**, chia thành **5 Sprint tuần**. Mỗi tuần xác định rõ: **Mục tiêu tuần (Sprint Goal)**, **Phân công Backend Developer**, **Phân công Frontend Developer**, **Phân công Database & QA/Tester**, **Tiêu chí nghiệm thu (Definition of Done - DoD)**, và **Đầu ra bàn giao**.

---

### 4.1. Bảng tổng hợp kế hoạch 5 tuần cho đội ngũ phát triển

| Tuần | Trọng tâm Sprint | Backend Dev | Frontend Dev | Database & QA | Trạng thái |
| :---: | :--- | :--- | :--- | :--- | :---: |
| **Tuần 1** | Khắc phục 6 lỗi cốt lõi & Chuyển sang SQL Server | FIX-01 đến FIX-06, Auth validation, Moderation logic | Moderation modal, Timeout handling, Safe logout | Migration V001, Setup DB JobPortalV2, 80 Unit tests | ✅ **HOÀN THÀNH** |
| **Tuần 2** | Khép kín Pipeline Ứng tuyển & Snapshot CV | Bổ sung `APPROVED`, Lưu Snapshot CV JSON, API duyệt đơn | Badge trạng thái 5 bước, Nút duyệt hồ sơ, Xem Snapshot CV | Migration V002, Bộ seed 30+ bản ghi UAT, Test pipeline | 🚀 **HIỆN TẠI** |
| **Tuần 3** | Tích hợp OAuth 2.0, SMTP Email & Thanh toán | Spring OAuth2 (Google/FB), SMTP Mailer, VietQR & MoMo Sandbox | UI Đăng nhập Google/FB, Modal VietQR tự sinh, Trang kết quả | Bảng `payment_logs`, `email_logs`, Mock webhook IPN | ⏳ Kế tiếp |
| **Tuần 4** | Phân trang Server-side, Tối ưu UX/UI & Bộ lọc | Pagination API `{items, total, page}`, Advanced Search SQL | Component `<Pagination />`, Trang 404, Tách nhỏ `Dashboards.jsx` | Tạo Database Indexes tăng tốc, UI Smoke scripts | ⏳ Kế tiếp |
| **Tuần 5** | Kiểm thử tải, Chạy 23 UAT & Đóng gói Báo cáo | Đo lường Load test 100 phiên (p95 < 800ms), Tối ưu SQL | Responsive audit đa thiết bị, Khắc phục lỗi hiển thị | Chạy 23 kịch bản UAT, Đóng gói mã nguồn & Viết báo cáo đồ án | ⏳ Nghiệm thu |

---

### 4.2. Chi tiết phân công công việc từng tuần cho lập trình viên

```mermaid
flowchart LR
    W1["Tuần 1: Nền tảng & SQL Server (DONE)"] --> W2["Tuần 2: Pipeline Ứng tuyển & Snapshot CV"]
    W2 --> W3["Tuần 3: OAuth2, SMTP & Thanh toán"]
    W3 --> W4["Tuần 4: Server Pagination & Tối ưu UX"]
    W4 --> W5["Tuần 5: Load Test, 23 UAT & Báo cáo"]
```

---

#### 🟢 TUẦN 1: KHẮC PHỤC 6 LỖI CỐT LÕI & CHUYỂN ĐỔI SQL SERVER (ĐÃ HOÀN THÀNH ✅)

- **Mục tiêu tuần (Sprint Goal)**: Đưa hệ thống lên nền tảng ổn định, sửa triệt để 6 lỗi nghiệp vụ và chuyển đổi CSDL chính thức sang SQL Server 2022.
- **Phân công chi tiết**:
  - **Backend Developer**:
    - `AuthController.java`: Kiểm tra độ dài UTF-8 không vượt quá 72 bytes cho BCrypt (FIX-03); xử lý lỗi dữ liệu rỗng trả 400 thay vì 500.
    - `AdminController.java`: Thêm API chặn/gỡ chặn tin tuyển dụng có lý do bắt buộc; ghi log lịch sử `job_moderation_history` (FIX-01).
    - `JobVisibility.java`: Quy tắc hiển thị tin thống nhất (`status = OPEN`, `moderation_status = ALLOWED`, chủ công ty `ACTIVE`). Khóa NTD tạm ẩn tin và ngừng nhận đơn (FIX-02).
    - `EmployerController.java`: Ngăn chặn NTD tự mở lại tin bị Admin chặn (trả 409 Conflict); bảo toàn ngày giờ/địa điểm phỏng vấn khi chuyển trạng thái sang `HIRED`/`REJECTED` (FIX-04).
  - **Frontend Developer**:
    - `api.js`: Kết hợp `AbortSignal` của caller với timeout tự động 15 giây; phân biệt rõ `REQUEST_TIMEOUT` và `REQUEST_ABORTED` (FIX-05).
    - `sessionLogout.js`: Kiểm tra endpoint `/auth/me` sau khi gọi logout; nếu session còn hiệu lực thì giữ đăng nhập và báo lỗi, không đăng xuất ảo (FIX-06).
    - `JobModerationPanel.jsx`: Xây dựng giao diện Modal cho Admin nhập lý do chặn/gỡ chặn tin và xem lịch sử kiểm duyệt.
  - **Database & QA**:
    - `scripts/setup-sqlserver.ps1`: Tự động tạo cơ sở dữ liệu `JobPortalV2` trên SQL Server 2022 local.
    - `backend/sqlserver/schema.sql`: Khởi tạo 17 bảng quan hệ.
    - Chạy toàn bộ 80 bài kiểm thử backend (`mvn test`) và 18 bài kiểm thử frontend.
- **Tiêu chí nghiệm thu (DoD)**:
  - [x] Backend build thành công (`mvn clean test` 80/80 tests PASS).
  - [x] Khởi động ứng dụng bằng `start-dev.ps1` kết nối thành công SQL Server cổng 1433.
  - [x] Admin chặn tin thành công, NTD không thể tự mở lại tin bị chặn.
  - [x] Kết quả kiểm thử được ghi nhận trong `TIEN_DO_HOAN_THIEN_JOBPORTAL.md`.

---

#### 🔵 TUẦN 2: KHÉP KÍN PIPELINE ỨNG TUYỂN, SNAPSHOT CV & CHUẨN HÓA SEED DATA (SẮP THỰC HIỆN 🚀)

- **Mục tiêu tuần (Sprint Goal)**: Khép kín quy trình ứng tuyển 5 bước theo tài liệu BA gốc; triển khai cơ chế Snapshot CV bảo toàn tính toàn vẹn hồ sơ; xây dựng bộ dữ liệu mẫu nghiệm thu.
- **Phân công chi tiết**:
  - **Backend Developer**:
    - **Task 2.1 (Pipeline ứng tuyển)**:
      - File sửa: `backend/src/main/java/vn/jobportal/CandidateController.java`, `EmployerController.java`.
      - Nghiệp vụ: Bổ sung trạng thái `APPROVED` (Đã duyệt hồ sơ). Cho phép chuyển trạng thái theo luồng hợp lệ: `NEW` ➔ `VIEWED` ➔ `APPROVED` ➔ `INTERVIEW` ➔ `HIRED` hoặc `REJECTED`.
      - API: `PATCH /api/employer/applications/{id}/status` hỗ trợ payload `{"status": "APPROVED"}`.
    - **Task 2.2 (Snapshot CV tại thời điểm nộp đơn)**:
      - File sửa: `backend/src/main/java/vn/jobportal/CandidateController.java`, `ResumeAccessService.java`.
      - Nghiệp vụ: Khi ứng viên gọi `POST /api/candidate/applications`, hệ thống trích xuất toàn bộ dữ liệu CV hiện tại (Họ tên, SĐT, Kỹ năng, Kinh nghiệm, Học vấn) thành chuỗi JSON và lưu vào cột `snapshot_cv_json` của bảng `applications`.
      - Nếu ứng viên nộp bằng file đính kèm, tạo bản sao file sang thư mục `uploads/snapshots/` và lưu đường dẫn vào `snapshot_file_path`.
      - API xem hồ sơ của NTD (`GET /api/employer/applications/{id}`) sẽ ưu tiên đọc dữ liệu từ Snapshot để bảo toàn hồ sơ gốc kể cả khi ứng viên chỉnh sửa CV sau này.
    - **Task 2.3 (Kiểm thử tự động)**:
      - Tạo file test mới: `backend/src/test/java/vn/jobportal/ApplicationPipelineIntegrationTest.java`.
      - Viết tối thiểu 10 test cases: Kiểm tra luồng chuyển trạng thái hợp lệ, chặn nhảy cóc sai quy trình, xác minh dữ liệu Snapshot không bị thay đổi khi CV gốc bị sửa.
  - **Frontend Developer**:
    - **Task 2.4 (Giao diện Quản lý ứng viên của NTD)**:
      - File sửa: `frontend/src/Dashboards.jsx` (Tab Ứng viên).
      - Bổ sung nút hành động "Duyệt hồ sơ" (chuyển sang `APPROVED`).
      - Bổ sung bộ lọc danh sách ứng viên theo trạng thái: Tất cả, Chưa xem, Đã xem, Đã duyệt, Phỏng vấn, Trúng tuyển, Từ chối.
      - Modal xem CV ứng viên: Hiển thị nhãn "Hồ sơ lưu tại thời điểm nộp đơn" và nạp dữ liệu từ Snapshot.
    - **Task 2.5 (Giao diện Theo dõi việc đã nộp của Ứng viên)**:
      - File sửa: `frontend/src/Dashboards.jsx` (Tab Đã ứng tuyển).
      - Hiển thị thanh tiến trình 5 bước trực quan (Stepper: 1. Đã nộp ➔ 2. NTD đã xem ➔ 3. Hồ sơ được duyệt ➔ 4. Hẹn phỏng vấn ➔ 5. Kết quả).
      - Badge hiển thị rõ ràng màu sắc tương ứng với từng giai đoạn.
  - **Database & QA**:
    - **Task 2.6 (Database Migration)**:
      - Tạo file: `backend/sqlserver/migrations/V002__application_pipeline_and_snapshot.sql`.
      - Thêm cột `snapshot_cv_json NVARCHAR(MAX)` và `snapshot_file_path NVARCHAR(500)` vào bảng `applications`.
      - Cập nhật ràng buộc CHECK constraint của `applications.status` bao gồm: `NEW`, `VIEWED`, `APPROVED`, `INTERVIEW`, `HIRED`, `REJECTED`.
    - **Task 2.7 (Bộ Seed dữ liệu nghiệm thu)**:
      - Tạo file: `scripts/seed-uat-data.sql`.
      - Nạp đầy đủ: 3 tài khoản chuẩn (admin@jobportal.vn, ntd@fpt.com, ungvien@gmail.com); 5 công ty (đã duyệt GPKD, chờ duyệt GPKD); 15 tin tuyển dụng (tin thường, tin VIP còn hạn, tin VIP hết hạn, tin bị Admin chặn); 12 đơn ứng tuyển trải đều 5 trạng thái.
- **Tiêu chí nghiệm thu (DoD)**:
  - [ ] Migration V002 chạy thành công trên SQL Server không làm mất dữ liệu cũ.
  - [ ] NTD duyệt đơn chuyển thành công sang trạng thái `APPROVED`; Ứng viên thấy tiến trình cập nhật ngay lập tức.
  - [ ] Ứng viên sửa đổi thông tin trong CV cá nhân, kiểm tra lại đơn cũ vẫn hiển thị chính xác nội dung lúc nộp đơn ban đầu.
  - [ ] Chạy `mvn test` pass 100% bao gồm cả bộ test mới `ApplicationPipelineIntegrationTest`.

---

#### 🟡 TUẦN 3: TÍCH HỢP OAUTH 2.0, SMTP EMAIL VÀ CỔNG THANH TOÁN (KẾ HOẠCH TIẾP THEO)

- **Mục tiêu tuần (Sprint Goal)**: Thay thế hoàn toàn các dữ liệu mô phỏng; tích hợp xác thực tài khoản qua Google OAuth2; cấu hình gửi email tự động qua Gmail SMTP; tích hợp thanh toán mã QR VietQR và Sandbox MoMo/VNPay.
- **Phân công chi tiết**:
  - **Backend Developer**:
    - **Task 3.1 (OAuth 2.0 Google & Facebook)**:
      - Thêm thư viện `spring-boot-starter-oauth2-client` vào `pom.xml`.
      - Cấu hình OAuth2 callback trong `AuthController.java`: `GET /api/auth/oauth2/callback/google`.
      - Tự động tạo tài khoản vai trò CANDIDATE nếu email chưa tồn tại; nếu email đã tồn tại thì tự động liên kết tài khoản và cấp phiên đăng nhập HttpOnly cookie.
    - **Task 3.2 (Dịch vụ Email tự động qua SMTP)**:
      - Thêm `spring-boot-starter-mail` vào `pom.xml`.
      - Tạo service: `vn.jobportal.EmailService.java` hỗ trợ gửi email HTML bất đồng bộ (`@Async`).
      - Bắt sự kiện gửi mail khi: NTD gửi lịch phỏng vấn (chứa ngày giờ, địa điểm/link), NTD thông báo kết quả trúng tuyển/từ chối, Admin duyệt/từ chối GPKD.
      - Tạo bảng `email_logs` lưu trữ trạng thái gửi (PENDING, SENT, FAILED) và tự động thử lại tối đa 3 lần nếu gặp lỗi kết nối.
    - **Task 3.3 (Thanh toán gói VIP qua VietQR & MoMo Sandbox)**:
      - File sửa: `BillingController.java`.
      - Tạo API `POST /api/employer/orders/{id}/checkout-qr`: Tự động sinh chuỗi mã VietQR chuẩn Napas 247 theo cú pháp: `Ngân hàng + STK + Số tiền + Mã đơn hàng`.
      - Tích hợp endpoint Webhook/IPN: `POST /api/payment/webhook/momo` xác thực chữ ký HMAC-SHA256, kiểm tra trùng lặp giao dịch (Idempotency), tự động kích hoạt gói dịch vụ VIP ngay khi nhận tín hiệu thanh toán thành công.
  - **Frontend Developer**:
    - **Task 3.4 (Giao diện Đăng nhập nhanh)**:
      - File sửa: `frontend/src/App.jsx` (Trang `/login` và `/register`).
      - Thêm nút "Đăng nhập bằng tài khoản Google" và "Đăng nhập bằng Facebook" với icon chuẩn thương hiệu.
    - **Task 3.5 (Giao diện Thanh toán gói VIP chuyên nghiệp)**:
      - File sửa: `frontend/src/Dashboards.jsx` (Tab Gói dịch vụ).
      - Modal thanh toán trực quan: Hiển thị hình ảnh mã QR VietQR động kèm thông tin chuyển khoản rõ ràng (có nút "Sao chép số tài khoản", "Sao chép nội dung").
      - Hiển thị đồng hồ đếm ngược chờ xác nhận thanh toán (Polling API trạng thái mỗi 5 giây).
      - Xây dựng trang thông báo kết quả: `/payment/success` và `/payment/cancel`.
  - **Database & QA**:
    - **Task 3.6**: Migration `V003__payment_and_email_tables.sql` bổ sung bảng `payment_transactions` và `email_logs`.
    - **Task 3.7**: Tạo file hướng dẫn cấu hình môi trường `application-secrets.properties.example` hướng dẫn cách lấy Google Client ID và Gmail App Password.
    - **Task 3.8**: Viết kịch bản test giả lập Webhook gọi liên tiếp 2 lần cùng một mã giao dịch để kiểm tra cơ chế chống cộng dồn thời hạn gói sai lệch.
- **Tiêu chí nghiệm thu (DoD)**:
  - [ ] Bấm nút Google Login chuyển hướng sang trang đăng nhập Google và quay lại trang chủ với phiên đăng nhập hợp lệ.
  - [ ] Đổi trạng thái lịch phỏng vấn kích hoạt gửi email thực tế đến hòm thư nhận; email hiển thị đúng giao diện HTML và thông tin lịch hẹn.
  - [ ] Quét mã QR hoặc gọi webhook giả lập thành công kích hoạt trạng thái VIP cho công ty ngay lập tức mà không cần Admin duyệt thủ công.

---

#### 🟠 TUẦN 4: PHÂN TRANG SERVER-SIDE, BỘ LỌC NÂNG CAO & TỐI ƯU UX/UI (KẾ HOẠCH TIẾP THEO)

- **Mục tiêu tuần (Sprint Goal)**: Nâng cao hiệu năng hệ thống khi lượng dữ liệu lớn; phân trang toàn diện từ Server; tối ưu hóa giao diện người dùng, bổ sung trang 404 và tách nhỏ cấu trúc mã nguồn frontend.
- **Phân công chi tiết**:
  - **Backend Developer**:
    - **Task 4.1 (Chuẩn hóa Phân trang Server-side)**:
      - File sửa: `PublicController.java`, `EmployerController.java`, `CandidateController.java`, `AdminController.java`.
      - Chuyển toàn bộ các endpoint danh sách sang chuẩn phân trang: `page` (bắt đầu từ 0 hoặc 1), `pageSize` (mặc định 10 hoặc 12).
      - Định dạng JSON phản hồi đồng nhất:
        ```json
        { "items": [...], "totalElements": 150, "page": 1, "pageSize": 10, "totalPages": 15 }
        ```
      - Sử dụng câu truy vấn SQL Server hiệu năng cao: `OFFSET :offset ROWS FETCH NEXT :pageSize ROWS ONLY`.
    - **Task 4.2 (Bộ lọc việc làm nâng cao)**:
      - Hỗ trợ lọc kết hợp đa điều kiện: Từ khóa (tìm trong tiêu đề, tên công ty, mô tả công việc), Ngành nghề, Địa điểm (Hà Nội, TP.HCM, Đà Nẵng,...), Khoảng lương (`minSalary` đến `maxSalary`), Loại hình làm việc (Toàn thời gian, Bán thời gian, Thực tập).
  - **Frontend Developer**:
    - **Task 4.3 (Component Phân trang dùng chung)**:
      - Xây dựng component mới: `frontend/src/components/Pagination.jsx`.
      - Hỗ trợ các nút: Đầu trang, Trước, Danh sách số trang (1, 2, 3 ...), Tiếp theo, Cuối trang. Đồng bộ số trang lên thanh URL (`?page=2`).
    - **Task 4.4 (Tách module bảng điều khiển)**:
      - Phân tách file [Dashboards.jsx](file:///c:/HK1/PHUONGPHAPPHATTRIENPHANMEMHUONGDOITUONG/TIM_KIEM_VIEC_LAM/BAOCAO/frontend/src/Dashboards.jsx) (hiện tại quá lớn > 1.000 dòng) thành các file độc lập đặt trong thư mục `frontend/src/dashboards/`:
        * `CandidateDashboard.jsx`: 6 tab của Ứng viên.
        * `EmployerDashboard.jsx`: 7 tab của Nhà tuyển dụng.
        * `AdminDashboard.jsx`: 11 tab của Quản trị viên.
    - **Task 4.5 (Hoàn thiện UX và Xử lý ngoại lệ)**:
      - Xây dựng trang `NotFound.jsx` (Lỗi 404) với hình minh họa sinh động và nút bấm "Quay lại trang chủ".
      - Bổ sung hiệu ứng Skeleton Loading khi đang tải dữ liệu và Empty State khi không có kết quả tìm kiếm.
      - Ghi nhớ tin việc làm đang xem dở trước khi chuyển hướng sang trang Đăng nhập.
  - **Database & QA**:
    - **Task 4.6 (Đánh chỉ mục Database Indexes)**:
      - Tạo file migration `V004__add_performance_indexes.sql`:
        * `CREATE INDEX idx_jobs_status_mod ON jobs(status, moderation_status, expires_at);`
        * `CREATE INDEX idx_jobs_search ON jobs(category, location, min_salary);`
        * `CREATE INDEX idx_apps_candidate ON applications(candidate_id, status);`
        * `CREATE INDEX idx_apps_job ON applications(job_id, status);`
    - **Task 4.7**: Kiểm tra tốc độ truy vấn danh sách tin với 1.000 bản ghi giả lập đạt thời gian phản hồi < 50ms.
- **Tiêu chí nghiệm thu (DoD)**:
  - [ ] Toàn bộ các bảng danh sách trên cả 3 vai trò đều hỗ trợ chuyển trang mượt mà.
  - [ ] Tìm kiếm việc làm lọc chính xác theo nhiều tiêu chí kết hợp.
  - [ ] Nhập đường dẫn sai xuất hiện trang 404 thân thiện.
  - [ ] Mã nguồn frontend gọn gàng, chia tách component rõ ràng, dễ đọc và dễ bảo trì.

---

#### 🟣 TUẦN 5: KIỂM THỬ TẢI, CHẠY 23 KỊCH BẢN UAT & ĐÓNG GÓI BÁO CÁO ĐỒ ÁN (NGHIỆM THU CUỐI CÙNG)

- **Mục tiêu tuần (Sprint Goal)**: Kiểm chứng chất lượng toàn diện của hệ thống; thực hiện kiểm thử tải 100 phiên người dùng đồng thời; chạy trọn vẹn 23 kịch bản UAT; hoàn thiện toàn bộ báo cáo đồ án môn học và sẵn sàng bảo vệ.
- **Phân công chi tiết**:
  - **Backend Developer & Tester**:
    - **Task 5.1 (Kiểm thử tải 100 phiên đồng thời)**:
      - Nâng cấp file `scripts/load.mjs`: Mô phỏng 100 phiên người dùng với các hành vi thực tế (đăng nhập, tìm việc, xem chi tiết, gửi đơn ứng tuyển, đổi trạng thái đơn) chạy liên tục trong 10 phút.
      - Thu thập và lập biểu đồ các chỉ số: Thời gian phản hồi trung bình, p95 (< 800ms), p99, tỷ lệ lỗi (Error rate < 0.5%), mức tiêu thụ CPU và RAM của máy chủ Spring Boot.
    - **Task 5.2 (Nghiệm thu 23 kịch bản UAT)**:
      - Chạy toàn bộ 23 kịch bản kiểm thử nghiệm thu người dùng (UAT-01 đến UAT-23) đã định nghĩa trong tài liệu BA:
        * UAT luồng Ứng viên: Đăng ký, tạo CV, tìm việc, nộp hồ sơ, kiểm tra tiến trình.
        * UAT luồng Nhà tuyển dụng: Cập nhật công ty, nộp GPKD, đăng tin, duyệt hồ sơ, hẹn phỏng vấn, mua gói VIP.
        * UAT luồng Quản trị viên: Duyệt GPKD, chặn tin vi phạm, khóa NTD, duyệt thanh toán đơn hàng, quản lý từ cấm.
      - Chụp ảnh màn hình từng bước làm bằng chứng nghiệm thu (Evidence logs).
  - **Frontend Developer**:
    - **Task 5.3 (Kiểm thử tương thích & Responsive Audit)**:
      - Kiểm tra độ hiển thị trên các độ phân giải: Desktop (1920x1080, 1366x768), Tablet (iPad 768px), Mobile (iPhone 375px/414px).
      - Kiểm tra khả năng tương thích trên các trình duyệt phổ biến: Google Chrome, Microsoft Edge, Mozilla Firefox.
    - **Task 5.4**: Tối ưu hóa bundle kích thước build (`npm run build`), loại bỏ các file thừa, đảm bảo thời gian tải trang ban đầu < 2 giây.
  - **Trưởng nhóm & Tài liệu (Documentation Team)**:
    - **Task 5.5 (Hoàn thiện Quyển báo cáo đồ án môn học)**:
      - Tổng hợp thành file tài liệu hoàn chỉnh (Word / PDF) theo đề cương chuẩn của môn học:
        * **Lời mở đầu & Giới thiệu đề tài**: Ý nghĩa thực tiễn của sàn giao dịch việc làm.
        * **Chương 1: Khảo sát hiện trạng & Phân tích yêu cầu**: Bảng 26 yêu cầu nghiệp vụ (BR-01 đến BR-26), Sơ đồ Use Case tổng quát và 4 Use Case phân rã của từng Actor, Bảng đặc tả 10 Use Case trọng tâm.
        * **Chương 2: Thiết kế hệ thống theo hướng đối tượng**: Sơ đồ kiến trúc 3 tầng, Biểu đồ lớp phân tích và thiết kế (Class Diagrams), Biểu đồ tuần tự (Sequence Diagrams) cho các luồng cốt lõi (Nộp đơn, Kiểm duyệt tin, Thanh toán gói), Sơ đồ cơ sở dữ liệu quan hệ (ERD 17 bảng) và Từ điển dữ liệu (Data Dictionary).
        * **Chương 3: Cài đặt và Hiện thực hóa hệ thống**: Công nghệ sử dụng (React, Spring Boot, SQL Server), hình ảnh giao diện thực tế của từng màn hình chức năng.
        * **Chương 4: Kiểm thử và Đánh giá**: Kết quả kiểm thử đơn vị (JUnit 80+ tests), kiểm thử tích hợp, kết quả 23 kịch bản UAT, và báo cáo kiểm thử tải 100 người dùng đồng thời.
        * **Chương 5: Kết luận & Hướng phát triển**: Những điểm đã làm được, hạn chế còn tồn tại và kế hoạch mở rộng tương lai.
    - **Task 5.6 (Chuẩn bị bảo vệ đồ án)**:
      - Xây dựng Slide thuyết trình báo cáo (PowerPoint / Canva) súc tích từ 15-20 slide.
      - Quay video demo kịch bản nghiệp vụ hoàn chỉnh (5-7 phút) minh họa hoạt động của cả 3 Actor.
      - Đóng gói mã nguồn sạch (loại bỏ `node_modules`, `.target`), kiểm tra lại script chạy 1-click `start-dev.ps1`.
- **Tiêu chí nghiệm thu (DoD)**:
  - [ ] Chạy kiểm thử tải 100 phiên đồng thời đạt kết quả ổn định, không có lỗi sập server.
  - [ ] Toàn bộ 23/23 kịch bản UAT đều đạt kết quả PASS kèm ảnh chụp màn hình chứng minh.
  - [ ] Quyển báo cáo đồ án môn học đầy đủ các chương, định dạng chuẩn quy cách học thuật.
  - [ ] Slide thuyết trình và mã nguồn sẵn sàng 100% để bảo vệ trước giảng viên và hội đồng.

---

---

## 5. ĐẦU RA SẢN PHẨM LÀ GÌ (DELIVERABLES & TIÊU CHÍ BÀN GIAO)

Khi hoàn thành dự án, sản phẩm bàn giao bao gồm 5 nhóm đầu ra cụ thể:

### 5.1. Sản phẩm phần mềm hoạt động được (Working Software)
- **Ứng dụng Web Frontend**: Xây dựng bằng React 19 + Vite 8, hỗ trợ đầy đủ 12 màn hình chính và 3 Dashboard làm việc chuyên biệt cho Ứng viên, Nhà tuyển dụng và Quản trị viên.
- **Hệ thống Backend RESTful API**: Xây dựng bằng Spring Boot 4.1.1 (Java 17/21), cung cấp hơn 70 API endpoints xử lý logic nghiệp vụ, phân quyền dữ liệu chặt chẽ.
- **Tốc độ và tính khả dụng**: Chạy mượt mà trên môi trường máy chủ nội bộ hoặc triển khai Docker/Cloud, phản hồi API dưới 500ms cho các tác vụ thông thường.

### 5.2. Cơ sở dữ liệu chuẩn hóa (Database & Migrations)
- **Cơ sở dữ liệu SQL Server 2022**: Bao gồm 17 bảng dữ liệu quan hệ, được chuẩn hóa từ khóa ngoại (Foreign Keys), chỉ mục (Indexes) đến các ràng buộc toàn vẹn dữ liệu (Constraints).
- **Bộ Scripts SQL**: File tạo cấu trúc (`schema.sql`), các file cập nhật dữ liệu (`migrations/`), và script tạo tài khoản/dữ liệu demo sẵn sàng vận hành.

### 5.3. Bộ kiểm thử tự động (Automated Test Suites)
- **Bộ kiểm thử Backend (80+ test cases)**: Kiểm tra xác thực (Validation), bảo mật phân quyền (RBAC), quy trình thanh toán (Billing), kiểm duyệt tin (Moderation), và giữ lịch phỏng vấn.
- **Bộ kiểm thử API & UI Smoke**: Script tự động mô phỏng các luồng nghiệp vụ end-to-end từ lúc đăng ký đến khi nộp đơn và phỏng vấn.

### 5.4. Bộ tài liệu kỹ thuật & Báo cáo đồ án (Documentation)
1. **Báo cáo đồ án môn học**: Báo cáo phân tích thiết kế hệ thống theo phương pháp hướng đối tượng:
   - Sơ đồ ca sử dụng (Use Case Diagrams) & Đặc tả Use Case chi tiết.
   - Sơ đồ hoạt động (Activity Diagrams) cho các luồng nghiệp vụ chính.
   - Sơ đồ lớp (Class Diagram) và Sơ đồ tuần tự (Sequence Diagram).
   - Thiết kế cơ sở dữ liệu quan hệ (ERD Diagram & Data Dictionary).
2. **Tài liệu đặc tả API (API Specifications)**: Danh sách đầy đủ các endpoint HTTP, phương thức (GET/POST/PUT/PATCH/DELETE), dữ liệu đầu vào (Request Body) và phản hồi chuẩn (Response).
3. **Tài liệu Hướng dẫn triển khai**: Hướng dẫn cài đặt môi trường (Node.js, JDK 17, SQL Server), cấu hình file properties và lệnh khởi chạy 1-click.
4. **Tài liệu Hướng dẫn sử dụng**: Sổ tay thao tác chi tiết kèm hình ảnh minh họa cho cả 3 nhóm người dùng: Ứng viên, Doanh nghiệp và Quản trị viên.

---

## 6. PROMPT THỰC THI CHUẨN ĐỂ SAO CHÉP KHI TIẾP TỤC PHÁT TRIỂN

Sao chép toàn bộ khối bên dưới để giao việc cho AI Agent hoặc lập trình viên thực hiện tiếp các đợt phát triển tiếp theo:

```text
Bạn đóng vai trò Full-stack Developer, BA và QA cho dự án JobPortal V2 hiện có.

Hãy tiếp tục phát triển trên mã nguồn hiện tại dựa trên các tài liệu đã có:
1. README.md và TIEN_DO_HOAN_THIEN_JOBPORTAL.md (xác nhận Đợt 1 đã hoàn thành).
2. BA_DANH_GIA_HIEN_TRANG_VA_KE_HOACH_JOBPORTAL.md và PROMPT_TIEP_TUC_PHAT_TRIEN_JOBPORTAL.md.
3. CHOT_PHAM_VI_THIET_KE_OOAD_VA_DONG_BO_JOBPORTAL_V2.md (chốt phạm vi, quy tắc GPKD, pipeline 5 bước, ERD 17 bảng).

NGUYÊN TẮC BẮT BUỘC:
- Làm việc trực tiếp trên mã nguồn thực tế (React 19 + Spring Boot + SQL Server 17 bảng).
- Không tự xóa hay làm hỏng dữ liệu trong database backend hiện có.
- Mỗi thay đổi phải có kiểm thử tương ứng (JUnit test hoặc script smoke API) và chạy xác minh trước khi báo hoàn thành.
- Cập nhật nhật ký công việc vào file TIEN_DO_HOAN_THIEN_JOBPORTAL.md.

PHẠM VI TRIỂN KHAI:
Hãy thực hiện ĐỢT 2 — KHÉP KÍN NGHIỆP VỤ ỨNG TUYỂN VÀ DỮ LIỆU NGHIỆM THU:
1. Pipeline ứng tuyển: Bổ sung trạng thái "Đã duyệt" (APPROVED) nằm giữa VIEWED và INTERVIEW. Cập nhật schema, enum/status backend, giao diện ứng viên & NTD, email notification.
2. Snapshot CV: Khi ứng viên nộp đơn, lưu ảnh chụp thông tin CV (hoặc liên kết file cố định) vào bảng đơn ứng tuyển để bảo toàn hồ sơ gốc.
3. Bộ dữ liệu Seed nghiệm thu: Tạo script nạp dữ liệu mẫu trên SQL Server đảm bảo đủ 3 vai trò, đủ trạng thái tin (thường, VIP còn hạn, VIP hết hạn, bị chặn), đủ trạng thái đơn ứng tuyển để sẵn sàng chạy kiểm thử UAT.

Sau khi hoàn thành, hãy chạy build, chạy test backend, kiểm tra API và cập nhật báo cáo tiến độ chi tiết.
```
