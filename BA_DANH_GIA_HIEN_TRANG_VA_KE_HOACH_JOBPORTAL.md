> **Tài liệu lịch sử của bản JobPortal V2 17 bảng.** Phạm vi hiện tại đã chuyển sang `WebsiteTimViecLam` 13 bảng; xem [README](README.md) và [tiến độ hiện tại](TIEN_DO_HOAN_THIEN_JOBPORTAL.md). Không áp dụng schema/migration hoặc kế hoạch V2 nguyên trạng lên database 13 bảng.

# Báo cáo BA: hiện trạng và kế hoạch hoàn thiện JobPortal V2

- Ngày rà soát: **12/10/2026**, múi giờ Việt Nam (Asia/Saigon).
- Phạm vi: mã nguồn ứng dụng trong `jobportal-v2`, cấu hình, hai schema, dữ liệu H2 hiện có, script chạy và kiểm thử.
- Mục tiêu: trả lời **đã làm tới đâu, dữ liệu đang ra sao, cấu trúc website thế nào, cần làm gì tiếp và đầu ra cần bàn giao**.
- Cơ sở đối chiếu: [yêu cầu nghiệp vụ gốc](<../trang việc làm.md>), [định hướng UI/UX](../THIET_KE_GIAO_DIEN_UIUX.md), [README](README.md), mã nguồn và database thực.
- Đây là đánh giá hiện trạng và đề xuất kế hoạch. Các chức năng đề xuất trong tài liệu chưa được triển khai trong đợt rà soát này.

## 1. Kết luận về mức độ hoàn thành

**Website đã có một MVP với nhiều chức năng nối frontend, API và database.** Ba vai trò ứng viên, nhà tuyển dụng và admin đều đã có khu vực làm việc. Phần còn lại tập trung vào khép kín quy tắc nghiệp vụ, tích hợp dịch vụ ngoài, dữ liệu nghiệm thu và kiểm chứng vận hành.

| Góc nhìn | Hiện trạng | Kết luận BA |
| --- | --- | --- |
| Giao diện | Có trang công khai, đăng nhập/đăng ký, dashboard theo vai trò, tạo/xem/in CV, quản trị nội dung và gói | Đã có nền tảng giao diện thực tế để tiếp tục hoàn thiện |
| Backend | 21 file Java nguồn, 11 controller, 72 mapping HTTP | Có xử lý nghiệp vụ và kiểm tra quyền; còn các điểm cần sửa ở kiểm duyệt, dữ liệu lịch sử và đầu vào |
| Dữ liệu | 16 bảng; database lưu trên đĩa; có dữ liệu demo và dấu vết kiểm thử | Có cấu trúc và dữ liệu sử dụng được cho phát triển; chưa đủ để nghiệm thu tất cả tình huống |
| Tích hợp ngoài | Có điểm nối SMTP và chuyển khoản thủ công; chưa có OAuth, OTP, MoMo, VNPay | Chưa đáp ứng toàn bộ tài liệu yêu cầu gốc |
| Chất lượng | Build frontend thành công; 4 kiểm thử backend hiện có đạt | Bằng chứng này mới bao phủ build và một số quy tắc billing |
| Triển khai | Có script local, profile SQL Server và hướng dẫn cấu hình | Chưa có bằng chứng nghiệm thu SQL Server, 100 người dùng đồng thời hoặc môi trường production |

**Không quy đổi thành phần trăm hoàn thành:** dự án chưa có danh sách yêu cầu với trọng số và tiêu chí nghiệm thu được chốt. Số lượng màn hình hoặc endpoint không phản ánh độ hoàn thành nghiệp vụ.

Ưu tiên tiếp theo:

1. Chốt các quy tắc còn khác với yêu cầu gốc: trạng thái ứng tuyển, xác thực doanh nghiệp, vị trí VIP và phạm vi người dùng mục tiêu.
2. Sửa lỗi nghiệp vụ có bằng chứng trong code, đặc biệt quyền đóng tin của admin và lưu lịch phỏng vấn.
3. Chuẩn bị dữ liệu nghiệm thu độc lập và kiểm thử các luồng xuyên suốt.
4. Hoàn thiện các tích hợp bắt buộc rồi kiểm chứng triển khai.

## 2. Phạm vi và bằng chứng kiểm tra

Đã rà soát các nhóm mã nguồn ứng dụng: toàn bộ Java chính, frontend React/JS/CSS, test billing, script API/UI/load, cấu hình build/datasource và schema H2/SQL Server. Phụ lục cuối tài liệu là bản đồ file để tìm chỗ triển khai.

Trong tài liệu: NTD = nhà tuyển dụng; MVP = bản sản phẩm có các luồng cốt lõi; UAT = kiểm thử nghiệm thu theo tình huống người dùng; API = giao diện trao đổi dữ liệu giữa frontend và backend.

Các thư mục `node_modules`, `target`, `dist` chứa thư viện hoặc sản phẩm build; không được coi là chức năng tự phát triển. Báo cáo test có sẵn chỉ là bằng chứng lịch sử khi chưa chạy lại.

| Kiểm tra trong đợt này | Kết quả | Phạm vi chứng minh |
| --- | --- | --- |
| `frontend: npm run build` | **PASS** | Mã frontend build được; chưa chứng minh mọi thao tác trên trình duyệt đều đúng |
| `backend: .\mvnw.cmd -o test` | **PASS: 4 test, 0 failure, 0 error** | Kiểm tra billing trên H2 trong bộ nhớ, không dùng database dữ liệu hiện tại |
| Đọc database H2 thực | **Thành công qua bản sao chỉ đọc** | Thống kê dữ liệu và tính nhất quán tại thời điểm chụp |
| HTTP frontend tại cổng 5174 | Trả HTTP 200 | Máy chủ giao diện phản hồi |
| Các API công khai tại cổng 8081 | Không nhận được phản hồi trong thời hạn kiểm tra | Chưa xác nhận backend đang phục vụ được ở thời điểm rà soát |
| API smoke/UI smoke | Đã đọc script; **không chạy lại trong đợt này** | Các script tạo tài khoản/CV/đơn; cần chạy trên môi trường test riêng |
| SQL Server, SMTP thực, OAuth/OTP, cổng thanh toán | Chưa nghiệm thu | Không kết luận đã hoạt động ngoài môi trường local |

Lần build frontend đầu bị sandbox chặn tạo tiến trình con (`spawn EPERM`); chạy lại với quyền thực thi phù hợp đã thành công. Đây là giới hạn môi trường kiểm tra, không phải lỗi build của ứng dụng.

Database gốc không bị reset hoặc seed lại. Không đưa mật khẩu, hash mật khẩu, token phiên hoặc thông tin cá nhân chi tiết vào báo cáo.

## 3. Cấu trúc hệ thống hiện tại và hướng hoàn thiện

### 3.1. Kiến trúc đang có

```mermaid
flowchart LR
    U["Người dùng: khách / ứng viên / NTD / admin"] --> F["React + React Router"]
    F -->|"HTTP /api; cookie phiên"| B["Spring Boot REST API"]
    B --> D["JDBC: H2 local / profile SQL Server"]
    B --> S["File CV và GPKD trong data/uploads"]
    B -->|"Sau commit, khi bật cấu hình"| E["SMTP"]
    A["Admin đối chiếu chuyển khoản"] --> B
```

- Frontend: React 19, React Router 7, Vite, CSS riêng, icon Lucide. Phiên bản khai báo nằm trong `frontend/package.json`; build lần này dùng Vite 8.3.2 từ thư viện đã cài.
- Backend: Spring Boot 4.1.1, cấu hình biên dịch Java 17, JDBC và Bean Validation. Lần test này chạy trên Java 26 của máy kiểm tra.
- Auth: BCrypt; cookie `HttpOnly`, `SameSite=Lax`; database lưu hash token; phiên có hạn 7 ngày. `Secure` phụ thuộc cấu hình.
- API kiểm tra vai trò và quyền sở hữu trong từng controller/service.
- Database local: H2 dạng file, chế độ tương thích MSSQLServer. Có driver và profile SQL Server riêng.
- Upload: nằm ngoài frontend công khai; tải qua endpoint có kiểm tra quyền.
- Chưa thấy tích hợp OAuth/OTP, webhook thanh toán, hàng đợi email hoặc hệ thống migration có phiên bản.

### 3.2. Cấu trúc thư mục

