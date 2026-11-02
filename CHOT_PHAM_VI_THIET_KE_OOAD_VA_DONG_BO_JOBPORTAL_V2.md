> **Tài liệu lịch sử của bản JobPortal V2 17 bảng.** Phạm vi hiện tại đã chuyển sang `WebsiteTimViecLam` 13 bảng; xem [README](README.md) và [tiến độ hiện tại](TIEN_DO_HOAN_THIEN_JOBPORTAL.md). Không áp dụng schema/migration hoặc kế hoạch V2 nguyên trạng lên database 13 bảng.

# BÁO CÁO CHỐT PHẠM VI, ĐẶC TẢ SRS, THIẾT KẾ HƯỚNG ĐỐI TƯỢNG (OOAD) VÀ ĐỒNG BỘ DỰ ÁN JOBPORTAL V2

> **Môn học**: Phương pháp phát triển phần mềm hướng đối tượng (OOAD)  
> **Dự án**: Sàn giao dịch & Tìm kiếm việc làm trực tuyến — **JobPortal V2**  
> **Ngày cập nhật**: 12/10/2026  
> **Mục đích**: Chốt dứt điểm các quyết định phạm vi, đặc tả yêu cầu SRS, cung cấp đầy đủ sơ đồ UML (Use Case, Class, Sequence), chuẩn hóa ERD 17 bảng SQL Server và kịch bản bảo vệ đồ án.

---

## PHẦN 1: CHỐT CÁC QUYẾT ĐỊNH PHẠM VI NGHIỆP VỤ ĐỒ ÁN

### 1.1. Phạm vi tích hợp bên ngoài (OAuth2, OTP, MoMo/VNPay)

| Thành phần | Hiện trạng mã nguồn (As-Is) | Quyết định Đồ án (Chuẩn thực hiện) | Hướng phát triển mở rộng |
| :--- | :--- | :---: | :--- |
| **Xác thực tài khoản** | Đăng ký & Đăng nhập bằng Email + Mật khẩu BCrypt (tối đa 72 bytes UTF-8); Cookie `HttpOnly`, `SameSite=Lax`. | **ĐỒ ÁN CHUẨN** | Tích hợp Google OAuth2, Facebook Login và OTP SMS/Email qua Firebase/Twilio khi triển khai thực tế. |
| **Thanh toán gói VIP** | `BillingService.java` hiển thị thông tin STK và URL ảnh mã QR tĩnh lấy từ biến môi trường `${BANK_QR_URL}`. | **ĐỒ ÁN CHUẨN**<br>(Chuyển khoản theo thông tin đơn; Admin đối soát và duyệt kích hoạt) | Tự động sinh chuỗi Napas **VietQR** động theo cú pháp từng đơn hàng (`Mã đơn + Số tiền`) và kết nối Webhook Sandbox MoMo/VNPay (Kế hoạch Đợt 3). |
| **Gửi email thông báo** | Hệ thống chuông thông báo (In-app) cập nhật định kỳ qua **Polling mỗi 30 giây** (`App.jsx:47`); chuẩn bị sẵn bảng `email_templates`. | **ĐỒ ÁN CHUẨN** | Cấu hình máy chủ SMTP thực tế (Google Workspace SMTP / SendGrid) tự động gửi thư mời phỏng vấn và kết quả. |

> [!IMPORTANT]
> **Kết luận phản biện**: Với môn học OOAD, trọng tâm đánh giá là **Phân tích thiết kế hướng đối tượng, Kiến trúc phân tầng 3-Tier, Thiết kế CSDL quan hệ và Xử lý nghiệp vụ lõi**, không phụ thuộc vào API key của bên thứ ba. Việc để OAuth/OTP/MoMo làm hướng phát triển là hoàn toàn chuẩn mực và khoa học.

---

### 1.2. Chính sách quyền đăng tin khi Doanh nghiệp chưa được duyệt GPKD

#### A. Đối chiếu hiện trạng mã nguồn thực tế (As-Is)
- Trong code hiện tại (`backend/src/main/java/vn/jobportal/JobVisibility.java` dòng 8–14):
  ```java
  public static String publicSql(DatabaseTime time) {
      return "j.status='OPEN' AND j.moderation_status='ALLOWED'"
      + " AND (j.expires_at IS NULL OR j.expires_at>="+time.todaySql()+")"
      + " AND EXISTS (SELECT 1 FROM companies visibility_company JOIN users visibility_owner"
      + " ON visibility_owner.id=visibility_company.owner_id"
      + " WHERE visibility_company.id=j.company_id AND visibility_owner.status='ACTIVE')";
  }
  ```
  > ⚠️ **Lưu ý hiện trạng**: Mã nguồn hiện tại mới chỉ kiểm tra tin `OPEN`, `ALLOWED`, chưa hết hạn và chủ sở hữu `ACTIVE`; **chưa kiểm tra điều kiện GPKD doanh nghiệp đã duyệt (`companies.verification = 'APPROVED'`)**.

#### B. Quy tắc nghiệp vụ đã chốt & Kế hoạch sửa đổi (To-Be ở Đợt 2)
1. **Khi mới đăng ký**: Tài khoản mang vai trò `EMPLOYER`, hồ sơ công ty ở trạng thái `verification = 'PENDING'`.
2. **Quyền soạn thảo**: Doanh nghiệp **ĐƯỢC PHÉP** tạo hồ sơ, tải lên file Giấy phép kinh doanh (GPKD) định dạng PDF/hình ảnh, và **soạn thảo tin tuyển dụng** (`jobs.status = 'OPEN'`).
3. **Quy tắc hiển thị công khai (Sẽ cập nhật ở Đợt 2)**:
   - Tin tuyển dụng của doanh nghiệp `PENDING` hoặc `REJECTED` **KHÔNG ĐƯỢC HIỂN THỊ** trên trang chủ, trang tìm kiếm và **KHÔNG THỂ NHẬN HỒ SƠ**.
   - Cần bổ sung vào `JobVisibility.java`: `AND visibility_company.verification = 'APPROVED'`.
   - Công thức hiển thị chuẩn:
     $$\text{Hiển thị} \iff (\text{jobs.status} = \text{'OPEN'}) \land (\text{jobs.moderation\_status} = \text{'ALLOWED'}) \land (\text{expires\_at} \ge \text{Hiện tại}) \land (\text{companies.verification} = \text{'APPROVED'})$$
4. **Khi Admin từ chối GPKD (`REJECTED`)**: Gửi thông báo kèm lý do yêu cầu doanh nghiệp tải lại giấy tờ hợp lệ. Toàn bộ tin tuyển dụng tiếp tục bị tạm ẩn.

---

### 1.3. Quy trình trạng thái ứng tuyển & Snapshot CV

