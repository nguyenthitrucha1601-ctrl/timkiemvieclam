package vn.jobportal;

/** Chỉ dùng thông báo cố định cho lỗi framework/máy chủ, không trả chi tiết exception. */
public final class ApiErrorCodes {
    private ApiErrorCodes() {}
    public static String code(int status) {
        return switch (status) {
            case 400 -> "INVALID_REQUEST";
            case 401 -> "AUTHENTICATION_REQUIRED";
            case 403 -> "ACCESS_DENIED";
            case 404 -> "NOT_FOUND";
            case 405 -> "METHOD_NOT_ALLOWED";
            case 406 -> "NOT_ACCEPTABLE";
            case 409 -> "CONFLICT";
            case 413 -> "FILE_TOO_LARGE";
            case 415 -> "UNSUPPORTED_MEDIA_TYPE";
            case 429 -> "TOO_MANY_REQUESTS";
            case 503 -> "SERVICE_UNAVAILABLE";
            default -> status >= 500 ? "INTERNAL_ERROR" : "REQUEST_FAILED";
        };
    }
    public static String message(int status) {
        return switch (status) {
            case 400 -> "Yêu cầu không hợp lệ. Vui lòng kiểm tra dữ liệu đã nhập.";
            case 401 -> "Vui lòng đăng nhập.";
            case 403 -> "Bạn không có quyền thực hiện thao tác này.";
            case 404 -> "Không tìm thấy dữ liệu hoặc địa chỉ API.";
            case 405 -> "Phương thức yêu cầu không được hỗ trợ.";
            case 406 -> "Định dạng phản hồi yêu cầu không được hỗ trợ.";
            case 409 -> "Dữ liệu đã thay đổi hoặc đang được sử dụng. Vui lòng kiểm tra lại.";
            case 413 -> "Tệp vượt quá dung lượng cho phép.";
            case 415 -> "Định dạng dữ liệu gửi lên không được hỗ trợ.";
            case 429 -> "Có quá nhiều yêu cầu. Vui lòng thử lại sau.";
            case 503 -> "Dịch vụ tạm thời không sẵn sàng. Vui lòng thử lại sau.";
            default -> "Không thể xử lý yêu cầu lúc này. Vui lòng thử lại sau.";
        };
    }
}
