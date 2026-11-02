# BẢNG THEO DÕI TIẾN ĐỘ DỰ ÁN: WEBSITE TÌM KIẾM VIỆC LÀM
> **Học phần**: Phương pháp phát triển phần mềm hướng đối tượng (OOAD)  
> **Cơ sở dữ liệu cốt lõi**: `WebsiteTimViecLam` (13 bảng thuần Việt từ `Timkiemvieclam.sql`)  
> **Phương pháp thực hiện**: **Micro-Step (Chia nhỏ từng tính năng / 1 cơ chế / 1 lần làm - Chăm chút kỹ càng)**  

---

## 📌 NGUYÊN TẮC THỰC HIỆN "CHĂM CHÚT KỸ CÀNG"
1. **Một lần làm đúng một thứ**: Không gộp nhiều tính năng cùng lúc. Mỗi bước phải hoàn thành trọn vẹn từ Backend, xử lý ngoại lệ, ràng buộc dữ liệu cho đến hiển thị Frontend.
2. **Tuân thủ đúng hướng đối tượng (OOP)**:
   - Thể hiện rõ tính kế thừa: `UngVien extends NguoiDung`, `NhaTuyenDung extends NguoiDung`.
   - Phân chia trách nhiệm rõ ràng: Controller -> Service -> Repository/DAO -> Entity.
3. **Bẫy lỗi & Phản hồi tỉ mỉ (User Experience)**:
   - Mọi form nhập đều phải validate rõ ràng từng ký tự (đúng theo độ dài đã chuẩn hóa trong SQL).
   - Báo lỗi chi tiết, dễ hiểu, thân thiện bằng tiếng Việt.
   - Thao tác thành công có thông báo rõ ràng (Toast message/Alert).
4. **Kiểm thử nghiệm thu trước khi chuyển bước**: Có test case cụ thể cho từng micro-task.

---

## 🧭 KÝ HIỆU TRẠNG THÁI
- `[x]` **Đã hoàn thành**: Đã chạy thử nghiệm thu đạt chuẩn.
- `[>]` **Đang thực hiện**: Đang tiến hành làm ngay trong bước này.
- `[ ]` **Chưa thực hiện**: Đang chờ theo đúng thứ tự lộ trình.

---

## 📋 DANH SÁCH CHI TIẾT TỪNG MICRO-TASK

### GIAI ĐOẠN 0: NỀN TẢNG VÀ CSDL (FOUNDATION)

#### [x] Micro-Task 0.1: Chuẩn hóa Schema & Khởi tạo CSDL `WebsiteTimViecLam`
- **Mục tiêu**: Chuẩn hóa toàn bộ độ dài thuộc tính (xóa bỏ `MAX`, trừ 5–10 đơn vị các trường `255`, `100`, `200` để sát thực tế).
- **Kết quả**:
  - File `Timkiemvieclam.sql` đã cập nhật chuẩn 13 bảng.
  - Đã nạp thành công vào SQL Server `localhost`, nạp đủ 13 bảng và dữ liệu mẫu tiếng Việt.
- **Trạng thái**: `[x] ĐÃ HOÀN THÀNH`

#### [x] Micro-Task 0.2: Cấu hình kết nối Backend trực tiếp tới `WebsiteTimViecLam`
- **Mục tiêu**: Cấu hình Spring Boot trỏ nguồn dữ liệu trực tiếp vào database `WebsiteTimViecLam`, ngắt hoàn toàn phụ thuộc vào `JobPortalV2`.
- **Kết quả thực tế**:
  - Đã cấp quyền `db_owner` và cấu hình kết nối trực tiếp SQL Server (`localhost:1433`) với `databaseName=WebsiteTimViecLam`.
  - Backend Spring Boot (cổng 8081) khởi động mượt mà, log in ra xác thực 13/13 bảng.
  - Endpoint `/api/health` trả về `status: UP`, đếm chính xác số lượng bản ghi cả 13 bảng thực thể.
- **Trạng thái**: `[x] ĐÃ HOÀN THÀNH`

#### [>] Micro-Task 0.3: Xây dựng Bộ chuẩn hóa phản hồi và xử lý lỗi tập trung (Global Exception Handler)
- **Mục tiêu**: Chuẩn hóa cấu trúc JSON trả về (`success`, `message`, `data`, `errorCode`) và bẫy lỗi HTTP 400, 404, 500.
- **Chi tiết kỹ thuật**:
  - Viết `ApiResponse<T>` chuẩn hóa.
  - Viết `@RestControllerAdvice` bắt các lỗi dữ liệu không hợp lệ, lỗi trùng khóa, lỗi vi phạm ràng buộc FK.