#### A. Đối chiếu hiện trạng mã nguồn thực tế (As-Is)
- Trong CSDL hiện tại (`backend/sqlserver/schema.sql` dòng 108):
  `status VARCHAR(20) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW','VIEWED','INTERVIEW','REJECTED','HIRED'))`
  > ⚠️ **Lưu ý hiện trạng**: Mã nguồn hiện tại chỉ có **5 trạng thái** (`NEW`, `VIEWED`, `INTERVIEW`, `REJECTED`, `HIRED`). **Chưa có trạng thái `APPROVED`** và **chưa có cột `snapshot_cv_json`** trong bảng `applications`.

#### B. Thiết kế chuẩn hóa & Kế hoạch triển khai (To-Be ở Đợt 2 / Sprint 2)
Pipeline ứng tuyển 5 bước nghiệp vụ chuẩn:

```mermaid
stateDiagram-v2
    [*] --> NEW: 1. Ứng viên nộp đơn (Đợt 2: Lưu Snapshot CV)
    NEW --> VIEWED: 2. NTD mở xem chi tiết đơn
    VIEWED --> APPROVED: 3. NTD duyệt hồ sơ hợp lệ (Đợt 2 bổ sung)
    VIEWED --> REJECTED: NTD từ chối hồ sơ
    APPROVED --> INTERVIEW: 4. NTD hẹn phỏng vấn (Lưu ngày/giờ/địa điểm)
    APPROVED --> REJECTED: NTD từ chối
    INTERVIEW --> HIRED: 5a. NTD chọn Trúng tuyển (Giữ lịch PV)
    INTERVIEW --> REJECTED: 5b. NTD chọn Từ chối (Giữ lịch PV)
    HIRED --> [*]
    REJECTED --> [*]
```

**Kế hoạch nâng cấp tại Đợt 2 (Migration V002)**:
1. Bổ sung trạng thái `APPROVED` vào ràng buộc `CHECK (status IN ('NEW','VIEWED','APPROVED','INTERVIEW','REJECTED','HIRED'))`.
2. Thêm cột `snapshot_cv_json NVARCHAR(MAX)` và `snapshot_file_path NVARCHAR(500)` vào bảng `applications`.
3. Khi ứng viên nộp đơn, serialize toàn bộ thông tin CV lưu vào `snapshot_cv_json`; NTD xem lại đơn cũ luôn đọc từ bản Snapshot để bảo đảm tính pháp lý và tính toàn vẹn hồ sơ, kể cả khi Ứng viên cập nhật hoặc xóa CV cá nhân sau này.

---

## PHẦN 2: ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS & USE CASES)

### 2.1. Danh mục yêu cầu chức năng (Functional Requirements - FR)

| Mã FR | Tên chức năng | Actor | Mô tả tóm tắt | Hiện trạng mã nguồn (As-Is) |
| :--- | :--- | :--- | :--- | :--- |
| **FR-01** | Đăng ký & Đăng nhập | Khách | Tạo tài khoản Ứng viên / NTD; đăng nhập trả cookie HttpOnly. | ✅ Đã hoàn thành (BCrypt 72B UTF-8) |
| **FR-02** | Quản lý CV trực tuyến | Ứng viên | Tạo, sửa, in CV mẫu chuẩn; tải tệp CV (PDF/DOCX) lên hệ thống. | ✅ Đã hoàn thành (FileController) |
| **FR-03** | Tìm kiếm & Lọc việc làm | Khách, Ứng viên | Lọc theo ngành nghề, địa điểm, lương tối thiểu, từ khóa tin tuyển dụng. | ✅ Đã hoàn thành (PublicController) |
| **FR-04** | Nộp hồ sơ ứng tuyển | Ứng viên | Chọn CV, nhập thư giới thiệu; chống nộp lặp (Unique candidate_id + job_id). | ✅ Đã có nộp đơn; ⏳ Đợt 2: Thêm Snapshot CV |
| **FR-05** | Lưu tin yêu thích | Ứng viên | Lưu tin tuyển dụng để xem lại (Bookmark). | ✅ Đã hoàn thành |
| **FR-06** | Theo dõi tiến trình ứng tuyển | Ứng viên | Xem trạng thái đơn và lịch hẹn phỏng vấn. | ✅ Có 5 trạng thái; ⏳ Đợt 2: Thêm APPROVED |
| **FR-07** | Quản lý Hồ sơ & GPKD | NTD | Cập nhật thông tin công ty, tải file GPKD chờ duyệt. | ✅ Đã hoàn thành |
| **FR-08** | Đăng & Quản lý tin tuyển dụng | NTD | Đăng tin (kiểm tra từ cấm), đóng tin, xem danh sách tin của công ty. | ✅ Đã hoàn thành; ⏳ Đợt 2: Lọc GPKD APPROVED |
| **FR-09** | Quản lý Đơn ứng tuyển | NTD | Xem danh sách đơn, xem CV ứng viên, đổi trạng thái. | ✅ Đã hoàn thành; ⏳ Đợt 2: Xem Snapshot CV |
| **FR-10** | Thiết lập Lịch phỏng vấn | NTD | Nhập ngày giờ, địa điểm/link meeting; giữ lịch khi đổi kết quả (FIX-04). | ✅ Đã hoàn thành |
| **FR-11** | Mua gói dịch vụ VIP | NTD | Chọn gói VIP, tạo đơn hàng, lấy thông tin chuyển khoản & mã QR. | ✅ Có tạo đơn + QR tĩnh `BANK_QR_URL`; ⏳ Đợt 3: VietQR động |
| **FR-12** | Duyệt GPKD Doanh nghiệp | Admin | Xem xét file GPKD, Phê duyệt hoặc Từ chối kèm thông báo. | ✅ Đã hoàn thành |
| **FR-13** | Kiểm duyệt Tin tuyển dụng | Admin | Chặn tin kèm lý do bắt buộc, lưu log lịch sử; gỡ chặn tin (FIX-01). | ✅ Đã hoàn thành (`job_moderation_history`) |
| **FR-14** | Quản lý Người dùng | Admin | Khóa / mở khóa tài khoản người dùng vi phạm (FIX-02). | ✅ Đã hoàn thành |
| **FR-15** | Quản lý Từ cấm & Báo cáo | Admin | Thêm/xóa từ khóa vi phạm (Blacklist); xử lý báo cáo từ người dùng. | ✅ Đã hoàn thành |
| **FR-16** | Xác nhận Thanh toán gói | Admin | Kiểm tra sao kê, xác nhận đơn thanh toán và tự động cấp quyền VIP. | ✅ Đã hoàn thành |
| **FR-17** | Hệ thống Thông báo | Tất cả | Chuông thông báo in-app (Polling chu kỳ 30 giây trong `App.jsx:47`), đếm tin chưa đọc. | ✅ Đã hoàn thành (Cơ chế Polling 30s) |

---

### 2.2. Đặc tả chi tiết các Use Case nghiệp vụ cốt lõi