```text
jobportal-v2/
├── frontend/
│   ├── src/                 React pages, dashboard, panels, API helper, CSS
│   ├── scripts/ui-smoke.mjs  Kiểm thử trình duyệt
│   ├── package.json         Dependencies và lệnh dev/build/test
│   └── vite.config.js       Proxy /api tới backend local
├── backend/
│   ├── src/main/java/vn/jobportal/
│   │                        Controllers và services
│   ├── src/main/resources/
│   │   ├── schema.sql       Schema H2
│   │   ├── application.properties
│   │   └── application-sqlserver.properties
│   ├── src/test/java/vn/jobportal/BillingIntegrationTest.java
│   ├── sqlserver/schema.sql Schema SQL Server
│   ├── data/                Database và uploads local
│   └── pom.xml              Build backend
├── scripts/
│   ├── smoke.mjs            Luồng API có tạo dữ liệu
│   └── load.mjs             100 GET /jobs đồng thời
├── start-dev.ps1            Build và chạy local
├── stop-dev.ps1             Dừng tiến trình local được quản lý
└── README.md
```

Hiện tại backend đặt controller và service trong cùng package; nhiều truy vấn SQL và quy tắc nghiệp vụ nằm trực tiếp trong controller. Frontend `Dashboards.jsx` chứa nhiều phân hệ trong cùng file; CSS được nạp theo thứ tự `styles.css → extra.css → reference-theme.css`, nên file sau có thể ghi đè file trước.

**Đề xuất tổ chức khi tiếp tục phát triển:** chia theo phân hệ `auth`, `candidate`, `employer`, `jobs`, `billing`, `moderation`, `content`, `notifications`; trong backend tách controller, service, repository và DTO khi độ phức tạp yêu cầu. Frontend tách dashboard theo vai trò, giữ component dùng chung. Đây là cải thiện bảo trì, không cần viết lại toàn bộ hệ thống trước khi sửa các lỗi nghiệp vụ.

### 3.3. Sitemap và đầu ra màn hình

Có **12 route cụ thể**, cùng một route bắt đường dẫn không tồn tại để chuyển về trang chủ.

| Route hiện có | Đối tượng | Đầu ra người dùng nhận được |
| --- | --- | --- |
| `/` | Tất cả | Trang chủ, tìm kiếm, tin tuyển dụng, khu vực giới thiệu CV, banner nếu có dữ liệu |
| `/jobs` | Tất cả | Danh sách có bộ lọc, số kết quả, phân trang, thao tác lưu cho ứng viên |
| `/jobs/:id` | Tất cả | Chi tiết tin, công ty, hạn nộp; modal chọn CV ứng tuyển hoặc báo cáo |
| `/companies` | Tất cả | Danh bạ doanh nghiệp, tìm kiếm, số vị trí mở |
| `/companies/:id` | Tất cả | Hồ sơ doanh nghiệp và các việc đang mở |
| `/pricing` | Tất cả | Danh sách gói, giá, quyền lợi, trạng thái khả dụng thanh toán |
| `/articles` | Tất cả | Danh sách bài đã xuất bản |
| `/articles/:id` | Tất cả | Nội dung bài viết |
| `/login` | Chưa đăng nhập | Đăng nhập bằng email/mật khẩu |
| `/register` | Chưa đăng nhập | Tạo tài khoản ứng viên hoặc NTD; NTD tạo kèm công ty |
| `/resumes/:id` | Đăng nhập và có quyền | Bản CV trực tuyến; in hoặc lưu PDF qua trình duyệt |
| `/dashboard` | Đăng nhập | Không gian làm việc theo vai trò; tab qua query string |

Các tab đang có:

| Vai trò | Các tab |
| --- | --- |
| Ứng viên: 6 tab | Tổng quan; Hồ sơ & CV; Đã ứng tuyển; Việc đã lưu; Thông báo; Tài khoản |
| NTD: 7 tab | Tổng quan; Doanh nghiệp; Tin tuyển dụng; Ứng viên; Gói dịch vụ; Thông báo; Tài khoản |
| Admin: 11 tab | Tổng quan; Duyệt doanh nghiệp; Người dùng; Tin tuyển dụng; Báo cáo vi phạm; Từ cấm; Gói & Thanh toán; Nội dung & Banner; Mẫu email; Thông báo; Tài khoản |

Màn hình cần bổ sung theo kế hoạch: callback OAuth, OTP khi triển khai xác thực ngoài; kết quả thanh toán khi nối gateway; màn 404; lịch sử xử lý và lịch phỏng vấn khi bổ sung các luồng tương ứng. Quên mật khẩu là đề xuất sử dụng thực tế, chưa nằm rõ trong yêu cầu gốc.

### 3.4. Ma trận quyền hiện tại

| Thao tác | Khách | Ứng viên | NTD | Admin |
| --- | --- | --- | --- | --- |
| Tìm việc, xem công ty, giá, bài đã xuất bản | Có | Có | Có | Có |
| Tạo/sửa CV, lưu tin, ứng tuyển | Không | Dữ liệu của mình | Không | Không |
| Xem/tải CV | Không | CV của mình | CV đã dùng nộp đơn vào công ty mình | Không có quyền xem CV mặc định |
| Quản lý công ty và tin | Không | Không | Công ty của mình | Có quyền duyệt công ty/đóng tin qua chức năng admin |
| Xem và đổi trạng thái đơn | Không | Xem đơn của mình | Đơn vào công ty mình | Không có endpoint đổi trạng thái tuyển dụng |
| Xem GPKD | Không | Không | GPKD công ty mình | Có |
| Tạo/hủy đơn mua gói | Không | Không | Đơn của mình; hủy khi còn PENDING | Xác nhận thanh toán |
| Người dùng, từ cấm, báo cáo, CMS, mẫu email | Không | Không | Không | Có |
| Xem/đánh dấu thông báo, sửa tên/đổi mật khẩu | Không | Dữ liệu của mình | Dữ liệu của mình | Dữ liệu của mình |

Nguồn: `SessionService`, `ResumeAccessService`, các controller tương ứng. Quyền xem CV được giới hạn theo đơn ứng tuyển, đáp ứng nguyên tắc riêng tư trong yêu cầu gốc.

### 3.5. Bản đồ API hiện có

Tất cả đường dẫn dưới đây bắt đầu bằng `/api`. GET dùng để đọc; POST tạo hoặc thực hiện hành động; PUT cập nhật nội dung; PATCH thay đổi một phần/trạng thái; DELETE xóa hoặc bỏ liên kết.

| Phân hệ | Số mapping | Đường dẫn và thao tác chính |
| --- | ---: | --- |
| Auth | 6 | POST `/auth/register`, `/auth/login`, `/auth/logout`, `/auth/password`; GET `/auth/me`; PATCH `/auth/profile` |
| Public | 5 | GET `/jobs`, `/jobs/{id}`, `/companies`, `/companies/{id}`, `/filters` |
| Candidate | 10 | GET/POST `/candidate/resumes`; PUT/DELETE `/candidate/resumes/{id}`; GET/POST `/candidate/applications`; GET `/candidate/bookmarks`; POST/DELETE bookmark theo job; GET `/candidate/recommendations` |
| Employer | 8 | GET/PUT `/employer/company`; GET/POST `/employer/jobs`; PUT job theo id; PATCH job status; GET/PATCH applications |
| Admin lõi | 10 | Overview, users/status, companies/verification, jobs/close, blacklist GET/POST/DELETE |
| Files | 4 | POST/GET `/files/resumes/{id}`; POST `/files/license`; GET `/files/licenses/{companyId}` |
| Resume preview | 1 | GET `/resumes/{id}` |
| Notifications | 3 | GET `/notifications`, `/notifications/count`; PATCH `/notifications/{id}/seen` |
| Reports | 3 | POST `/jobs/{id}/reports`; GET `/admin/reports`; PATCH report review |
| Content | 13 | Public articles/detail/banners; admin CRUD articles/banners; GET/PUT email templates |
| Billing | 9 | Public plans; employer subscriptions/orders/cancel; admin plans GET/POST/PUT, orders GET/confirm |

Danh sách jobs và companies public trả `{items, total, page, pageSize}`; các endpoint chi tiết trả cấu trúc riêng; nhiều danh sách khác trả mảng. Auth dùng tên trường camelCase, dữ liệu từ JDBC thường dùng snake_case. API contract cần ghi rõ từng schema và lỗi, thay vì để frontend tự suy luận.

