# Bộ Thiết Kế Giao Diện Stitch: Job Search Portal
**Dự án Stitch ID:** `8615409192536394513`  
**Chủ đề thiết kế:** Forest Green (Corporate Modern with Functional Elegance)  
**Font chữ:** Plus Jakarta Sans (Tiêu đề) + Inter (Nội dung)  

---

## 1. Cấu trúc thư mục

```
stitch_designs/
├── project.json                   # Toàn bộ thông số Design System, Typography, Colors
├── screens_summary.json           # Danh sách 9 màn hình kèm kích thước và đường dẫn
├── README.md                      # Tài liệu tổng quan bộ giao diện
├── screenshots/                   # Hình ảnh chụp giao diện chất lượng cao (PNG)
│   ├── 01_chi_tiet_viec_lam_forest_green.png
│   ├── 02_trang_chu_tim_kiem_viec_lam_forest_green.png
│   ├── 03_screenshot_2026_10_12_233018png.png
│   ├── 04_ang_tin_tuyen_dung_forest_green.png
│   ├── 05_dashboard_ung_vien_forest_green.png
│   ├── 06_tao_cv_chuyen_nghiep_chuan_ats_forest_green.png
│   ├── 07_tim_kiem_viec_lam_bo_loc_forest_green.png
│   ├── 08_quan_ly_ung_vien_ats_forest_green.png
│   └── 09_ho_so_cong_ty_forest_green.png
└── html/                          # Mã nguồn HTML & Tailwind CSS chi tiết
    ├── 01_chi_tiet_viec_lam_forest_green.html
    ├── 02_trang_chu_tim_kiem_viec_lam_forest_green.html
    ├── 04_ang_tin_tuyen_dung_forest_green.html
    ├── 05_dashboard_ung_vien_forest_green.html
    ├── 06_tao_cv_chuyen_nghiep_chuan_ats_forest_green.html
    ├── 07_tim_kiem_viec_lam_bo_loc_forest_green.html
    ├── 08_quan_ly_ung_vien_ats_forest_green.html
    └── 09_ho_so_cong_ty_forest_green.html
```

---

## 2. Bảng tổng hợp 9 Màn hình & Tính năng chính