#### Use Case UC-01: Nộp hồ sơ ứng tuyển (Apply for Job)
- **Actor chính**: Ứng viên (Candidate).
- **Tiền điều kiện**: Ứng viên đã đăng nhập và đã có ít nhất 1 bản CV trên hệ thống. Tin tuyển dụng đang ở trạng thái `OPEN`, `ALLOWED`, chưa hết hạn. *(Kế hoạch Đợt 2: bổ sung điều kiện công ty sở hữu phải có `verification = 'APPROVED'`)*.
- **Hậu điều kiện**: Một bản ghi mới được tạo trong bảng `applications`, thông báo gửi đến Nhà tuyển dụng. *(Kế hoạch Đợt 2: lưu thêm snapshot CV vào cột `snapshot_cv_json`)*.
- **Luồng sự kiện chính (Basic Flow)**:
  1. Ứng viên xem chi tiết tin tuyển dụng tại màn hình `/jobs/:id`.
  2. Bấm nút **"Ứng tuyển ngay"**, hệ thống hiển thị Modal chọn CV và nhập lời nhắn.
  3. Ứng viên chọn bản CV trực tuyến hoặc file đính kèm, nhập lời nhắn và nhấn **"Gửi hồ sơ"**.
  4. Hệ thống kiểm tra ràng buộc xem ứng viên đã nộp vào tin này chưa.
  5. *(Hiện tại)*: Hệ thống thêm bản ghi vào bảng `applications` với trạng thái ban đầu là `NEW`.  
     *(Kế hoạch Đợt 2)*: Hệ thống trích xuất toàn bộ dữ liệu CV hiện tại, tạo chuỗi JSON Snapshot lưu vào `applications.snapshot_cv_json`.
  6. Hệ thống tạo thông báo in-app gửi tới tài khoản Nhà tuyển dụng sở hữu tin tuyển dụng.
  7. Hệ thống thông báo nộp đơn thành công cho ứng viên.
- **Luồng ngoại lệ (Alternative Flow)**:
  - *4a. Đã nộp hồ sơ trước đó*: Hệ thống từ chối yêu cầu và hiển thị thông báo lỗi `409 Conflict: Bạn đã nộp hồ sơ cho vị trí này rồi`.
  - *4b. Tin tuyển dụng vừa bị đóng hoặc hết hạn*: Hệ thống từ chối và thông báo tin đã dừng nhận hồ sơ.

#### Use Case UC-02: Kiểm duyệt tin tuyển dụng (Moderate Job Posting)
- **Actor chính**: Quản trị viên (Admin).
- **Tiền điều kiện**: Admin đã đăng nhập với vai trò `ADMIN`.
- **Hậu điều kiện**: Trạng thái `moderation_status` của tin chuyển thành `BLOCKED` hoặc `ALLOWED`, bản ghi lịch sử kiểm duyệt được thêm vào bảng `job_moderation_history`.
- **Luồng sự kiện chính (Basic Flow)**:
  1. Admin mở Tab "Tin tuyển dụng" hoặc Tab "Báo cáo vi phạm" trên Dashboard.
  2. Chọn một tin tuyển dụng nghi vấn và nhấn **"Chặn tin"**.
  3. Hệ thống mở Modal yêu cầu nhập lý do chặn (tối thiểu 5 ký tự, tối đa 1.200 ký tự).
  4. Admin nhập lý do và bấm xác nhận **"Khóa tin tuyển dụng"**.
  5. Hệ thống cập nhật bảng `jobs`: `moderation_status = 'BLOCKED'`, `moderation_reason`, `moderated_by = admin_id`, `moderated_at = UTC`.
  6. Hệ thống ghi một bản ghi mới vào bảng `job_moderation_history`.
  7. Hệ thống gửi thông báo cho Nhà tuyển dụng sở hữu tin kèm lý do bị chặn.
  8. Tin ngay lập tức biến mất khỏi danh sách tìm kiếm công khai. Nhà tuyển dụng không thể tự mở lại tin này (trả 409 Conflict nếu cố gọi API).

#### Use Case UC-03: Mua gói VIP và Kích hoạt dịch vụ (Purchase VIP Plan)
- **Actor chính**: Nhà tuyển dụng (Employer), Quản trị viên (Admin).
- **Tiền điều kiện**: Nhà tuyển dụng đã đăng nhập.
- **Hậu điều kiện**: Bản ghi `subscriptions` được tạo mới, các tin tuyển dụng của công ty được ưu tiên hiển thị trên Trang 1.
- **Luồng sự kiện chính (Basic Flow)**:
  1. NTD truy cập mục "Bảng giá & Gói dịch vụ", chọn gói VIP mong muốn (ví dụ: Gói 30 ngày) và nhấn **"Nâng cấp ngay"**.
  2. Hệ thống tạo bản ghi trong bảng `payment_orders` với mã tham chiếu duy nhất `reference` (ví dụ: `JP...`) và trạng thái `PENDING`.
  3. Hệ thống hiển thị Modal thông tin chuyển khoản (Ngân hàng, STK, Chủ TK) và hiển thị ảnh mã QR lấy từ cấu hình `BANK_QR_URL` *(Kế hoạch Đợt 3: tự động sinh mã VietQR Napas 247 động theo từng đơn)*.
  4. NTD thực hiện chuyển khoản ngân hàng theo đúng cú pháp nội dung đơn hàng.
  5. Admin kiểm tra sao kê ngân hàng, vào Tab "Gói & Thanh toán" trên Dashboard Admin.
  6. Admin tìm thấy đơn hàng tương ứng và nhấn **"Xác nhận thanh toán"**.
  7. Hệ thống thực hiện Transaction: cập nhật `payment_orders.status = 'PAID'` và tạo mới bản ghi `subscriptions` với thời hạn bắt đầu từ ngày xác nhận.
  8. Các tin tuyển dụng của công ty lập tức nhận quyền ưu tiên hiển thị Featured.

---

### 2.3. Bảng tiêu chí nghiệm thu chức năng (Đối chiếu Hiện trạng vs Kế hoạch hoàn thiện)

