# TRUCHA — Biên bản rà soát giao diện

Ngày 13/10/2026. Phạm vi: frontend React/Vite đang dùng `WebsiteTimViecLam` 13 bảng. Đã triển khai và kiểm thử các thay đổi dưới đây; người dùng chưa nghiệm thu trực tiếp lượt cuối.

## Đối chiếu ảnh mẫu

| Trang | Mẫu dùng để đối chiếu | Cách trình bày đang có |
| --- | --- | --- |
| Trang chủ | 02 | Hero xanh, tìm kiếm, ngành nghề, việc làm, doanh nghiệp |
| Tìm việc | 07 và ảnh 03 | Bộ lọc và thẻ kết quả; dữ liệu/phân trang từ API |
| Chi tiết việc làm | 01 | Lương/hạn nộp, mục nội dung, sidebar, ứng tuyển khi cuộn |
| Công ty | 09 và ảnh người dùng chọn | Ảnh bìa, nhận diện nổi, thông tin/tab và hai cột |
| Dashboard | 05 | Dải xanh, thẻ thống kê thật và các khối nội dung |
| Hồ sơ & CV / Tài khoản | 06, kết hợp 05 | Form đánh số và thẻ xem trước; PDF thật thay nội dung CV giả |
| Đã ứng tuyển / Việc đã lưu | 05 và 07 | Thống kê, bộ lọc, danh sách và nội dung hướng dẫn theo công việc |
| Thông báo | 05 | Thẻ trắng hai cột, trạng thái đọc, các khối đi nhanh |
| Đăng tin | 04 | Ba bước, form bên trái và xem trước bên phải |
| Quản lý ứng viên | 08 | Thống kê và bảng hồ sơ theo trạng thái; cập nhật đúng quy trình 13 bảng |
| Đăng nhập/Đăng ký, Admin | Màu/thẻ 05, form 06, nhịp danh sách 07/08 | Không có ảnh riêng trong bộ mẫu; dùng cùng hệ thống trình bày |

Các tệp Stitch chỉ được đọc để tham khảo. React/CSS không import HTML, screenshot hay Tailwind CDN của bộ mẫu. Nội dung và hành động hiển thị theo dữ liệu/API đang có; không đưa các trường ATS/AI/VIP/lịch phỏng vấn không có trong schema vào giao diện.

## Những điểm đã sửa trong lượt rà soát

- Tách dòng backlink đăng nhập; thống nhất trường nhập và lựa chọn vai trò. Đăng ký có xác nhận mật khẩu, hiện/ẩn và kiểm tra UTF-8; lỗi giữ nội dung, không tạo lặp tài khoản do bấm nhiều lần.
- Thay form đăng tin dài bằng ba bước và xem trước theo mẫu 04. Dữ liệu được giữ khi quay lại; kiểm tra lương/hạn và khóa thao tác khi gửi. Đã xử lý xung đột với CSS form cũ gây co hẹp cột.
- Hộp thoại quản lý hỗ trợ bàn phím, Escape và khóa nền. Khi đang ghi, không đóng hộp thoại hoặc chỉnh các trường đang gửi.
- Bảng ứng viên có thống kê thật; lựa chọn trạng thái NEW được sửa cho khớp bước VIEWED mà API cho phép.
- Các trang Admin có danh sách gọn, tìm kiếm/bộ lọc. Tin có ngày hết hạn cũ hiển thị Hết hạn mà không ghi đổi trạng thái vào DB.
- Tách dashboard thành chunk tải khi vào khu quản lý; bundle đầu khoảng 423 KB so với khoảng 502 KB trước khi tách.

## Bằng chứng kiểm tra

| Bộ kiểm tra | Kết quả |
| --- | --- |
| `npm run build` | Đạt, có chunk dashboard riêng |
| `npm test` | 22 ca helper đạt |
| `npm run test:legacy13:ui` | 19 màn hình ba vai trò, form đăng tin, desktop/mobile đạt |
| `npm run test:auth-audit` | 8 tình huống đạt; 2 đăng ký mô phỏng |
| `npm run test:ui-audit` | 14 nhóm luồng đạt; 10 ghi mô phỏng |
| Hồi quy chi tiết việc làm, CV, ứng tuyển/việc lưu, thông báo, tài khoản | Các bộ hiện có đều đạt sau thay đổi |
| `node scripts/check-api13.mjs` | 52 yêu cầu chỉ đọc/đăng nhập/đăng xuất đạt |
| Chrome đọc dữ liệu thật | Auth, form/bảng NTD và các danh sách Admin, desktop/mobile đạt |
| Số dòng/SHA256 của 13 bảng | Trước/sau trùng khớp |

`ui-audit.mjs` nối luồng đăng tin → nộp CV → NTD xem/chuyển Đã xem/Phỏng vấn → ứng viên đọc trạng thái/ghi chú/thông báo bằng fixture dùng chung trên trình duyệt. Nó chặn mọi yêu cầu ghi vào SQL; GET và đăng nhập/đăng xuất thật được dùng để đọc và tạo phiên trong bộ nhớ. Kiểm tra nghiệp vụ SQL riêng đã có ở bộ backend trước đó; không đánh đồng hai hình thức này.

Ảnh đối chiếu: `frontend/test-artifacts/ui-audit/`, gồm `before-*`, `after-*-live`, ảnh editor và Admin desktop/mobile. Snapshot: `.dev/ui-audit-before.txt`, `.dev/ui-audit-after.txt`. Backend/schema/dữ liệu thật được giữ nguyên trong lượt này.

## Xem trực tiếp

Mở `http://localhost:5174`, đăng nhập nhanh demo theo vai trò:

1. Nhà tuyển dụng: **Tin tuyển dụng → Đăng tin tuyển dụng** để xem form ba bước; **Ứng viên** để xem bảng hồ sơ.
2. Admin: xem **Người dùng / Tin tuyển dụng / Ngành nghề / Địa điểm / Kỹ năng**, thử bộ lọc/tìm kiếm.
3. Ứng viên: xem các trang Hồ sơ/CV, Đã ứng tuyển, Việc đã lưu, Thông báo và Tài khoản.

Đăng tin, ứng tuyển, sửa trạng thái hoặc dữ liệu qua web thật sẽ lưu vào database đang chạy. Các script nghiệm thu bên trên dùng dữ liệu ghi mô phỏng để giữ nguyên dữ liệu demo.

Bước tiếp theo: chuẩn hóa hướng dẫn demo, use case và sơ đồ lớp theo 13 bảng; chưa có tuyên bố hoàn thiện toàn bộ đồ án.
