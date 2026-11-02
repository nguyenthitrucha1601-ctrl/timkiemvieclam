package vn.jobportal;

import java.util.Map;
import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.TypeMismatchException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.ServletRequestBindingException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpMediaTypeNotAcceptableException;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.multipart.MultipartException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

@RestControllerAdvice
public class ApiErrors {
    private static final Logger log=LoggerFactory.getLogger(ApiErrors.class);
    private final boolean legacySchema;
    public ApiErrors(@Value("${app.legacy-schema:false}") boolean legacySchema) { this.legacySchema=legacySchema; }

    private ResponseEntity<?> failure(int status,String code,String message) {
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON)
            .body(legacySchema ? ApiResponse.failure(code,message) : Map.of("message",message));
    }

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<?> api(ApiException ex) {
        int status=ex.status().value();
        if (status>=500) log.error("API service failure",ex);
        return failure(status,ApiErrorCodes.code(status),status>=500 ? ApiErrorCodes.message(status) : ex.getMessage());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<?> invalid(MethodArgumentNotValidException ex) {
        var field = ex.getBindingResult().getFieldErrors().stream().findFirst();
        String message=field.map(error -> legacySchema ? validationMessage(error) : error.getField()+": "+error.getDefaultMessage()).orElse("Dữ liệu không hợp lệ.");
        return failure(400,"VALIDATION_ERROR",message);
    }

    @ExceptionHandler(DuplicateKeyException.class)
    public ResponseEntity<?> duplicate(DuplicateKeyException ex) {
        return failure(409,"DUPLICATE_DATA","Dữ liệu đã tồn tại.");
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<?> upload(MaxUploadSizeExceededException ex) {
        return failure(400,"FILE_TOO_LARGE","Tệp vượt quá 5 MB.");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<?> integrity(DataIntegrityViolationException ex) {
        return failure(409,"DATA_INTEGRITY_VIOLATION","Dữ liệu liên quan không hợp lệ hoặc đang được sử dụng. Vui lòng kiểm tra lại.");
    }
    @ExceptionHandler(DataAccessResourceFailureException.class)
    public ResponseEntity<?> connection(DataAccessResourceFailureException ex) {
        log.error("Database connection failure",ex);
        return failure(503,"SERVICE_UNAVAILABLE",ApiErrorCodes.message(503));
    }
    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<?> database(DataAccessException ex) {
        log.error("Database request failed",ex);
        return failure(500,"DATABASE_ERROR","Không thể xử lý dữ liệu lúc này. Vui lòng thử lại sau.");
    }
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<?> unreadable(HttpMessageNotReadableException ex) {
        return failure(400,"INVALID_REQUEST_BODY","Dữ liệu gửi lên không hợp lệ. Vui lòng kiểm tra định dạng và kiểu dữ liệu.");
    }
    @ExceptionHandler({TypeMismatchException.class,ServletRequestBindingException.class,MultipartException.class,MissingServletRequestPartException.class})
    public ResponseEntity<?> parameter(Exception ex) {
        return failure(400,"INVALID_PARAMETER","Tham số yêu cầu thiếu hoặc không đúng định dạng.");
    }
    @ExceptionHandler({ConstraintViolationException.class,HandlerMethodValidationException.class})
    public ResponseEntity<?> constraint(Exception ex) {
        if (ex instanceof HandlerMethodValidationException validation && validation.isForReturnValue()) return unexpected(ex);
        return failure(400,"VALIDATION_ERROR","Dữ liệu không hợp lệ. Vui lòng kiểm tra giới hạn và thông tin đã nhập.");
    }
    @ExceptionHandler({NoResourceFoundException.class,NoHandlerFoundException.class})
    public ResponseEntity<?> missing(Exception ex) { return failure(404,"NOT_FOUND",ApiErrorCodes.message(404)); }
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<?> method(HttpRequestMethodNotSupportedException ex) {
        var response=failure(405,"METHOD_NOT_ALLOWED",ApiErrorCodes.message(405));
        return ResponseEntity.status(405).headers(ex.getHeaders()).contentType(MediaType.APPLICATION_JSON).body(response.getBody());
    }
    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<?> media(HttpMediaTypeNotSupportedException ex) { return failure(415,"UNSUPPORTED_MEDIA_TYPE",ApiErrorCodes.message(415)); }
    @ExceptionHandler(HttpMediaTypeNotAcceptableException.class)
    public ResponseEntity<?> accept(HttpMediaTypeNotAcceptableException ex) { return failure(406,"NOT_ACCEPTABLE",ApiErrorCodes.message(406)); }
    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<?> status(ResponseStatusException ex) {
        int status=ex.getStatusCode().value();
        return failure(status,ApiErrorCodes.code(status),ApiErrorCodes.message(status));
    }
    @ExceptionHandler(Exception.class)
    public ResponseEntity<?> unexpected(Exception ex) {
        log.error("Unexpected API failure",ex);
        return failure(500,"INTERNAL_ERROR",ApiErrorCodes.message(500));
    }
    private String validationMessage(FieldError error) {
        String field=error.getField().replaceAll("\\[.*?\\]","");
        String label=switch(field) {
            case "email" -> "Email"; case "password","newPassword","currentPassword" -> "Mật khẩu";
            case "fullName" -> "Họ tên"; case "companyName","name" -> "Tên"; case "phone" -> "Số điện thoại";
            case "title" -> "Tiêu đề"; case "description" -> "Mô tả"; case "requirements" -> "Yêu cầu";
            case "benefits" -> "Quyền lợi"; case "message","note" -> "Ghi chú"; case "expiresAt" -> "Hạn tuyển dụng";
            case "headcount" -> "Số lượng tuyển"; case "salaryMin","salaryMax" -> "Mức lương";
            case "categoryId" -> "Ngành nghề"; case "locationId" -> "Địa điểm"; case "skillIds" -> "Kỹ năng";
            case "role" -> "Vai trò"; case "status","visibility","value" -> "Trạng thái";
            default -> "Thông tin";
        };
        String code=error.getCode()==null ? "" : error.getCode();
        return label+switch(code) {
            case "NotBlank","NotEmpty","NotNull" -> " không được để trống.";
            case "Email" -> " không đúng định dạng.";
            case "Size" -> " không đúng độ dài cho phép.";
            case "Min","Max","Positive","PositiveOrZero" -> " nằm ngoài giới hạn cho phép.";
            default -> " không hợp lệ.";
        };
    }
}
