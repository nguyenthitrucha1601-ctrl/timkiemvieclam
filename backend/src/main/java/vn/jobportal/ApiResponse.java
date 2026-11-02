package vn.jobportal;

/** Contract JSON chung: mã HTTP quyết định kết quả, errorCode dùng cho phía gọi API. */
public record ApiResponse<T>(boolean success, String message, T data, String errorCode) {
    public static <T> ApiResponse<T> ok(T data, String message) {
        return new ApiResponse<>(true, message, data, null);
    }

    public static ApiResponse<Void> failure(String errorCode, String message) {
        return new ApiResponse<>(false, message, null, errorCode);
    }
}