- **Tiêu chí nghiệm thu**: Khi API gặp lỗi, trả về JSON tiếng Việt rõ ràng, không bao giờ lộ stack trace thô ra ngoài.
- **Kết quả triển khai 13/10/2026**: Đã có `ApiResponse`, advice bọc JSON, xử lý lỗi tập trung trong `ApiErrors`, lỗi servlet/Origin và frontend đọc contract mới. Giữ nguyên file CV, cookie/mã HTTP và schema 13 bảng. Chi tiết trong [API_PHAN_HOI_VA_XU_LY_LOI.md](API_PHAN_HOI_VA_XU_LY_LOI.md).
- **Kiểm thử**: 109 ca backend, 29 ca SQL Server riêng, 22 ca frontend, 47 yêu cầu API chỉ đọc database thật và 19 màn hình Chrome đạt.
- **Trạng thái**: `[>] Đã triển khai và kiểm thử; sẵn sàng kiểm tra demo cùng người dùng`. Đã chuyển sang mô hình OOAD 1.1.

---

### GIAI ĐOẠN 1: ĐỊNH DANH & PHÂN QUYỀN OOP (NGUOIDUNG, UNGVIEN, NHATUYENDUNG)

#### [x] Micro-Task 1.1: Xây dựng Lớp thực thể OOP Kế thừa (`NguoiDung`, `UngVien`, `NhaTuyenDung`)
- **Mục tiêu**: Khai báo đúng mô hình kế thừa OOP cho 3 lớp thực thể.
- **Chi tiết kỹ thuật**:
  - Lớp cha `NguoiDung`: `MaNguoiDung`, `Email` (max 90), `MatKhau` (max 245), `HoTen` (max 90), `SoDienThoai` (max 12), `AnhDaiDien` (max 245), `VaiTro` (max 15), `TrangThai` (max 15), `NgayTao`.
  - Lớp con `UngVien`: kế thừa `NguoiDung`, bổ sung `NgaySinh`, `GioiTinh` (max 5: Nam/Nu/Khac), `DiaChi` (max 190).
  - Lớp con `NhaTuyenDung`: kế thừa `NguoiDung`, bổ sung `MaCongTy`, `ChucVu` (max 90).
- **Tiêu chí nghiệm thu**: Code thể hiện rõ tính bao gói (getter/setter/constructor), ánh xạ khớp 100% với schema SQL.
- **Kết quả triển khai 16/10/2026**: Đã bổ sung 13 lớp miền trong `backend/src/main/java/vn/jobportal/legacy/domain/`. `UngVien` và `NhaTuyenDung` kế thừa `NguoiDung`; Admin được mô hình hóa bằng `NguoiDung.VaiTro.ADMIN` vì schema không có bảng Admin riêng. Các lớp liên kết `TinKyNang`, `UngTuyen` và `YeuThich` thể hiện đúng khóa ghép/nghiệp vụ N-N. Tài liệu lớp, quan hệ và bất biến nằm trong [OOAD_LEGACY13.md](OOAD_LEGACY13.md).
- **Trạng thái**: `[x] Đã hoàn thành và build kiểm tra thành công; không thay đổi schema/dữ liệu SQL Server`.

#### [x] Micro-Task 1.2: Cơ chế Đăng ký tài khoản Ứng viên (`UngVien`)
- **Mục tiêu**: Cho phép ứng viên mới tạo tài khoản với thông tin hợp lệ.
- **Chi tiết chăm chút**:
  - Validate email đúng định dạng, tối đa 90 ký tự; báo lỗi nếu email đã tồn tại.
  - Mật khẩu tối thiểu 6 ký tự, mã hóa an toàn (BCrypt).
  - Validate số điện thoại đúng 10–12 số.
  - Tự động gán `VaiTro = 'UngVien'`, `TrangThai = 'HoatDong'`.
  - Tạo đồng thời 1 bản ghi `NguoiDung` và 1 bản ghi `UngVien` trong cùng một Transaction.
- **Tiêu chí nghiệm thu**: Đăng ký thành công thì dữ liệu vào đúng cả 2 bảng `NguoiDung` và `UngVien`.
- **Kết quả triển khai**: `LegacyAuthController.register` dùng transaction, BCrypt cho tài khoản mới, kiểm tra email/vai trò/mật khẩu và tạo đồng thời bản ghi cha/con.

#### [x] Micro-Task 1.3: Cơ chế Đăng nhập & Quản lý phiên làm việc (Authentication)
- **Mục tiêu**: Kiểm tra đăng nhập theo Email và Mật khẩu, lưu thông tin phiên người dùng.
- **Chi tiết chăm chút**:
  - Kiểm tra trạng thái tài khoản: Nếu `TrangThai == 'Khoa'` thì từ chối kèm thông báo rõ ràng: "Tài khoản của bạn đã bị khóa".
  - Trả về thông tin phiên gồm: `MaNguoiDung`, `HoTen`, `Email`, `VaiTro`, `AnhDaiDien`.
  - Phân luồng đăng nhập tự động: Admin -> Trang quản trị; NTD -> Trang tuyển dụng; Ứng viên -> Trang tìm việc.
- **Tiêu chí nghiệm thu**: Đăng nhập đúng vào trang chủ; đăng nhập sai báo lỗi nhẹ nhàng; tài khoản bị khóa bị chặn lại.
- **Kết quả triển khai**: Session cookie HttpOnly, giới hạn lần thử, phân luồng theo vai trò, logout và kiểm tra phiên hết hạn đã được kiểm thử ở backend/frontend.

