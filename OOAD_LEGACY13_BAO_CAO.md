# Báo cáo OOAD và kịch bản bảo vệ — WebsiteTimViecLam 13 bảng

Ngày cập nhật: **16/10/2026**

Tài liệu này bổ sung Use Case, Sequence Diagram và kịch bản demo cho [mô hình lớp 13 bảng](OOAD_LEGACY13.md). Tất cả luồng dưới đây dùng schema `WebsiteTimViecLam`; không đưa các chức năng V2 ngoài phạm vi vào bản demo.

## 1. Actor và Use Case

| Actor | Use Case chính |
| --- | --- |
| Khách/Ứng viên | Tìm việc, xem chi tiết, xem công ty, đăng ký, đăng nhập, quản lý hồ sơ/CV, ứng tuyển, lưu tin, xem thông báo |
| Nhà tuyển dụng | Đăng nhập, cập nhật công ty, đăng/sửa/đóng/mở tin, gắn kỹ năng, xem ứng viên/CV, đổi trạng thái ứng tuyển |
| Admin | Xem tổng quan, khóa/mở tài khoản, đóng/xóa tin, CRUD ngành nghề/địa điểm/kỹ năng |

```mermaid
flowchart LR
    Guest((Khách)) --> Search[Tìm việc và lọc tin]
    Guest --> Detail[Xem chi tiết việc/công ty]
    Guest --> Register[Đăng ký]
    Candidate((Ứng viên)) --> Resume[Quản lý hồ sơ và CV]
    Candidate --> Apply[Ứng tuyển]
    Candidate --> Save[Lưu/bỏ lưu tin]
    Candidate --> Notice[Đọc thông báo]
    Employer((Nhà tuyển dụng)) --> Company[Cập nhật công ty]
    Employer --> Publish[Đăng/sửa/đóng/mở tin]
    Employer --> Pipeline[Xem CV và đổi trạng thái đơn]
    Admin((Admin)) --> Users[Khóa/mở tài khoản]
    Admin --> Catalog[Quản trị danh mục]
    Admin --> Jobs[Đóng/xóa tin]
```

## 2. Đặc tả Use Case trọng tâm

### UC-01 — Đăng ký tài khoản

- **Actor:** Khách.
- **Tiền điều kiện:** Email chưa tồn tại.
- **Luồng chính:** nhập email/mật khẩu/họ tên/vai trò → hệ thống kiểm tra validation → mã hóa BCrypt → tạo `NguoiDung` → tạo `UngVien` hoặc `CongTy` + `NhaTuyenDung` trong transaction → tạo phiên đăng nhập.
- **Ngoại lệ:** email trùng, vai trò không hợp lệ, mật khẩu vượt giới hạn UTF-8, tên công ty thiếu.

### UC-02 — Đăng tin tuyển dụng

- **Actor:** Nhà tuyển dụng.
- **Tiền điều kiện:** tài khoản hoạt động và đã liên kết công ty.
- **Luồng chính:** nhập nội dung → chọn ngành/địa điểm/hình thức → kiểm tra lương và hạn → chọn nhiều kỹ năng → ghi `TinTuyenDung` và `Tin_KyNang` → trả tin mới ở trạng thái `Dang tuyen`.
- **Ngoại lệ:** lương min lớn hơn max, hạn trước hôm nay, danh mục không tồn tại, dữ liệu vượt giới hạn.

### UC-03 — Ứng tuyển và xử lý hồ sơ

- **Actor:** Ứng viên và Nhà tuyển dụng.
- **Luồng chính:** ứng viên chọn `HoSo` → gửi `UngTuyen` → tạo `ThongBao` cho NTD → NTD mở CV → đơn chuyển `Da xem` → NTD chuyển `Phong van`/`Trung tuyen`/`Tu choi` → ứng viên nhận thông báo.
- **Ràng buộc:** `(MaHoSo, MaTin)` duy nhất; NTD chỉ xem CV của đơn thuộc tin mình sở hữu.