## 4. Đối chiếu yêu cầu gốc với mã nguồn

Quy ước: **Có** = thấy xử lý trong code; **Một phần** = còn thiếu phạm vi hoặc phụ thuộc cấu hình/nghiệm thu; **Chưa có** = chưa thấy triển khai. “Có” không đồng nghĩa mọi trường hợp đã kiểm thử đạt.

| ID | Yêu cầu | Hiện trạng | Phần cần hoàn thiện / bằng chứng |
| --- | --- | --- | --- |
| BR-01 | Đa ngành, trọng tâm văn phòng/full-time | Một phần | Có ngành và tin mẫu đa ngành; chưa có trường loại hợp đồng/full-time riêng. `jobs`, `DemoSeed` |
| BR-02 | Tối thiểu 100 người dùng đồng thời | Một phần | `load.mjs` chỉ gửi 100 GET cùng lúc; chưa mô phỏng 100 phiên có nhiều thao tác |
| BR-03 | Thu phí qua membership/subscription | Có nền tảng | Có plans, orders, subscriptions; quyền trả phí hiện tập trung vào featured |
| BR-04 | Gmail/Google, Facebook, số điện thoại OTP | Chưa có | Chỉ email/mật khẩu; lời nhắc trên trang auth không phải tích hợp OAuth/OTP |
| BR-05 | Upload CV PDF/Word | Có | PDF/DOC/DOCX, tối đa 5 MB, kiểm tra nội dung định dạng. `FileController` |
| BR-06 | Tạo/chỉnh sửa CV trực tuyến | Có mức cơ bản | Form văn bản cho giới thiệu, kỹ năng, kinh nghiệm, học vấn; một bố cục in. Không phải editor kéo thả |
| BR-07 | Tìm/lọc từ khóa, địa điểm, lương, kinh nghiệm, hình thức | Có | Có bộ lọc và phân trang; lương là ngưỡng `minSalary`, kinh nghiệm là tìm chuỗi. `PublicController`, `CareerJobs` |
| BR-08 | Lưu tin và nộp hồ sơ trực tiếp | Có | Kiểm tra CV thuộc ứng viên; chống nộp trùng bằng code và UNIQUE |
| BR-09 | Theo dõi Đã xem → Đã duyệt → Hẹn phỏng vấn → Từ chối | Một phần | Có NEW/VIEWED/INTERVIEW/REJECTED/HIRED; thiếu trạng thái Đã duyệt trong pipeline tuyển dụng |
| BR-10 | Upload GPKD và admin phê duyệt | Có | Upload chuyển PENDING; admin duyệt khi có file. Chưa chốt ảnh hưởng trạng thái xác thực tới quyền đăng tin |
| BR-11 | Tùy chỉnh hồ sơ công ty | Có mức cơ bản | Tên, giới thiệu, địa điểm, website; chưa có logo/cover/branding nâng cao |
| BR-12 | Tin xuất bản ngay, lọc từ cấm, yêu cầu sửa | Có | Backend chặn từ cấm và UI hiển thị lỗi yêu cầu sửa; kiểm tra ngay trong lúc nhập là cải thiện UX tùy chọn |
| BR-13 | Danh sách ứng viên và chỉ xem CV đã nộp vào công ty | Có | Truy vấn theo owner công ty; dùng chung kiểm tra quyền cho preview và tải file |
| BR-14 | Liên hệ trực tiếp qua Gmail | Có mức cơ bản | UI mở Gmail compose tới email ứng viên; người dùng gửi trong Gmail. Gmail API/lịch sử trao đổi là mở rộng nếu có nhu cầu, chưa bắt buộc rõ trong bản gốc |
| BR-15 | Tự động email khi đổi trạng thái | Một phần | Có event sau commit và template; cần cấu hình SMTP và kiểm thử gửi thật; chưa retry/audit gửi |
| BR-16 | Pop-up nhập thời gian, địa điểm/link phỏng vấn | Có | UI/API có trường bắt buộc; chưa kiểm tra lịch tương lai, đổi lịch và lịch sử |
| BR-17 | MoMo, VNPay, chuyển khoản QR | Một phần | Chuyển khoản thủ công có điều kiện cấu hình; QR là URL HTTPS cấu hình sẵn; chưa có hai gateway |
| BR-18 | Tự kích hoạt gói sau thanh toán thành công | Một phần | Tạo subscription cùng transaction sau khi admin xác nhận; chưa tự nhận sự kiện từ gateway/ngân hàng |
| BR-19 | VIP ưu tiên Trang 1 / Top Jobs | Một phần | Sắp VIP trước tin thường; chưa bảo đảm mọi VIP nằm Trang 1 khi số VIP vượt pageSize 12 |
| BR-20 | Đề xuất tự động cho ứng viên phù hợp | Có mức cơ bản | Ghép kỹ năng bằng từ khóa với tin VIP; lấy tối đa 100 tin mới, trả tối đa 6 kết quả |
| BR-21 | Hết VIP trở về thường, từ Trang 2; dừng đề xuất; không xóa/ẩn tin | Một phần | Dừng ưu tiên/đề xuất đúng điều kiện thời gian; không ẩn vì hết VIP. Chưa có quy tắc bắt buộc về Trang 2 |
| BR-22 | Admin quản lý tài khoản và GPKD | Có | Khóa/mở user; duyệt/từ chối GPKD. Chưa có lý do quyết định và audit đầy đủ |
| BR-23 | Quản lý tin, báo cáo và blacklist | Có mức cơ bản | Đóng tin; đánh dấu report REVIEWED; CRUD từ cấm. Quyền đóng tin còn bị NTD mở lại |
| BR-24 | Cấu hình gói và quyền lợi VIP | Có mức cơ bản | Giá, thời hạn, enabled, featured; chưa có quota hoặc nhiều loại entitlement |
| BR-25 | Banner, blog/tin tức, mẫu email | Có | Có CRUD và trạng thái xuất bản/bật tắt; database hiện chưa có bài/banner |
| BR-26 | Chuông thông báo | Có | Đếm chưa đọc, danh sách, đánh dấu đã đọc; polling 30 giây; cần phân trang lịch sử |

Khác biệt định hướng cần chốt: yêu cầu nghiệp vụ gốc ưu tiên tuyển dụng văn phòng/full-time, tài liệu UI/UX lại định vị việc làm sinh viên/part-time và TIMVIEC247; code hiện dùng tên **JobPortal** và theme xanh lá. Đây là vấn đề thống nhất sản phẩm, không tự coi mọi khác biệt màu/tên là lỗi code.

## 5. Dữ liệu hiện tại

### 5.1. Mô hình 16 bảng

| Bảng | Ý nghĩa | Khóa/quan hệ chính và dữ liệu quan trọng |
| --- | --- | --- |
| `users` | Tài khoản | Email UNIQUE; role CANDIDATE/EMPLOYER/ADMIN; status ACTIVE/LOCKED; password_hash |
| `sessions` | Phiên đăng nhập | PK token_hash; FK user_id; expires_at; xóa theo user khi xóa user |
| `companies` | Doanh nghiệp | owner_id UNIQUE → users; verification; license_path |
| `jobs` | Tin tuyển dụng | company_id → companies; nội dung, lương, ngành, work_type, status, hạn nộp |
| `resumes` | CV | user_id → users; các phần văn bản và đường dẫn file |
| `applications` | Đơn ứng tuyển | FK job/resume/candidate; UNIQUE(candidate_id, job_id); status, lịch phỏng vấn |
| `bookmarks` | Tin đã lưu | PK(user_id, job_id); FK user/job |
| `notifications` | Thông báo | user_id → users; title/body/seen/created_at |
| `blacklist` | Từ cấm | term UNIQUE |
| `job_reports` | Báo cáo vi phạm | FK job/reporter; UNIQUE(job_id, reporter_id); OPEN/REVIEWED |
| `plans` | Gói dịch vụ | Giá ≥ 0; duration_days 1–365; featured/enabled |
| `payment_orders` | Đơn thanh toán | FK employer/plan/admin xác nhận; reference UNIQUE; snapshot giá/thời hạn/featured |
| `subscriptions` | Quyền sử dụng gói | FK company/plan/order; order_id UNIQUE; starts_at/ends_at/featured |
| `articles` | Blog/tin tức | title/excerpt/body/published |
| `banners` | Banner | title/subtitle/target_url/enabled |
| `email_templates` | Mẫu email | PK code; subject/body; biến thay thế theo event |

