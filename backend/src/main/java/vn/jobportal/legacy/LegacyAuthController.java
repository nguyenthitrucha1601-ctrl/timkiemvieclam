package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api/auth")
public class LegacyAuthController {
    private static final SecureRandom OTP_RANDOM = new SecureRandom();
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    private final LoginAttemptLimiter limiter;
    private final LegacyExtensionStore store;
    private final LegacyMailService mail;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();

    public LegacyAuthController(
            JdbcTemplate db,
            LegacyData data,
            SessionService sessions,
            LoginAttemptLimiter limiter,
            LegacyExtensionStore store,
            LegacyMailService mail) {
        this.db = db;
        this.data = data;
        this.sessions = sessions;
        this.limiter = limiter;
        this.store = store;
        this.mail = mail;
    }

    public record Register(
            @NotBlank @Email @Size(max = 90) String email,
            @NotBlank @Size(min = 8, max = 72) String password,
            @NotBlank @Size(max = 90) String fullName,
            @NotBlank String role,
            @Size(max = 140) String companyName) {
        public Register {
            email = normalize(email);
            fullName = trim(fullName);
            companyName = trim(companyName);
        }
    }

    public record Login(@NotBlank @Email @Size(max = 90) String email, @NotBlank @Size(max = 72) String password) {
        public Login {
            email = normalize(email);
        }
    }

    public record ProfileInput(
            @NotBlank @Size(max = 90) String fullName,
            @Size(max = 12) String phone,
            LocalDate birthDate,
            @Size(max = 5) String gender,
            @Size(max = 190) String address,
            @Size(max = 1000) String bio,
            @Size(max = 1500) String education,
            @Size(max = 2000) String experience,
            @Size(max = 1000) String skills) {
        public ProfileInput {
            fullName = trim(fullName);
            gender = trim(gender);
            address = trim(address);
            bio = trim(bio);
            education = trim(education);
            experience = trim(experience);
            skills = trim(skills);
        }
    }

    public record PasswordInput(@NotBlank @Size(max = 72) String currentPassword, @NotBlank @Size(min = 8, max = 72) String newPassword) {}
    public record EmailOnly(@NotBlank @Email @Size(max = 90) String email) {
        public EmailOnly { email = normalize(email); }
    }
    public record VerifyEmailInput(@NotBlank @Email @Size(max = 90) String email, @NotBlank @Size(min = 4, max = 12) String code) {
        public VerifyEmailInput { email = normalize(email); code = trim(code); }
    }
    public record ResetPasswordInput(
            @NotBlank @Email @Size(max = 90) String email,
            @NotBlank @Size(min = 4, max = 12) String code,
            @NotBlank @Size(min = 8, max = 72) String newPassword) {
        public ResetPasswordInput { email = normalize(email); code = trim(code); }
    }
    public record DirectResetPasswordInput(
            @NotBlank @Email @Size(max = 90) String email,
            @NotBlank @Size(min = 8, max = 72) String newPassword) {
        public DirectResetPasswordInput { email = normalize(email); }
    }

