package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.LocalDateTime;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin")
@Profile("!legacy13")
public class AdminController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    private final DatabaseTime time;
    private final AdminActivityService activity;
    public AdminController(JdbcTemplate db,SessionService sessions,DatabaseTime time,AdminActivityService activity) { this.db=db; this.sessions=sessions; this.time=time; this.activity=activity; }
    public record TextInput(@NotBlank String value) {}
    public record ModerationInput(@NotBlank String status,@NotBlank @Size(max=1200) String reason) {}
    public record ModerationReason(@NotBlank @Size(max=1200) String reason) {}

    @GetMapping("/overview")
    public Object overview(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return Map.of("users",db.queryForObject("SELECT COUNT(*) FROM users",Long.class),
                      "jobs",db.queryForObject("SELECT COUNT(*) FROM jobs",Long.class),
                      "applications",db.queryForObject("SELECT COUNT(*) FROM applications",Long.class),
                      "pendingCompanies",db.queryForObject("SELECT COUNT(*) FROM companies WHERE verification='PENDING'",Long.class));
    }

    @GetMapping("/activity")
    public Object activity(HttpServletRequest request,@RequestParam(defaultValue="week") String period) {
        sessions.require(request,"ADMIN");
        return activity.trend(period,false);
    }

    @GetMapping("/users")
    public Object users(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return db.queryForList("SELECT id,email,full_name,role,status,created_at FROM users ORDER BY created_at DESC OFFSET 0 ROWS FETCH NEXT 200 ROWS ONLY");
    }

    @PatchMapping("/users/{id}/status")
    public Object userStatus(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody TextInput input) {
        long adminId=sessions.require(request,"ADMIN").id();
        if (id==adminId) throw new ApiException(HttpStatus.BAD_REQUEST,"Không thể khóa tài khoản của chính mình.");
        if (!input.value().equals("ACTIVE") && !input.value().equals("LOCKED")) throw new ApiException(HttpStatus.BAD_REQUEST,"Trạng thái không hợp lệ.");
        int count=db.update("UPDATE users SET status=? WHERE id=? AND role<>'ADMIN'",input.value(),id);
        if (count==0) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy người dùng.");
        return Map.of("message","Đã cập nhật tài khoản.");
    }

    @GetMapping("/companies")
    public Object companies(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return db.queryForList("SELECT c.id,c.name,c.location,c.verification,c.license_path,u.email AS owner_email FROM companies c JOIN users u ON u.id=c.owner_id ORDER BY c.id DESC");
    }

    @PatchMapping("/companies/{id}/verification")
    public Object verify(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody TextInput input) {
        sessions.require(request,"ADMIN");
        if (!input.value().equals("APPROVED") && !input.value().equals("REJECTED")) throw new ApiException(HttpStatus.BAD_REQUEST,"Trạng thái không hợp lệ.");
        int count=db.update("UPDATE companies SET verification=? WHERE id=? AND license_path IS NOT NULL",input.value(),id);
        if (count==0) throw new ApiException(HttpStatus.BAD_REQUEST,"Doanh nghiệp chưa nộp GPKD.");
        return Map.of("message","Đã cập nhật xác thực doanh nghiệp.");
    }

    @GetMapping("/blacklist")
    public Object blacklist(HttpServletRequest request) { sessions.require(request,"ADMIN"); return db.queryForList("SELECT id,term FROM blacklist ORDER BY term"); }

    @PostMapping("/blacklist")
    public Object addTerm(HttpServletRequest request,@Valid @RequestBody TextInput input) {
        sessions.require(request,"ADMIN");
        String term=input.value().trim().toLowerCase();
        if (term.length()>120) throw new ApiException(HttpStatus.BAD_REQUEST,"Từ khóa quá dài.");
        db.update("INSERT INTO blacklist(term) VALUES (?)",term);
        return Map.of("message","Đã thêm từ cấm.");
    }

    @DeleteMapping("/blacklist/{id}")
    public Object deleteTerm(HttpServletRequest request,@PathVariable long id) { sessions.require(request,"ADMIN"); db.update("DELETE FROM blacklist WHERE id=?",id); return Map.of("message","Đã xóa từ cấm."); }

    @GetMapping("/jobs")
    public Object jobs(HttpServletRequest request) { sessions.require(request,"ADMIN"); return db.queryForList("SELECT j.id,j.title,j.status,j.moderation_status,j.moderation_reason,j.moderated_by,j.moderated_at,j.created_at,c.name AS company_name,u.full_name AS moderator_name FROM jobs j JOIN companies c ON c.id=j.company_id LEFT JOIN users u ON u.id=j.moderated_by ORDER BY j.created_at DESC OFFSET 0 ROWS FETCH NEXT 200 ROWS ONLY"); }

    @PatchMapping("/jobs/{id}/moderation")
    @Transactional
    public Object moderateJob(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody ModerationInput input) {
        long adminId=sessions.require(request,"ADMIN").id();
        if (!"ALLOWED".equals(input.status()) && !"BLOCKED".equals(input.status())) throw new ApiException(HttpStatus.BAD_REQUEST,"Trạng thái kiểm duyệt không hợp lệ.");
        if (input.reason()==null || input.reason().isBlank() || input.reason().length()>1200) throw new ApiException(HttpStatus.BAD_REQUEST,"Cần nhập lý do kiểm duyệt tối đa 1200 ký tự.");
        LocalDateTime moderatedAt=time.now();
        int changed=db.update("UPDATE jobs SET moderation_status=?,moderation_reason=?,moderated_by=?,moderated_at=? WHERE id=? AND moderation_status<>?",input.status(),input.reason().trim(),adminId,moderatedAt,id,input.status());
        if (changed==0 && db.queryForList("SELECT id FROM jobs WHERE id=?",id).isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy tin tuyển dụng.");
        if (changed>0) db.update("INSERT INTO job_moderation_history(job_id,status,reason,admin_id,created_at) VALUES (?,?,?,?,?)",id,input.status(),input.reason().trim(),adminId,moderatedAt);
        return Map.of("message",input.status().equals("BLOCKED") ? "Đã chặn tin tuyển dụng." : "Đã gỡ chặn tin tuyển dụng.");
    }

    @GetMapping("/jobs/{id}/moderation-history")
    public Object moderationHistory(HttpServletRequest request,@PathVariable long id) {
        sessions.require(request,"ADMIN");
        if (db.queryForList("SELECT id FROM jobs WHERE id=?",id).isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy tin tuyển dụng.");
        return db.queryForList("SELECT h.id,h.status,h.reason,h.admin_id,h.created_at,u.full_name AS admin_name FROM job_moderation_history h JOIN users u ON u.id=h.admin_id WHERE h.job_id=? ORDER BY h.id DESC",id);
    }

    @PatchMapping("/jobs/{id}/close")
    @Transactional
    public Object closeJob(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody ModerationReason input) {
        return moderateJob(request,id,new ModerationInput("BLOCKED",input.reason()));
    }
}