```mermaid
erDiagram
    users ||--o{ sessions : has
    users ||--o| companies : owns
    companies ||--o{ jobs : publishes
    users ||--o{ resumes : creates
    users ||--o{ applications : submits
    jobs ||--o{ applications : receives
    resumes ||--o{ applications : used_in
    users ||--o{ bookmarks : saves
    jobs ||--o{ bookmarks : saved_as
    users ||--o{ notifications : receives
    users ||--o{ job_reports : reports
    jobs ||--o{ job_reports : flagged
    users ||--o{ payment_orders : orders
    plans ||--o{ payment_orders : selected
    users o|--o{ payment_orders : confirms
    payment_orders ||--o| subscriptions : activates
    companies ||--o{ subscriptions : holds
    plans ||--o{ subscriptions : defines
```

ERD thể hiện các bảng có quan hệ FK; blacklist, articles, banners và email_templates là các bảng cấu hình/nội dung độc lập. Code giới hạn vai trò ở tầng ứng dụng; FK trỏ đến users không tự bảo đảm owner là NTD hoặc resume owner là ứng viên.

### 5.2. Thống kê database thực ngày 12/10/2026

Nguồn: `backend/data/jobportal.mv.db`, kiểm tra lúc **20:27 ngày 12/10/2026 (UTC+7)**, đọc bằng H2 JDBC trên bản sao với `ACCESS_MODE_DATA=r;IFEXISTS=TRUE`. Kiểm tra hash trước/sau cho thấy file gốc không thay đổi trong quá trình kiểm tra. Số liệu là một snapshot, có thể thay đổi khi người dùng tiếp tục thao tác.

| Bảng | Số bản ghi | Phân bố / ý nghĩa |
| --- | ---: | --- |
| users | 16 | 11 ứng viên, 4 NTD, 1 admin; tất cả ACTIVE |
| sessions | 34 | Tại thời điểm kiểm tra: 34 hết hạn, 0 còn hiệu lực |
| companies | 4 | Tất cả PENDING; 0 có GPKD |
| jobs | 6 | Tất cả OPEN, thuộc một công ty seed; hạn nộp 14/11/2026 |
| resumes | 11 | 4 có file đính kèm |
| applications | 11 | NEW: 6; INTERVIEW: 5; các trạng thái khác: 0 |
| bookmarks | 10 | 10 liên kết giữa tài khoản và tin đã lưu |
| notifications | 21 | 19 chưa đọc, 2 đã đọc |
| blacklist | 0 | Cơ chế có code nhưng hiện không có từ nào để chặn |
| job_reports | 4 | Tất cả REVIEWED; lý do có dấu vết smoke test |
| plans | 2 | Tiêu chuẩn: 0 đồng/30 ngày; Ưu tiên: 490.000 đồng/30 ngày |
| payment_orders | 0 | Chưa có đơn mua gói trong database này |
| subscriptions | 0 | Chưa có quyền VIP được ghi nhận |
| articles | 0 | Chưa có bài viết |
| banners | 0 | Chưa có banner CMS |
| email_templates | 2 | APPLICATION_NEW và APPLICATION_STATUS |

Nhận xét BA:

- Mẫu định danh tài khoản phù hợp với **3 tài khoản seed + 5 ứng viên smoke + 3 NTD kiểm thử quyền + 5 ứng viên UI**. Đây là dấu vết dữ liệu demo/kiểm thử; không xem 16 tài khoản là 16 khách hàng thực.
- 6 tin được tạo ngày 05/10/2026, vẫn trong hạn tại ngày rà soát. Ba công ty còn lại chưa có tin.
- 11 đơn đều vào công ty seed; 10 đơn tập trung ở một tin và 1 đơn ở một tin khác. Chưa đại diện tốt cho tuyển dụng nhiều doanh nghiệp.
- 5 đơn INTERVIEW đều có thời gian và địa điểm; chưa có mẫu HIRED, REJECTED hay VIEWED để nghiệm thu UI.
- Vì không có subscription, danh sách gợi ý dành riêng cho VIP dự kiến rỗng với dữ liệu này; cần kiểm tra lại qua API khi backend hoạt động.
- Doanh nghiệp PENDING vẫn có thể có tin công khai theo truy vấn hiện tại. Xác thực hiện chủ yếu ảnh hưởng nhãn hiển thị, chưa được dùng làm điều kiện đăng tin/ứng tuyển.
- Danh sách blog/banner rỗng là thiếu nội dung trong DB; không phải bằng chứng chức năng CMS chưa được viết.
- Tất cả session hết hạn: cần đăng nhập lại, không đồng nghĩa tài khoản bị khóa.
- SMTP mặc định tắt trong code và script demo. Không suy ra trạng thái môi trường đang chạy nếu chưa đọc được cấu hình runtime.

### 5.3. Tính nhất quán dữ liệu đã kiểm tra

| Hạng mục | Kết quả snapshot | Kết luận |
| --- | --- | --- |
| Tham chiếu bản ghi cha không tồn tại | 0 | Chưa thấy orphan trong dữ liệu được kiểm tra |
| Đơn dùng CV không thuộc candidate_id | 0 | Dữ liệu hiện khớp chủ CV |
| Vai trò chủ công ty/chủ CV sai | 0 | Dữ liệu hiện phù hợp vai trò |
| Khoảng lương không hợp lệ | 0 | Không thấy khoảng lương sai trong 6 tin |
| File CV được tham chiếu | 4 | Có 4 PDF vật lý tương ứng |
| File được tham chiếu nhưng bị thiếu | 0 | Chưa thấy liên kết hỏng trong snapshot |
| File upload không được tham chiếu | 0 | Chưa thấy file thừa trong lần rà soát |
| Constraint thực của H2 | PK 16; FK 18; CHECK 10; UNIQUE 7 | Các constraint kiểm tra được đều đang được enforce |

Các kết quả trên chỉ chứng minh dữ liệu hiện tại. Ví dụ, chưa có file thừa không loại trừ khả năng code tạo file thừa khi người dùng upload thay thế nhiều lần.

### 5.4. Seed và SQL Server

- `DemoSeed` chỉ hoạt động khi bật `app.demo-seed`; cần mật khẩu demo hợp lệ.
- Gói và mẫu email được bổ sung nếu từng bảng tương ứng rỗng; tài khoản/công ty/tin mẫu chỉ được tạo khi bảng users rỗng. Vì vậy điều kiện seed không hoàn toàn giống nhau cho mọi nhóm bảng.
- Đổi mật khẩu seed trong cấu hình không đổi mật khẩu tài khoản đã tồn tại.
- Tin mẫu có hạn bằng ngày seed + 40 ngày; dữ liệu demo sẽ tự hết hạn theo thời gian.
- Seeder chưa có transaction bao trùm. Nếu gián đoạn sau khi tạo một tài khoản, lần chạy sau có thể dừng vì users đã có dữ liệu và để thiếu phần demo còn lại; nên khởi tạo theo khóa một cách idempotent và có transaction.
- Hai schema cùng mô hình 16 bảng; H2 dùng VARCHAR/BOOLEAN/TIMESTAMP, SQL Server dùng NVARCHAR/BIT/DATETIME2 và filtered unique index cho mã xác nhận thanh toán.
- SQL Server dùng `SYSUTCDATETIME()` cho nhiều created_at; code cũng dùng `CURRENT_TIMESTAMP` và `LocalDateTime` không mang múi giờ. Cần thống nhất UTC hoặc quy tắc chuyển đổi, đặc biệt lịch phỏng vấn và hạn gói.
- `spring.sql.init.mode=always` của H2 không thay thế migration; `CREATE TABLE IF NOT EXISTS` không tự sửa các cột trong bảng đã có. SQL Server tắt khởi tạo schema tự động.
- Chưa có bằng chứng kiểm thử SQL Server thực; chế độ tương thích H2 không thay thế được kiểm thử SQL Server.

**Đầu ra dữ liệu cần có:** bộ seed nghiệm thu có phiên bản, tách dữ liệu demo/UAT/production, dictionary dữ liệu, ERD, migration, chính sách backup/restore và xử lý file khi đổi/xóa CV/GPKD.

## 6. Luồng nghiệp vụ và các quyết định phải chốt

### 6.1. Luồng ứng viên hiện tại

Đăng ký/đăng nhập → tạo CV trực tuyến → tùy chọn upload → tìm tin → chọn CV, gửi lời nhắn → tạo đơn NEW → theo dõi cập nhật → nhận thông báo; email chỉ gửi khi SMTP bật và hoạt động.