| STT | Tên màn hình | File HTML | File Ảnh | Chức năng cốt lõi |
|---|---|---|---|---|
| **01** | **Chi tiết việc làm** *(Forest Green)* | [01_chi_tiet_viec_lam_forest_green.html](./html/01_chi_tiet_viec_lam_forest_green.html) | [01_chi_tiet_viec_lam_forest_green.png](./screenshots/01_chi_tiet_viec_lam_forest_green.png) | Header thông tin công ty, Mức lương badge, Nút Ứng tuyển nhanh, Mô tả công việc, Yêu cầu, Phúc lợi, Việc làm tương tự, Bản đồ / địa chỉ. |
| **02** | **Trang chủ - Tìm kiếm việc làm** *(Forest Green)* | [02_trang_chu_tim_kiem_viec_lam_forest_green.html](./html/02_trang_chu_tim_kiem_viec_lam_forest_green.html) | [02_trang_chu_tim_kiem_viec_lam_forest_green.png](./screenshots/02_trang_chu_tim_kiem_viec_lam_forest_green.png) | Thanh tìm kiếm đa tầng (Từ khóa, Địa điểm, Ngành nghề), Danh mục nổi bật, Việc làm tuyển gấp, Nhà tuyển dụng hàng đầu, Cảm nhận người dùng. |
| **03** | **Ảnh thiết kế mẫu tham chiếu** | *(Ảnh gốc)* | [03_screenshot_2026_10_12_233018png.png](./screenshots/03_screenshot_2026_10_12_233018png.png) | Ảnh phác thảo bố cục gốc đưa vào Stitch AI. |
| **04** | **Đăng tin tuyển dụng** *(Forest Green)* | [04_ang_tin_tuyen_dung_forest_green.html](./html/04_ang_tin_tuyen_dung_forest_green.html) | [04_ang_tin_tuyen_dung_forest_green.png](./screenshots/04_ang_tin_tuyen_dung_forest_green.png) | Form đăng việc chuẩn cho HR: Tiêu đề, Vị trí/Cấp bậc, Loại hình công việc, Mức lương (Cố định/Khoảng/Thỏa thuận), Deadline, Kỹ năng yêu cầu, Xem trước tin. |
| **05** | **Dashboard Ứng viên** *(Forest Green)* | [05_dashboard_ung_vien_forest_green.html](./html/05_dashboard_ung_vien_forest_green.html) | [05_dashboard_ung_vien_forest_green.png](./screenshots/05_dashboard_ung_vien_forest_green.png) | Thanh đo mức độ hoàn thiện hồ sơ, Danh sách việc đã ứng tuyển (kèm trạng thái: Chờ duyệt, Phù hợp, Đã xem), Lịch phỏng vấn sắp tới, Việc làm gợi ý. |
| **06** | **Tạo CV chuyên nghiệp chuẩn ATS** *(Forest Green)* | [06_tao_cv_chuyen_nghiep_chuan_ats_forest_green.html](./html/06_tao_cv_chuyen_nghiep_chuan_ats_forest_green.html) | [06_tao_cv_chuyen_nghiep_chuan_ats_forest_green.png](./screenshots/06_tao_cv_chuyen_nghiep_chuan_ats_forest_green.png) | Trình soạn thảo CV tương tác: Chấm điểm ATS thời gian thực, Form thông tin cá nhân, Kinh nghiệm, Dự án, Kỹ năng, Xem trước template & Xuất PDF. |
| **07** | **Tìm kiếm việc làm & Bộ lọc nâng cao** *(Forest Green)* | [07_tim_kiem_viec_lam_bo_loc_forest_green.html](./html/07_tim_kiem_viec_lam_bo_loc_forest_green.html) | [07_tim_kiem_viec_lam_bo_loc_forest_green.png](./screenshots/07_tim_kiem_viec_lam_bo_loc_forest_green.png) | Bộ lọc thông minh cố định (Mức lương slider/checkbox, Cấp bậc, Hình thức, Địa điểm Tỉnh/Thành), Danh sách thẻ việc làm, Sắp xếp (Mới nhất, Lương cao). |
| **08** | **Quản lý ứng viên ATS** *(Forest Green)* | [08_quan_ly_ung_vien_ats_forest_green.html](./html/08_quan_ly_ung_vien_ats_forest_green.html) | [08_quan_ly_ung_vien_ats_forest_green.png](./screenshots/08_quan_ly_ung_vien_ats_forest_green.png) | Bảng Pipeline ATS dành cho Nhà tuyển dụng (Ứng tuyển mới -> Sơ loại -> Phỏng vấn -> Đề nghị -> Nhận việc), Bộ lọc ứng viên theo điểm tương thích, Xem nhanh CV. |
| **09** | **Hồ sơ công ty** *(Forest Green)* | [09_ho_so_cong_ty_forest_green.html](./html/09_ho_so_cong_ty_forest_green.html) | [09_ho_so_cong_ty_forest_green.png](./screenshots/09_ho_so_cong_ty_forest_green.png) | Banner doanh nghiệp, Giới thiệu công ty, Văn hóa & Đãi ngộ, Công nghệ sử dụng, Hình ảnh môi trường làm việc, Danh sách các vị trí đang mở tuyển. |

---

## 3. Bảng màu & Typography (Design System Tokens)

```css
:root {
  /* Màu chủ đạo - Forest Green */
  --color-primary: #2d6a4f;
  --color-primary-hover: #1b4332;
  --color-primary-container: #38764b;
  --color-primary-fixed: #d4f2dc;

  /* Màu bổ trợ & Nhấn mạnh */
  --color-secondary: #0d9488;
  --color-secondary-container: #d8f3dc;
  --color-tertiary: #10b981;
  --color-accent-blue: #1e40af;

  /* Nền và Bề mặt */
  --color-bg: #f8faf8;
  --color-surface: #ffffff;
  --color-surface-container: #f1f8f3;
  --color-border: #e2e8f0;

  /* Văn bản (Chữ) */
  --color-text-main: #1b2d20;
  --color-text-muted: #4b5563;

  /* Font chữ */
  --font-headline: 'Plus Jakarta Sans', sans-serif;
  --font-body: 'Inter', sans-serif;

  /* Bán kính bo góc */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-pill: 9999px;
}
```
