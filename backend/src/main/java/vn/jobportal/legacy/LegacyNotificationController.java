package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.SessionService;

@RestController
@Profile("legacy13")
@RequestMapping("/api/notifications")
public class LegacyNotificationController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    public LegacyNotificationController(JdbcTemplate db,LegacyData data,SessionService sessions) { this.db=db; this.data=data; this.sessions=sessions; }
    @GetMapping
    public Object list(HttpServletRequest request) {
        return data.rows("SELECT MaThongBao AS id,LoaiThongBao AS title,NoiDung AS body,DaDoc AS seen,NgayTao AS created_at FROM ThongBao WHERE MaNguoiDung=? ORDER BY MaThongBao DESC",sessions.require(request).id());
    }
    @GetMapping("/count")
    public Object count(HttpServletRequest request) {
        return Map.of("unread",db.queryForObject("SELECT COUNT(*) FROM ThongBao WHERE MaNguoiDung=? AND DaDoc=0",Long.class,sessions.require(request).id()));
    }
    @PatchMapping("/{id}/seen")
    public Object seen(HttpServletRequest request,@PathVariable long id) {
        LegacyData.changed(db.update("UPDATE ThongBao SET DaDoc=1 WHERE MaThongBao=? AND MaNguoiDung=?",id,sessions.require(request).id()));
        return Map.of("message","Đã đánh dấu đọc.");
    }
    @PatchMapping("/seen-all")
    public Object seenAll(HttpServletRequest request) {
        LegacyData.changed(db.update("UPDATE ThongBao SET DaDoc=1 WHERE MaNguoiDung=?",sessions.require(request).id()));
        return Map.of("message","Đã đánh dấu tất cả là đã đọc.");
    }
}
