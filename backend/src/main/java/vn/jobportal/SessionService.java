package vn.jobportal;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class SessionService {
    private static final String COOKIE = "jobportal_session";
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate db;
    private final DatabaseTime time;
    private final boolean cookieSecure;
    @Value("${app.legacy-schema:false}") private boolean legacySchema;
    private record MemorySession(long userId, Instant expiresAt) {}
    private final ConcurrentHashMap<String,MemorySession> memorySessions = new ConcurrentHashMap<>();

    public SessionService(JdbcTemplate db,DatabaseTime time, @Value("${app.cookie-secure:false}") boolean cookieSecure) {
        this.db = db;
        this.time=time;
        this.cookieSecure = cookieSecure;
    }

    public record User(long id, String email, String fullName, String role) {}

    public String newSession(long userId) {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        if (legacySchema) {
            memorySessions.entrySet().removeIf(entry -> !entry.getValue().expiresAt().isAfter(Instant.now()));
            memorySessions.put(hash(token),new MemorySession(userId,Instant.now().plus(Duration.ofDays(7))));
        } else {
            LocalDateTime now=time.now();
            db.update("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES (?,?,?)", hash(token), userId, now.plusDays(7));
        }
        return token;
    }

    public String sessionCookie(String token) { return cookie(token, Duration.ofDays(7)); }

    public String clearedCookie() { return cookie("", Duration.ZERO); }

    private String cookie(String token, Duration age) {
        return ResponseCookie.from(COOKIE, token).httpOnly(true).secure(cookieSecure).sameSite("Lax").path("/").maxAge(age).build().toString();
    }

    public String token(HttpServletRequest request) {
        if (request.getCookies() == null) return null;
        for (Cookie cookie : request.getCookies()) if (COOKIE.equals(cookie.getName())) return cookie.getValue();
        return null;
    }

    public User optional(HttpServletRequest request) {
        String token = token(request);
        if (token == null || token.isBlank()) return null;
        if (legacySchema) {
            String key=hash(token);
            MemorySession session=memorySessions.get(key);
            if (session==null) return null;
            if (!session.expiresAt().isAfter(Instant.now())) { memorySessions.remove(key); return null; }
            List<User> users=db.query("SELECT MaNguoiDung,Email,HoTen,VaiTro FROM NguoiDung WHERE MaNguoiDung=? AND TrangThai=N'HoatDong'",
                (rs,row)->new User(rs.getLong(1),rs.getString(2),rs.getString(3),legacyRole(rs.getString(4))),session.userId());
            if (users.isEmpty()) { memorySessions.remove(key); return null; }
            return users.get(0);
        }
        List<User> users = db.query("SELECT u.id,u.email,u.full_name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>"+time.nowSql()+" AND u.status='ACTIVE'", (rs, row) -> new User(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4)), hash(token));
        return users.isEmpty() ? null : users.get(0);
    }

    public User require(HttpServletRequest request, String... roles) {
        User user = optional(request);
        if (user == null) throw new ApiException(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập.");
        if (roles.length > 0 && java.util.Arrays.stream(roles).noneMatch(role -> role.equals(user.role()))) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Bạn không có quyền thực hiện thao tác này.");
        }
        return user;
    }

    public void revoke(HttpServletRequest request) {
        String token = token(request);
        if (token != null) {
            if (legacySchema) memorySessions.remove(hash(token));
            else db.update("DELETE FROM sessions WHERE token_hash=?", hash(token));
        }
    }

    public void revokeOthers(HttpServletRequest request,long userId) {
        String current=token(request);
        if (legacySchema) {
            String keep=current==null ? "" : hash(current);
            memorySessions.entrySet().removeIf(entry -> entry.getValue().userId()==userId && !entry.getKey().equals(keep));
            return;
        }
        db.update("DELETE FROM sessions WHERE user_id=? AND token_hash<>?",userId,hash(current));
    }

    public void revokeAll(long userId) {
        if (legacySchema) memorySessions.entrySet().removeIf(entry -> entry.getValue().userId()==userId);
        else db.update("DELETE FROM sessions WHERE user_id=?",userId);
    }

    public static String legacyRole(String value) {
        return switch(value) { case "UngVien" -> "CANDIDATE"; case "NhaTuyenDung" -> "EMPLOYER"; case "Admin" -> "ADMIN"; default -> "UNKNOWN"; };
    }

    private String hash(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception ex) { throw new IllegalStateException(ex); }
    }
}