    @PostMapping("/register")
    @Transactional
    public ResponseEntity<?> register(@Valid @RequestBody Register input) {
        passwordBytes(input.password());
        if (!"CANDIDATE".equals(input.role()) && !"EMPLOYER".equals(input.role())) LegacyData.bad("Vai trò không hợp lệ.");
        boolean employer = "EMPLOYER".equals(input.role());
        if (employer && (input.companyName() == null || input.companyName().isBlank())) LegacyData.bad("Vui lòng nhập tên công ty.");
        long id = data.insert("INSERT INTO NguoiDung(Email,MatKhau,HoTen,VaiTro) VALUES (?,?,?,?)",
                input.email(), passwords.encode(input.password()), input.fullName(), employer ? "NhaTuyenDung" : "UngVien");
        if (employer) {
            long company = data.insert("INSERT INTO CongTy(TenCongTy) VALUES (?)", input.companyName());
            db.update("INSERT INTO NhaTuyenDung(MaNTD,MaCongTy) VALUES (?,?)", id, company);
        } else {
            db.update("INSERT INTO UngVien(MaUngVien) VALUES (?)", id);
        }
        String code = createOtp(id, input.email(), "VERIFY_EMAIL");
        store.write(s -> {
            s.emailVerified.put(String.valueOf(id), false);
            return null;
        });
        mail.sendOtpEmail(input.email(), input.fullName(), "VERIFY_EMAIL", code);
        store.recordAudit(id, input.fullName(), input.role(), "REGISTER", "USER", id, "Đăng ký tài khoản mới (" + input.email() + ").");
        return signedIn(id, HttpStatus.CREATED);
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(HttpServletRequest request, @Valid @RequestBody Login input) {
        passwordBytes(input.password());
        String key = request.getRemoteAddr() + ":" + input.email();
        limiter.check(key);
        var users = db.queryForList("SELECT MaNguoiDung,HoTen,VaiTro,MatKhau,TrangThai FROM NguoiDung WHERE Email=?", input.email());
        if (users.isEmpty() || !matches(input.password(), String.valueOf(users.get(0).get("MatKhau")))) {
            limiter.failed(key);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Email hoặc mật khẩu không đúng.");
        }
        if (!"HoatDong".equals(users.get(0).get("TrangThai"))) throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đã bị khóa.");
        limiter.success(key);
        long id = ((Number) users.get(0).get("MaNguoiDung")).longValue();
        String fullName = String.valueOf(users.get(0).get("HoTen"));
        String role = SessionService.legacyRole(String.valueOf(users.get(0).get("VaiTro")));
        store.recordAudit(id, fullName, role, "LOGIN", "USER", id, "Đăng nhập hệ thống.");
        return signedIn(id, HttpStatus.OK);
    }

    @GetMapping("/me")
    public Object me(HttpServletRequest request) {
        return sessions.require(request);
    }

    @GetMapping("/verification-status")
    public Object verificationStatus(HttpServletRequest request) {
        var user = sessions.require(request);
        boolean verified = store.read(s -> s.emailVerified.getOrDefault(String.valueOf(user.id()), true));
        String pendingCode = verified ? null : latestActiveCode(user.id(), "VERIFY_EMAIL");
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("email", user.email());
        out.put("verified", verified);
        if (pendingCode != null) out.put("devCode", pendingCode);
        return out;
    }

    @PostMapping("/resend-verification")
    public Object resendVerification(HttpServletRequest request, @RequestBody(required = false) Map<String, String> body) {
        var current = sessions.optional(request);
        String email = current != null ? current.email() : normalize(body == null ? null : body.get("email"));
        if (email == null || email.isBlank()) LegacyData.bad("Vui lòng nhập email cần xác thực.");
        var users = db.queryForList("SELECT MaNguoiDung,HoTen FROM NguoiDung WHERE Email=?", email);
        if (users.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản với email này.");
        long id = ((Number) users.get(0).get("MaNguoiDung")).longValue();
        String fullName = String.valueOf(users.get(0).get("HoTen"));
        String code = createOtp(id, email, "VERIFY_EMAIL");
        boolean sent = mail.sendOtpEmail(email, fullName, "VERIFY_EMAIL", code);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("message", sent ? "Đã gửi lại mã xác thực tới email của bạn." : "Đã tạo mã xác thực mới (chế độ máy chủ local chưa bật SMTP).");
        res.put("emailSent", sent);
        if (!sent) res.put("devCode", code);
        return res;
    }

    @PostMapping("/verify-email")
    public Object verifyEmail(@Valid @RequestBody VerifyEmailInput input) {
        var users = db.queryForList("SELECT MaNguoiDung,HoTen,VaiTro FROM NguoiDung WHERE Email=?", input.email());
        if (users.isEmpty()) LegacyData.bad("Email hoặc mã xác thực không đúng.");
        long id = ((Number) users.get(0).get("MaNguoiDung")).longValue();
        verifyAndConsumeOtp(id, "VERIFY_EMAIL", input.code());
        store.write(s -> {
            s.emailVerified.put(String.valueOf(id), true);
            return null;
        });
        store.recordAudit(id, String.valueOf(users.get(0).get("HoTen")), SessionService.legacyRole(String.valueOf(users.get(0).get("VaiTro"))),
                "VERIFY_EMAIL", "USER", id, "Đã xác thực địa chỉ email.");
        return Map.of("message", "Xác thực email thành công!", "verified", true);
    }

    @PostMapping("/forgot-password")
    public Object forgotPassword(@Valid @RequestBody EmailOnly input) {
        var users = db.queryForList("SELECT MaNguoiDung,HoTen,TrangThai FROM NguoiDung WHERE Email=?", input.email());
        if (users.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản với email này.");
        if (!"HoatDong".equals(users.get(0).get("TrangThai"))) throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đã bị khóa.");
        long id = ((Number) users.get(0).get("MaNguoiDung")).longValue();
        String fullName = String.valueOf(users.get(0).get("HoTen"));
        String code = createOtp(id, input.email(), "RESET_PASSWORD");
        boolean sent = mail.sendOtpEmail(input.email(), fullName, "RESET_PASSWORD", code);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("message", sent ? "Đã gửi mã đặt lại mật khẩu tới email của bạn." : "Đã tạo mã đặt lại mật khẩu (chế độ local chưa bật SMTP).");
        res.put("emailSent", sent);
        if (!sent) res.put("devCode", code);
        return res;
    }

    @PostMapping("/reset-password")
    @Transactional
    public Object resetPassword(@Valid @RequestBody ResetPasswordInput input) {
        passwordBytes(input.newPassword());
        var users = db.queryForList("SELECT MaNguoiDung,HoTen,VaiTro,TrangThai FROM NguoiDung WHERE Email=?", input.email());
        if (users.isEmpty()) LegacyData.bad("Email hoặc mã đặt lại mật khẩu không đúng.");
        if (!"HoatDong".equals(users.get(0).get("TrangThai"))) throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đã bị khóa.");
        long id = ((Number) users.get(0).get("MaNguoiDung")).longValue();
        verifyAndConsumeOtp(id, "RESET_PASSWORD", input.code());
        db.update("UPDATE NguoiDung SET MatKhau=? WHERE MaNguoiDung=?", passwords.encode(input.newPassword()), id);
        sessions.revokeAll(id);
        store.recordAudit(id, String.valueOf(users.get(0).get("HoTen")), SessionService.legacyRole(String.valueOf(users.get(0).get("VaiTro"))),
                "RESET_PASSWORD", "USER", id, "Đặt lại mật khẩu thành công.");
        return Map.of("message", "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.");
    }

    @PostMapping("/direct-reset-password")
    @Transactional
    public Object directResetPassword(@Valid @RequestBody DirectResetPasswordInput input) {
        passwordBytes(input.newPassword());
        var users = db.queryForList("SELECT MaNguoiDung,HoTen,VaiTro,TrangThai FROM NguoiDung WHERE Email=?", input.email());
        if (users.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tài khoản với email này.");
        if (!"HoatDong".equals(users.get(0).get("TrangThai"))) throw new ApiException(HttpStatus.FORBIDDEN, "Tài khoản đã bị khóa.");
        long id = ((Number) users.get(0).get("MaNguoiDung")).longValue();
        db.update("UPDATE NguoiDung SET MatKhau=? WHERE MaNguoiDung=?", passwords.encode(input.newPassword()), id);
        sessions.revokeAll(id);
        store.recordAudit(id, String.valueOf(users.get(0).get("HoTen")), SessionService.legacyRole(String.valueOf(users.get(0).get("VaiTro"))),
                "RESET_PASSWORD", "USER", id, "Đặt lại mật khẩu tài khoản.");
        return Map.of("message", "Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.");
    }

    @GetMapping("/profile")
    public Object profile(HttpServletRequest request) {
        var user = sessions.require(request);
        var profile = data.one("SELECT MaNguoiDung AS id,Email AS email,HoTen AS fullName,SoDienThoai AS phone,AnhDaiDien AS avatar FROM NguoiDung WHERE MaNguoiDung=?", user.id());
        profile.put("role", user.role());
        profile.put("emailVerified", store.read(s -> s.emailVerified.getOrDefault(String.valueOf(user.id()), true)));
        if ("CANDIDATE".equals(user.role())) {
            profile.putAll(data.one("SELECT NgaySinh AS birthDate,GioiTinh AS gender,DiaChi AS address FROM UngVien WHERE MaUngVien=?", user.id()));
            Map<String, Object> extra = store.read(s -> new LinkedHashMap<>(s.candidateProfiles.getOrDefault(String.valueOf(user.id()), Map.of())));
            profile.put("bio", extra.getOrDefault("bio", ""));
            profile.put("education", extra.getOrDefault("education", ""));
            profile.put("experience", extra.getOrDefault("experience", ""));
            profile.put("skills", extra.getOrDefault("skills", ""));
        }
        return profile;
    }

    @PatchMapping("/profile")
    @Transactional
    public Object profile(HttpServletRequest request, @Valid @RequestBody ProfileInput input) {
        var user = sessions.require(request);
        if (input.phone() != null && !input.phone().matches("[+0-9 -]{0,12}")) LegacyData.bad("Số điện thoại không hợp lệ.");
        if (input.gender() != null && !input.gender().isBlank() && !java.util.Set.of("Nam", "Nu", "Khac").contains(input.gender())) LegacyData.bad("Giới tính không hợp lệ.");
        db.update("UPDATE NguoiDung SET HoTen=?,SoDienThoai=? WHERE MaNguoiDung=?", input.fullName(), input.phone(), user.id());
        if ("CANDIDATE".equals(user.role())) {
            db.update("UPDATE UngVien SET NgaySinh=?,GioiTinh=?,DiaChi=? WHERE MaUngVien=?",
                    input.birthDate(), input.gender(), input.address(), user.id());
            if (input.bio() != null || input.education() != null || input.experience() != null || input.skills() != null) {
                store.write(s -> {
                    Map<String, Object> extra = s.candidateProfiles.computeIfAbsent(String.valueOf(user.id()), k -> new LinkedHashMap<>());
                    if (input.bio() != null) extra.put("bio", input.bio());
                    if (input.education() != null) extra.put("education", input.education());
                    if (input.experience() != null) extra.put("experience", input.experience());
                    if (input.skills() != null) extra.put("skills", input.skills());
                    return null;
                });
            }
        }
        return new SessionService.User(user.id(), user.email(), input.fullName(), user.role());
    }

    @PostMapping("/password")
    @Transactional
    public Object password(HttpServletRequest request, @Valid @RequestBody PasswordInput input) {
        var user = sessions.require(request);
        passwordBytes(input.currentPassword());
        passwordBytes(input.newPassword());
        String old = db.queryForObject("SELECT MatKhau FROM NguoiDung WHERE MaNguoiDung=?", String.class, user.id());
        if (!matches(input.currentPassword(), old)) LegacyData.bad("Mật khẩu hiện tại không đúng.");
        db.update("UPDATE NguoiDung SET MatKhau=? WHERE MaNguoiDung=?", passwords.encode(input.newPassword()), user.id());
        sessions.revokeOthers(request, user.id());
        store.recordAudit(user.id(), user.fullName(), user.role(), "CHANGE_PASSWORD", "USER", user.id(), "Đổi mật khẩu tài khoản.");
        return Map.of("message", "Đã đổi mật khẩu và đăng xuất các phiên khác.");
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        sessions.revoke(request);
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE, sessions.clearedCookie()).body(Map.of("message", "Đã đăng xuất."));
    }

    private String createOtp(long userId, String email, String purpose) {
        String code = String.format("%06d", OTP_RANDOM.nextInt(1_000_000));
        LocalDateTime now = LocalDateTime.now();
        store.write(s -> {
            s.authTokens.removeIf(t -> Objects.equals(String.valueOf(t.get("user_id")), String.valueOf(userId)) && purpose.equals(t.get("purpose")));
            Map<String, Object> token = new LinkedHashMap<>();
            token.put("id", store.nextId(s));
            token.put("user_id", userId);
            token.put("email", email);
            token.put("purpose", purpose);
            token.put("code", code);
            token.put("used", false);
            token.put("created_at", now.toString());
            token.put("expires_at", now.plusMinutes(15).toString());
            s.authTokens.add(token);
            return null;
        });
        return code;
    }

    private String latestActiveCode(long userId, String purpose) {
        LocalDateTime now = LocalDateTime.now();
        return store.read(s -> {
            for (int i = s.authTokens.size() - 1; i >= 0; i--) {
                Map<String, Object> t = s.authTokens.get(i);
                if (Objects.equals(String.valueOf(t.get("user_id")), String.valueOf(userId))
                        && purpose.equals(t.get("purpose"))
                        && !Boolean.TRUE.equals(t.get("used"))) {
                    try {
                        if (LocalDateTime.parse(String.valueOf(t.get("expires_at"))).isAfter(now)) {
                            return String.valueOf(t.get("code"));
                        }
                    } catch (Exception ignored) {}
                }
            }
            return null;
        });
    }

    private void verifyAndConsumeOtp(long userId, String purpose, String code) {
        LocalDateTime now = LocalDateTime.now();
        boolean ok = store.write(s -> {
            for (Map<String, Object> t : s.authTokens) {
                if (Objects.equals(String.valueOf(t.get("user_id")), String.valueOf(userId))
                        && purpose.equals(t.get("purpose"))
                        && !Boolean.TRUE.equals(t.get("used"))
                        && Objects.equals(String.valueOf(t.get("code")), code)) {
                    try {
                        if (LocalDateTime.parse(String.valueOf(t.get("expires_at"))).isAfter(now)) {
                            t.put("used", true);
                            return true;
                        }
                    } catch (Exception ignored) {}
                }
            }
            return false;
        });
        if (!ok) LegacyData.bad("Mã xác thực không đúng hoặc đã hết hạn.");
    }

    private ResponseEntity<?> signedIn(long id, HttpStatus status) {
        var row = data.one("SELECT Email,HoTen,VaiTro FROM NguoiDung WHERE MaNguoiDung=?", id);
        String token = sessions.newSession(id);
        return ResponseEntity.status(status).header(HttpHeaders.SET_COOKIE, sessions.sessionCookie(token))
                .body(new SessionService.User(id, String.valueOf(row.get("Email")), String.valueOf(row.get("HoTen")), SessionService.legacyRole(String.valueOf(row.get("VaiTro")))));
    }

    private boolean matches(String password, String stored) {
        if (stored == null) return false;
        if (stored.startsWith("$2")) return passwords.matches(password, stored);
        return MessageDigest.isEqual(password.getBytes(StandardCharsets.UTF_8), stored.getBytes(StandardCharsets.UTF_8));
    }

    private static void passwordBytes(String value) {
        if (value.getBytes(StandardCharsets.UTF_8).length > 72) LegacyData.bad("Mật khẩu vượt quá 72 byte UTF-8.");
    }

    private static String normalize(String value) { return value == null ? null : value.strip().toLowerCase(Locale.ROOT); }
    private static String trim(String value) { return value == null ? null : value.strip(); }
}