Các quy tắc đã có:

- Chỉ ứng viên tạo CV/ứng tuyển/lưu tin; dữ liệu CV phải thuộc chính mình.
- Không nộp trùng cùng một tin.
- Tin phải OPEN và còn hạn khi ứng tuyển.
- CV đã dùng nộp đơn không thể xóa: API trả 409.
- CV đã nộp vẫn sửa được, upload file thay thế được; NTD xem nội dung hiện tại qua resume_id. Chưa có bản chụp CV tại thời điểm nộp.

### 6.2. Trạng thái ứng tuyển hiện tại

```mermaid
stateDiagram-v2
    [*] --> NEW
    NEW --> VIEWED
    NEW --> REJECTED
    VIEWED --> INTERVIEW
    VIEWED --> REJECTED
    INTERVIEW --> HIRED
    INTERVIEW --> REJECTED
    HIRED --> [*]
    REJECTED --> [*]
```

Đọc CV không tự chuyển đơn sang VIEWED; NTD phải dùng thao tác đổi trạng thái. HIRED và REJECTED là trạng thái kết thúc trong code; chưa có đổi lịch, mở lại hay rút đơn.

**Đề xuất để bám yêu cầu gốc:** bổ sung trạng thái tuyển dụng APPROVED (Đã duyệt) giữa VIEWED và INTERVIEW, cho phép từ chối ở các bước chưa kết thúc; giữ HIRED nếu chủ sản phẩm xác nhận cần. Phải cập nhật đồng thời DB constraint, state machine, nhãn UI, email và test. Không dùng nhầm APPROVED của xác thực công ty với APPROVED của ứng tuyển.

### 6.3. Luồng NTD và admin

Đăng ký NTD → tạo công ty PENDING → bổ sung hồ sơ và GPKD → admin APPROVED/REJECTED. Luồng đăng tin hiện chạy độc lập với việc duyệt GPKD: đăng ngay sau khi qua validation và kiểm tra blacklist.

Admin có thể khóa tài khoản, đóng tin và đánh dấu report đã xem xét. Cần tách **NTD tự đóng tin** với **admin chặn tin do kiểm duyệt**, vì hiện cùng dùng CLOSED nên NTD mở lại được.

### 6.4. Luồng mua gói hiện tại

```mermaid
flowchart LR
    P["Chọn gói trả phí"] --> O["Đơn PENDING; chưa VIP"]
    O --> T["NTD chuyển khoản theo thông tin cấu hình"]
    T --> C["Admin đối chiếu và nhập mã giao dịch"]
    C --> S["PAID và tạo subscription cùng transaction"]
    S --> V["Ưu tiên khi trong thời hạn"]
    V --> X["Hết hạn: mất ưu tiên; tin giữ theo hạn tuyển dụng"]
    O --> H["NTD hủy: CANCELLED"]
```

Giá, thời hạn và featured được chốt vào order; chỉnh plan sau đó không sửa order cũ. Không thể xác nhận một order nhiều lần; mã xác nhận giao dịch có unique index. Gia hạn cùng loại featured được xếp tiếp sau hạn subscription cũ khi thao tác tuần tự.

Quyền hiện tại áp dụng theo **công ty**, nên một subscription featured ảnh hưởng mọi tin đủ điều kiện của công ty. Yêu cầu cần chốt VIP bán theo công ty, theo số tin hay từng tin cụ thể.

### 6.5. Sổ quyết định BA

| Quyết định | Phương án đề xuất để lập kế hoạch | Ảnh hưởng |
| --- | --- | --- |
| Đối tượng và thương hiệu | Chọn một định vị thống nhất với yêu cầu kinh doanh; ghi riêng định hướng giao diện | Nội dung, ngành, bộ lọc, tên/logo |
| GPKD có bắt buộc trước đăng tin? | Định nghĩa rõ quyền PENDING/REJECTED; không tự đổi yêu cầu “xuất bản ngay” | API đăng tin, nhãn xác thực, seed/UAT |
| Trạng thái Đã duyệt | Bổ sung bước APPROVED nếu giữ yêu cầu gốc | UI, schema, email, state machine |
| “Đã xem” có tự động? | Chốt sự kiện mở CV hay thao tác xác nhận thủ công | Thời điểm thông báo và lịch sử |
| CV đã nộp | Đề xuất snapshot/version tại thời điểm nộp | Lưu dữ liệu/file, quyền xem và xóa |
| Quy tắc Trang 1 VIP/Trang 2 thường | Quy định quota, cách xử lý thiếu/dư VIP và bộ lọc; chưa áp dụng máy móc khi danh sách chỉ có vài tin | Query, phân trang, cam kết gói |
| Gói theo công ty hay theo tin | Nếu giữ hiện trạng, mô tả rõ quyền ở cấp công ty và hạn sử dụng | Giá, schema, order/subscription |
| Thanh toán tự động | Gateway xác thực từ backend/webhook; chuyển khoản thủ công là phương thức riêng | Payment state, đối soát, audit |
| Thời gian | Chọn chuẩn lưu và hiển thị lịch thống nhất, đề xuất lưu UTC và hiển thị Asia/Saigon | H2/SQL Server, SMTP, phỏng vấn, gói |
| Phạm vi nghiệm thu | Tách MVP local với bản đầy đủ yêu cầu gốc | Không tuyên bố đã đủ OAuth/gateway/tải khi chưa đạt |

Các phương án ở bảng này là đề xuất để chuẩn bị SRS; chưa thay thế quyết định của chủ sản phẩm.

## 7. Danh sách việc cần làm, ưu tiên và đầu ra

Quy ước: **P1** cần xử lý để nghiệm thu đúng nghiệp vụ hoặc đáp ứng yêu cầu bắt buộc; **P2** hoàn thiện sử dụng và vận hành; **P3** mở rộng theo nhu cầu. Thứ tự trong mỗi nhóm nên tính thêm phụ thuộc. Không gán P0 khi chưa có sự cố nghiêm trọng được xác minh.

Các lỗi và rủi ro trong bảng được xác định từ mã nguồn; chưa được tái hiện end-to-end trong đợt này. Mục có nội dung mở rộng phải chốt qua BA-01 trước khi đưa vào tiêu chí nghiệm thu bắt buộc.

### 7.1. P1 — quy tắc lõi, yêu cầu còn thiếu và bằng chứng nghiệm thu

