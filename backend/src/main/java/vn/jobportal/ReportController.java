package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Profile("!legacy13")
public class ReportController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    public ReportController(JdbcTemplate db,SessionService sessions) { this.db=db; this.sessions=sessions; }
    public record ReportInput(@NotBlank @Size(min=10,max=1200) String reason) {}

    @PostMapping("/jobs/{jobId}/reports")
    public Object report(HttpServletRequest request,@PathVariable long jobId,@Valid @RequestBody ReportInput input) {
        long userId=sessions.require(request).id();
        if (db.queryForList("SELECT id FROM jobs WHERE id=?",jobId).isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy tin tuyển dụng.");
        if (!db.queryForList("SELECT id FROM job_reports WHERE job_id=? AND reporter_id=?",jobId,userId).isEmpty()) throw new ApiException(HttpStatus.CONFLICT,"Bạn đã báo cáo tin này.");
        db.update("INSERT INTO job_reports(job_id,reporter_id,reason) VALUES (?,?,?)",jobId,userId,input.reason().trim());
        return Map.of("message","Đã gửi báo cáo để quản trị viên xem xét.");
    }

    @GetMapping("/admin/reports")
    public Object reports(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return db.queryForList("SELECT r.id,r.reason,r.status,r.created_at,j.id AS job_id,j.title,u.email AS reporter_email FROM job_reports r JOIN jobs j ON j.id=r.job_id JOIN users u ON u.id=r.reporter_id ORDER BY r.created_at DESC OFFSET 0 ROWS FETCH NEXT 200 ROWS ONLY");
    }

    @PatchMapping("/admin/reports/{id}/review")
    public Object review(HttpServletRequest request,@PathVariable long id) {
        sessions.require(request,"ADMIN");
        int count=db.update("UPDATE job_reports SET status='REVIEWED' WHERE id=?",id);
        if (count==0) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy báo cáo.");
        return Map.of("message","Đã xem xét báo cáo.");
    }
}
