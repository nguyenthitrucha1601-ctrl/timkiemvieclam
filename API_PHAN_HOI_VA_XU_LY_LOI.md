# Phản hồi API và xử lý lỗi — Micro-Task 0.3

Cập nhật 13/10/2026. Áp dụng bản SQL Server `WebsiteTimViecLam` 13 bảng, profile `sqlserver,legacy13`. Không thay đổi schema hoặc dữ liệu database thật.

## Contract JSON

Mọi phản hồi JSON trong chế độ 13 bảng có đúng bốn trường:

```json
{
  "success": true,
  "message": "Thành công.",
  "data": { "schema": "legacy13", "tableCount": 13 },
  "errorCode": null
}
```

Khi lỗi, giữ đúng mã HTTP, `success=false`, `data=null`, `errorCode` là mã ổn định. Ví dụ validation HTTP 400:

```json
{
  "success": false,
  "message": "Họ tên không được để trống.",
  "data": null,
  "errorCode": "VALIDATION_ERROR"
}
```

`data` giữ nguyên cấu trúc nghiệp vụ trước đây: danh sách, đối tượng phân trang, thông tin tài khoản hoặc kết quả thao tác. Thông báo thành công sẵn có được đưa lên `message`; cookie đăng nhập, mã 201 và các header vẫn được giữ. `ApiResponse` sẵn có không bị bọc thêm lần nữa.

Tải CV thành công vẫn trả file nhị phân, không đưa vào JSON. Lỗi tải CV trả JSON chung. HTTP 204 vẫn không có nội dung.

## Mã lỗi

| HTTP | errorCode | Ý nghĩa |
| --- | --- | --- |
| 400 | `INVALID_REQUEST` | Quy tắc nghiệp vụ hoặc yêu cầu không hợp lệ |
| 400 | `VALIDATION_ERROR` | Thiếu dữ liệu, độ dài hoặc giới hạn không hợp lệ |
| 400 | `INVALID_REQUEST_BODY` | JSON sai, body rỗng/null hoặc kiểu dữ liệu sai |
| 400 | `INVALID_PARAMETER` | Tham số/path/file bắt buộc thiếu hoặc sai định dạng |
| 400 | `FILE_TOO_LARGE` | Lỗi giới hạn upload do Spring phát hiện; giữ mã HTTP của luồng hiện có |
| 401 | `AUTHENTICATION_REQUIRED` | Chưa đăng nhập, phiên không hợp lệ hoặc xác thực thất bại |
| 403 | `ACCESS_DENIED` | Không có quyền hoặc tài khoản bị khóa |
| 403 | `ORIGIN_FORBIDDEN` | Nguồn yêu cầu ghi bị bộ lọc từ chối |
| 404 | `NOT_FOUND` | Không có dữ liệu/file hoặc địa chỉ API |
| 405 | `METHOD_NOT_ALLOWED` | Phương thức sai; giữ header `Allow` |
| 406 | `NOT_ACCEPTABLE` | Kiểu phản hồi yêu cầu không được hỗ trợ |
| 409 | `DUPLICATE_DATA` | Trùng khóa duy nhất |
| 409 | `DATA_INTEGRITY_VIOLATION` | Vi phạm khóa ngoại/ràng buộc dữ liệu |
| 409 | `CONFLICT` | Xung đột nghiệp vụ, dữ liệu thay đổi hoặc đang được sử dụng |
| 413 | `FILE_TOO_LARGE` | Lỗi giới hạn dung lượng do container trả qua `/error` |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Content-Type không được hỗ trợ |
| 429 | `TOO_MANY_REQUESTS` | Quá nhiều lần thử/yêu cầu |
| 500 | `DATABASE_ERROR` | Lỗi truy vấn/xử lý database ngoài ràng buộc nghiệp vụ |
| 500 | `INTERNAL_ERROR` | Lỗi máy chủ ngoài dự kiến |
| 503 | `SERVICE_UNAVAILABLE` | Kết nối/dịch vụ chưa sẵn sàng |

Thông báo lỗi máy chủ dùng nội dung cố định bằng tiếng Việt. Exception, SQL và stack trace được ghi trong log máy chủ, không đưa vào phản hồi. Validation không phản chiếu giá trị nhập sai. `ApiException` của nghiệp vụ giữ thông báo thân thiện khi HTTP dưới 500; lỗi 5xx được thay thông báo chung.

## File triển khai

- `backend/src/main/java/vn/jobportal/ApiResponse.java`: kiểu phản hồi chung.
- `ApiResponseAdvice.java`: bọc phản hồi JSON cho profile `legacy13`, giữ nguyên file/204.
- `ApiErrors.java`: xử lý tập trung validation, binding, trùng khóa, FK, lỗi truy vấn, HTTP và lỗi ngoài dự kiến.
- `ApiErrorCodes.java`: mã/thông báo cố định theo HTTP.
- `ApiErrorController.java`: xử lý lỗi servlet/container tại `/error`.
- `OriginFilter.java`: trả JSON thống nhất khi chặn nguồn yêu cầu.
- `WebsiteTimViecLamHealth.java`: lỗi health trả 503 và thông báo chung, không trả chi tiết kết nối.
- `frontend/src/api.js`: tự lấy `data`, đưa `errorCode` vào `error.code`, giữ `error.status`; tương thích phản hồi cũ của fixture/V2, timeout/hủy và HTTP 204.
- `start-dev.ps1`, `scripts/check-api13.mjs`: đọc contract mới.

Controller V2 lịch sử vẫn dùng contract cũ khi không bật `legacy13`; thay đổi không đòi hỏi chạy migration V2.

## Kiểm thử và chạy

```powershell
cd backend
.\mvnw.cmd -o test
cd ..
.\scripts\test-database13.ps1
node scripts/check-api13.mjs
cd frontend
npm test
npm run build
npm run test:legacy13:ui
```

Kết quả:

- 109 ca backend đạt: 80 V2 lịch sử, 14 nghiệp vụ schema 13 bảng, 15 nhóm kiểm thử contract/lỗi.
- 29 ca đạt trên `WebsiteTimViecLamSqlTest` riêng: 14 nghiệp vụ + 15 contract/lỗi, fixture rollback.
- 22 ca frontend đạt; production build đạt.
- 47 yêu cầu API trên database thật đạt, xác nhận cả bốn trường và các lỗi 400/401/403/404/405; chỉ đọc dữ liệu, đăng nhập/đăng xuất thay đổi bộ nhớ phiên.
- Chrome: 19 màn hình, ba vai trò, form đăng tin, desktop/mobile và thông báo đăng nhập sai đạt. Không ghi database thật.
- Snapshot nội dung/số dòng 13 bảng và hash file H2 gốc trước/sau giống nhau.

Fault injection 500/SQL/FK chỉ nằm trong test controller của `ApiContractIntegrationTest`, profile `contract-test`; không đóng gói vào JAR ứng dụng. Không cố tình gây lỗi hoặc ghi dữ liệu kiểm thử vào database thật.

Log: `.dev/step03-all-tests.log`, `.dev/step03-contract-tests.log`, `.dev/sqlserver/legacy13-sql-tests.log`. Snapshot: `.dev/step03-before.txt`, `step03-after.txt`, `step03-h2-before.json`.

Web local đã cập nhật tại `http://localhost:5174`. Toàn bộ Micro-Task 0.3, 1.1–1.4, 2.1–2.3, 3.1–3.3, 4.1–4.5, 5.1–5.5, 6.1–6.2 và 7.1–7.3 đã triển khai/kiểm thử. Bước kế tiếp là nghiệm thu cuối với người dùng và chuẩn bị triển khai thật.
