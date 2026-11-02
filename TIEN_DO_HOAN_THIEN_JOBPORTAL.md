# Tiến độ hoàn thiện TRUCHA — Website tìm kiếm việc làm

Cập nhật: **13/10/2026**. Phạm vi hiện tại theo người dùng: **SQL Server, database `WebsiteTimViecLam`, giữ nguyên 13 bảng nghiệp vụ trong `Timkiemvieclam.sql`**. Bản chạy local trong `BAOCAO` đã được đồng bộ và kiểm thử theo schema này. Các kết quả JobPortal V2 ở mục 1–7 là lịch sử riêng của bản 17 bảng.

## 0. Hiện trạng xác minh ngày 13/10/2026

**Kiểm tra bổ sung ngày 16/10/2026:** backend H2 đạt 114/114 test, frontend helper đạt 22/22 và production build đạt. Đã tạo có chủ đích một tin UAT `Demo UAT - Kiem thu quy trinh tuyen dung` (ID 6, hạn 15/12/2026) qua API nhà tuyển dụng để nghiệm thu. Toàn bộ UI suite đạt: 19 màn hình ba vai trò, chi tiết việc làm, CV, ứng tuyển/đã lưu, thông báo, tài khoản, auth và UI audit; các script mô phỏng ghi nghiệp vụ đều không ghi thêm dữ liệu.

Đã bổ sung `scripts/seed-legacy13-uat.ps1` ở chế độ dry-run mặc định. Khi cần nghiệm thu, chạy `-Apply` để tạo một tin UAT mới qua API của nhà tuyển dụng; script không sửa hoặc xóa các tin mẫu cũ. `job-detail-ui.mjs` nhận `LEGACY13_JOB_ID` và đọc tiêu đề/hạn/kỹ năng động, nên không còn phụ thuộc cứng vào tin số 2.

- Kiểm tra chỉ đọc SQL Server `localhost`: `WebsiteTimViecLam` có đúng 13 bảng nghiệp vụ, không tính `sysdiagrams`. Số dòng: `NguoiDung` 5, `UngVien` 2, `NhaTuyenDung` 2, `CongTy` 3, `HoSo` 3, `DanhMucNghe` 7, `DiaDiem` 5, `TinTuyenDung` 5, `KyNang` 10, `Tin_KyNang` 14, `UngTuyen` 4, `YeuThich` 5, `ThongBao` 5.
- `start-dev.ps1` và cấu hình local đã chọn `WebsiteTimViecLam`; demo seed V2 bị tắt khi khởi động. `WebsiteTimViecLamHealth.java` kiểm tra 13 bảng nghiệp vụ.
- Đã thêm profile `legacy13` và các controller trong `backend/src/main/java/vn/jobportal/legacy/` dùng trực tiếp 13 bảng tiếng Việt qua JDBC. Controller V2 chỉ hoạt động khi không bật `legacy13`; không tạo bảng/view trung gian hoặc áp dụng migration V2 lên database thật.
- `start-dev.ps1` chạy profile `sqlserver,legacy13` tại cổng 8081, frontend tại 5174. Kiểm tra sẵn sàng xác nhận database/tất cả bảng và gọi API việc làm; web đang chạy tại `http://localhost:5174`.
- Giao diện giữ bố cục hiện có; dashboard ba vai trò, bộ lọc, CV đính kèm và danh mục đã nối API 13 bảng. GPKD, VIP, CMS, CV trực tuyến và báo cáo vi phạm của V2 không được đưa vào luồng 13 bảng vì schema không có dữ liệu tương ứng.
- Phiên đăng nhập giữ ở bộ nhớ máy chủ, cookie HttpOnly; khởi động lại backend cần đăng nhập lại. Đăng ký/đổi mật khẩu dùng BCrypt; tài khoản mẫu cũ được đăng nhập bằng mật khẩu hiện có, không tự đổi dữ liệu mẫu.
- Stitch Design chỉ là tài liệu tham khảo giao diện, không thuộc kiến trúc ứng dụng hay quy trình build.

### Kết quả đồng bộ và kiểm thử bản 13 bảng

| Phạm vi | Kết quả | Bằng chứng |
| --- | --- | --- |
| Backend: toàn bộ bộ test H2 trong bộ nhớ | 114 ca đạt: 80 V2 lịch sử + 19 nghiệp vụ 13 bảng + 15 contract/lỗi | `.dev/account-backend-tests.log` |
| SQL Server: đăng ký, auth, quyền CV/upload, đăng/sửa tin và kỹ năng, ứng tuyển, trạng thái/ghi chú, thông báo, admin/danh mục | 32 ca đạt (17 nghiệp vụ + 15 contract/lỗi) trên `WebsiteTimViecLamSqlTest`; fixtures rollback, không ghi vào database thật | `.dev/sqlserver/legacy13-sql-tests.log`, `scripts/test-database13.ps1` |
| API database thật | 52 yêu cầu đạt; chỉ đọc dữ liệu, login/logout thay đổi bộ nhớ phiên | `scripts/check-api13.mjs` |
| Chrome desktop/mobile | 19 màn hình ba vai trò và form đăng tin đạt; không ghi database thật | `frontend/scripts/legacy13-ui.mjs`, `frontend/test-artifacts/legacy13/` |
| Frontend | 22 ca helper API/logout đạt; production build đạt | `npm test`, `npm run build` |
| Bảo toàn dữ liệu | Số dòng và SHA256 nội dung 13 bảng trước/sau giống nhau; file H2 gốc giữ nguyên SHA256 | `.dev/step03-before.txt`, `step03-after.txt`, `step03-h2-before.json` |

Database thật vẫn có 5 tin; theo ngày 13/10/2026 chỉ 1 tin còn hạn. Không gia hạn tự động hoặc thay dữ liệu mẫu để làm đầy trang. File CV mẫu trong SQL chỉ có tên file; nếu file vật lý không tồn tại, tải xuống báo 404. Có thể tải CV mới qua giao diện khi demo.

**Micro-Task 0.3 đã triển khai và kiểm thử:** JSON có đúng `success/message/data/errorCode`, HTTP status được giữ, lỗi validation được Việt hóa và lỗi 5xx không trả SQL/stack trace. Origin/container/health dùng cùng contract; tải CV giữ nguyên file. Frontend và script khởi động đã đọc `data`. Chi tiết: [API_PHAN_HOI_VA_XU_LY_LOI.md](API_PHAN_HOI_VA_XU_LY_LOI.md).

