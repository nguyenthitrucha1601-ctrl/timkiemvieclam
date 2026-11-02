# Kết quả kiểm tra SQL ban đầu — 12/10/2026

Các lỗi backend đã được xử lý; database V2 mới đã được tạo và web đang chạy với SQL Server. Kết quả sau sửa nằm trong [SQLSERVER_V2.md](SQLSERVER_V2.md). Phần dưới ghi nhận hiện trạng trước khi sửa.

Đã đọc script SQL, đối chiếu truy vấn JDBC và kiểm tra chỉ đọc trên SQL Server local. Không chạy script tạo/xóa database, migration hoặc ứng dụng trên dữ liệu hiện có; không sửa mã nguồn hay dữ liệu database.

## 1. Kết quả kiểm tra database hiện có

- Kết nối Windows Authentication tới SQL Server `localhost` thành công; phiên bản engine `16.0.1000.6`.
- Database `WebsiteTimViecLam` đang ONLINE, collation `SQL_Latin1_General_CP1_CI_AS`.
- Có 13 bảng nghiệp vụ và bảng hệ thống hỗ trợ sơ đồ `sysdiagrams`.
- Có 14 khóa ngoại; không có khóa ngoại bị vô hiệu hóa hoặc đánh dấu không đáng tin cậy.
- `DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS` không trả về dòng vi phạm.
- Không có trường hợp vai trò người dùng sai với bảng `UngVien` hoặc `NhaTuyenDung`.

| Bảng nghiệp vụ | Số dòng |
| --- | ---: |
| NguoiDung | 5 |
| UngVien | 2 |
| NhaTuyenDung | 2 |
| CongTy | 3 |
| HoSo | 3 |
| DanhMucNghe | 7 |
| DiaDiem | 5 |
| TinTuyenDung | 5 |
| KyNang | 10 |
| Tin_KyNang | 14 |
| UngTuyen | 4 |
| YeuThich | 5 |
| ThongBao | 5 |

## 2. Các điểm cần xử lý

### Script cũ xóa database khi chạy lại

`Timkiemvieclam.sql:14–20` chuyển `WebsiteTimViecLam` sang SINGLE_USER, hủy giao dịch đang chạy và DROP DATABASE trước khi tạo lại. Chạy toàn bộ file sẽ mất dữ liệu hiện có.

Đề xuất: tách phần reset thành script riêng, dùng migration cho database đã có dữ liệu. Không chạy lại file hiện tại để sửa một bảng hoặc một truy vấn.

### Database cũ không khớp với backend V2

Database đang có dùng `NguoiDung`, `TinTuyenDung`, `HoSo` và các bảng của bản cũ. Backend V2 truy vấn `users`, `jobs`, `resumes`, `sessions` và các bảng khác; ví dụ `AuthController.java:67` truy vấn bảng `users`.

Schema V2 nằm ở `backend/sqlserver/schema.sql`, gồm 17 bảng. Chưa có database `JobPortalV2` trong danh sách database local tại thời điểm kiểm tra. Kết nối backend V2 trực tiếp tới `WebsiteTimViecLam` hiện tại sẽ thiếu bảng.

Cấu hình mặc định trong `backend/src/main/resources/application.properties:3` dùng H2. Khi dùng SQL Server, cần database V2 riêng, cấu hình datasource và bật profile `sqlserver`. Profile này tắt tự khởi tạo schema (`application-sqlserver.properties:5`), vì vậy schema phải được chuẩn bị trước. Tên database V2 có thể chọn khác `JobPortalV2` nếu JDBC URL chỉ đúng database đó.

### SQL thông báo trong backend V2 có thể làm mất dấu tiếng Việt

Các câu INSERT tại `CandidateController.java:69`, `EmployerController.java:137`, `BillingService.java:66` nhúng tiêu đề tiếng Việt trực tiếp vào chuỗi SQL nhưng thiếu tiền tố `N`.

Trên database local đang dùng collation nêu trên, SELECT so sánh chuỗi tiếng Việt có và không có tiền tố `N` đã xác nhận chuỗi không có tiền tố bị đổi ký tự. Việc cột đích là NVARCHAR không khôi phục ký tự đã mất trong literal.

Đề xuất: truyền tiêu đề qua tham số `?` như phần nội dung thông báo để dùng được cho H2 và SQL Server. [Tài liệu Microsoft về Unicode và NVARCHAR](https://learn.microsoft.com/en-us/sql/t-sql/data-types/nchar-and-nvarchar-transact-sql).

### Thời gian kiểm duyệt trong V2 trộn giờ local với UTC

`AdminController.java:87` ghi `moderated_at=CURRENT_TIMESTAMP`, còn dòng lịch sử tại dòng 89 dùng mặc định `SYSUTCDATETIME()` trong `backend/sqlserver/schema.sql:80` và migration V001 dòng 25.

SELECT chỉ đọc trên server local xác nhận giờ local lệch UTC 420 phút. Nếu triển khai schema V2 trên server này, hai trường của cùng một lần kiểm duyệt sẽ lưu thời gian chênh nhau 7 giờ.

Đề xuất: thống nhất chuẩn lưu thời gian và các phép so sánh; nếu chọn UTC, chuyển sang giờ Việt Nam tại bước hiển thị.

### Giới hạn số ở API V2 chưa khớp với DECIMAL(14,0)

`EmployerController.java:32` chấp nhận mức lương Long không âm nhưng không có giới hạn trên. `BillingController.java:20` cũng chưa giới hạn độ chính xác giá gói. Các cột SQL Server tương ứng dùng `DECIMAL(14,0)` (`backend/sqlserver/schema.sql:46–47,155`).

Giá trị `100000000000000` vượt giới hạn cột nhưng qua kiểm tra đầu vào hiện có, dẫn tới lỗi database thay vì thông báo validation phù hợp. Đây là kết quả đối chiếu mã nguồn; chưa gửi yêu cầu ghi để tái hiện trên V2.

Đề xuất: giới hạn mức lương tối đa `99999999999999`, và xác định số chữ số/phần thập phân cho giá gói phù hợp schema.

## 3. Dữ liệu mẫu và quy tắc cần làm rõ

- Tính tại ngày 12/10/2026, có 4/5 tin trong database cũ đã qua ngày hết hạn nhưng vẫn mang trạng thái `Dang tuyen`. Cần lọc thêm ngày hết hạn khi hiển thị, hoặc cập nhật trạng thái bằng quy trình phù hợp.
- `Timkiemvieclam.sql:513–568` chứa mật khẩu mẫu dạng văn bản chưa băm. Kiểm tra chỉ đọc cho thấy cả 5 giá trị mật khẩu trong database cũ không có hình dạng BCrypt; phép kiểm tra này không kết luận chúng có dùng một thuật toán băm khác hay không. Backend V2 dùng BCrypt và schema riêng.
- Có một nhóm cùng ứng viên/cùng tin với nhiều đơn qua các hồ sơ khác nhau. `UNIQUE (MaHoSo, MaTin)` tại `Timkiemvieclam.sql:412–413` cho phép điều đó. Nếu nghiệp vụ chỉ cho một ứng viên nộp một lần cho mỗi tin, cần ràng buộc theo ứng viên và tin; V2 đã có `UNIQUE (candidate_id, job_id)`.

## 4. Giới hạn kiểm tra

Kết quả live ở trên áp dụng cho database cũ `WebsiteTimViecLam`. Chưa thực thi toàn bộ schema/migration V2 hoặc các luồng API V2 trên SQL Server. Không dùng kết quả chạy H2 để kết luận V2 đã nghiệm thu trên SQL Server.