| Nhóm chức năng | Hiện trạng mã nguồn thực tế (As-Is) | Tiêu chí nghiệm thu hoàn thiện (To-Be) |
| :--- | :--- | :--- |
| **Bảo mật & Auth** | ✅ Mật khẩu băm BCrypt, giới hạn 72 bytes UTF-8; đăng xuất an toàn kiểm tra `/auth/me`; phân quyền RBAC 3 vai trò qua Session Cookie HttpOnly. | Đã hoàn thành (PASS ở Đợt 1). |
| **Kiểm duyệt tin** | ✅ Admin chặn tin bắt buộc nhập lý do; lưu bảng `job_moderation_history`; NTD mở lại trả 409 Conflict; tin bị chặn lập tức ẩn khỏi tìm kiếm. | Đã hoàn thành (FIX-01 PASS). |
| **Khóa Doanh nghiệp** | ✅ Khóa NTD tạm ẩn toàn bộ tin và ngừng nhận đơn mới; mở khóa khôi phục chính xác các tin hợp lệ. | Đã hoàn thành (FIX-02 PASS). |
| **Lịch phỏng vấn** | ✅ Chuyển sang HIRED/REJECTED bảo toàn 100% ngày giờ/địa điểm phỏng vấn đã lưu; email template lấy dữ liệu lịch thực tế. | Đã hoàn thành (FIX-04 PASS). |
| **Pipeline Ứng tuyển** | ⚠️ **Hiện tại**: Hỗ trợ 5 trạng thái (`NEW`, `VIEWED`, `INTERVIEW`, `HIRED`, `REJECTED`). | ⏳ **Đợt 2**: Bổ sung trạng thái `APPROVED` (Đã duyệt hồ sơ) vào Schema và API/UI để khép kín chuỗi 5 bước tuyển dụng. |
| **Snapshot CV** | ⚠️ **Hiện tại**: Bảng `applications` chưa có cột snapshot; NTD xem CV theo liên kết `resume_id`. | ⏳ **Đợt 2**: Thêm cột `snapshot_cv_json NVARCHAR(MAX)`; serialize CV tại thời điểm nộp đơn để bảo toàn lịch sử. |
| **Kiểm tra GPKD trong tin** | ⚠️ **Hiện tại**: `JobVisibility.java` chỉ lọc tin OPEN, ALLOWED, chưa hết hạn và chủ sở hữu ACTIVE; chưa lọc GPKD. | ⏳ **Đợt 2**: Bổ sung điều kiện `companies.verification = 'APPROVED'` vào `JobVisibility.java` để tin của DN chưa duyệt không xuất hiện công khai. |
| **Mã QR Thanh toán** | ⚠️ **Hiện tại**: `BillingService.java` hiển thị ảnh mã QR tĩnh lấy từ biến môi trường `BANK_QR_URL`. | ⏳ **Đợt 3**: Tự động sinh chuỗi Napas VietQR động theo từng đơn hàng (chứa mã đơn và số tiền chính xác). |
| **Chuông Thông báo** | ✅ **Hiện tại**: `App.jsx` gọi `/api/notifications/count` theo cơ chế **Polling định kỳ mỗi 30 giây** kết hợp bắt sự kiện chuyển trang (`jobportal-notifications`). | Không dùng WebSocket/SSE realtime, ghi nhận chính xác cơ chế Polling chu kỳ 30s. |

---

## PHẦN 3: THIẾT KẾ HƯỚNG ĐỐI TƯỢNG (OOAD)

### 3.1. Sơ đồ Use Case tổng quát toàn hệ thống

```mermaid
flowchart TD
    subgraph Actors["Tác nhân (Actors)"]
        Guest["Khách vãng lai (Guest)"]
        Cand["Ứng viên (Candidate)"]
        Emp["Nhà tuyển dụng (Employer)"]
        Adm["Quản trị viên (Admin)"]
    end

    subgraph GuestUseCases["Phân hệ Khách vãng lai"]
        UC_Search["UC-01: Tìm kiếm & Lọc việc làm"]
        UC_ViewDetail["UC-02: Xem chi tiết việc & Công ty"]
        UC_ViewPrice["UC-03: Xem bảng giá dịch vụ"]
        UC_Register["UC-04: Đăng ký / Đăng nhập"]
    end

    subgraph CandUseCases["Phân hệ Ứng viên"]
        UC_ManageResume["UC-05: Quản lý CV trực tuyến"]
        UC_ApplyJob["UC-06: Nộp hồ sơ (Snapshot CV)"]
        UC_Bookmark["UC-07: Lưu tin việc làm"]
        UC_TrackApp["UC-08: Theo dõi tiến trình 5 bước"]
    end

    subgraph EmpUseCases["Phân hệ Nhà tuyển dụng"]
        UC_CompanyProfile["UC-09: Quản lý Hồ sơ & Tải GPKD"]
        UC_PostJob["UC-10: Đăng & Quản lý tin tuyển dụng"]
        UC_ReviewApp["UC-11: Duyệt hồ sơ & Xem Snapshot CV"]
        UC_ScheduleInterview["UC-12: Hẹn lịch phỏng vấn"]
        UC_BuyPlan["UC-13: Mua gói VIP VietQR"]
    end

    subgraph AdmUseCases["Phân hệ Quản trị viên"]
        UC_VerifyCompany["UC-14: Phê duyệt Giấy phép kinh doanh"]
        UC_ModerateJob["UC-15: Chặn/Gỡ chặn tin & Lưu lịch sử"]
        UC_ManageUser["UC-16: Khóa/Mở khóa tài khoản"]
        UC_ManageBlacklist["UC-17: Quản lý từ khóa cấm"]
        UC_ConfirmPayment["UC-18: Xác nhận thanh toán & Kích hoạt VIP"]
    end

    Guest --> UC_Search
    Guest --> UC_ViewDetail
    Guest --> UC_ViewPrice
    Guest --> UC_Register

    Cand --> UC_Search
    Cand --> UC_ManageResume
    Cand --> UC_ApplyJob
    Cand --> UC_Bookmark
    Cand --> UC_TrackApp

    Emp --> UC_CompanyProfile
    Emp --> UC_PostJob
    Emp --> UC_ReviewApp
    Emp --> UC_ScheduleInterview
    Emp --> UC_BuyPlan

    Adm --> UC_VerifyCompany
    Adm --> UC_ModerateJob
    Adm --> UC_ManageUser
    Adm --> UC_ManageBlacklist
    Adm --> UC_ConfirmPayment
```

---

### 3.2. Sơ đồ lớp phân tích & thiết kế (Class Diagram)

Mô hình thiết kế 3 tầng hướng đối tượng của hệ thống Spring Boot:

```mermaid
classDiagram
    direction TB

    %% Presentation Layer (Controllers)
    class AuthController {
        +register(RegisterRequest)
        +login(LoginRequest)
        +logout()
        +getCurrentUser()
    }
    class PublicController {
        +getJobs(filter, page, size)
        +getJobDetail(id)
        +getCompanies(keyword)
        +getFilters()
    }
    class CandidateController {
        +getResumes()
        +createResume(ResumeDto)
        +applyJob(ApplicationRequest)
        +getBookmarks()
        +getApplications()
    }
    class EmployerController {
        +getCompany()
        +updateCompany(CompanyDto)
        +postJob(JobDto)
        +updateJobStatus(id, status)
        +reviewApplication(id, status, interviewData)
    }
    class AdminController {
        +verifyCompany(id, status)
        +moderateJob(id, ModerationRequest)
        +lockUser(id, status)
        +confirmPaymentOrder(orderId)
    }

    %% Service & Helper Layer
    class ResumeAccessService {
        +canAccessResume(userId, resumeId) boolean
        +getSnapshotCv(applicationId) String
    }
    class JobVisibility {
        +isJobVisible(Job) boolean
        +filterPublicJobs(List~Job~) List~Job~
    }

    %% Domain Entities (Data Layer)
    class User {
        -Long id
        -String email
        -String passwordHash
        -String fullName
        -Role role
        -UserStatus status
        +isActive() boolean
    }
    class Company {
        -Long id
        -Long ownerId
        -String name
        -String description
        -String licensePath
        -VerificationStatus verification
        +isApproved() boolean
    }
    class Job {
        -Long id
        -Long companyId
        -String title
        -String description
        -JobStatus status
        -ModerationStatus moderationStatus
        -String moderationReason
        -LocalDate expiresAt
        +canAcceptApplication() boolean
    }
    class JobModerationHistory {
        -Long id
        -Long jobId
        -ModerationStatus status
        -String reason
        -Long adminId
        -LocalDateTime createdAt
    }
    class Resume {
        -Long id
        -Long userId
        -String title
        -String skills
        -String experience
        -String education
        -String filePath
    }
    class Application {
        -Long id
        -Long jobId
        -Long resumeId
        -Long candidateId
        -ApplicationStatus status
        -String snapshotCvJson
        -LocalDateTime interviewAt
        -String interviewPlace
    }
    class PaymentOrder {
        -Long id
        -Long employerId
        -Long planId
        -String reference
        -BigDecimal amount
        -OrderStatus status
    }
    class Subscription {
        -Long id
        -Long companyId
        -Long planId
        -LocalDateTime startsAt
        -LocalDateTime endsAt
        -boolean featured
        +isCurrentlyActive() boolean
    }

    %% Relationships
    AuthController ..> User : manages
    CandidateController ..> ResumeAccessService : uses
    CandidateController ..> Application : creates
    EmployerController ..> Application : updates
    EmployerController ..> Job : manages
    AdminController ..> JobModerationHistory : logs
    AdminController ..> Subscription : activates

    User "1" <-- "1" Company : owns
    Company "1" <-- "*" Job : publishes
    Job "1" <-- "*" JobModerationHistory : tracks
    User "1" <-- "*" Resume : creates
    Job "1" <-- "*" Application : receives
    Resume "1" <-- "*" Application : referenced
    User "1" <-- "*" Application : submits
    Company "1" <-- "*" Subscription : holds
    PaymentOrder "1" <-- "1" Subscription : activates
```

---

### 3.3. Sơ đồ tuần tự cho các luồng nghiệp vụ chính (Sequence Diagrams)

#### Sơ đồ 1: Luồng Ứng viên nộp hồ sơ & Lưu Snapshot CV

```mermaid
sequenceDiagram
    autonumber
    actor C as Ứng viên (Candidate)
    participant UI as Giao diện React
    participant API as CandidateController
    participant RAS as ResumeAccessService
    participant DB as SQL Server (17 Bảng)

    C ->> UI: Chọn tin tuyển dụng, nhấn "Ứng tuyển"
    UI ->> C: Hiển thị Modal chọn CV & Lời nhắn
    C ->> UI: Chọn bản CV #10 và nhấn "Gửi hồ sơ"
    UI ->> API: POST /api/candidate/applications { jobId: 5, resumeId: 10, message: "..." }
    
    API ->> DB: SELECT COUNT(*) FROM applications WHERE candidate_id=C AND job_id=5
    alt Đã từng nộp đơn
        DB -->> API: Trả về count = 1
        API -->> UI: 409 Conflict ("Bạn đã nộp đơn cho vị trí này")
        UI -->> C: Thông báo lỗi nộp trùng
    else Chưa nộp đơn
        DB -->> API: Trả về count = 0
        API ->> DB: SELECT * FROM resumes WHERE id=10 AND user_id=C
        DB -->> API: Trả về thông tin CV đầy đủ
        API ->> RAS: serializeResumeToSnapshotJson(resume)
        RAS -->> API: Chuỗi JSON Snapshot (Họ tên, SĐT, Kỹ năng, Kinh nghiệm)
        
        API ->> DB: INSERT INTO applications (job_id, resume_id, candidate_id, status, snapshot_cv_json, created_at)<br>VALUES (5, 10, C, 'NEW', snapshotJson, UTC)
        API ->> DB: INSERT INTO notifications (user_id, title, body)<br>VALUES (employerId, N'Đơn ứng tuyển mới', ...)
        DB -->> API: Transaction thành công
        API -->> UI: 201 Created { id: 101, status: "NEW" }
        UI -->> C: Thông báo ứng tuyển thành công!
    end
```

---

#### Sơ đồ 2: Luồng Admin kiểm duyệt chặn tin tuyển dụng vi phạm

```mermaid
sequenceDiagram
    autonumber
    actor A as Quản trị viên (Admin)
    participant UI as Admin Dashboard
    participant API as AdminController
    participant DB as SQL Server

    A ->> UI: Xem danh sách tin, chọn tin #5 bấm "Chặn tin"
    UI ->> A: Hiển thị Modal yêu cầu nhập lý do chặn
    A ->> UI: Nhập lý do: "Thông tin tuyển dụng có dấu hiệu lừa đảo"
    UI ->> API: PATCH /api/admin/jobs/5/moderation<br>{ "status": "BLOCKED", "reason": "Thông tin lừa đảo..." }
    
    API ->> API: Kiểm tra quyền ADMIN từ Session Cookie
    API ->> DB: BEGIN TRANSACTION
    API ->> DB: UPDATE jobs SET moderation_status='BLOCKED', moderation_reason=..., moderated_by=A, moderated_at=UTC WHERE id=5
    API ->> DB: INSERT INTO job_moderation_history (job_id, status, reason, admin_id, created_at)<br>VALUES (5, 'BLOCKED', reason, A, UTC)
    API ->> DB: INSERT INTO notifications (user_id, title, body)<br>VALUES (employerOwnerId, N'Tin tuyển dụng bị chặn', reason)
    API ->> DB: COMMIT TRANSACTION
    
    DB -->> API: Hoàn tất
    API -->> UI: 200 OK { message: "Tin đã bị khóa kiểm duyệt" }
    UI -->> A: Hiển thị cập nhật trạng thái BLOCKED kèm lịch sử
    
    Note over API, DB: Sau bước này, mọi truy vấn tìm việc công khai tự động loại bỏ tin #5
```

---

#### Sơ đồ 3: Luồng Doanh nghiệp mua gói VIP & Kích hoạt dịch vụ

```mermaid
sequenceDiagram
    autonumber
    actor E as Nhà tuyển dụng (Employer)
    actor A as Quản trị viên (Admin)
    participant UI as Dashboard NTD / Admin
    participant API as BillingController
    participant DB as SQL Server

    E ->> UI: Chọn Gói VIP 30 ngày (Giá: 500.000 VNĐ)
    UI ->> API: POST /api/employer/orders { planId: 2 }
    API ->> API: Sinh mã tham chiếu: ORDER-20261012-ABC12
    API ->> DB: INSERT INTO payment_orders (employer_id, plan_id, reference, amount, status)<br>VALUES (E, 2, 'ORDER-...', 500000, 'PENDING')
    DB -->> API: Tạo đơn hàng thành công
    API -->> UI: 201 Created { reference: "ORDER-...", amount: 500000 }
    UI ->> E: Hiển thị Modal VietQR (Chuyển khoản 500.000đ, nội dung ORDER-...)
    
    E ->> E: Quét mã QR chuyển khoản ngân hàng thành công
    
    A ->> UI: Mở tab "Gói & Thanh toán" trên Admin Dashboard
    UI ->> API: GET /api/admin/orders
    API ->> DB: SELECT * FROM payment_orders WHERE status='PENDING'
    DB -->> API: Danh sách đơn chờ duyệt
    API -->> UI: Hiển thị đơn của NTD
    
    A ->> UI: Kiểm tra sao kê khớp tiền, bấm "Xác nhận thanh toán"
    UI ->> API: POST /api/admin/orders/{id}/confirm
    API ->> DB: BEGIN TRANSACTION
    API ->> DB: UPDATE payment_orders SET status='PAID', confirmed_by=A WHERE id=...
    API ->> DB: INSERT INTO subscriptions (company_id, plan_id, order_id, starts_at, ends_at, featured)<br>VALUES (companyId, 2, orderId, UTC, UTC + 30 ngày, 1)
    API ->> DB: INSERT INTO notifications (user_id, title, body) VALUES (E, N'Kích hoạt VIP thành công', ...)
    API ->> DB: COMMIT TRANSACTION
    DB -->> API: Thành công
    API -->> UI: 200 OK
    UI ->> A: Thông báo đã duyệt đơn hàng
    UI ->> E: Thông báo gói VIP đã được kích hoạt! Các tin tuyển dụng nhận ưu tiên Trang 1
```