**Tiện ích demo theo yêu cầu, 13/10/2026:** đã thêm nút Đăng nhập nhanh demo trên `/login`, chọn ba vai trò và đăng nhập qua API hiện có. Chrome xác nhận đúng vai trò/phiên, đăng xuất, bố cục mobile và không hiển thị nút ở trang đăng ký; frontend build đạt. Không sửa backend/schema/dữ liệu thật. Nút bật ở Vite dev; bản build demo có thể bật bằng `VITE_DEMO_LOGIN=true`.

**Giao diện Forest Green theo yêu cầu, 13/10/2026:** dùng các HTML làm mẫu để dựng React/CSS trong dự án, không import HTML/Tailwind CDN hoặc đưa Stitch vào cấu trúc ứng dụng. Trang chủ có hero xanh, tìm kiếm ba ô, thống kê từ API, ngành nghề, việc làm/doanh nghiệp và banner hồ sơ. Dashboard ba vai trò, bảng ứng viên theo năm trạng thái schema 13 bảng, CV đính kèm, form đăng tin, tìm kiếm/chi tiết/công ty được đồng bộ màu sắc và font Plus Jakarta Sans/Inter. Backend và schema giữ nguyên; chỉ hiển thị dữ liệu/chức năng hiện có.

- Frontend build và 22 ca helper đạt; 19 màn hình Chrome đạt. Kiểm tra bổ sung tìm kiếm từ trang chủ, lưu/bỏ lưu mô phỏng, lọc/cập nhật hồ sơ mô phỏng, bảy màn hình mobile và form đăng tin mobile đạt.
- Ảnh đối chiếu ở `frontend/test-artifacts/forest/`: trang chủ, dashboard ứng viên/NTD, bảng ứng viên và form đăng tin.
- Chỉnh riêng header theo phản hồi người dùng: logo JobPortal gọn, chữ xanh và tagline theo mẫu, menu sát logo không gạch dưới, thêm Tạo CV/tìm kiếm/tài khoản và nút đăng tin cho NTD. Menu mobile được gộp để không chồng lên các nút; focus bàn phím vẫn có viền xanh, bấm chuột vào logo không tạo khung đen. Build và kiểm tra desktop/tablet/mobile, điều hướng CV/đăng tin, đăng xuất đạt. Ảnh: `header-desktop.png`, `header-employer.png`, `header-mobile.png` trong thư mục ảnh Forest.
- Một lần kiểm tra nút lưu dùng glob chưa phủ yêu cầu có ID, làm mất dấu lưu mẫu `(MaUngVien=1, MaTin=2)`. Đã khôi phục bản ghi với ngày gốc và xác nhận SHA256/số dòng của cả 13 bảng khớp snapshot ban đầu. Kiểm tra tiếp theo chặn toàn bộ yêu cầu ghi và chỉ mô phỏng thao tác; snapshot trước/sau lượt kiểm tra được chặn khớp nhau (`.dev/forest-before-guard.txt`, `forest-after-guard.txt`). Giữ trạng thái đọc thông báo đang có trên web.

**Việc tiếp theo:** nghiệm thu lần cuối với người dùng, kiểm tra backup/restore và chuẩn bị môi trường production. Các Micro-Task 1.1–1.4, 2.1–2.3, 3.1–3.3, 4.1–4.5, 5.1–5.5, 6.1–6.2 và 7.1–7.3 đã được mô hình hóa/triển khai trong backend, frontend và tài liệu; chi tiết lớp miền ở [OOAD_LEGACY13.md](OOAD_LEGACY13.md), báo cáo tại [OOAD_LEGACY13_BAO_CAO.md](OOAD_LEGACY13_BAO_CAO.md). Kế hoạch V2 ở mục 7 không áp dụng nguyên trạng trên `WebsiteTimViecLam`.

**Trang hồ sơ công ty theo ảnh người dùng chọn, 13/10/2026:** đã dựng `CompanyProfile.jsx` / `company-profile.css` với ảnh bìa văn phòng minh họa, thẻ nhận diện nổi, năm ô thông tin thật, tab giới thiệu/môi trường/quyền lợi/tuyển dụng, nội dung hai cột và bản đồ Google Maps theo địa chỉ công ty. Có lưu công ty trên trình duyệt và sao chép liên kết; danh sách việc và quyền lợi lấy từ API hiện có. Dùng asset ảnh riêng trong frontend, không import các HTML tham khảo. Backend và schema giữ nguyên. Build đạt; Chrome xác nhận năm ô thông tin, bốn tab, lưu qua lần tải lại, chia sẻ, điều hướng việc, mobile và trường hợp không có việc; mọi yêu cầu ghi API trong lượt kiểm tra riêng được chặn. 19 màn hình hồi quy đạt; ảnh ở `frontend/test-artifacts/company-profile/`.

**Cải thiện trang chi tiết việc làm theo HTML mẫu 01, 13/10/2026:** hoàn thiện khối tiêu đề/lương/hạn nộp, menu nội dung, các khối tổng quan/yêu cầu/kỹ năng/quyền lợi/doanh nghiệp/địa điểm, thông tin vắn tắt, bản đồ theo địa điểm tin và thanh ứng tuyển khi cuộn. Dữ liệu hiện có được giữ nguyên, ngày đổi cách hiển thị sang `dd/mm/yyyy`. Modal dùng CV của ứng viên, có tải/gửi/lỗi/trùng hồ sơ/chống gửi lặp, giới hạn lời nhắn 450 ký tự cho schema 13 bảng; hỗ trợ Escape, giới hạn focus trong modal và trả focus về nút mở. Đăng nhập từ tin trở lại đúng tin; đăng nhập thường vẫn về dashboard. Source: `JobDetailPage.jsx`, `job-detail.css`; không thay backend/schema.

- Frontend build, 22 test helper và 19 màn hình hồi quy đạt. `npm run test:job-detail:ui` đạt các kiểm tra dữ liệu/ngày/kỹ năng, chia sẻ, đăng nhập trở lại, lưu/bỏ lưu mô phỏng, gửi hồ sơ mô phỏng, lỗi trùng, chặn gửi lặp, thanh ứng tuyển, Escape/focus, mobile và tin không còn hiển thị. Script chặn mọi yêu cầu ghi database; chỉ login/logout bộ nhớ được chuyển đến server thật.
- Snapshot 13 bảng trước/sau kiểm tra khớp số dòng và nội dung: `.dev/job-detail-before.txt`, `job-detail-after.txt`. Ảnh desktop/mobile/modal ở `frontend/test-artifacts/job-detail/`.
- Bước Hồ sơ & CV được triển khai tiếp theo, ghi nhận bên dưới. Micro-Task OOAD 1.1 vẫn giữ trạng thái riêng trong lộ trình đồ án.