## 3. Sequence Diagram

### Đăng ký và đăng nhập

```mermaid
sequenceDiagram
    actor Guest as Khách
    participant UI as React UI
    participant API as LegacyAuthController
    participant DB as SQL Server 13 bảng
    Guest->>UI: Nhập thông tin đăng ký
    UI->>API: POST /api/auth/register
    API->>DB: INSERT NguoiDung
    API->>DB: INSERT UngVien hoặc CongTy/NhaTuyenDung
    DB-->>API: Transaction thành công
    API-->>UI: Cookie HttpOnly + phiên
    UI-->>Guest: Chuyển dashboard theo vai trò
```

### Đăng tin tuyển dụng

```mermaid
sequenceDiagram
    actor Employer as Nhà tuyển dụng
    participant UI as EmployerJobEditor
    participant API as LegacyEmployerController
    participant DB as SQL Server 13 bảng
    Employer->>UI: Nhập tin và chọn kỹ năng
    UI->>UI: Kiểm tra lương, hạn, độ dài
    UI->>API: POST /api/employer/jobs
    API->>DB: Kiểm tra quyền/cat/location/skills
    API->>DB: INSERT TinTuyenDung
    API->>DB: INSERT Tin_KyNang
    DB-->>API: MaTin
    API-->>UI: Tin đã tạo
```

### Ứng tuyển và duyệt hồ sơ

```mermaid
sequenceDiagram
    actor Candidate as Ứng viên
    actor Employer as Nhà tuyển dụng
    participant UI as React UI
    participant API as LegacyCandidate/EmployerController
    participant DB as SQL Server 13 bảng
    Candidate->>UI: Chọn CV và bấm ứng tuyển
    UI->>API: POST /api/candidate/applications
    API->>DB: Kiểm tra CV thuộc ứng viên và tin còn mở
    API->>DB: INSERT UngTuyen + ThongBao cho NTD
    API-->>UI: Thành công hoặc trùng đơn
    Employer->>UI: Mở CV ứng viên
    UI->>API: GET /api/resumes/{id}
    API->>DB: Kiểm tra NTD đã nhận đơn
    API->>DB: Cho phép xem và chuyển Cho duyet -> Da xem
    Employer->>UI: Chọn trạng thái tiếp theo
    UI->>API: PATCH /api/employer/applications/{id}
    API->>DB: UPDATE UngTuyen + INSERT ThongBao cho ứng viên
```

## 4. Kịch bản demo 5 phút

1. **0:00–0:45 — Khách/Ứng viên:** mở trang chủ, lọc theo ngành/địa điểm, mở tin UAT, xem kỹ năng và hạn nộp.
2. **0:45–1:45 — Ứng viên:** đăng nhập nhanh, mở hồ sơ/CV, lưu tin và ứng tuyển bằng một hồ sơ.
3. **1:45–3:00 — Nhà tuyển dụng:** đăng nhập, cập nhật công ty, mở tin tuyển dụng, xem đơn và mở CV; minh họa trạng thái chuyển sang `Da xem`.
4. **3:00–4:00 — Nhà tuyển dụng:** chuyển đơn sang `Phong van` hoặc `Trung tuyen`; mở hộp thư ứng viên để thấy thông báo và số chưa đọc.
5. **4:00–5:00 — Admin:** khóa/mở tài khoản, xem danh mục, đóng tin hoặc thử xóa tin có đơn để minh họa bảo toàn lịch sử.

## 5. Phạm vi và giới hạn

- Database thật giữ nguyên 13 bảng; không có bảng riêng cho thanh toán, CMS, GPKD, báo cáo vi phạm hoặc nội dung CV trực tuyến.
- File CV được lưu ngoài database và chỉ tải qua endpoint kiểm tra quyền.
- Thời hạn tin được đánh giá theo ngày Việt Nam; ứng dụng không tự gia hạn dữ liệu mẫu.
