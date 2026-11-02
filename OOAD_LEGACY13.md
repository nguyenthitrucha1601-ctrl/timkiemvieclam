# Mô hình OOAD cho WebsiteTimViecLam (schema 13 bảng)

Ngày cập nhật: **16/10/2026**

Tài liệu này là mô hình hướng đối tượng của phiên bản đang chạy với database `WebsiteTimViecLam`. Phạm vi chỉ gồm 13 bảng nghiệp vụ trong `Timkiemvieclam.sql`; các bảng V2 như gói VIP, CMS, báo cáo và kiểm duyệt tin không thuộc mô hình này.

## 1. Ánh xạ bảng và lớp

Các lớp miền nằm trong `backend/src/main/java/vn/jobportal/legacy/domain/`. Chúng là mô hình nghiệp vụ độc lập với JDBC; các controller `legacy` vẫn chịu trách nhiệm ánh xạ dữ liệu SQL và tạo response API.

| Bảng | Lớp | Vai trò |
| --- | --- | --- |
| `NguoiDung` | `NguoiDung` | Lớp cha chứa thông tin đăng nhập, vai trò và trạng thái tài khoản |
| `UngVien` | `UngVien extends NguoiDung` | Thông tin riêng của ứng viên |
| `NhaTuyenDung` | `NhaTuyenDung extends NguoiDung` | Người tuyển dụng thuộc một công ty |
| `CongTy` | `CongTy` | Hồ sơ doanh nghiệp |
| `HoSo` | `HoSo` | CV/hồ sơ của một ứng viên |
| `DanhMucNghe` | `DanhMucNghe` | Danh mục nghề nghiệp |
| `DiaDiem` | `DiaDiem` | Tỉnh/thành và quận/huyện |
| `TinTuyenDung` | `TinTuyenDung` | Tin tuyển dụng và vòng đời tin |
| `KyNang` | `KyNang` | Kỹ năng dùng cho tin tuyển dụng |
| `Tin_KyNang` | `TinKyNang` | Lớp liên kết N-N giữa tin và kỹ năng |
| `UngTuyen` | `UngTuyen` | Lớp liên kết hồ sơ với tin, có trạng thái pipeline |
| `YeuThich` | `YeuThich` | Lớp liên kết ứng viên với tin đã lưu |
| `ThongBao` | `ThongBao` | Thông báo gửi tới tài khoản |

`Admin` không có bảng con riêng trong schema. Admin là một thực thể `NguoiDung` có `VaiTro.ADMIN`; vì vậy không tạo lớp con giả làm sai mô hình database.

## 2. Biểu đồ lớp

```mermaid
classDiagram
    class NguoiDung {
        +int id
        +String email
        +String matKhauHash
        +String hoTen
        +String soDienThoai
        +VaiTro vaiTro
        +TrangThai trangThai
        +boolean dangHoatDong()
    }
    class UngVien {
        +LocalDate ngaySinh
        +GioiTinh gioiTinh
        +String diaChi
    }
    class NhaTuyenDung {
        +int maCongTy
        +String chucVu
    }
    class CongTy
    class HoSo
    class DanhMucNghe
    class DiaDiem
    class TinTuyenDung {
        +String diaChiChiTiet
    }
    class KyNang
    class TinKyNang
    class UngTuyen
    class YeuThich
    class ThongBao

    NguoiDung <|-- UngVien
    NguoiDung <|-- NhaTuyenDung
    CongTy "1" <-- "N" NhaTuyenDung : thuộc
    UngVien "1" --> "N" HoSo : sở hữu
    NhaTuyenDung "1" --> "N" TinTuyenDung : đăng
    DanhMucNghe "1" --> "N" TinTuyenDung : phân loại
    DiaDiem "1" --> "N" TinTuyenDung : địa điểm
    TinTuyenDung "1" --> "N" TinKyNang
    KyNang "1" --> "N" TinKyNang
    HoSo "1" --> "N" UngTuyen
    TinTuyenDung "1" --> "N" UngTuyen
    UngVien "1" --> "N" YeuThich
    TinTuyenDung "1" --> "N" YeuThich
    NguoiDung "1" --> "N" ThongBao
```

## 3. Quan hệ và bất biến nghiệp vụ

- `NguoiDung`–`UngVien` và `NguoiDung`–`NhaTuyenDung` là quan hệ 1-1 dùng chung khóa chính. Vai trò được giới hạn bởi `NguoiDung.VaiTro`.
- Một `CongTy` có nhiều nhà tuyển dụng; mỗi `NhaTuyenDung` bắt buộc thuộc một công ty.
- Một ứng viên có nhiều `HoSo`; một hồ sơ không thể xóa khi đã có đơn ứng tuyển trong luồng nghiệp vụ hiện tại.
- Một `TinTuyenDung` bắt buộc có nhà tuyển dụng, danh mục nghề và địa điểm; `diaChiChiTiet` là địa chỉ đường/phường cụ thể của riêng tin đó và có thể để trống. `MucLuongMin <= MucLuongMax` và `NgayHetHan >= NgayDang`.
- `TinKyNang` có khóa ghép `(MaTin, MaKyNang)`, nên một kỹ năng không bị gắn trùng vào một tin.
- `UngTuyen` có khóa duy nhất `(MaHoSo, MaTin)`. Trạng thái hợp lệ là `Cho duyet → Da xem → Phong van → Trung tuyen`, hoặc chuyển sang `Tu choi` từ `Da xem/Phong van`.
- `YeuThich` có khóa ghép `(MaUngVien, MaTin)`; một ứng viên chỉ lưu một lần một tin.
- `ThongBao` thuộc đúng một `NguoiDung`; `DaDoc=false` là trạng thái mặc định.

## 4. Phân lớp trách nhiệm

| Lớp/tầng | Trách nhiệm |
| --- | --- |
| Domain | Giữ dữ liệu và trạng thái hợp lệ của từng thực thể; không tự truy cập HTTP hoặc SQL |
| Legacy controller | Kiểm tra quyền, đọc/ghi 13 bảng bằng JDBC, ánh xạ hàng SQL sang response |
| Frontend | Hiển thị thực thể, kiểm tra tương tác biểu mẫu và điều hướng theo vai trò |
| Database | Ràng buộc khóa, `CHECK`, `UNIQUE`, `FOREIGN KEY` và lưu trữ lâu dài |

Các lớp miền mới không thay đổi schema, không tự động tạo bảng và không làm thay đổi dữ liệu hiện có. Đây là bước mô hình hóa OOAD; bước tiếp theo là dùng các lớp này làm căn cứ cập nhật Use Case, Sequence Diagram và kịch bản bảo vệ.
