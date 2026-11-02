package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.Locale;
import java.util.Map;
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
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    private final LoginAttemptLimiter limiter;
    private final BCryptPasswordEncoder passwords=new BCryptPasswordEncoder();
    public LegacyAuthController(JdbcTemplate db,LegacyData data,SessionService sessions,LoginAttemptLimiter limiter) {
        this.db=db; this.data=data; this.sessions=sessions; this.limiter=limiter;
    }
    public record Register(@NotBlank @Email @Size(max=90) String email,@NotBlank @Size(min=8,max=72) String password,
        @NotBlank @Size(max=90) String fullName,@NotBlank String role,@Size(max=140) String companyName) {
        public Register { email=normalize(email); fullName=trim(fullName); companyName=trim(companyName); }
    }
    public record Login(@NotBlank @Email @Size(max=90) String email,@NotBlank @Size(max=72) String password) {
        public Login { email=normalize(email); }
    }
    public record ProfileInput(@NotBlank @Size(max=90) String fullName,@Size(max=12) String phone,
        LocalDate birthDate,@Size(max=5) String gender,@Size(max=190) String address) {
        public ProfileInput { fullName=trim(fullName); gender=trim(gender); address=trim(address); }
    }
    public record PasswordInput(@NotBlank @Size(max=72) String currentPassword,@NotBlank @Size(min=8,max=72) String newPassword) {}

    @PostMapping("/register") @Transactional
    public ResponseEntity<?> register(@Valid @RequestBody Register input) {
        passwordBytes(input.password());
        if (!"CANDIDATE".equals(input.role()) && !"EMPLOYER".equals(input.role())) LegacyData.bad("Vai trò không hợp lệ.");
        boolean employer="EMPLOYER".equals(input.role());
        if (employer && (input.companyName()==null || input.companyName().isBlank())) LegacyData.bad("Vui lòng nhập tên công ty.");
        long id=data.insert("INSERT INTO NguoiDung(Email,MatKhau,HoTen,VaiTro) VALUES (?,?,?,?)",input.email(),passwords.encode(input.password()),input.fullName(),employer ? "NhaTuyenDung" : "UngVien");
        if (employer) {
            long company=data.insert("INSERT INTO CongTy(TenCongTy) VALUES (?)",input.companyName());
            db.update("INSERT INTO NhaTuyenDung(MaNTD,MaCongTy) VALUES (?,?)",id,company);
        } else db.update("INSERT INTO UngVien(MaUngVien) VALUES (?)",id);
        return signedIn(id,HttpStatus.CREATED);
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(HttpServletRequest request,@Valid @RequestBody Login input) {
        passwordBytes(input.password());
        String key=request.getRemoteAddr()+":"+input.email();
        limiter.check(key);
        var users=db.queryForList("SELECT MaNguoiDung,MatKhau,TrangThai FROM NguoiDung WHERE Email=?",input.email());
        if (users.isEmpty() || !matches(input.password(),String.valueOf(users.get(0).get("MatKhau")))) {
            limiter.failed(key);
            throw new ApiException(HttpStatus.UNAUTHORIZED,"Email hoặc mật khẩu không đúng.");
        }
        if (!"HoatDong".equals(users.get(0).get("TrangThai"))) throw new ApiException(HttpStatus.FORBIDDEN,"Tài khoản đã bị khóa.");
        limiter.success(key);
        return signedIn(((Number)users.get(0).get("MaNguoiDung")).longValue(),HttpStatus.OK);
    }

    @GetMapping("/me") public Object me(HttpServletRequest request) { return sessions.require(request); }

    @GetMapping("/profile")
    public Object profile(HttpServletRequest request) {
        var user=sessions.require(request);
        var profile=data.one("SELECT MaNguoiDung AS id,Email AS email,HoTen AS fullName,SoDienThoai AS phone FROM NguoiDung WHERE MaNguoiDung=?",user.id());
        profile.put("role",user.role());
        if ("CANDIDATE".equals(user.role())) {
            profile.putAll(data.one("SELECT NgaySinh AS birthDate,GioiTinh AS gender,DiaChi AS address FROM UngVien WHERE MaUngVien=?",user.id()));
        }
        return profile;
    }

    @PatchMapping("/profile") @Transactional
    public Object profile(HttpServletRequest request,@Valid @RequestBody ProfileInput input) {
        var user=sessions.require(request);
        if (input.phone()!=null && !input.phone().matches("[+0-9 -]{0,12}")) LegacyData.bad("Số điện thoại không hợp lệ.");
        if (input.gender()!=null && !input.gender().isBlank() && !java.util.Set.of("Nam","Nu","Khac").contains(input.gender())) LegacyData.bad("Giới tính không hợp lệ.");
        db.update("UPDATE NguoiDung SET HoTen=?,SoDienThoai=? WHERE MaNguoiDung=?",input.fullName(),input.phone(),user.id());
        if ("CANDIDATE".equals(user.role())) {
            db.update("UPDATE UngVien SET NgaySinh=?,GioiTinh=?,DiaChi=? WHERE MaUngVien=?",
                input.birthDate(),input.gender(),input.address(),user.id());
        }
        return new SessionService.User(user.id(),user.email(),input.fullName(),user.role());
    }

    @PostMapping("/password") @Transactional
    public Object password(HttpServletRequest request,@Valid @RequestBody PasswordInput input) {
        var user=sessions.require(request);
        passwordBytes(input.currentPassword()); passwordBytes(input.newPassword());
        String old=db.queryForObject("SELECT MatKhau FROM NguoiDung WHERE MaNguoiDung=?",String.class,user.id());
        if (!matches(input.currentPassword(),old)) LegacyData.bad("Mật khẩu hiện tại không đúng.");
        db.update("UPDATE NguoiDung SET MatKhau=? WHERE MaNguoiDung=?",passwords.encode(input.newPassword()),user.id());
        sessions.revokeOthers(request,user.id());
        return Map.of("message","Đã đổi mật khẩu và đăng xuất các phiên khác.");
    }

    @PostMapping("/logout")
    public ResponseEntity<?> logout(HttpServletRequest request) {
        sessions.revoke(request);
        return ResponseEntity.ok().header(HttpHeaders.SET_COOKIE,sessions.clearedCookie()).body(Map.of("message","Đã đăng xuất."));
    }

    private ResponseEntity<?> signedIn(long id,HttpStatus status) {
        var row=data.one("SELECT Email,HoTen,VaiTro FROM NguoiDung WHERE MaNguoiDung=?",id);
        String token=sessions.newSession(id);
        return ResponseEntity.status(status).header(HttpHeaders.SET_COOKIE,sessions.sessionCookie(token))
            .body(new SessionService.User(id,String.valueOf(row.get("Email")),String.valueOf(row.get("HoTen")),SessionService.legacyRole(String.valueOf(row.get("VaiTro")))));
    }
    // Dữ liệu mẫu cũ là văn bản; tài khoản mới/đổi mật khẩu luôn dùng BCrypt.
    private boolean matches(String password,String stored) {
        if (stored==null) return false;
        if (stored.startsWith("$2")) return passwords.matches(password,stored);
        return MessageDigest.isEqual(password.getBytes(StandardCharsets.UTF_8),stored.getBytes(StandardCharsets.UTF_8));
    }
    private static void passwordBytes(String value) {
        if (value.getBytes(StandardCharsets.UTF_8).length>72) LegacyData.bad("Mật khẩu vượt quá 72 byte UTF-8.");
    }
    private static String normalize(String value) { return value==null ? null : value.strip().toLowerCase(Locale.ROOT); }
    private static String trim(String value) { return value==null ? null : value.strip(); }
}