#### [x] Micro-Task 1.4: Cơ chế Xem & Cập nhật Hồ sơ cá nhân (Profile)
- **Mục tiêu**: Cho phép người dùng xem và cập nhật thông tin cá nhân.
- **Chi tiết chăm chút**:
  - Ứng viên cập nhật: Họ tên, Số điện thoại, Ngày sinh, Giới tính, Địa chỉ.
  - Validate giới tính chỉ thuộc ['Nam', 'Nu', 'Khac'].
  - Kiểm tra độ dài địa chỉ không vượt quá 190 ký tự.
- **Tiêu chí nghiệm thu**: Thay đổi thông tin được lưu ngay vào CSDL, hiển thị phản hồi cập nhật thành công.
- **Kết quả triển khai 16/10/2026**: API và giao diện đã lưu họ tên, số điện thoại cho mọi vai trò; ứng viên có thêm ngày sinh, giới tính và địa chỉ, kèm validation giới tính/địa chỉ. Cập nhật hai bảng trong transaction, hỗ trợ xóa số điện thoại bằng chuỗi rỗng. Backend test và `npm run test:account:ui` đạt.

---

### GIAI ĐOẠN 2: DỮ LIỆU DANH MỤC DÙNG CHUNG (MASTER DATA)

#### [x] Micro-Task 2.1: Quản lý & Lấy danh sách Danh mục nghề (`DanhMucNghe`)
- **Mục tiêu**: Cung cấp API và giao diện hiển thị danh sách các ngành nghề (IT, Marketing, Kế toán...).
- **Chi tiết chăm chút**:
  - Truy vấn sắp xếp theo thứ tự bảng chữ cái hoặc độ phổ biến.
  - Hiển thị danh mục dạng icon/thẻ chọn trên trang chủ.
- **Tiêu chí nghiệm thu**: Trả về đủ 7 danh mục mẫu đã nạp trong SQL.
- **Kết quả triển khai 16/10/2026**: `/api/filters` trả danh mục đã sắp xếp theo tên; trang chủ và trang tìm việc hiển thị thẻ/radio lọc theo danh mục. Kiểm tra SQL Server thật xác nhận đủ 7 danh mục.

#### [x] Micro-Task 2.2: Quản lý & Lấy danh sách Địa điểm (`DiaDiem`)
- **Mục tiêu**: Cung cấp danh sách Tỉnh/Thành phố và Quận/Huyện cho bộ lọc tìm kiếm và đăng tin.
- **Chi tiết chăm chút**:
  - Lọc phân cấp: Chọn Tỉnh/Thành phố sẽ hiển thị Quận/Huyện tương ứng.
  - Không để dữ liệu trống hoặc sai định dạng.
- **Tiêu chí nghiệm thu**: Dropdown chọn địa điểm tải mượt mà, hỗ trợ lọc tin chính xác theo khu vực.
- **Kết quả triển khai 16/10/2026**: `/api/filters` bổ sung `districtsByLocation`; bộ lọc tìm việc chỉ hiển thị quận/huyện thuộc tỉnh/thành đang chọn và tự xóa quận/huyện không còn hợp lệ. Backend test xác nhận ánh xạ địa điểm thực tế; build frontend đạt.