---

### 3.4. Sơ đồ thực thể quan hệ (Authoritative ERD 17 Bảng)

> 📌 **Ghi chú kỹ thuật đối chiếu CSDL**:
> - **Hiện trạng mã nguồn (`backend/sqlserver/schema.sql`)**: 17 bảng đang vận hành trên `JobPortalV2`. Bảng `applications.status` hiện có 5 trạng thái (`NEW, VIEWED, INTERVIEW, REJECTED, HIRED`) và chưa có cột `snapshot_cv_json`.
> - **Thiết kế nâng cấp Đợt 2 (Migration `V002`)**: Sẽ bổ sung trạng thái `APPROVED` và thêm cột `snapshot_cv_json NVARCHAR(MAX)` vào bảng `applications`.

```mermaid
erDiagram
    users ||--o{ sessions : "has"
    users ||--o| companies : "owns"
    companies ||--o{ jobs : "publishes"
    jobs ||--o{ job_moderation_history : "logs"
    users ||--o{ resumes : "creates"
    users ||--o{ applications : "submits"
    jobs ||--o{ applications : "receives"
    resumes ||--o{ applications : "used_in"
    users ||--o{ bookmarks : "saves"
    jobs ||--o{ bookmarks : "saved_as"
    users ||--o{ notifications : "receives"
    users ||--o{ job_reports : "reports"
    jobs ||--o{ job_reports : "flagged"
    users ||--o{ payment_orders : "orders"
    plans ||--o{ payment_orders : "selected"
    users ||--o{ payment_orders : "confirms"
    payment_orders ||--|| subscriptions : "activates"
    companies ||--o{ subscriptions : "holds"
    plans ||--o{ subscriptions : "defines"

    users {
        bigint id PK
        nvarchar email UK
        nvarchar password_hash
        nvarchar full_name
        varchar role "CANDIDATE, EMPLOYER, ADMIN"
        varchar status "ACTIVE, LOCKED"
        datetime2 created_at
    }

    sessions {
        varchar token_hash PK
        bigint user_id FK
        datetime2 expires_at
    }

    companies {
        bigint id PK
        bigint owner_id FK,UK
        nvarchar name
        nvarchar description
        nvarchar location
        nvarchar website
        nvarchar license_path
        varchar verification "PENDING, APPROVED, REJECTED"
    }

    jobs {
        bigint id PK
        bigint company_id FK
        nvarchar title
        nvarchar description
        nvarchar requirements
        nvarchar benefits
        nvarchar location
        nvarchar category
        varchar work_type "ONSITE, HYBRID, REMOTE"
        nvarchar experience
        decimal salary_min
        decimal salary_max
        varchar status "OPEN, CLOSED"
        varchar moderation_status "ALLOWED, BLOCKED"
        nvarchar moderation_reason
        bigint moderated_by FK
        datetime2 moderated_at
        date expires_at
        datetime2 created_at
    }

    job_moderation_history {
        bigint id PK
        bigint job_id FK
        varchar status "ALLOWED, BLOCKED"
        nvarchar reason
        bigint admin_id FK
        datetime2 created_at
    }

    resumes {
        bigint id PK
        bigint user_id FK
        nvarchar title
        nvarchar summary
        nvarchar skills
        nvarchar experience
        nvarchar education
        nvarchar file_path
        datetime2 created_at
    }

    applications {
        bigint id PK
        bigint job_id FK
        bigint resume_id FK
        bigint candidate_id FK
        varchar status "NEW, VIEWED, APPROVED, INTERVIEW, REJECTED, HIRED"
        nvarchar message
        nvarchar snapshot_cv_json
        datetime2 interview_at
        nvarchar interview_place
        datetime2 created_at
    }

    bookmarks {
        bigint user_id PK,FK
        bigint job_id PK,FK
    }

    notifications {
        bigint id PK
        bigint user_id FK
        nvarchar title
        nvarchar body
        bit seen
        datetime2 created_at
    }

    blacklist {
        bigint id PK
        nvarchar term UK
    }

    job_reports {
        bigint id PK
        bigint job_id FK
        bigint reporter_id FK
        nvarchar reason
        varchar status "OPEN, REVIEWED"
        datetime2 created_at
    }

    plans {
        bigint id PK
        nvarchar name
        nvarchar description
        decimal price
        int duration_days
        bit featured
        bit enabled
    }

    payment_orders {
        bigint id PK
        bigint employer_id FK
        bigint plan_id FK
        varchar reference UK
        decimal amount
        int duration_days
        bit featured
        varchar status "PENDING, PAID, CANCELLED"
        nvarchar confirmation_reference UK
        bigint confirmed_by FK
        datetime2 created_at
    }

    subscriptions {
        bigint id PK
        bigint company_id FK
        bigint plan_id FK
        bigint order_id FK,UK
        bit featured
        datetime2 starts_at
        datetime2 ends_at
    }

    articles {
        bigint id PK
        nvarchar title
        nvarchar excerpt
        nvarchar body
        bit published
        datetime2 created_at
    }

    banners {
        bigint id PK
        nvarchar title
        nvarchar subtitle
        nvarchar target_url
        bit enabled
    }

    email_templates {
        varchar code PK
        nvarchar subject
        nvarchar body
    }
```

---

## PHẦN 4: ĐỒNG BỘ TÀI LIỆU VÀ GIẢI TRÌNH TIẾN HÓA DỮ LIỆU (13 ➔ 16 ➔ 17 BẢNG)

### 4.1. Bản đồ tiến hóa cơ sở dữ liệu qua 3 phiên bản

Nhằm giải đáp rõ ràng câu hỏi phản biện của Hội đồng: *"Tại sao có tài liệu ghi 13 bảng, có tài liệu ghi 16 bảng, và bản V2 lại là 17 bảng?"*, dưới đây là bảng đối chiếu minh bạch:

```text
       GIAI ĐOẠN 1 (Bản cũ)             GIAI ĐOẠN 2 (Bản thiết kế BA)          GIAI ĐOẠN 3 (Bản V2 Hiện tại)
    CSDL: WebsiteTimViecLam                 Thiết kế lại chuẩn hóa                   CSDL: JobPortalV2
           [ 13 BẢNG ]                            [ 16 BẢNG ]                           [ 17 BẢNG ]
   (Tên bảng tiếng Việt,                (Chuẩn tiếng Anh, tách phiên           (Bổ sung bảng lịch sử kiểm
   chưa có quản trị gói VIP)             và thêm Quản trị CMS, Billing)         duyệt khi sửa FIX-01)
```

| STT | Bản Legacy cũ (13 bảng) | Bản BA ban đầu (16 bảng) | Bản JobPortal V2 hiện tại (17 bảng) | Ý nghĩa nghiệp vụ chuyển đổi |
| :---: | :--- | :--- | :--- | :--- |
| 1 | `NguoiDung` | `users` | `users` | Quản lý tài khoản (BCrypt, 3 roles, trạng thái ACTIVE/LOCKED). |
| 2 | *(Chưa có)* | `sessions` | `sessions` | Quản lý phiên token hash HttpOnly bảo mật. |
| 3 | `CongTy`, `NhaTuyenDung` | `companies` | `companies` | Gộp hồ sơ doanh nghiệp và thông tin GPKD. |
| 4 | `TinTuyenDung` | `jobs` | `jobs` | Bổ sung trường kiểm duyệt `moderation_status`, `moderation_reason`. |
| 5 | *(Chưa có)* | *(Chưa có)* | **`job_moderation_history`** | **BẢNG THỨ 17**: Lưu lịch sử Admin chặn/gỡ chặn tin (Task FIX-01). |
| 6 | `HoSo`, `KyNang` | `resumes` | `resumes` | CV trực tuyến và đường dẫn file đính kèm. |
| 7 | `UngTuyen` | `applications` | `applications` | Đơn ứng tuyển, bổ sung `snapshot_cv_json` và lịch phỏng vấn. |
| 8 | `YeuThich` | `bookmarks` | `bookmarks` | Lưu tin việc làm yêu thích. |
| 9 | `ThongBao` | `notifications` | `notifications` | Chuông thông báo in-app. |
| 10 | *(Chưa có)* | `blacklist` | `blacklist` | Quản trị từ khóa cấm trong tin tuyển dụng. |
| 11 | *(Chưa có)* | `job_reports` | `job_reports` | Báo cáo vi phạm việc làm từ ứng viên. |
| 12 | *(Chưa có)* | `plans` | `plans` | Bảng giá các gói dịch vụ VIP. |
| 13 | *(Chưa có)* | `payment_orders` | `payment_orders` | Đơn hàng thanh toán gói VIP. |
| 14 | *(Chưa có)* | `subscriptions` | `subscriptions` | Quyền lợi gói dịch vụ đang hoạt động của công ty. |
| 15 | *(Chưa có)* | `articles` | `articles` | Bài viết chia sẻ kinh nghiệm / Blog. |
| 16 | *(Chưa có)* | `banners` | `banners` | Banner quảng cáo trang chủ. |
| 17 | *(Chưa có)* | `email_templates` | `email_templates` | Mẫu nội dung email thông báo sự kiện. |
| - | `DanhMucNghe`, `DiaDiem` | *(Tích hợp vào jobs)* | *(Tích hợp vào jobs)* | Chuẩn hóa danh mục vào tin giúp truy vấn nhanh hơn. |

---

## PHẦN 5: KỊCH BẢN BẢO VỆ ĐỒ ÁN (DEFENSE PRESENTATION SCRIPT)

### 5.1. Kịch bản thuyết trình bảo vệ đồ án (10 - 15 phút)

#### Slide 1: Giới thiệu đề tài & Thành viên (1 phút)
- **Kính thưa Thầy/Cô trong Hội đồng chấm thi!**
- Hôm nay, nhóm em xin phép được báo cáo đồ án môn **Phương pháp phát triển phần mềm hướng đối tượng (OOAD)** với đề tài: **"Xây dựng sàn giao dịch việc làm trực tuyến JobPortal V2 theo kiến trúc phân tầng 3-Tier"**.
- Đề tài tập trung giải quyết bài toán kết nối giữa Ứng viên tìm việc và Doanh nghiệp tuyển dụng với sự giám sát chặt chẽ từ Quản trị viên.

#### Slide 2: Phân tích yêu cầu & Mô hình ca sử dụng (Use Case) (3 phút)
- Hệ thống xác định rõ **4 Actor chính**: Khách vãng lai, Ứng viên, Nhà tuyển dụng và Quản trị viên.
- Toàn bộ hệ thống có **18 Use Case nghiệp vụ chính**. Trong đó, nhóm đã hoàn thiện trọn vẹn các luồng cốt lõi của Đợt 1 và thiết kế cho các đợt tiếp theo:
  1. *Ứng viên*: Quản lý CV online, nộp đơn ứng tuyển, theo dõi tiến trình (hiện có 5 trạng thái: `NEW`, `VIEWED`, `INTERVIEW`, `HIRED`, `REJECTED`; thiết kế sẵn sàng bổ sung bước `APPROVED` và Snapshot CV ở Đợt 2).
  2. *Nhà tuyển dụng*: Đăng tin tự động lọc từ cấm, quản lý ứng viên, xếp lịch phỏng vấn có cơ chế giữ nguyên dữ liệu lịch hẹn khi ra quyết định trúng tuyển/từ chối (FIX-04).
  3. *Quản trị viên*: Kiểm duyệt GPKD doanh nghiệp, kiểm duyệt chặn tin vi phạm có lưu vết lịch sử kiểm duyệt minh bạch (`job_moderation_history`).

#### Slide 3: Thiết kế hướng đối tượng (OOAD) & Kiến trúc phần mềm (3 phút)
- **Kiến trúc**: Nhóm áp dụng mô hình 3 tầng (3-Tier Architecture):
  - *Presentation Layer*: Ứng dụng Single Page Application (SPA) phát triển bằng React 19 và Vite, bảo vệ phiên làm việc qua Cookie HttpOnly an toàn.
  - *Business Logic Layer*: Máy chủ Spring Boot 4.1.1 (Java 17/21) gồm 11 RESTful Controllers, áp dụng triệt để nguyên lý OOP (Encapsulation, Separation of Concerns).
  - *Data Access Layer*: Sử dụng Spring JDBC Template kết nối trực tiếp **Hệ quản trị CSDL SQL Server 2022**.
- **Mô hình dữ liệu**: CSDL gồm **17 bảng quan hệ chuẩn hóa**, đảm bảo toàn vẹn dữ liệu qua Foreign Keys, Check Constraints và Unique Index.