**Hồ sơ & CV theo HTML mẫu 06, 13/10/2026 — đã triển khai và kiểm thử, chờ người dùng xem giao diện:**

- `ResumeWorkspace.jsx` thay danh sách/form hồ sơ cũ bằng banner Forest Green, thẻ chọn hồ sơ và hai cột chỉnh sửa/xem trước. Tạo/sửa tên và trạng thái, xóa có xác nhận, giữ thông báo lỗi 409 khi hồ sơ đã ứng tuyển. Vùng kéo thả/chọn file kiểm tra đuôi, file rỗng và dung lượng 5 MB; khóa thao tác khi đang gửi. Tạo hồ sơ và upload là hai thao tác riêng để lỗi upload không tạo lặp hồ sơ.
- `ResumeFilePreview.jsx` tải file bằng cookie qua API được kiểm tra quyền, quản lý hủy tải/thử lại và giải phóng blob URL khi đổi hồ sơ. `ResumePdfViewer.jsx` dùng PDF.js để vẽ PDF nhiều trang trực tiếp lên canvas; Word được tải xuống để mở trong ứng dụng phù hợp. Trình xem được tách thành chunk chỉ tải khi xem PDF; worker/font/CMap/decoder được đóng gói local bằng `scripts/pdf-assets.mjs`, không tải file CV lên dịch vụ ngoài. Tham khảo thư viện: [tài liệu PDF.js](https://mozilla.github.io/pdf.js/examples/).
- Trang `/resumes/:id` dùng cùng phần xem trước và thông tin liên hệ thực. Lỗi không đủ quyền, tệp không còn tồn tại hoặc PDF không đọc được có thông báo; PDF lỗi vẫn cho tải file. Không thêm trình soạn nội dung CV trực tuyến hoặc điểm ATS vì schema không có các trường đó. Stitch vẫn chỉ là tài liệu tham khảo.
- Production build và 22 test helper đạt; 19 màn hình Chrome ba vai trò và kiểm tra chi tiết việc làm đạt. `npm run test:resumes:ui` đạt **15 tình huống**, gồm xác nhận chữ/pixel PDF thật và chuyển trang, sửa hồ sơ, Word download, validation, upload lỗi, tạo, kéo thả/chặn thao tác khi gửi, xóa/xung đột, tệp mất/thử lại, PDF hỏng, quyền xem, mobile, danh sách rỗng và lỗi tải danh sách. Có 6 yêu cầu ghi mô phỏng; mọi ghi nghiệp vụ bị chặn, login chỉ thay phiên trong bộ nhớ. Bộ CV cũng đạt trên Vite preview của bản `dist` tại cổng kiểm tra riêng (đã dừng sau nghiệm thu).
- Số dòng/SHA256 cả **13 bảng** trước/sau trùng khớp: `.dev/cv-before.txt`, `.dev/cv-after.txt`. Backend/schema không đổi. Ảnh desktop/mobile/upload và trang xem hồ sơ ở `frontend/test-artifacts/resumes/`.
- Hai trang Đã ứng tuyển và Việc đã lưu được triển khai tiếp theo, ghi nhận bên dưới.

**Đã ứng tuyển & Việc đã lưu, 13/10/2026 — đã triển khai và kiểm thử, chờ người dùng xem giao diện:**

- `CandidatePages.jsx` / `candidate-pages.css` dựng hai trang theo nhịp bố cục tham khảo HTML 05 và thẻ việc làm HTML 07, giữ màu Forest Green, bốn ô thống kê, thanh lọc và hai cột. Nội dung chọn theo nhu cầu ứng viên: trạng thái, CV sử dụng, ghi chú, điều kiện công việc và việc cần chuẩn bị. Không nhập HTML Stitch vào build hoặc thêm số liệu demo vào giao diện thật.
- Đã ứng tuyển: tìm vị trí/công ty/hồ sơ có hỗ trợ không dấu, lọc năm trạng thái, sắp xếp ngày nộp, phân trang 6 mục và xem chi tiết đơn. Khung chi tiết phân biệt ngày nộp với trạng thái hiện tại, ghi chú của đơn, thông tin lương/hạn nộp và CV đang liên kết. Có gợi ý riêng cho Chờ duyệt, Đã xem, Phỏng vấn, Trúng tuyển, Từ chối; không suy đoán lịch phỏng vấn hay thời điểm chuyển trạng thái. Các đơn dùng CV khác nhau cho cùng tin được hiển thị riêng đúng khóa `(MaHoSo, MaTin)`.
- Việc đã lưu: hiển thị ngày lưu, tóm tắt công việc, lương/địa điểm/loại hình/cấp bậc/hạn nộp, lọc tình trạng và địa điểm, tìm kiếm không dấu, sắp xếp ngày lưu/lương/hạn nộp và phân trang. Sắp theo hạn nộp ưu tiên tin còn tuyển. Tin hết hạn/đã đóng/ngừng hiển thị vẫn giữ trong danh sách cá nhân để bỏ lưu hoặc tìm việc tương tự; không dẫn vào trang công khai không còn khả dụng. Có hướng dẫn chọn vị trí và chuẩn bị CV. Bỏ lưu thất bại giữ nguyên mục, báo lỗi, cho thử lại và chặn gửi lặp; bộ lọc vẫn phản ánh đúng địa điểm khi xóa mục cuối.
- `LegacyCandidateController` và `LegacyData` chỉ bổ sung dữ liệu đọc từ các cột đang có. Lịch sử đơn trả thông tin việc/công ty và `job_availability`; mục lưu có `saved_at/availability` và tùy chọn `includeUnavailable=true` chỉ trong trang quản lý cá nhân. Mặc định API lưu vẫn lọc tin còn tuyển, danh sách công khai/điều kiện ứng tuyển giữ nguyên. Schema và dữ liệu thật không đổi.
- Backend **111 ca H2 trong bộ nhớ đạt**, trong đó thêm hai ca lịch sử lưu/ứng tuyển, quyền sở hữu, ngày hết hạn và trạng thái tin. SQL Server **31 ca đạt** trên `WebsiteTimViecLamSqlTest`, fixtures rollback; **48 yêu cầu chỉ đọc** trên database thật đạt. Production build, 22 test helper, 19 màn hình ba vai trò, hồi quy chi tiết việc làm và 15 tình huống CV đạt.
- `npm run test:candidate-pages:ui` đạt **16 tình huống**: thống kê/đơn dùng CV khác nhau, nội dung theo trạng thái, ghi chú dạng văn bản, lịch sử tin không khả dụng, tìm kiếm không dấu, sắp xếp/phân trang, lỗi/danh sách rỗng, thống kê/lọc tin lưu, sắp lương/hạn, bỏ lưu lỗi/giữ mục/thử lại/chặn lặp, bỏ lưu tin cũ, mobile/bàn phím và mục cuối của địa điểm. Bốn DELETE được mô phỏng, mọi ghi nghiệp vụ khác bị chặn. Kiểm tra Chrome chỉ đọc dữ liệu thật hiển thị **3 đơn và 3 việc đã lưu, trong đó 1 việc còn tuyển** cho tài khoản ứng viên mẫu.
- Snapshot `.dev/candidate-pages-before.txt` và `candidate-pages-after.txt` trùng số dòng/SHA256 cả 13 bảng. File `backend/data/jobportal.mv.db` vẫn khớp SHA256 gốc trong `.dev/step03-h2-before.json`. Ảnh fixture/live/desktop/mobile ở `frontend/test-artifacts/candidate-pages/`. Backend JAR đã đóng gói lại sau khi test đạt; local đang chạy `sqlserver,legacy13` tại 8081 và web 5174.
- Trang Thông báo được triển khai tiếp theo, ghi nhận bên dưới. Micro-Task OOAD 1.1 vẫn theo lộ trình riêng.

**Thông báo theo form ảnh mẫu 05, 13/10/2026 — đã triển khai và kiểm thử, chờ người dùng xem giao diện:**

- Đã đối chiếu bộ ảnh có sẵn; không có ảnh riêng cho Thông báo. Dùng form Dashboard ứng viên mẫu 05 để dựng `NotificationCenter.jsx` / `notification-center.css`: dải xanh phía trên, bốn ô thống kê, hai cột, các thẻ trắng bo góc và khối hướng dẫn xanh bên phải. Tái sử dụng kiểu chữ/màu/khoảng cách trong `forest-theme.css`; giữ Stitch là tài liệu tham khảo, không import HTML hoặc ảnh mẫu vào runtime.
- Hiển thị nội dung/thời gian gửi/trạng thái đọc thật, nhóm Hôm nay/Hôm qua/ngày cũ, lọc trạng thái và loại, tìm kiếm không dấu, sắp xếp/phân trang 6 mục. Số thông báo và tỷ lệ đã đọc được tính từ dữ liệu tài khoản. Liên kết dẫn đến danh sách đơn/ứng viên/tin/tài khoản theo vai trò; không suy đoán ID tin hoặc lịch phỏng vấn từ nội dung văn bản.
- Đánh dấu từng mục/tất cả qua PATCH `notifications/{id}/seen` đang có, khóa thao tác ghi/làm mới khi đang gửi, cập nhật danh sách sau từng response thành công và đồng bộ chuông bằng sự kiện hiện có. Khi lỗi giữa chừng, giữ các mục đã xác nhận, báo rõ các mục còn lại chưa được xác nhận và cho thử lại/làm mới. Xem/lọc/tìm kiếm không tự đổi trạng thái đọc. Focus bàn phím trở về bộ lọc sau thao tác; bố cục hỗ trợ desktop/tablet/mobile.
- Production build, 22 test helper và 19 màn hình ba vai trò đạt. `npm run test:notifications:ui` đạt **16 tình huống**: form/thống kê, bộ lọc/tìm kiếm không dấu, liên kết theo loại, sắp xếp/phân trang, loại chưa biết/thời gian thiếu, nội dung dạng văn bản, xem chỉ đọc, lỗi đọc đơn/giữ cờ, chặn gửi lặp/chuông đồng bộ, focus, hàng loạt lỗi một phần, đánh dấu tất cả dù đang lọc, tải lỗi/thử lại, tablet/mobile/bàn phím, liên kết NTD và hộp thư admin rỗng. Bảy PATCH được mô phỏng; mọi ghi nghiệp vụ bị chặn.
- Chrome chỉ đọc database thật xác nhận hộp thư ba vai trò: ứng viên 2 thông báo (1 chưa đọc), NTD 1 (đã đọc), admin 0. Ảnh fixture/live ở `frontend/test-artifacts/notifications/`; có ảnh ứng viên mobile. Backend và schema không đổi; không cần đóng gói/chạy lại bộ backend trong lượt giao diện này.
- `.dev/notifications-before.txt` và `notifications-after.txt` trùng số dòng/SHA256 của 13 bảng. Cờ `ThongBao.DaDoc` thật giữ nguyên trước/sau kiểm thử. File H2 gốc vẫn giữ SHA256 `510C53E9B98FCF3826AFFEDFFAC24534078A01EC037DC9F1D9E080CE1F9E513D`.
- Bước Tài khoản được triển khai tiếp theo, ghi nhận bên dưới.

**Đổi tên hiển thị thành TRUCHA, 13/10/2026:** đã cập nhật logo chữ ở header/footer, aria-label trang chủ, tiêu đề/mô tả trình duyệt, bản quyền footer, nhãn dashboard/công ty, trạng thái tải và nội dung giới thiệu CV. Giữ bố cục Forest Green đang có. Frontend build và Chrome kiểm tra tên trên trang chủ/đăng nhập/việc làm/công ty/dashboard/mobile đạt; thao tác kiểm tra chỉ đọc. Không đổi backend/schema/dữ liệu. Các tên JobPortal trong tài liệu lịch sử và định danh kỹ thuật được giữ để tương thích.

**Tài khoản theo form mẫu 06/05, 13/10/2026 — đã triển khai và kiểm thử, chờ người dùng xem giao diện:**

- `AccountWorkspace.jsx` / `account-workspace.css` có ba khối form đánh số (Thông tin cá nhân, Liên hệ, Đổi mật khẩu) bên trái và thẻ xem trước bên phải theo mẫu 06; dải xanh/thẻ theo mẫu 05, thương hiệu TRUCHA. Không import HTML tham khảo vào build. `AccountPanel` chọn giao diện mới cho schema 13 bảng, giữ phần V2 lịch sử theo nhánh riêng.
- Họ tên tối đa 90 ký tự; số điện thoại tùy chọn tối đa 12 ký tự, kiểm tra theo hợp đồng backend. Email đăng nhập chỉ đọc. Đọc dữ liệu đang lưu trước khi cho sửa để tránh ghi đè điện thoại bằng ô trống. Xem trước theo dữ liệu đang nhập, chỉ báo Chưa lưu/Đã lưu, hủy thay đổi và cập nhật header/sidebar sau response thành công. Khi lỗi, giữ nội dung đang nhập để sửa/thử lại.
- Đổi mật khẩu dùng API hiện có, có hiện/ẩn từng trường, lỗi riêng cho trường trống/mật khẩu ngắn/xác nhận không khớp/quá dài theo UTF-8. Không thêm quy tắc độ phức tạp khác với backend. Chặn gửi lặp và thao tác chéo trong lúc gửi; thành công xóa các trường mật khẩu, trở về chế độ ẩn, giữ phiên hiện tại theo nghiệp vụ đã có.
- Bổ sung GET `/api/auth/profile` chỉ đọc các cột đang có của `NguoiDung` theo `sessions.require().id`, trả `id/email/fullName/phone/role`; không trả mật khẩu, không dùng ID do client truyền để chọn tài khoản khác. PATCH profile và POST password giữ nghiệp vụ cũ, không sửa schema.
- Backend **114 ca H2 trong bộ nhớ đạt**; thêm kiểm thử vòng đời tin, badge kỹ năng, hồ sơ công ty, danh mục/địa điểm và hồ sơ ứng viên. SQL Server **32 ca đạt** trên `WebsiteTimViecLamSqlTest`, fixtures rollback. **52 yêu cầu đọc API thật**, production build, 22 test helper và 19 màn hình Chrome ba vai trò đạt. Backend JAR đã đóng gói lại sau kiểm thử, local tiếp tục chạy tại 5174/8081.
- `npm run test:account:ui` đạt **17 tình huống**: form/điện thoại điền sẵn, email chỉ đọc, validation, xem trước/chưa lưu, lưu lỗi/giữ nội dung, chặn lặp, đồng bộ header/sidebar, hủy, xóa điện thoại/tải lại, validation mật khẩu/UTF-8, hiện/ẩn, lỗi giữ trường, chặn lặp/reset khi thành công, tablet/mobile/bàn phím, tên dài, lỗi tải/thử lại và liên kết đúng vai trò. Bốn PATCH profile và hai POST password được mô phỏng; mọi ghi nghiệp vụ khác bị chặn. Không đổi mật khẩu/tên/số điện thoại của tài khoản demo thật trong kiểm thử.
- Chrome chỉ đọc xác nhận tên và số điện thoại điền sẵn khớp database cho ứng viên, NTD và admin. Ảnh fixture/live/desktop/mobile ở `frontend/test-artifacts/account/`. Snapshot `.dev/account-before.txt` / `account-after.txt` trùng số dòng/SHA256 cả 13 bảng; file H2 gốc vẫn giữ SHA256 đã ghi ở trên.
- Lượt rà soát giao diện ba vai trò được thực hiện tiếp theo, ghi nhận bên dưới. Micro-Task OOAD 1.1 vẫn theo lộ trình riêng.

**Rà soát giao diện ba vai trò theo ảnh mẫu, 13/10/2026 — đã sửa và kiểm thử, chờ người dùng xem/demo:**

- Đã chụp/đối chiếu trước-sau các trang đăng nhập/đăng ký, đăng tin, bảng ứng viên và Admin. Form đăng tin cũ chưa có nhịp bước/xem trước của mẫu 04; Admin dùng thẻ quá lớn; backlink đăng nhập dính vào lời chào. Đã sửa các điểm này, dùng màu/nhịp form của 05/06 và danh sách/bảng của 07/08. Bộ ảnh không có riêng auth/Admin, nên các trang đó dùng cùng hệ thống bố cục và kiểu thẻ, không coi là bản sao của một ảnh riêng.
- `EmployerJobEditor.jsx`: ba bước Vị trí & Thu nhập → Mô tả & Yêu cầu → Quyền lợi & Hạn nộp; xem trước từ dữ liệu đang nhập, giữ nội dung khi đổi bước/lỗi, kiểm tra thông tin cần có/khoảng lương/hạn nộp và chặn gửi lặp. Không có VIP, đẩy tin trả phí, lưu nháp vào DB hoặc gợi ý AI. CSS cho form cũ được loại khỏi form mới để không ép các cột bị co hẹp.
- `DashboardModal.jsx` dùng chung cho đăng tin/cập nhật hồ sơ/danh mục, có giữ focus trong hộp thoại, Escape, trả focus về nút mở còn tồn tại, khóa cuộn nền và khóa trường/nút khi đang gửi. Các mutation quản lý có ref chặn yêu cầu lặp; company/save cũng giữ endpoint cũ.
- Auth có lựa chọn vai trò bằng thẻ, hiện/ẩn mật khẩu, xác nhận mật khẩu đăng ký, kiểm tra giới hạn UTF-8 và giữ giá trị khi lỗi. Backlink được tách dòng. API đăng ký chỉ nhận các trường nghiệp vụ, không nhận trường xác nhận. Quy trình đăng nhập quay lại tin và nút demo giữ nguyên.
- Bảng ứng viên có bốn thống kê từ hồ sơ thật và tìm không dấu. Hồ sơ NEW chỉ cho chọn bước VIEWED khi cập nhật, đúng API hiện có; các trạng thái còn lại giữ các bước được phép và cập nhật ghi chú. Không tạo mốc thời gian/lịch phỏng vấn giả. Admin có tìm kiếm/bộ lọc, số liệu thật, danh sách gọn và trạng thái Hết hạn được suy ra theo ngày; không tự sửa dữ liệu cũ.
- Dashboard legacy được tải riêng khi người dùng vào khu quản lý. Bản build tách `LegacyDashboard` khoảng 80 KB; JavaScript khởi đầu giảm từ khoảng 502 KB xuống 423 KB, không tăng ngưỡng cảnh báo để che kích thước.
- `test:auth-audit` đạt **8 tình huống** (2 đăng ký mô phỏng); `test:ui-audit` đạt **14 nhóm luồng** (10 ghi mô phỏng), gồm đăng tin, ứng viên nộp CV, NTD xem CV/chuyển Đã xem → Phỏng vấn, ứng viên thấy trạng thái/ghi chú/thông báo, đồng bộ chuông, Admin lọc/khóa, lỗi xóa tin có hồ sơ, đóng tin và xóa danh mục bị ràng buộc. Mọi API ghi đều được chặn/fulfill bằng fixture; chỉ login/logout và GET thật được chuyển tới server. Luồng này nghiệm thu giao diện và việc nối API bằng dữ liệu mô phỏng, không phải thao tác ghi trên SQL thật.
- Build, 22 test helper, 19 màn hình ba vai trò và toàn bộ các bộ hồi quy chi tiết việc làm/CV/Đã ứng tuyển-Việc đã lưu/Thông báo/Tài khoản đạt. `check-api13.mjs` tiếp tục đạt 52 yêu cầu đọc trên database thật. Chrome chỉ đọc các trang vừa sửa và tất cả danh sách Admin, desktop/mobile, không có lỗi/tràn ngang trong các kiểm tra đã chạy.
- Snapshot `.dev/ui-audit-before.txt` / `ui-audit-after.txt` trùng số dòng/SHA256 cả 13 bảng; H2 gốc giữ hash cũ. Backend/schema không đổi trong lượt này. Ảnh trước/sau, fixture/live ở `frontend/test-artifacts/ui-audit/`; chi tiết đối chiếu trong [NGHIEM_THU_GIAO_DIEN_TRUCHA.md](NGHIEM_THU_GIAO_DIEN_TRUCHA.md).
- Bước tiếp theo: chuẩn hóa hướng dẫn demo và cập nhật use case/sơ đồ lớp/báo cáo theo phạm vi 13 bảng; đây chưa phải tuyên bố hoàn thiện toàn bộ đồ án.

## 1. Kết quả lịch sử — JobPortal V2 17 bảng, ngày 12/10/2026

Đã hoàn thành FIX-01 đến FIX-06 trong phạm vi Đợt 1. Kết quả mới nhất: **80 kiểm thử backend đạt**, smoke API trên SQL Server đạt và **7 nhóm nghiệm thu SQL Server đạt với 125 yêu cầu API, 349 kiểm tra**. Kết quả Đợt 1 trước đó: frontend build thành công, 18 kiểm thử frontend và 6 tình huống trình duyệt dùng fixture đều đạt.

Database hiện dùng là **`WebsiteTimViecLam` trên SQL Server, với 13 bảng nghiệp vụ, 5 người dùng và 5 tin tuyển dụng**; kết quả đồng bộ hiện tại ở mục 0. Phần dưới giữ lại báo cáo ngày 12/10/2026 của V2 `JobPortalV2` 17 bảng, 3 tài khoản demo, 6 tin; test H2 trong bộ nhớ và nghiệm thu trên `JobPortalV2SqlTest`. Những kết quả của lần đó chỉ là bằng chứng lịch sử V2.

| Task | Trạng thái | Hành vi sau thay đổi | Bằng chứng |
| --- | --- | --- | --- |
| FIX-01 | DONE | Admin chặn/gỡ chặn tin bằng lý do, lưu người/thời điểm và lịch sử. NTD không thể tự mở lại tin bị chặn | 6 test moderation/lock + browser kiểm duyệt/chặn mở lại; migration test |
| FIX-02 | DONE | Khóa NTD tạm ẩn các tin và ngừng nhận đơn; mở khóa khôi phục tin còn đủ điều kiện | Chính sách người dùng xác nhận trong phiên; test lock/unlock trên các điểm truy cập |
| FIX-03 | DONE | Đăng ký thiếu/null/rỗng/sai độ dài trả 400; dữ liệu hợp lệ vẫn tạo tài khoản/session đúng | 37 test HTTP auth/validation |
| FIX-04 | DONE | HIRED/REJECTED giữ lịch phỏng vấn đã lưu; email dùng dữ liệu lịch được bảo toàn | 7 test HTTP interview và browser payload |
| FIX-05 | DONE | Timeout 15 giây vẫn có hiệu lực khi caller truyền AbortSignal; phân biệt timeout với hủy chủ động | 10 test API trong bộ frontend |
| FIX-06 | DONE | Logout lỗi giữ đăng nhập khi phiên còn hiệu lực/chưa xác minh; xóa trạng thái khi xác nhận đã hết phiên | 8 test logout và 3 tình huống trình duyệt |

DONE ở đây xác nhận mã nguồn và kiểm tra nêu trong báo cáo đã hoàn tất. SQL Server đã được nghiệm thu local cho các luồng nêu trên. Production, SMTP/OAuth/cổng thanh toán bên ngoài, kiểm thử tải và backup/restore vẫn nằm ở các đợt tiếp theo; thanh toán nghiệm thu hiện dùng dữ liệu mô phỏng.

## 2. Quy tắc đã thống nhất và triển khai

### 2.1. Kiểm duyệt và trạng thái tin

- `jobs.status` giữ OPEN/CLOSED theo thao tác của NTD.
- `jobs.moderation_status` là ALLOWED/BLOCKED theo kiểm duyệt admin.
- Chặn tin không ghi đè trạng thái OPEN/CLOSED; gỡ chặn không tự mở lại tin NTD đã đóng.
- Chỉ hiển thị/nhận thao tác mới khi tin OPEN, ALLOWED, chưa hết hạn và chủ công ty ACTIVE.
- Quy tắc chung áp dụng cho tìm kiếm, chi tiết, danh sách việc trên trang công ty, bộ đếm việc, filters, recommendations, bookmarks và apply.
- Mở lại tin BLOCKED bằng API NTD trả 409, dù gọi trực tiếp bỏ qua UI.
- Admin nhập lý do tối đa 1.200 ký tự; lưu trạng thái, lý do, actor và thời điểm.
- Mỗi lần chuyển kiểm duyệt được lưu vào `job_moderation_history`; gửi lặp cùng trạng thái không tạo lịch sử trùng.
- Giao diện admin có modal chặn/gỡ chặn và lịch sử; NTD thấy trạng thái/lý do và không thể mở lại tin bị chặn.
- Tab báo cáo có thao tác chặn tin; gỡ chặn thực hiện ở tab Tin tuyển dụng.

### 2.2. Khóa NTD — quyết định đã được người dùng xác nhận

**Tạm ẩn tin và ngừng nhận đơn; mở khóa khôi phục các tin còn hợp lệ.**

- Khóa/mở tài khoản không ghi đè trạng thái tin hoặc cờ kiểm duyệt.
- Sau mở khóa, tin CLOSED, BLOCKED hoặc hết hạn vẫn không xuất hiện.
- Trang hồ sơ/danh bạ công ty vẫn truy cập được; số việc đủ điều kiện bằng 0 khi chủ công ty bị khóa.
- Bookmark được giữ trong database; tạm không xuất hiện trong danh sách khi tin không đủ điều kiện và xuất hiện lại khi đủ điều kiện.
- Các đơn ứng tuyển đã tồn tại vẫn được bảo toàn.

### 2.3. Đăng ký và tài khoản

- Chuẩn hóa email, họ tên, vai trò và tên công ty trước validation; không trim mật khẩu.
- Email tối đa 160; họ tên tối đa 120; tên công ty tối đa 160 ký tự.
- Mật khẩu đăng ký/đổi: không rỗng, 8–72 ký tự, tối đa 72 byte UTF-8.
- Login/mật khẩu hiện tại cũng kiểm tra giới hạn BCrypt.
- Input sai không tạo users/company/session dở dang.
- Form auth có giới hạn độ dài email/mật khẩu tương ứng; giới hạn byte UTF-8 được backend kiểm tra.

### 2.4. Lịch phỏng vấn

- Chuyển sang INTERVIEW vẫn cần thời gian và địa điểm/link.
- Khi đổi sang kết quả tuyển dụng, payload chỉ gửi `status`; backend chỉ cập nhật trạng thái.
- Payload cũ gửi `interviewAt:null, interviewPlace:null` cũng không xóa lịch đã lưu.
- Truyền giá trị lịch mới khi chuyển sang trạng thái khác INTERVIEW bị từ chối 400, để tránh thay lịch ngoài ý muốn.
- Email event dùng lịch thực đã lưu thay vì lấy null từ payload.
- NTD và ứng viên tiếp tục thấy lịch đã hẹn.
- Đợt này chưa bổ sung luồng đổi/hủy lịch riêng, kiểm tra lịch tương lai hoặc lịch sử nhiều cuộc phỏng vấn.

### 2.5. Timeout và đăng xuất

- API kết hợp tín hiệu caller với timeout; dọn timer/listener sau request.
- Hủy chủ động trả AbortError/REQUEST_ABORTED; timeout trả TimeoutError/REQUEST_TIMEOUT.
- HTTP error giữ mã `status`, kể cả response không có JSON message.
- Logout POST thành công kết thúc đăng nhập phía UI.
- Nếu POST thất bại, kiểm tra `/auth/me`: trả user thì giữ phiên và báo thất bại; trả 401 thì kết thúc phiên; lỗi xác minh khác thì giữ trạng thái và đề nghị thử lại.
- Nút đăng xuất vô hiệu hóa trong lúc xử lý và chống gửi lặp.

## 3. Bản đồ file thay đổi

| Nhóm | File |
| --- | --- |
| API admin/hiển thị/ứng tuyển | `backend/src/main/java/vn/jobportal/AdminController.java`, `PublicController.java`, `CandidateController.java`, `JobVisibility.java` |
| Quyền mở lại và lịch phỏng vấn | `backend/src/main/java/vn/jobportal/EmployerController.java` |
| Validation auth | `backend/src/main/java/vn/jobportal/AuthController.java` |
| Schema/migration H2 | `backend/src/main/resources/schema.sql`, `migrations/h2/V001__job_moderation.sql` |
| Schema/migration SQL Server | `backend/sqlserver/schema.sql`, `backend/sqlserver/migrations/V001__job_moderation.sql` |
| UI kiểm duyệt/trạng thái/lịch | `frontend/src/Dashboards.jsx`, `JobModerationPanel.jsx`, `extra.css` |
| API helper và logout | `frontend/src/api.js`, `App.jsx`, `sessionLogout.js` |
| Kiểm thử/backend | `backend/src/test/java/vn/jobportal/AuthValidationIntegrationTest.java`, `InterviewPreservationIntegrationTest.java`, `JobModerationIntegrationTest.java`, `JobModerationMigrationTest.java` |
| Cách ly bộ test billing cũ | `backend/src/test/java/vn/jobportal/BillingIntegrationTest.java` thêm profile/driver/SMTP/upload test |
| Kiểm thử/frontend | `frontend/tests/api.test.mjs`, `sessionLogout.test.mjs`, `run.mjs`, `frontend/scripts/stage1-ui.mjs`, `frontend/package.json` |
| Tài liệu | `README.md`, file tiến độ này |

Tên file viết ngắn trong từng hàng dùng chung thư mục với file đầy đủ đầu hàng.

## 4. API và schema mới

| API | Quyền | Contract |
| --- | --- | --- |
| PATCH `/api/admin/jobs/{id}/moderation` | ADMIN | `{ "status": "BLOCKED", "reason": "..." }`; dùng ALLOWED khi gỡ chặn |
| GET `/api/admin/jobs/{id}/moderation-history` | ADMIN | Mảng `id,status,reason,admin_id,admin_name,created_at`, mới nhất trước |
| PATCH `/api/admin/jobs/{id}/close` | ADMIN | Alias chặn tin; giờ cần body `{ "reason": "..." }`, không ghi đè OPEN/CLOSED |
| PATCH `/api/employer/jobs/{id}/status` | Chủ tin | OPEN/CLOSED; mở tin bị admin chặn trả 409 |
| PATCH `/api/employer/applications/{id}` | NTD nhận đơn | Kết quả tuyển dụng gửi status; lịch chỉ gửi khi chuyển INTERVIEW |

Schema được bổ sung 4 cột trong jobs và 1 bảng history. Schema V2 có **17 bảng** và đã được tạo trên database SQL Server mới. File H2 gốc được giữ nguyên; không chạy migration lên database `WebsiteTimViecLam` cũ.

Các trường reason/actor/time kiểm duyệt được trả cho admin/NTD có quyền; endpoint chi tiết tin công khai không trả metadata nội bộ mới.

## 5. Nâng cấp database

### H2

`schema.sql` bao gồm ALTER ADD COLUMN IF NOT EXISTS và CREATE IF NOT EXISTS cho V001. Lần khởi động backend H2 tiếp theo tự áp dụng nâng cấp; script riêng nằm ở [V001 H2](backend/src/main/resources/migrations/h2/V001__job_moderation.sql).

Đã thử trên database cũ mô phỏng trong bộ nhớ: dữ liệu OPEN/CLOSED, CV/GPKD path, đơn HIRED, lịch phỏng vấn và bookmarks được giữ; chạy lại schema/migration không xóa hoặc ghi đè dữ liệu kiểm duyệt đã có.

### SQL Server

Với DB V2 đã tồn tại, chạy [V001 SQL Server](backend/sqlserver/migrations/V001__job_moderation.sql) và [V002 SQL Server](backend/sqlserver/migrations/V002__email_template_body.sql) qua SSMS/sqlcmd, hoặc dùng [script setup](scripts/setup-sqlserver.ps1) với cấu hình local đã lưu. V002 dùng NVARCHAR(MAX) cho mẫu email, giữ giới hạn API 6.000 ký tự. Profile SQL Server vẫn tắt tự khởi tạo schema. Script setup áp dụng bootstrap/migration trong giao dịch; chỉ cho phép hai database V2 đã định nghĩa.

**Đã kiểm thử trên SQL Server thực `16.0.1000.6`.** Schema và migration chạy lại hai lần sau khi có dữ liệu kiểm thử giữ nguyên số dòng/fingerprint của 17 bảng. Tiếng Việt, giới hạn số tiền, UTC, kiểm duyệt, ứng tuyển, lịch phỏng vấn và thanh toán mô phỏng đều đạt các ca đã chạy. Chi tiết và log trong [SQLSERVER_V2.md](SQLSERVER_V2.md).

SQL Server lưu thời điểm tạo/kiểm duyệt/phiên/gói theo UTC; API trả thời điểm có hậu tố Z. Ngày hết hạn tin và lịch phỏng vấn theo ngày/giờ Việt Nam. H2 cũ giữ quy ước thời gian hiện có; chuyển dữ liệu cũ cần kế hoạch riêng.

### Tin CLOSED từ phiên bản cũ

Schema cũ không lưu ai đóng tin, nên không thể phân biệt tin từng bị admin chặn với tin do NTD tự đóng. Migration giữ nguyên CLOSED và mặc định moderation_status=ALLOWED. Nếu biết tin cũ từng bị admin chặn, admin cần kiểm tra và chặn lại; không tự suy đoán hoặc mở lại các bản ghi cũ.

V001 là migration cộng thêm, có thể chạy lặp; chưa phải hệ thống quản lý migration đầy đủ có bảng theo dõi phiên bản.

## 6. Kiểm thử đã chạy

| Lệnh / bộ kiểm tra | Kết quả | Phạm vi |
| --- | --- | --- |
| `backend: .\mvnw.cmd -o package` — mới nhất | PASS, 80 test, 0 lỗi, 0 bỏ qua; build JAR thành công | 55 ca Đợt 1 + 19 tiền/Unicode/HTTP binding + 6 thời gian/serialization |
| SQL Server: smoke API | PASS | Vai trò, CSRF, quyền CV/upload, ứng tuyển, CMS, tài khoản, phiên và thông báo trên database test riêng |
| SQL Server: `scripts/test-sqlserver.ps1 -SkipBuild` | PASS, 7 nhóm, 125 yêu cầu, 349 kiểm tra | Unicode, số tiền, thanh toán mô phỏng, kiểm duyệt/hiển thị, lịch phỏng vấn, mẫu email |
| Chrome và frontend proxy — SQL Server | PASS | Trang chủ thật hiển thị đủ 6 tin demo; API trả thời gian UTC |
| `backend: .\mvnw.cmd -o test` — Đợt 1 | PASS, 55 test, 0 lỗi, 0 bỏ qua | Bằng chứng lịch sử: 37 auth + 4 billing + 7 interview + 6 moderation/lock + 1 migration |
| `frontend: npm test` | PASS, 18 test | 10 API/cancellation/timeout/error + 8 logout |
| `frontend: npm run test:stage1:ui` | PASS, 6 tình huống | Chặn/gỡ + history; NTD không mở lại; payload giữ lịch; logout thành công/lỗi/mất response |
| `frontend: npm run build` | PASS | Vite production build |
| `backend: .\mvnw.cmd -o -DskipTests package` | PASS | Đóng gói JAR sau khi suite test đã đạt; bước đóng gói không chạy lại test |
| Hash database gốc trước/sau | Giống nhau | Không thay đổi file database local |

Artifact mới: `frontend/dist/` và `backend/target/jobportal-api-1.0.0.jar`.

Browser test Đợt 1 tự tạo Vite/Chrome ẩn, dùng port riêng và intercept mọi API bằng fixture. Đợt SQL Server bổ sung nghiệm thu API trên database riêng và kiểm tra chỉ đọc trang chủ thật. Chưa chạy đầy đủ toàn bộ thao tác UI của ba vai trò trên SQL Server.

Lần chạy backend đầu có một lỗi ở fixture migration do kết nối tạo CHECK constraint H2 bị đóng. Đã sửa test dùng một kết nối tồn tại suốt quá trình và dọn trong finally; lần chạy toàn bộ sau đó đạt 55/55.

Log Đợt 1 lưu trong `.dev/stage1-backend-tests.log`; log mới nhất nằm ở `.dev/sqlserver/backend-tests.log`, `smoke.log`, `api-check.log`. Báo cáo từng suite nằm ở `backend/target/surefire-reports/`.

## 7. Kế hoạch Đợt 2 của bản V2 — cần đánh giá lại theo phạm vi 13 bảng

Đợt 2 chưa được triển khai. Danh sách dưới đây được đề xuất cho bản V2 17 bảng; ưu tiên hiện tại là mục 0, không triển khai nguyên trạng danh sách này trên `WebsiteTimViecLam`:

1. Chốt pipeline ứng tuyển có bước Đã duyệt, cách ghi nhận Đã xem, quyền theo trạng thái GPKD.
2. Chốt snapshot CV tại thời điểm nộp; thiết kế version/file retention và history nếu chọn.
3. Tạo seed UAT độc lập đủ trạng thái và cách bootstrap admin/cấu hình ngoài demo.
4. Hoàn thiện hệ thống theo dõi phiên bản migration; kiểm thử backup/restore. Quy ước thời gian SQL Server đã được xử lý, còn chuyển dữ liệu H2 cũ cần kế hoạch riêng nếu lựa chọn.
5. Chạy UAT trình duyệt đủ ba vai trò trên SQL Server với bộ dữ liệu độc lập; cập nhật API contract, ERD và hướng dẫn sử dụng.
6. Sau đó chuyển sang OAuth/OTP/SMTP/payment theo Đợt 3 khi có tài khoản/cấu hình provider.

Ưu tiên bắt đầu với APP-01 và chính sách CV/GPKD. Các quyết định còn mở: có giữ bước Đã duyệt, Đã xem tự động hay thủ công, CV là bản chụp lúc nộp hay nội dung mới nhất, doanh nghiệp PENDING/REJECTED có được đăng tin/nhận đơn. Đề xuất bản chụp CV cả nội dung và file để đơn cũ giữ đúng hồ sơ đã nộp; đây là đề xuất cần chốt phạm vi trước khi triển khai.

Để tiếp tục, dùng prompt Đợt 2 và đối chiếu file tiến độ này với code hiện tại; không làm lại các FIX đã DONE nếu chưa phát sinh lỗi hoặc thay đổi yêu cầu.

