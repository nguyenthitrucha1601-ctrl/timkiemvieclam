package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api/resumes")
public class LegacyResumeController {
    private final LegacyResumeAccess access;
    public LegacyResumeController(LegacyResumeAccess access) { this.access = access; }
    @GetMapping("/{id}") public Object resume(HttpServletRequest request, @PathVariable long id) { return access.get(request, id); }
}

@Service
@Profile("legacy13")
class LegacyResumeAccess {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    private final LegacyExtensionStore store;

    LegacyResumeAccess(JdbcTemplate db, LegacyData data, SessionService sessions, LegacyExtensionStore store) {
        this.db = db;
        this.data = data;
        this.sessions = sessions;
        this.store = store;
    }

    @Transactional
    public Map<String, Object> get(HttpServletRequest request, long id) {
        var user = sessions.require(request);
        var resume = data.one("SELECT r.MaHoSo AS id,r.MaUngVien AS user_id,r.TenHoSo AS title,r.FileDinhKem AS file_path,r.TrangThai AS visibility,u.HoTen AS full_name,u.Email AS email,u.SoDienThoai AS phone,v.DiaChi AS address FROM HoSo r JOIN NguoiDung u ON u.MaNguoiDung=r.MaUngVien JOIN UngVien v ON v.MaUngVien=r.MaUngVien WHERE r.MaHoSo=?", id);
        long owner = ((Number) resume.get("user_id")).longValue();
        boolean received = "EMPLOYER".equals(user.role()) && db.queryForObject("SELECT COUNT(*) FROM UngTuyen a JOIN TinTuyenDung j ON j.MaTin=a.MaTin WHERE a.MaHoSo=? AND j.MaNTD=?", Integer.class, id, user.id()) > 0;
        if (owner != user.id() && !received) throw new ApiException(HttpStatus.FORBIDDEN, "Bạn không có quyền xem hồ sơ này.");
        if (received) {
            db.update("UPDATE UngTuyen SET TrangThai=N'Da xem' WHERE MaHoSo=? AND TrangThai=N'Cho duyet' AND MaTin IN (SELECT MaTin FROM TinTuyenDung WHERE MaNTD=?)", id, user.id());
        }
        Map<String, Object> online = store.read(s -> s.onlineCvs.get(String.valueOf(id)));
        if (online != null) {
            resume.put("cv_type", "ONLINE");
            resume.put("template", online.getOrDefault("template", "modern"));
            resume.put("cv_data", online.get("cv_data"));
            resume.put("updated_at", online.get("updated_at"));
        } else {
            resume.put("cv_type", "FILE");
        }
        return resume;
    }
}