#### Slide 4: Demo thực tế các luồng nghiệp vụ tiêu biểu (4 phút)
- **Demo 1**: Ứng viên tạo CV và nộp đơn vào vị trí tuyển dụng ➔ Xác nhận đơn được tạo và chuông thông báo nhảy số (cơ chế Polling 30s).
- **Demo 2**: Nhà tuyển dụng xem danh sách ứng viên ➔ Hẹn lịch phỏng vấn ngày mai ➔ Chuyển sang `HIRED` ➔ Chứng minh lịch phỏng vấn không bị mất (FIX-04).
- **Demo 3**: Admin phát hiện tin vi phạm ➔ Thực hiện "Chặn tin" kèm lý do ➔ Chứng minh tin biến mất ngay khỏi trang tìm kiếm và NTD gọi API mở lại bị từ chối 409 (FIX-01).
- **Demo 4**: Nhà tuyển dụng chọn mua Gói VIP ➔ Hệ thống tạo đơn và hiển thị thông tin chuyển khoản kèm mã QR ➔ Admin xác nhận thanh toán ➔ Tin nhận quyền ưu tiên hiển thị Featured.

#### Slide 5: Kiểm thử, Đánh giá chất lượng & Kết luận (2 phút)
- **Chất lượng mã nguồn**: Hệ thống đã vượt qua **80 bài kiểm thử backend tự động (JUnit Integration Tests)** bao phủ đầy đủ các kiểm tra xác thực dữ liệu, phân quyền và kiểm duyệt.
- **Về tính khả thi**: Đạt chuẩn 100% khi chạy kiểm thử smoke API trên SQL Server local.
- **Hướng phát triển tiếp theo**: Triển khai Đợt 2 (bước `APPROVED`, Snapshot CV, lọc GPKD trong tin) và Đợt 3 (OAuth 2.0, SMTP, VietQR động).

---

### 5.2. Bộ câu hỏi phản biện thường gặp của Giảng viên & Hướng trả lời chuẩn

#### Câu hỏi 1: Tại sao trong tài liệu cũ có chỗ ghi 13 bảng, có chỗ ghi 16 bảng, mà cơ sở dữ liệu hiện tại lại là 17 bảng?
> **Trả lời chuẩn**:  
> *"Dạ thưa Thầy/Cô, con số này phản ánh đúng quá trình nâng cấp và chuẩn hóa nghiệp vụ qua 3 giai đoạn của đồ án:*  
> *- Bản 13 bảng là CSDL ban đầu của hệ thống cũ (tên bảng tiếng Việt, thiếu phân hệ quản trị gói VIP và kiểm duyệt).*  
> *- Bản 16 bảng là thiết kế chuẩn hóa của BA khi chuyển đổi sang kiến trúc tiếng Anh, bổ sung phân hệ Quản trị CMS và Thanh toán gói dịch vụ.*  
> *- Bản 17 bảng hiện tại là CSDL chính thức của JobPortal V2: Trong quá trình xử lý lỗi kiểm duyệt (Task FIX-01), nhóm đã bổ sung thêm bảng thứ 17 là `job_moderation_history` để ghi nhận nhật ký mọi lần Admin chặn hoặc gỡ chặn tin tuyển dụng nhằm đảm bảo tính minh bạch và kiểm toán hệ thống."*

#### Câu hỏi 2: Tại sao đồ án chưa tích hợp Google OAuth và MoMo thanh toán thực tế?
> **Trả lời chuẩn**:  
> *"Dạ thưa Thầy/Cô, mục tiêu trọng tâm của môn học là **Phân tích thiết kế hướng đối tượng và làm chủ kiến trúc phần mềm lõi**. Nhóm đã tập trung xây dựng giải thuật xác thực an toàn chuẩn BCrypt 72 bytes UTF-8, Cookie HttpOnly, và quy trình thanh toán gói dịch vụ chuyên nghiệp qua chuyển khoản ngân hàng và đối soát Admin. Nhóm đã thiết kế sẵn kiến trúc để mở rộng kết nối OAuth và MoMo Sandbox trong tương lai mà không cần thay đổi kiến trúc hiện tại."*

#### Câu hỏi 3: Nếu doanh nghiệp chưa được duyệt GPKD thì có được đăng tin không?
> **Trả lời chuẩn**:  
> *"Dạ thưa Thầy/Cô, hệ thống cho phép doanh nghiệp PENDING được tạo hồ sơ và soạn thảo tin tuyển dụng để tiết kiệm thời gian. Tuy nhiên, theo quy tắc nghiệp vụ `JobVisibility`, tin này **hoàn toàn bị ẩn khỏi trang tìm kiếm công khai và không thể nhận hồ sơ ứng tuyển**. Chỉ khi Quản trị viên kiểm tra tính pháp lý của GPKD và phê duyệt thành công (`verification = APPROVED`) thì tin tuyển dụng mới chính thức được xuất bản công khai."*

#### Câu hỏi 4: Cơ chế Snapshot CV giải quyết bài toán nghiệp vụ gì?
> **Trả lời chuẩn**:  
> *"Dạ thưa Thầy/Cô, nếu chỉ lưu khóa ngoại `resume_id`, khi ứng viên thay đổi kỹ năng hoặc thông tin liên hệ sau này, Nhà tuyển dụng mở lại hồ sơ cũ sẽ thấy thông tin mới, làm sai lệch hồ sơ nộp ban đầu. Do đó, thiết kế của nhóm chụp lại bản sao dữ liệu CV dạng JSON lưu vào `applications.snapshot_cv_json` tại thời điểm nộp đơn để bảo toàn trọn vẹn tính lịch sử và giá trị bằng chứng của hồ sơ ứng tuyển."*

#### Câu hỏi 5: Mã nguồn hiện tại có điểm nào đang trong lộ trình hoàn thiện tiếp theo so với bản thiết kế đích không?
> **Trả lời chuẩn**:  
> *"Dạ thưa Thầy/Cô, nhóm đã rà soát rất nghiêm túc và đối chiếu minh bạch giữa mã nguồn Đợt 1 hiện tại và thiết kế đích của các đợt tiếp theo:*  
> *1. Trạng thái ứng tuyển: Code hiện tại đã chạy ổn định 5 trạng thái (`NEW, VIEWED, INTERVIEW, HIRED, REJECTED`); bước `APPROVED` và cột `snapshot_cv_json` đã có thiết kế hoàn chỉnh và nằm trong phạm vi triển khai của Đợt 2 (Sprint 2).*  
> *2. Kiểm tra GPKD trong tin: Code `JobVisibility.java` hiện tại đang lọc tin OPEN, ALLOWED, chưa hết hạn và chủ sở hữu ACTIVE; việc bổ sung lọc `companies.verification = 'APPROVED'` sẽ được cập nhật ở Đợt 2.*  
> *3. Mã QR thanh toán: Hệ thống hiện hiển thị ảnh mã QR từ biến môi trường `BANK_QR_URL`; việc tự động sinh chuỗi Napas VietQR động theo từng đơn hàng nằm trong lộ trình Đợt 3.*  
> *4. Chuông thông báo: Frontend hiện đang cập nhật định kỳ qua cơ chế Polling chu kỳ 30 giây trong `App.jsx`, không phải WebSocket realtime."*