| ID | Việc cần làm | Căn cứ hiện trạng | Đầu ra / tiêu chí hoàn tất |
| --- | --- | --- | --- |
| BA-01 | Chốt sổ quyết định ở mục 6.5; cập nhật yêu cầu | Có khác biệt tài liệu–code | SRS và ma trận yêu cầu được thống nhất; mỗi yêu cầu có tiêu chí chấp nhận |
| FIX-01 | Tách tin admin chặn khỏi tin NTD tự đóng | AdminController:78; EmployerController:88–94 dùng cùng CLOSED | NTD không mở lại tin bị admin chặn; admin có lý do/audit và quyền gỡ chặn |
| FIX-02 | Chốt và áp dụng tác động khóa NTD tới tin/ứng tuyển | PublicController:24, CandidateController:65 không lọc owner ACTIVE | Quy tắc thống nhất ở search/detail/company/recommendation/apply; test khóa và mở khóa |
| FIX-03 | Validation đăng ký thiếu/null password và độ dài đầu vào | AuthController:29,90; null không bị @Size chặn trước getBytes | Payload thiếu/null/sai độ dài trả lỗi 4xx rõ ràng; không 500 |
| FIX-04 | Giữ lịch phỏng vấn khi chuyển HIRED/REJECTED | EmployerController:114 ghi đè cả interview_at/place; UI chỉ gửi lịch cho INTERVIEW | Kết quả tuyển dụng không làm mất lịch đã hẹn; có lịch sử hoặc trường lịch riêng |
| FIX-05 | Sửa timeout khi API nhận signal bên ngoài | api.js:5,10; CareerJobs.jsx:124 dùng signal ngoài | Vừa hủy được request cũ vừa timeout được; không mắc ở trạng thái tải vô hạn |
| FIX-06 | Xử lý đăng xuất thất bại đúng trạng thái | App.jsx:357 nuốt lỗi rồi báo thành công | Chỉ báo đăng xuất thành công theo kết quả thích hợp; có xử lý network failure |
| APP-01 | Hoàn thiện pipeline Đã duyệt; bổ sung lịch sử nếu chốt phạm vi | EmployerController:110; schema applications chưa có APPROVED/history | DB/API/UI/email cùng bộ trạng thái; history là đề xuất cần BA-01 chốt, lưu người đổi/thời điểm/trạng thái |
| CV-01 | Chốt và triển khai snapshot/version CV đã nộp nếu được chọn | Application tham chiếu CV có thể sửa; bản gốc chưa quy định snapshot | Theo chính sách BA-01; nếu chọn snapshot thì sửa CV mới không thay đổi bản CV của đơn cũ |
| DATA-01 | Tạo seed UAT độc lập, tái lập được | Dữ liệu hiện chủ yếu smoke/UI; nhiều bảng rỗng | Seed đủ vai trò, trạng thái, file hợp lệ, VIP/expired/orders/CMS; không reset DB đang dùng |
| AUTH-01 | Tích hợp Google/Facebook/OTP theo yêu cầu gốc | Chưa có provider, callback hoặc bảng identity/OTP | Luồng xác thực thật/sandbox; xử lý hết hạn, dùng lại OTP, liên kết tài khoản và lỗi provider |
| PAY-01 | Tích hợp MoMo/VNPay và trạng thái thanh toán tự động | GatewayAvailable=false; chỉ admin confirm chuyển khoản | Sự kiện backend xác thực, chống xử lý lặp; chỉ PAID thật mới cấp gói; có kết quả và đối soát |
| MAIL-01 | Cấu hình SMTP và nghiệm thu email | EmailService:22,27; mặc định tắt, lỗi chỉ log | Email thực tới NTD/ứng viên; đúng template/lịch; có cách theo dõi và gửi lại khi thất bại |
| VIP-01 | Chốt rồi triển khai quy tắc vị trí/quyền VIP | PublicController:37; BillingService:16; khác BR-19/21 | Test VIP nhiều hơn 12, không có VIP, lọc tìm kiếm, hết hạn; mô tả gói khớp hành vi |
| DB-01 | Kiểm chứng SQL Server và thống nhất múi giờ/migration | Profile/schema có nhưng chưa có test thực | Cài DB mới, migrate, chạy luồng lõi và rollback/backup thử; tiếng Việt, unique, ngày giờ đúng |
| QA-01 | Chạy UAT/API/UI trên dữ liệu test riêng | 4 test hiện chỉ tập trung billing; smoke tạo dữ liệu | Báo cáo pass/fail theo mục 9, lỗi được đóng và có bằng chứng regression |
| PERF-01 | Nghiệm thu 100 phiên người dùng đồng thời | load.mjs chỉ kiểm tra 100 GET | Kịch bản nhiều vai trò/think time; p95, lỗi, CPU/RAM/DB; ngưỡng chấp nhận được thống nhất |

Rủi ro cần kiểm chứng thêm: xác nhận đồng thời hai order khác nhau của cùng công ty có thể cùng đọc MAX(ends_at) trước khi insert subscription (`BillingService:61–65`). Đây là **rủi ro suy ra từ code, chưa tái hiện lỗi**. Bổ sung kiểm thử đồng thời và khóa theo công ty/entitlement nếu kết quả cho thấy gia hạn chồng lấn.

### 7.2. P2 — hoàn thiện trải nghiệm, dữ liệu và vận hành

| ID | Việc cần làm | Đầu ra mong đợi |
| --- | --- | --- |
| GPKD-01 | Lý do từ chối, thời điểm/người duyệt; áp dụng chính sách xác thực đã chốt | NTD hiểu lý do, sửa và nộp lại; admin xem lịch sử |
| MOD-01 | Quyết định xử lý report và liên kết hành động kiểm duyệt | Trạng thái xử lý, kết luận, người xử lý, phản hồi; REVIEWED không chỉ là đánh dấu đã xem |
| APP-02 | Kiểm tra lịch tương lai; đổi/hủy lịch theo nghiệp vụ | Lịch hợp lệ, múi giờ rõ, thông báo cập nhật, giữ lịch sử |
| LIST-01 | Phân trang/tìm/lọc các danh sách quản lý | Truy cập được bản ghi ngoài 200 đầu; tránh lấy toàn bộ CV/đơn ở dashboard |
| NOTI-01 | Phân trang thông báo và đọc tất cả theo quyền | Xem được thông báo cũ ngoài 50 bản ghi; số chưa đọc khớp thao tác |
| SESSION-01 | Dọn phiên hết hạn với chính sách lưu giữ rõ | Session hết hạn không tích lũy vô hạn; giữ đủ dấu vết cần cho vận hành theo chính sách đã chốt |
| CV-02 | Vòng đời file khi upload thay thế/xóa hồ sơ | Không để file thừa; snapshot ứng tuyển vẫn tải được theo quyền |
| SEARCH-01 | Chuẩn hóa ngành/địa điểm/kinh nghiệm/lương; tin đóng trong bookmarks | Filter có nghĩa rõ; người dùng thấy lý do tin không còn ứng tuyển được |
| REC-01 | Kiểm chứng matching kỹ năng và giới hạn 100 tin | Không bỏ sót tin theo chính sách đã chốt; giải thích gợi ý rõ, không gọi thuật toán này là AI |
| UI-01 | Return URL sau đăng nhập, chống bấm gửi lặp, lỗi trong modal, 404 và keyboard/focus | Luồng không bị mất tin đang xem; loading/error/empty rõ ràng; modal dùng được bằng bàn phím |
| OPS-01 | Cấu hình triển khai, reverse proxy /api, HTTPS, health/log/backup và CI | Chạy frontend build cùng API đúng origin; bản triển khai có checklist và bằng chứng phục hồi |
| DOC-01 | Tài liệu API, dữ liệu, use case, quy trình vận hành | OpenAPI/API contract; data dictionary; hướng dẫn dùng ba vai trò; hướng dẫn cài mới |
| SEED-01 | Tách khởi tạo admin/cấu hình gốc khỏi demo seed | Cài mới production với DEMO_SEED=false vẫn có cách khởi tạo an toàn và quản trị gói |

### 7.3. P3 — đề xuất mở rộng, không phải tất cả đều là yêu cầu gốc

Quên mật khẩu/xác minh email, nhiều mẫu CV và dữ liệu học vấn/kinh nghiệm có cấu trúc, logo/cover công ty, báo cáo phễu tuyển dụng/doanh thu, export dữ liệu quản trị, rút đơn ứng tuyển và entitlement/quota nâng cao. Chỉ đưa vào phạm vi sau khi xác định nhu cầu và nguồn lực.

## 8. Đầu ra cụ thể của website và bộ bàn giao

### 8.1. Đầu vào – xử lý – đầu ra từng phân hệ

| Phân hệ | Đầu vào | Đầu ra chức năng cần có | Đầu ra lưu trữ / kiểm chứng |
| --- | --- | --- | --- |
| Auth/tài khoản | Email/mật khẩu hoặc danh tính provider; tên, vai trò | Tài khoản, phiên hợp lệ, profile; lỗi và giới hạn thử hợp lý | users/sessions; identity/OTP khi bổ sung; test quyền và xác thực |
| CV | Văn bản hồ sơ, file PDF/Word | CV xem/in được; file tải đúng quyền; version của bản đã nộp | resumes, file metadata/version/snapshot; kiểm tra file và quyền |
| Tìm việc | Từ khóa và filter | Danh sách đúng điều kiện, phân trang, chi tiết/hạn nộp | jobs/companies; bộ test filter, ranking, expiry |
| Lưu tin/ứng tuyển | job, CV, lời nhắn | Tin đã lưu; đơn mới; trạng thái và lịch sử | bookmarks/applications/history; chống trùng và đúng chủ CV |
| NTD/công ty | Hồ sơ công ty, GPKD, tin, cập nhật đơn | Hồ sơ thương hiệu; kết quả xác thực; tin hợp lệ; danh sách ứng viên | companies/jobs/applications; lịch sử xác thực/kiểm duyệt |
| Gói/thanh toán | plan, payment, xác nhận/webhook | Order; kết quả thanh toán; quyền gói với thời hạn rõ | payment_orders/subscriptions/payment events; đối soát và idempotency |
| Thông báo/email | Event ứng tuyển/trạng thái/thanh toán | Chuông; email đúng người, đúng nội dung, đúng lịch | notifications; email delivery/outbox khi bổ sung; retry và audit |
| Admin | Quyết định quản trị, cấu hình, report | Khóa/mở, duyệt, chặn tin, xử lý báo cáo, cấu hình gói | Audit quyết định; quyền admin; danh sách có phân trang |
| CMS | Bài viết/banner/template | Nội dung xuất bản/bật tắt đúng; email template đã kiểm tra | articles/banners/email_templates; test draft và URL |

