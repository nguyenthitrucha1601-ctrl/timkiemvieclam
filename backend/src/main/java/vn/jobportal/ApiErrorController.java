package vn.jobportal;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.context.annotation.Profile;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Cả lỗi do servlet/container sinh ra cũng dùng JSON chung. */
@RestController
@Profile("legacy13")
public class ApiErrorController implements ErrorController {
    @RequestMapping("/error")
    public ResponseEntity<?> error(HttpServletRequest request) {
        Object value=request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        int status=value instanceof Integer number && number >= 400 && number <= 599 ? number : 500;
        return ResponseEntity.status(status).contentType(MediaType.APPLICATION_JSON)
            .body(ApiResponse.failure(ApiErrorCodes.code(status),ApiErrorCodes.message(status)));
    }
}