#### [x] Micro-Task 2.3: Quản lý & Gợi ý Kỹ năng (`KyNang`)
- **Mục tiêu**: Quản lý danh sách các kỹ năng (C#, Java, SQL Server, Tiếng Anh...) để gắn vào tin tuyển dụng và tìm kiếm.
- **Chi tiết chăm chút**:
  - Hỗ trợ tìm kiếm nhanh kỹ năng theo từ khóa gõ vào.
  - Ngăn chặn nhập trùng kỹ năng đã có (`UNIQUE TenKyNang`).
- **Tiêu chí nghiệm thu**: Ứng viên và NTD có thể chọn nhiều kỹ năng từ danh sách gợi ý.
- **Kết quả triển khai 16/10/2026**: Kỹ năng được quản trị qua danh mục có `UNIQUE TenKyNang`, ứng viên lọc theo kỹ năng ở trang tìm việc, NTD chọn nhiều kỹ năng khi đăng tin. Bổ sung ô tìm nhanh không dấu trong form đăng tin; `ui-audit` xác nhận lọc/chọn kỹ năng và payload nhiều ID.

---

### GIAI ĐOẠN 3: PHÂN HỆ CÔNG TY & NHÀ TUYỂN DỤNG (CONGTY & NHATUYENDUNG)

#### [x] Micro-Task 3.1: Cơ chế Tạo & Quản lý Thông tin Công ty (`CongTy`)
- **Mục tiêu**: Cho phép thiết lập thông tin hồ sơ doanh nghiệp.
- **Chi tiết chăm chút**:
  - Tên công ty: tối đa 140 ký tự (bắt buộc).
  - Mô tả công ty: tối đa 3.000 ký tự (không dùng MAX).
  - Website: tối đa 190 ký tự.
  - Quy mô: tối đa 45 ký tự (ví dụ: `100-500 nhân viên`).
  - Ngành nghề: tối đa 90 ký tự.
  - Địa chỉ: tối đa 190 ký tự.
- **Tiêu chí nghiệm thu**: Doanh nghiệp cập nhật hồ sơ đầy đủ, hiển thị đẹp mắt, chuyên nghiệp.
- **Kết quả triển khai 16/10/2026**: NTD cập nhật tên, mô tả, địa chỉ, website, quy mô và ngành nghề qua API/giao diện; kiểm tra URL, độ dài và quyền sở hữu. Backend test xác nhận cập nhật đúng công ty và chặn ứng viên.

#### [x] Micro-Task 3.2: Cơ chế Liên kết Nhà tuyển dụng với Công ty
- **Mục tiêu**: Mỗi `NhaTuyenDung` gắn liền với một `CongTy` cụ thể (`MaCongTy`), có chức vụ rõ ràng (`ChucVu` max 90).
- **Chi tiết chăm chút**:
  - Cho phép chọn công ty có sẵn hoặc đăng ký công ty mới khi tạo tài khoản NTD.
  - Hiển thị rõ danh sách các chuyên viên tuyển dụng thuộc cùng công ty.
- **Tiêu chí nghiệm thu**: Ràng buộc FK `FK_NTD_CongTy` hợp lệ, dữ liệu nhất quán.
- **Kết quả triển khai**: Đăng ký NTD tạo `CongTy` và liên kết `NhaTuyenDung.MaCongTy` trong transaction; kiểm thử xác nhận FK và quyền theo công ty.

#### [x] Micro-Task 3.3: Trang Hồ sơ Công ty Công khai (Public Company Profile)
- **Mục tiêu**: Ứng viên bấm vào công ty để xem chi tiết thông tin và tất cả việc làm mà công ty đó đang tuyển.
- **Chi tiết chăm chút**:
  - Trình bày trực quan logo, quy mô, địa chỉ, website.
  - Danh sách các tin tuyển dụng đang mở của riêng công ty đó.
- **Tiêu chí nghiệm thu**: Ứng viên dễ dàng tìm hiểu về môi trường công ty trước khi nộp hồ sơ.
- **Kết quả triển khai**: `/companies/:id` hiển thị hồ sơ công ty, thông tin liên hệ và danh sách tin đủ điều kiện; frontend có tab nội dung, bản đồ và liên kết việc làm. Backend test xác nhận hồ sơ trả đúng công ty/tin thuộc công ty.

---

### GIAI ĐOẠN 4: TIN TUYỂN DỤNG & TÌM KIẾM VIỆC LÀM (TINTUYENDUNG & SEARCH)

#### [x] Micro-Task 4.1: Cơ chế Đăng tin tuyển dụng mới (`TinTuyenDung`)
- **Mục tiêu**: NTD soạn và đăng tin việc làm mới.
- **Chi tiết chăm chút**:
  - Tiêu đề: tối đa 190 ký tự (bắt buộc).
  - Mô tả công việc: tối đa 3.000 ký tự.
  - Yêu cầu ứng viên: tối đa 2.500 ký tự.
  - Quyền lợi: tối đa 2.000 ký tự.
  - Bắt buộc kiểm tra logic nghiệp vụ: `MucLuongMin <= MucLuongMax` (theo ràng buộc `CK_TinTuyenDung_Luong`).
  - Bắt buộc kiểm tra ngày: `NgayHetHan >= NgayDang` (theo ràng buộc `CK_TinTuyenDung_Ngay`).
  - Loại hình chọn trong: `Toan thoi gian`, `Ban thoi gian`, `Thuc tap`, `Tu xa`.
  - Mặc định trạng thái `TrangThai = N'Dang tuyen'`.
- **Tiêu chí nghiệm thu**: Form có kiểm tra lỗi trực tiếp ngay trên giao diện; nếu nhập lương sai sẽ cảnh báo ngay trước khi gửi.
- **Kết quả triển khai**: Form ba bước, preview trực tiếp, validation lương/ngày/độ dài, địa chỉ chi tiết tối đa 190 ký tự theo từng tin, tạo/sửa qua transaction và kiểm tra quyền sở hữu đã đạt backend/UI audit. Migration `V003__job_location_detail.sql` đã áp dụng idempotent trên SQL Server thật.

#### [x] Micro-Task 4.2: Cơ chế Gắn Kỹ năng vào Tin tuyển dụng (`Tin_KyNang`)
- **Mục tiêu**: Cho phép chọn nhiều kỹ năng cho 1 tin tuyển dụng thông qua bảng trung gian N - N.
- **Chi tiết chăm chút**:
  - Khi lưu tin, lưu đồng thời danh sách `MaKyNang` vào bảng `Tin_KyNang`.
  - Hiển thị các tag kỹ năng đẹp mắt trên card tin tuyển dụng.
- **Tiêu chí nghiệm thu**: Tin đăng hiển thị đầy đủ các badge kỹ năng yêu cầu (ví dụ: `C#`, `SQL Server`).
- **Kết quả triển khai**: Gắn nhiều kỹ năng có khóa ghép, lọc kỹ năng khi tìm kiếm, hiển thị badge trên card và trang chi tiết; backend test xác nhận dữ liệu liên kết.

#### [x] Micro-Task 4.3: Cơ chế Đổi trạng thái tin (Đóng tin / Mở lại / Hết hạn)
- **Mục tiêu**: NTD có thể chủ động đóng tin khi đã tuyển đủ người (`Da dong`) hoặc cập nhật hạn nộp.
- **Chi tiết chăm chút**:
  - Kiểm tra quyền: Chỉ NTD sở hữu tin (`MaNTD`) mới có quyền sửa/đóng tin.
  - Tự động nhận diện tin đã quá `NgayHetHan` để chuyển hiển thị sang `Het han`.
- **Tiêu chí nghiệm thu**: Tin đã đóng không còn xuất hiện trong kết quả tìm kiếm việc làm công khai.
- **Kết quả triển khai**: Chỉ chủ tin được đóng/mở; tin hết hạn không mở lại nếu chưa cập nhật hạn; visibility công khai tự loại tin đóng/hết hạn/chủ tài khoản bị khóa.

#### [x] Micro-Task 4.4: Bộ lọc & Tìm kiếm Tin tuyển dụng nâng cao
- **Mục tiêu**: Ứng viên tìm kiếm việc làm nhanh chóng và chính xác.
- **Chi tiết chăm chút**:
  - Tìm theo từ khóa (tìm trong `TieuDe` và `MoTaCongViec`).
  - Lọc theo Danh mục ngành nghề (`MaDanhMuc`).
  - Lọc theo Địa điểm (`MaDiaDiem`).
  - Lọc theo Loại hình làm việc (`LoaiHinh`).
  - Lọc theo Khoảng mức lương mong muốn (`MucLuongMin` - `MucLuongMax`).
  - Chỉ hiển thị tin có `TrangThai = N'Dang tuyen'` và còn hạn nộp.
- **Tiêu chí nghiệm thu**: Kết quả lọc chính xác, tốc độ tức thì, có thông báo khi không tìm thấy kết quả phù hợp.
- **Kết quả triển khai**: Lọc từ khóa, danh mục, địa điểm, quận/huyện, loại hình, cấp bậc, kỹ năng và lương; bộ lọc địa điểm phân cấp, phân trang và trạng thái rỗng đã kiểm thử.

#### [x] Micro-Task 4.5: Trang Chi tiết Tin tuyển dụng
- **Mục tiêu**: Hiển thị đầy đủ thông tin một tin tuyển dụng cho ứng viên đọc.
- **Chi tiết chăm chút**:
  - Bố cục rõ ràng: Tiêu đề, Mức lương nổi bật, Tên công ty, Địa điểm, Hạn nộp.
  - Ba khối nội dung chính: Mô tả công việc, Yêu cầu ứng viên, Quyền lợi được hưởng.
  - Nút "Ứng tuyển ngay" và nút "Lưu tin" nổi bật.
- **Tiêu chí nghiệm thu**: Trình bày sạch đẹp, hỗ trợ xuống dòng chuẩn văn bản.
- **Kết quả triển khai**: Trang chi tiết hiển thị nội dung, kỹ năng, công ty/địa điểm, ngày hạn, lưu tin, ứng tuyển, sticky CTA, modal focus/Escape và liên kết đăng nhập quay lại đúng tin.

---

### GIAI ĐOẠN 5: HỒ SƠ ỨNG VIÊN & ỨNG TUYỂN (HOSO & UNGTUYEN & YEUTHICH)

#### [x] Micro-Task 5.1: Quản lý Hồ sơ CV của Ứng viên (`HoSo`)
- **Mục tiêu**: Cho phép ứng viên tạo và quản lý các hồ sơ đính kèm của mình.
- **Chi tiết chăm chút**:
  - Tên hồ sơ: tối đa 140 ký tự (ví dụ: `CV Lập trình viên C#`).
  - File đính kèm: lưu tên file/đường dẫn (tối đa 245 ký tự), hỗ trợ upload PDF.
  - Trạng thái hồ sơ: `Cong khai` hoặc `An` (max 15 ký tự).
  - Ứng viên có thể tạo nhiều hồ sơ cho các vị trí ứng tuyển khác nhau (quan hệ 1 - N).
- **Tiêu chí nghiệm thu**: Danh sách hồ sơ hiển thị đầy đủ, xem được file đính kèm, sửa/xóa hồ sơ an toàn.
- **Kết quả triển khai**: Tạo/sửa/xóa hồ sơ, upload PDF/DOC/DOCX, xem trước PDF/Word, kiểm tra chữ ký file, giới hạn 5 MB, quyền đọc file và xung đột hồ sơ đã ứng tuyển đều đạt.

#### [x] Micro-Task 5.2: Cơ chế Nộp hồ sơ ứng tuyển (`UngTuyen`)
- **Mục tiêu**: Ứng viên chọn 1 hồ sơ CV của mình để nộp vào tin tuyển dụng đang mở.
- **Chi tiết chăm chút**:
  - Popup chọn hồ sơ đính kèm và nhập lời nhắn/ghi chú (`GhiChu` max 450 ký tự).
  - Bắt buộc kiểm tra ràng buộc `UQ_UngTuyen`: Không cho phép nộp lại cùng 1 hồ sơ vào cùng 1 tin (`UNIQUE (MaHoSo, MaTin)`).
  - Mặc định trạng thái ứng tuyển là `Cho duyet`.
  - Tự động ghi nhận `NgayUngTuyen = GETDATE()`.
- **Tiêu chí nghiệm thu**: Nộp đơn thành công; nếu bấm nộp lần 2 sẽ báo thông báo rõ ràng "Bạn đã ứng tuyển tin này rồi".
- **Kết quả triển khai**: Modal chọn CV, ghi chú 450 ký tự, kiểm tra sở hữu CV/tin còn mở, khóa kép `(MaHoSo, MaTin)` và thông báo trùng đơn đã được kiểm thử.

#### [x] Micro-Task 5.3: Cơ chế Lưu tin tuyển dụng Yêu thích (`YeuThich`)
- **Mục tiêu**: Ứng viên đánh dấu lưu lại các tin quan tâm để xem sau.
- **Chi tiết chăm chút**:
  - Nút bấm biểu tượng trái tim/bookmark (Lưu / Bỏ lưu).
  - Trang "Tin đã lưu" hiển thị toàn bộ việc làm đã bookmark kèm hạn nộp.
- **Tiêu chí nghiệm thu**: Bấm lưu lập tức đổi trạng thái icon; bỏ lưu lập tức cập nhật CSDL.
- **Kết quả triển khai**: Lưu/bỏ lưu, lọc tin không còn khả dụng, chống gửi lặp và lịch sử tin đã lưu đã đạt frontend/backend test.

#### [x] Micro-Task 5.4: Giao diện Quản lý Ứng viên dành cho Nhà tuyển dụng
- **Mục tiêu**: NTD xem danh sách các hồ sơ đã nộp vào từng tin tuyển dụng của công ty mình.
- **Chi tiết chăm chút**:
  - Danh sách bảng gồm: Họ tên ứng viên, Ngày nộp, Tên CV, Trạng thái hiện tại, Ghi chú.
  - Cho phép tải/mở xem trực tiếp CV đính kèm.
- **Tiêu chí nghiệm thu**: NTD dễ dàng theo dõi và không bỏ sót ứng viên nào.
- **Kết quả triển khai**: Dashboard NTD có danh sách ứng viên, lọc/trạng thái, ghi chú, mở/tải CV theo quyền sở hữu tin.

#### [x] Micro-Task 5.5: Cơ chế Phê duyệt & Đổi trạng thái Ứng tuyển
- **Mục tiêu**: NTD cập nhật tiến độ xử lý hồ sơ của ứng viên.
- **Chi tiết chăm chút**:
  - Trạng thái tuân thủ đúng 5 bước trong CHECK constraint:
    `Cho duyet` -> `Da xem` -> `Phong van` -> `Trung tuyen` / `Tu choi`.
  - Khi NTD mở xem CV lần đầu, tự động chuyển từ `Cho duyet` sang `Da xem`.
- **Tiêu chí nghiệm thu**: Đổi trạng thái mượt mà, lưu vết cập nhật ngay vào bảng `UngTuyen`.
- **Kết quả triển khai**: Pipeline kiểm soát chuyển trạng thái, ghi chú và thông báo; khi NTD mở CV lần đầu, đơn `Cho duyet` tự chuyển `Da xem`.

---

### GIAI ĐOẠN 6: HỆ THỐNG THÔNG BÁO TƯƠNG TÁC (THONGBAO)

#### [x] Micro-Task 6.1: Cơ chế Tự động sinh Thông báo sự kiện
- **Mục tiêu**: Tự động chèn bản ghi vào bảng `ThongBao` khi có hành động liên quan.
- **Chi tiết chăm chút**:
  - Khi ứng viên nộp hồ sơ -> Tự động sinh thông báo cho NTD: "Có ứng viên mới ứng tuyển vào tin tuyển dụng." (`LoaiThongBao = 'UngTuyen'`).
  - Khi NTD chuyển trạng thái sang `Phong van` hoặc `Trung tuyen` -> Tự động sinh thông báo cho Ứng viên: "Hồ sơ của bạn đã được mời phỏng vấn." (`LoaiThongBao = 'PhongVan'`).
  - `NoiDung`: tối đa 450 ký tự.
  - Mặc định `DaDoc = 0` (Chưa đọc).
- **Tiêu chí nghiệm thu**: Sự kiện diễn ra thì thông báo xuất hiện ngay trong database mà không cần tạo thủ công.
- **Kết quả triển khai**: Ứng tuyển mới tạo thông báo cho NTD; đổi trạng thái pipeline tạo thông báo cho ứng viên; nội dung được giới hạn 450 ký tự và trạng thái chưa đọc mặc định.

#### [x] Micro-Task 6.2: Giao diện Chuông thông báo & Đánh dấu đã đọc
- **Mục tiêu**: Người dùng bấm chuông thông báo trên thanh điều hướng để xem các tin mới.
- **Chi tiết chăm chút**:
  - Hiển thị chấm đỏ đếm số lượng thông báo chưa đọc (`DaDoc == 0`).
  - Bấm vào thông báo sẽ đổi trạng thái thành đã đọc (`DaDoc = 1`).
  - Có nút "Đánh dấu tất cả đã đọc".
- **Tiêu chí nghiệm thu**: Trải nghiệm xem thông báo trực quan, cập nhật số lượng tức thì.
- **Kết quả triển khai**: API list/count/seen kiểm tra đúng chủ sở hữu; chuông đồng bộ qua sự kiện, hộp thư có lọc/tìm kiếm/phân trang, đánh dấu từng mục hoặc tất cả và giữ trạng thái khi lỗi một phần.

---

### GIAI ĐOẠN 7: PHÂN HỆ QUẢN TRỊ ADMIN & BÁO CÁO OOAD TỔNG KẾT

#### [x] Micro-Task 7.1: Phân hệ Quản trị Người dùng dành cho Admin
- **Mục tiêu**: Admin kiểm soát toàn bộ tài khoản trong hệ thống.
- **Chi tiết chăm chút**:
  - Xem danh sách người dùng, lọc theo vai trò (`UngVien`, `NhaTuyenDung`).
  - Nút Khóa tài khoản (`TrangThai = 'Khoa'`) hoặc Mở khóa (`TrangThai = 'HoatDong'`).
- **Tiêu chí nghiệm thu**: Tài khoản bị khóa sẽ bị đẩy ra ngay và không thể đăng nhập lại.
- **Kết quả triển khai**: Admin xem danh sách, khóa/mở tài khoản; khóa thu hồi phiên hiện tại và mở khóa không khôi phục cookie cũ. Backend/UI audit đã kiểm thử.

#### [x] Micro-Task 7.2: Quản trị Dữ liệu Danh mục & Địa điểm & Kỹ năng
- **Mục tiêu**: Admin thêm, sửa, xóa các danh mục nghề, địa điểm và kỹ năng.
- **Chi tiết chăm chút**:
  - Validate không cho phép xóa danh mục/kỹ năng đang có tin tuyển dụng liên kết (bảo toàn toàn vẹn dữ liệu).
- **Tiêu chí nghiệm thu**: Admin kiểm soát tốt dữ liệu lõi của hệ thống.
- **Kết quả triển khai**: CRUD ba danh mục, kiểm tra quyền Admin, chặn xóa mục đang được tin dùng bằng FK/conflict; UI audit đã kiểm thử modal/tìm kiếm/mobile.

#### [x] Micro-Task 7.3: Hoàn thiện Tài liệu OOAD & Kịch bản Bảo vệ Đồ án
- **Mục tiêu**: Xuất tài liệu báo cáo chính thức đạt điểm tối đa môn học OOAD.
- **Nội dung hoàn thiện**:
  - Sơ đồ Use Case tổng quát và đặc tả Use Case chi tiết.
  - Sơ đồ Lớp (Class Diagram) thể hiện đầy đủ tính kế thừa của 13 bảng.
  - Sơ đồ Tuần tự (Sequence Diagram) cho 3 luồng chính: Đăng ký/Đăng nhập, Đăng tin tuyển dụng, Ứng tuyển & Duyệt hồ sơ.
  - Kịch bản demo 5 phút phân vai: Ứng viên, NTD, Admin.
- **Tiêu chí nghiệm thu**: Tài liệu đồng bộ 100% với mã nguồn và CSDL đang chạy.
- **Kết quả triển khai 16/10/2026**: Đã bổ sung [OOAD_LEGACY13.md](OOAD_LEGACY13.md) và [OOAD_LEGACY13_BAO_CAO.md](OOAD_LEGACY13_BAO_CAO.md), gồm ánh xạ lớp 13 bảng, Use Case, Sequence Diagram và kịch bản demo 5 phút theo đúng phạm vi legacy13.

---

## 📝 NHẬT KÝ THỰC HIỆN CHI TIẾT (ACTIVITY LOG)

| Thời gian | Mã Micro-Task | Nội dung đã thực hiện | Kết quả nghiệm thu |
| :--- | :---: | :--- | :--- |
| **2026-10-12** | **0.1** | Chuẩn hóa toàn bộ thuộc tính trong `Timkiemvieclam.sql` (bỏ MAX, trừ 5-10 đơn vị) và nạp thành công CSDL `WebsiteTimViecLam` trên SQL Server. | **ĐẠT**: 13/13 bảng tạo thành công, dữ liệu mẫu tiếng Việt nạp đầy đủ. |
| **2026-10-12** | **0.2** | Cấu hình kết nối Spring Boot trực tiếp tới CSDL `WebsiteTimViecLam` (port 8081) & Endpoint `/api/health` kiểm tra 13 bảng. | **ĐẠT**: Kết nối thành công, `/api/health` trả về status UP và xác thực đủ 13/13 bảng. |
| **2026-10-13** | **Đồng bộ sau 0.2** | Thêm API JDBC/profile `legacy13`, nối giao diện ba vai trò với schema 13 bảng; giữ nguyên schema và dữ liệu thật. | **Kiểm thử đạt**: 14 ca schema 13 bảng trên H2 và SQL Server riêng; 43 yêu cầu API chỉ đọc database thật; 18 màn hình Chrome. Chi tiết trong `TIEN_DO_HOAN_THIEN_JOBPORTAL.md`. Chưa đánh dấu toàn bộ micro-task/OOAD hoàn thành. |
| **2026-10-13** | **0.3** | Chuẩn hóa JSON `success/message/data/errorCode`, lỗi HTTP/validation/SQL và frontend; giữ schema/dữ liệu thật. | **Kiểm thử đạt**: 109 backend, 29 SQL Server riêng, 22 frontend, 47 API và 19 màn hình Chrome. Sẵn sàng kiểm tra demo cùng người dùng. |
| **2026-10-16** | **1.1** | Bổ sung mô hình miền 13 bảng, kế thừa `NguoiDung → UngVien/NhaTuyenDung`, các lớp liên kết và tài liệu Mermaid. | **ĐẠT**: build backend thành công; tài liệu tại `OOAD_LEGACY13.md`; không thay đổi schema/dữ liệu SQL Server. |
| **2026-10-16** | **1.2–1.4** | Hoàn thiện đăng ký/đăng nhập/phiên và cập nhật hồ sơ cá nhân; ứng viên có ngày sinh, giới tính, địa chỉ. | **ĐẠT**: backend 113 test, frontend helper 22 test, build production và `test:account:ui` đạt; không ghi dữ liệu thật trong kiểm thử UI. |
| **2026-10-16** | **2.1–2.2** | Kiểm chứng danh mục nghề và bổ sung bộ lọc địa điểm phân cấp theo tỉnh/thành. | **ĐẠT**: API thật trả 7 danh mục/4 tỉnh thành; `districtsByLocation` hoạt động; backend test và frontend build đạt. |
| **2026-10-16** | **2.3** | Bổ sung tìm nhanh kỹ năng không dấu trong form đăng tin và kiểm chứng chọn nhiều kỹ năng. | **ĐẠT**: UI audit đạt, API giữ khóa duy nhất và payload nhiều kỹ năng. |
| **2026-10-16** | **3.1–3.3** | Kiểm chứng cập nhật công ty, liên kết NTD–công ty và hồ sơ công ty công khai. | **ĐẠT**: backend test quyền/URL/FK và hồ sơ công khai đạt; giao diện công ty đã có trong bộ Forest Green. |
| **2026-10-16** | **4.1–4.5** | Rà soát đăng tin, kỹ năng, trạng thái, bộ lọc, card kỹ năng và trang chi tiết; bổ sung test vòng đời tin. | **ĐẠT**: backend 114 test, UI audit/chi tiết việc làm và toàn bộ suite giao diện đạt. |
| **2026-10-16** | **5.1–5.5** | Rà soát hồ sơ CV, ứng tuyển, lưu tin, quản lý ứng viên và tự chuyển `Da xem` khi mở CV. | **ĐẠT**: backend/UI CV, ứng tuyển, saved jobs và pipeline đạt; quyền CV được kiểm tra. |
| **2026-10-16** | **6.1–6.2** | Kiểm chứng sinh thông báo ứng tuyển/trạng thái, số chưa đọc và đánh dấu đã đọc. | **ĐẠT**: backend notification/count/ownership test và notification UI suite đạt. |
| **2026-10-16** | **7.1–7.3** | Kiểm chứng Admin khóa/mở tài khoản, CRUD danh mục và hoàn thiện tài liệu OOAD/kịch bản bảo vệ. | **ĐẠT**: backend/UI audit quyền Admin và tài liệu báo cáo 13 bảng hoàn chỉnh. |
| **Tiếp theo** | **UAT/triển khai** | Nghiệm thu lần cuối với người dùng, backup/restore và chuẩn bị môi trường production. | *Đang chờ triển khai* |

---

> 💡 **Hướng dẫn sử dụng file này**: Khi bắt đầu một lượt làm việc mới, bạn chỉ cần chọn một Micro-Task duy nhất (ví dụ: *"Làm Micro-Task 0.2"*). Antigravity sẽ tập trung toàn bộ nguồn lực để hoàn thành trọn vẹn, tỉ mỉ từng chi tiết của Micro-Task đó rồi mới đánh dấu hoàn thành và chuyển sang bước tiếp theo!