Phần lưu trữ “history/version/events/outbox” là **đầu ra cần bổ sung theo backlog**, không phải khẳng định các bảng này đang tồn tại.

### 8.2. Bộ tài liệu và sản phẩm cần bàn giao

| Đầu ra | Nội dung tối thiểu | Điều kiện chấp nhận |
| --- | --- | --- |
| SRS/BRD cập nhật | Phạm vi, actor, quyền, quy tắc, chức năng và phi chức năng | Mọi quyết định mục 6.5 có kết luận; phân biệt bản MVP và bản đầy đủ |
| Use case/user story + tiêu chí | Luồng chính, ngoại lệ và điều kiện trước/sau | Liên kết mỗi BR với backlog và UAT |
| Sitemap/wireframe/UI spec | Trang, tab, modal và trạng thái loading/empty/error | Khớp route thực và quyền ba vai trò |
| ERD/data dictionary/migration | 16 bảng hiện có và thay đổi dự kiến, constraint/index, thời gian | DB tạo mới và nâng cấp được; không sửa tay ngoài quy trình |
| Seed demo/UAT | Dữ liệu tổng hợp đủ các trạng thái | Tái lập được, tách DB đang dùng, file đính kèm hợp lệ |
| API contract | Method/path, role, request/response, status/error | Frontend và backend thống nhất kiểu dữ liệu, cách phân trang và lỗi |
| Source/build artifact | Frontend build, backend jar, cấu hình mẫu | Build tái lập; không đóng gói DB/thông tin bí mật vào frontend |
| Báo cáo kiểm thử | Unit/integration/API/UI/UAT, SQL Server và tải | Có phiên bản/môi trường/dữ liệu/kết quả; lỗi P1 trong phạm vi đã được xử lý |
| Bộ tích hợp ngoài | OAuth/OTP/SMTP/payment configs và test evidence | Dùng provider thật/sandbox; không lấy giao diện thông báo thành công làm bằng chứng thanh toán |
| Hướng dẫn triển khai/vận hành | Cài mới, env, HTTPS/proxy, backup/restore, cập nhật và rollback | Người khác có thể triển khai và phục hồi theo tài liệu |
| Hướng dẫn sử dụng/demo | Kịch bản ứng viên → NTD → admin → thanh toán | Thực hiện được trên dữ liệu chuẩn, có kết quả kiểm chứng ở DB |

## 9. Bộ tình huống nghiệm thu đề xuất

Các tiêu chí dưới đây là đầu vào cho QA; chưa phải kết quả đã chạy trong đợt rà soát. Với quy tắc chưa chốt, kết quả mong đợi phải lấy từ BA-01.

| UAT | Kịch bản | Kết quả mong đợi |
| --- | --- | --- |
| UAT-01 | Đăng ký ứng viên/NTD; email trùng; password thiếu/null/quá dài | Tạo đúng vai trò/công ty; input sai trả 4xx; không tạo tài khoản dở dang |
| UAT-02 | Đăng nhập đúng/sai; bị khóa; hết phiên; đổi mật khẩu nhiều phiên | Kiểm tra đúng quyền/expiry; phiên khác bị thu hồi khi đổi mật khẩu |
| UAT-03 | Upload PDF/DOC/DOCX hợp lệ, sai chữ ký định dạng, >5 MB | File hợp lệ lưu được; file sai bị từ chối; không có đường dẫn công khai |
| UAT-04 | NTD A xem CV đã nộp vào A; NTD B/khách/admin thử truy cập | Chỉ actor được cấp quyền xem/tải; kiểm tra cả API và đường dẫn file |
| UAT-05 | Sửa CV sau khi ứng tuyển; thử xóa CV đã dùng | Snapshot theo chính sách đã chốt; xóa không làm mất bằng chứng đơn |
| UAT-06 | Tin mở/đóng/hết hạn; lọc phối hợp; phân trang >12 kết quả | Kết quả và tổng đếm đúng; không ứng tuyển tin không hợp lệ |
| UAT-07 | Nộp đơn bằng CV khác chủ, nộp trùng và bấm gửi nhanh nhiều lần | Không sai chủ; chỉ một đơn hợp lệ; lỗi rõ |
| UAT-08 | Mỗi bước trạng thái, nhảy bước sai, lịch tương lai/đổi lịch | State machine đúng; giữ lịch sử và lịch đã hẹn |
| UAT-09 | Upload GPKD, duyệt/từ chối/nộp lại; đổi hồ sơ sau duyệt | Quyền và quy trình đúng chính sách; lý do/người xử lý được lưu |
| UAT-10 | Blacklist ở tiêu đề/mô tả/yêu cầu/quyền lợi | Tin bị chặn, chỉ rõ cần sửa; bypass UI vẫn bị backend chặn |
| UAT-11 | Admin chặn tin; NTD cố mở lại; khóa owner và tìm/apply tin | Quyền admin và chính sách khóa có hiệu lực ở mọi điểm vào |
| UAT-12 | Report trùng, xử lý và quyết định chặn tin | Chống trùng; lưu quyết định/audit; trạng thái phản ánh xử lý |
| UAT-13 | Order PENDING/PAID/CANCELLED; xác nhận lặp; trùng mã giao dịch | Chỉ thanh toán hợp lệ cấp gói; snapshot giá/thời hạn giữ nguyên |
| UAT-14 | Hai order cùng công ty được confirm đồng thời | Không mất thời hạn gia hạn; kết quả đồng nhất với chính sách |
| UAT-15 | VIP còn hạn/hết hạn, >12 VIP, không VIP, filter hẹp | Ranking và phân trang đúng chính sách; hết VIP không xóa tin, dừng đề xuất |
| UAT-16 | OAuth/OTP/payment callback giả, lặp, hết hạn hoặc sai kết quả | Xác minh ở backend; không cấp quyền theo URL hoặc UI |
| UAT-17 | SMTP gửi được/bị lỗi; thay đổi template và lịch | Đúng người/nội dung; ứng tuyển không mất do email lỗi; có xử lý gửi lại |
| UAT-18 | Draft blog, xuất bản, banner bật/tắt, URL nguy hiểm | Nội dung công khai đúng trạng thái; URL không hợp lệ bị chặn |
| UAT-19 | >50 thông báo; >200 user/tin/order/report | Người dùng truy cập được các bản ghi ngoài trang đầu theo quyền |
| UAT-20 | Mobile, keyboard/modal, mạng chậm, API timeout, đăng xuất lỗi | Giao diện usable, trạng thái chính xác, không kẹt loading |
| UAT-21 | SQL Server: tiếng Việt, unique/null, thời gian, các luồng lõi | Hành vi tương đương đặc tả; tạo/nâng cấp schema đúng |
| UAT-22 | 100 phiên đa vai trò trên môi trường dự kiến triển khai | Đạt ngưỡng hiệu năng đã thống nhất; lưu p95/error/resource evidence |
| UAT-23 | Backup rồi restore database + uploads | Đơn, CV/GPKD, gói và liên kết file phục hồi đồng bộ |

Bốn test backend hiện có đã đạt: PENDING chưa cấp ưu tiên; confirm dùng snapshot và chống lặp; hết hạn bỏ ưu tiên/đề xuất nhưng giữ tin; một mã giao dịch không kích hoạt hai đơn. Chúng bao phủ **một phần UAT-13/UAT-15**, không thay thế các tình huống còn lại.

`scripts/smoke.mjs` có kịch bản API cho các luồng ứng viên/quyền/CV/report/CMS/tài khoản. `frontend/scripts/ui-smoke.mjs` có luồng trình duyệt và kiểm tra mobile; nhánh admin/NTD phụ thuộc DEMO_PASSWORD, thông báo PASS cuối script không tự chứng minh nhánh tùy chọn đã chạy. Các script để lại một phần tài khoản/đơn nên cần DB kiểm thử riêng và quy trình cleanup rõ.

## 10. Lộ trình triển khai đề xuất

