package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@Profile("!legacy13")
public class AuthController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    private final LoginAttemptLimiter limiter;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();

    public AuthController(JdbcTemplate db, SessionService sessions, LoginAttemptLimiter limiter) { this.db = db; this.sessions = sessions; this.limiter=limiter; }

    public record Register(@Email @NotBlank @Size(max=160) String email, @NotBlank @Size(min=8,max=72) String password, @NotBlank @Size(max=120) String fullName, @NotBlank String role, @Size(max=160) String companyName) {
        public Register {
            email = normalizeEmail(email);
            fullName = trim(fullName);
            role = role == null ? null : role.strip().toUpperCase(Locale.ROOT);
            companyName = trim(companyName);
        }
    }
    public record Login(@Email @NotBlank @Size(max=160) String email, @NotBlank @Size(max=72) String password) {
        public Login { email = normalizeEmail(email); }
    }
    public record ProfileInput(@NotBlank @Size(max=120) String fullName) {
        public ProfileInput { fullName = trim(fullName); }
    }
    public record PasswordInput(@NotBlank @Size(max=72) String currentPassword,@NotBlank @Size(min=8,max=72) String newPassword) {}

    @PostMapping("/register")
    @Transactional
    public ResponseEntity<?> register(@Valid @RequestBody Register data) {
        validatePassword(data.password());
        String role = data.role();
        if (!role.equals("CANDIDATE") && !role.equals("EMPLOYER")) throw new ApiException(HttpStatus.BAD_REQUEST, "Vai trò không hợp lệ.");
        if (role.equals("EMPLOYER") && (data.companyName() == null || data.companyName().isBlank())) throw new ApiException(HttpStatus.BAD_REQUEST, "Vui lòng nhập tên công ty.");
        String email = data.email();
        if (!db.queryForList("SELECT id FROM users WHERE email=?", email).isEmpty()) throw new ApiException(HttpStatus.CONFLICT, "Email đã được sử dụng.");
        db.update("INSERT INTO users(email,password_hash,full_name,role,status) VALUES (?,?,?,?, 'ACTIVE')", email, passwords.encode(data.password()), data.fullName(), role);
        long id = db.queryForObject("SELECT id FROM users WHERE email=?", Long.class, email);
        if (role.equals("EMPLOYER")) db.update("INSERT INTO companies(owner_id,name,description,location,verification) VALUES (?,?, '', '', 'PENDING')", id, data.companyName());
        String token = sessions.newSession(id);
        return ResponseEntity.status(HttpStatus.CREATED).header(HttpHeaders.SET_COOKIE, sessions.sessionCookie(token)).body(Map.of("id", id, "email", email, "fullName", data.fullName(), "role", role));
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(HttpServletRequest request,@Valid @RequestBody Login data) {
        validatePasswordBytes(data.password());
        String key=request.getRemoteAddr()+":"+data.email();
        limiter.check(key);
        List<Map<String,Object>> found = db.queryForList("SELECT id,email,password_hash,full_name,role,status FROM users WHERE email=?", data.email());
        if (found.isEmpty() || !passwords.matches(data.password(), String.valueOf(found.get(0).get("password_hash")))) {
            limiter.failed(key);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không đúng.");
        }
        Map<String,Object> user = found.get(0);
        if (!"ACTIVE".equals(user.get("status"))) throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đã bị khóa.");
        limiter.success(key);
        long id = ((Number)user.get("id")).longValue();
        String token = sessions.newSession(id);
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, sessions.sessionCookie(token)).body(Map.of("id",id,"email",user.get("email"),"fullName",user.get("full_name"),"role",user.get("role")));
    }

    @GetMapping("/me")
    public Object me(HttpServletRequest request) { return sessions.require(request); }

    @PatchMapping("/profile")
    public Object profile(HttpServletRequest request,@Valid @RequestBody ProfileInput input) {
        SessionService.User user=sessions.require(request);
        db.update("UPDATE users SET full_name=? WHERE id=?",input.fullName(),user.id());
        return new SessionService.User(user.id(),user.email(),input.fullName(),user.role());
    }

    @PostMapping("/password")
    @Transactional
    public Object password(HttpServletRequest request,@Valid @RequestBody PasswordInput input) {
        validatePassword(input.newPassword());
        validatePasswordBytes(input.currentPassword());
        SessionService.User user=sessions.require(request);
        String old=db.queryForObject("SELECT password_hash FROM users WHERE id=?",String.class,user.id());
        if (!passwords.matches(input.currentPassword(),old)) throw new ApiException(HttpStatus.BAD_REQUEST,"Mật khẩu hiện tại không đúng.");
        db.update("UPDATE users SET password_hash=? WHERE id=?",passwords.encode(input.newPassword()),user.id());
        sessions.revokeOthers(request,user.id());
        return Map.of("message","Đã đổi mật khẩu và đăng xuất các phiên khác.");
    }

    private void validatePassword(String password) {
        if (password == null || password.isBlank() || password.length()<8 || password.length()>72)
            throw new ApiException(HttpStatus.BAD_REQUEST,"Mật khẩu phải có từ 8 đến 72 ký tự và không được để trống.");
        validatePasswordBytes(password);
    }

    private void validatePasswordBytes(String password) {
        if (password == null || password.isBlank())
            throw new ApiException(HttpStatus.BAD_REQUEST,"Vui lòng nhập mật khẩu.");
        if (password.getBytes(StandardCharsets.UTF_8).length>72)
            throw new ApiException(HttpStatus.BAD_REQUEST,"Mật khẩu vượt quá giới hạn độ dài mã hóa.");
    }

    private static String trim(String value) { return value == null ? null : value.strip(); }

    private static String normalizeEmail(String email) {
        return email == null ? null : email.strip().toLowerCase(Locale.ROOT);
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        sessions.revoke(request);
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, sessions.clearedCookie()).body(Map.of("message", "Đã đăng xuất."));
    }

}