Không gán ngày cố định khi chưa biết nhân sự và thời gian dành cho dự án. Có thể dùng các mốc sau để chia task và đo tiến độ bằng đầu ra.

| Mốc | Công việc | Phụ thuộc | Đầu ra để chuyển mốc |
| --- | --- | --- | --- |
| M1: Chốt nghiệp vụ | BA-01, DOC-01 phần đặc tả; lựa chọn provider/môi trường DB | Chủ sản phẩm thống nhất phạm vi | SRS, backlog, sơ đồ trạng thái, ma trận quyền/UAT |
| M2: Sửa lõi và dữ liệu | FIX-01…06, APP-01, CV-01 theo phạm vi đã chốt, DATA-01 | Các quyết định liên quan M1 | Core flows đúng, dữ liệu UAT đủ, regression các lỗi đã sửa |
| M3: Hoàn thiện giao dịch/thông báo | AUTH-01, PAY-01, MAIL-01, VIP-01; kiểm tra concurrent renewal | Tài khoản sandbox/config provider; chính sách VIP | Luồng bên ngoài có bằng chứng, order/subscription/email đúng |
| M4: Kiểm chứng và vận hành | DB-01, QA-01, PERF-01, OPS-01, các P2 trong phạm vi | M2/M3 và môi trường test/triển khai | UAT, SQL Server, load, backup/restore, deployment guide |
| M5: Bàn giao | Chốt tài liệu/source/artifacts/hướng dẫn | Tiêu chí nghiệm thu đạt | Bộ đầu ra mục 8.2 và biên bản nghiệm thu |

Có thể làm cấu hình SMTP, nghiên cứu provider, chuẩn hóa dữ liệu và chuẩn bị kịch bản test song song với việc sửa lõi. Kiểm thử gateway phụ thuộc sandbox; hoàn thiện state machine phụ thuộc quyết định BA; không chờ provider để mới bắt đầu sửa lỗi đang có.

Checklist hoàn tất cho bản đầy đủ yêu cầu gốc:

- [ ] Tất cả BR-01…BR-26 có kết quả nghiệm thu hoặc thay đổi phạm vi được ghi rõ.
- [ ] Các lỗi P1 và rủi ro đồng thời trong phạm vi đã được xử lý/kiểm chứng.
- [ ] Google/Facebook/OTP, SMTP, MoMo/VNPay và chuyển khoản có kết quả kiểm thử theo phương thức được chọn.
- [ ] Quyền CV/GPKD, kiểm duyệt tin, khóa tài khoản và trạng thái ứng tuyển đúng đặc tả.
- [ ] Seed UAT đầy đủ; migration và thời gian thống nhất; SQL Server đạt nếu là DB triển khai được chọn.
- [ ] Kiểm thử 100 phiên đạt ngưỡng đã chốt; không dùng 100 GET local để thay cho kết luận này.
- [ ] Bản triển khai chạy được qua domain/HTTPS với proxy /api và cookie đúng cấu hình.
- [ ] Backup/restore database và uploads đã được thử.
- [ ] Tài liệu API, nghiệp vụ, dữ liệu, triển khai và hướng dẫn ba vai trò hoàn chỉnh.

## 11. Phụ lục: bản đồ mã nguồn để giao việc

### 11.1. Backend — toàn bộ 21 file Java chính

Đường dẫn chung: `backend/src/main/java/vn/jobportal/`.

| File | Trách nhiệm |
| --- | --- |
| JobPortalApplication.java | Entry point Spring Boot |
| AuthController.java | Đăng ký/đăng nhập/me/profile/password/logout |
| SessionService.java | Phiên, hash token, cookie, role và thu hồi phiên |
| LoginAttemptLimiter.java | Giới hạn đăng nhập sai theo IP + email, lưu trong bộ nhớ |
| OriginFilter.java | Kiểm tra Origin của request thay đổi dữ liệu |
| PublicController.java | Jobs, job detail, companies, company detail, filters |
| CandidateController.java | CV CRUD, apply, applications, bookmarks, recommendations |
| EmployerController.java | Công ty, tạo/sửa/liệt kê và mở/đóng tin, danh sách/cập nhật ứng tuyển |
| AdminController.java | Thống kê, users, company verification, blacklist, đóng tin |
| ResumeAccessService.java | Kiểm tra quyền truy cập CV |
| ResumeController.java | Preview CV trực tuyến qua service kiểm tra quyền |
| FileController.java | Upload/download CV và GPKD, định dạng và đường dẫn |
| ReportController.java | Gửi, liệt kê, đánh dấu báo cáo |
| NotificationController.java | Thông báo, số chưa đọc, seen |
| BillingService.java | Thông tin ngân hàng, tạo/confirm order, subscription, điều kiện VIP |
| BillingController.java | Plans, subscriptions, orders/cancel, admin confirm/config |
| EmailService.java | Template và gửi SMTP sau transaction commit |
| ContentController.java | Public/admin article, banner và template |
| DemoSeed.java | Khởi tạo dữ liệu demo có điều kiện |
| ApiException.java | Lỗi nghiệp vụ với HTTP status |
| ApiErrors.java | Chuyển validation/duplicate/upload/domain error thành response |

### 11.2. Frontend — toàn bộ 15 file nguồn

Đường dẫn chung: `frontend/src/`.

| File | Trách nhiệm |
| --- | --- |
| main.jsx | Mount React, Router và nạp ba CSS |
| App.jsx | Auth state, header/footer, auth forms, routes, toast |
| PublicPages.jsx | Trang công khai, chi tiết/apply/report, danh bạ công ty |
| CareerJobs.jsx | Trang chủ/danh sách việc dùng chung, filter/query, bookmark |
| JobCard.jsx | Hiển thị thẻ/hàng việc và thao tác lưu |
| Dashboards.jsx | Shell theo vai trò; các màn ứng viên, NTD, admin và notifications |
| ManagementPanels.jsx | Gói NTD, gói/order admin, CMS, mẫu email |
| AccountPanel.jsx | Sửa tên và đổi mật khẩu |
| CVPages.jsx | CV preview và in/lưu PDF |
| CommercePages.jsx | Pricing và trạng thái thanh toán |
| ContentPages.jsx | Danh sách/chi tiết bài viết |
| api.js | Fetch, lỗi/timeout, format tiền và nhãn trạng thái |
| styles.css | Style nền tảng, layout và responsive |
| extra.css | Style bổ sung, CV/print và panels |
| reference-theme.css | Theme hiện tại và responsive ghi đè |

### 11.3. Cấu hình, schema và kiểm thử

| File/nhóm | Vai trò trong bàn giao |
| --- | --- |
| backend/pom.xml; .mvn/wrapper; mvnw/mvnw.cmd | Dependencies, phiên bản Java, Maven và cách build |
| backend/src/main/resources/application*.properties | Datasource, ports, uploads, origin/cookie, SMTP, seed |
| backend/src/main/resources/schema.sql | Schema H2 và index |
| backend/sqlserver/schema.sql | Schema SQL Server cho database V2 riêng |
| backend/src/test/java/vn/jobportal/BillingIntegrationTest.java | 4 test billing, H2 memory, transaction rollback |
| frontend/package.json; package-lock.json; vite.config.js; index.html | Build frontend, thư viện, proxy local, metadata/font |
| scripts/smoke.mjs; scripts/load.mjs; frontend/scripts/ui-smoke.mjs | API workflows, tải GET local, UI/browser |
| start-dev.ps1; stop-dev.ps1 | Chạy/dừng local, log và PID management |
| README.md; các .gitignore | Hướng dẫn và loại trừ dữ liệu/artifact khỏi source |
| .github/modernize/java-upgrade/hooks/scripts/recordToolUse.* | Hook hỗ trợ công cụ nâng cấp Java; không phải chức năng website hoặc CI kiểm thử |
| backend/data; frontend/test-artifacts; .dev | Dữ liệu local, artifact kiểm thử, log/trạng thái tiến trình; không thay thế source |

Không thấy workflow CI ứng dụng trong thư mục được kiểm tra. `git status` cũng không sử dụng được vì thư mục hiện tại không có metadata repository Git được nhận diện; đánh giá này dựa trên nội dung file và kết quả kiểm tra tại chỗ.

**Tài liệu này có thể dùng ngay làm danh sách giao việc:** bắt đầu từ M1/BA-01 và FIX-01…06, sau đó theo phụ thuộc ở mục 10; dùng các đầu ra mục 8 và UAT mục 9 để xác định việc đã hoàn tất.

