package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Map;
import java.text.Normalizer;
import java.util.Arrays;
import java.util.Comparator;
import org.springframework.http.HttpStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/candidate")
@Profile("!legacy13")
public class CandidateController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    private final ApplicationEventPublisher events;
    private final DatabaseTime time;
    public CandidateController(JdbcTemplate db, SessionService sessions, ApplicationEventPublisher events,DatabaseTime time) { this.db = db; this.sessions = sessions; this.events=events; this.time=time; }

    public record ResumeInput(@NotBlank @Size(max=160) String title,@Size(max=10000) String summary,@Size(max=10000) String skills,@Size(max=10000) String experience,@Size(max=10000) String education) {}
    public record ApplyInput(long jobId, long resumeId, @Size(max=1500) String message) {}

    @GetMapping("/resumes")
    public Object resumes(HttpServletRequest request) {
        long id = sessions.require(request,"CANDIDATE").id();
        return db.queryForList("SELECT id,title,summary,skills,experience,education,file_path,created_at FROM resumes WHERE user_id=? ORDER BY created_at DESC", id);
    }

    @PostMapping("/resumes")
    public Object createResume(HttpServletRequest request, @Valid @RequestBody ResumeInput input) {
        long id = sessions.require(request,"CANDIDATE").id();
        db.update("INSERT INTO resumes(user_id,title,summary,skills,experience,education) VALUES (?,?,?,?,?,?)", id,input.title().trim(),input.summary(),input.skills(),input.experience(),input.education());
        return Map.of("message", "Đã tạo hồ sơ.");
    }

    @PutMapping("/resumes/{resumeId}")
    public Object updateResume(HttpServletRequest request,@PathVariable long resumeId,@Valid @RequestBody ResumeInput input) {
        long id = sessions.require(request,"CANDIDATE").id();
        int count = db.update("UPDATE resumes SET title=?,summary=?,skills=?,experience=?,education=? WHERE id=? AND user_id=?",input.title().trim(),input.summary(),input.skills(),input.experience(),input.education(),resumeId,id);
        if (count == 0) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy hồ sơ của bạn.");
        return Map.of("message", "Đã cập nhật hồ sơ.");
    }

    @DeleteMapping("/resumes/{resumeId}")
    public Object deleteResume(HttpServletRequest request,@PathVariable long resumeId) {
        long id = sessions.require(request,"CANDIDATE").id();
        if (db.queryForList("SELECT id FROM resumes WHERE id=? AND user_id=?",resumeId,id).isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy hồ sơ của bạn.");
        if (!db.queryForList("SELECT id FROM applications WHERE resume_id=?", resumeId).isEmpty()) throw new ApiException(HttpStatus.CONFLICT,"Hồ sơ đã dùng để ứng tuyển, không thể xóa.");
        int count = db.update("DELETE FROM resumes WHERE id=? AND user_id=?",resumeId,id);
        if (count == 0) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy hồ sơ của bạn.");
        return Map.of("message", "Đã xóa hồ sơ.");
    }

    @PostMapping("/applications")
    @Transactional
    public Object apply(HttpServletRequest request,@Valid @RequestBody ApplyInput input) {
        long id = sessions.require(request,"CANDIDATE").id();
        if (db.queryForList("SELECT id FROM resumes WHERE id=? AND user_id=?",input.resumeId(),id).isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST,"Hồ sơ không thuộc về bạn.");
        List<Map<String,Object>> jobs = db.queryForList("SELECT j.title,c.owner_id,u.email AS owner_email FROM jobs j JOIN companies c ON c.id=j.company_id JOIN users u ON u.id=c.owner_id WHERE j.id=? AND " + JobVisibility.publicSql(time),input.jobId());
        if (jobs.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Tin tuyển dụng không còn nhận ứng tuyển.");
        if (!db.queryForList("SELECT id FROM applications WHERE job_id=? AND candidate_id=?",input.jobId(),id).isEmpty()) throw new ApiException(HttpStatus.CONFLICT,"Bạn đã ứng tuyển vị trí này.");
        db.update("INSERT INTO applications(job_id,resume_id,candidate_id,message) VALUES (?,?,?,?)",input.jobId(),input.resumeId(),id,input.message());
        db.update("INSERT INTO notifications(user_id,title,body) VALUES (?,?,?)",jobs.get(0).get("owner_id"),"Ứng viên mới","Có ứng viên mới cho vị trí: " + jobs.get(0).get("title"));
        events.publishEvent(new EmailService.EmailEvent(String.valueOf(jobs.get(0).get("owner_email")),"APPLICATION_NEW","Ứng viên mới cho vị trí " + jobs.get(0).get("title"),"Có hồ sơ ứng tuyển mới. Vui lòng đăng nhập JobPortal để xem chi tiết.",Map.of("jobTitle",String.valueOf(jobs.get(0).get("title")))));
        return Map.of("message", "Ứng tuyển thành công.");
    }

    @GetMapping("/applications")
    public Object applications(HttpServletRequest request) {
        long id = sessions.require(request,"CANDIDATE").id();
        return DatabaseTime.interviewTimes(db.queryForList("SELECT a.id,a.status,a.created_at,a.interview_at,a.interview_place,j.id AS job_id,j.title,c.name AS company_name,r.title AS resume_title FROM applications a JOIN jobs j ON j.id=a.job_id JOIN companies c ON c.id=j.company_id JOIN resumes r ON r.id=a.resume_id WHERE a.candidate_id=? ORDER BY a.created_at DESC",id));
    }

    @GetMapping("/bookmarks")
    public Object bookmarks(HttpServletRequest request) {
        long id = sessions.require(request,"CANDIDATE").id();
        return db.queryForList("SELECT j.id,j.title,j.location,j.work_type,j.salary_min,j.salary_max,c.name AS company_name FROM bookmarks b JOIN jobs j ON j.id=b.job_id JOIN companies c ON c.id=j.company_id WHERE b.user_id=? AND " + JobVisibility.publicSql(time) + " ORDER BY j.created_at DESC",id);
    }

    @PostMapping("/bookmarks/{jobId}")
    public Object bookmark(HttpServletRequest request,@PathVariable long jobId) {
        long id = sessions.require(request,"CANDIDATE").id();
        if (db.queryForList("SELECT j.id FROM jobs j WHERE j.id=? AND " + JobVisibility.publicSql(time),jobId).isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy tin tuyển dụng.");
        if (db.queryForList("SELECT user_id FROM bookmarks WHERE user_id=? AND job_id=?",id,jobId).isEmpty()) db.update("INSERT INTO bookmarks(user_id,job_id) VALUES (?,?)",id,jobId);
        return Map.of("saved",true);
    }

    @DeleteMapping("/bookmarks/{jobId}")
    public Object unbookmark(HttpServletRequest request,@PathVariable long jobId) {
        long id = sessions.require(request,"CANDIDATE").id();
        db.update("DELETE FROM bookmarks WHERE user_id=? AND job_id=?",id,jobId);
        return Map.of("saved",false);
    }

    @GetMapping("/recommendations")
    public Object recommendations(HttpServletRequest request) {
        long id=sessions.require(request,"CANDIDATE").id();
        List<String> skills=db.queryForList("SELECT skills FROM resumes WHERE user_id=?",String.class,id).stream()
            .filter(value -> value!=null && !value.isBlank())
            .flatMap(value -> Arrays.stream(value.split("[,;\\n]"))).map(String::trim).filter(value -> value.length()>2).distinct().toList();
        if (skills.isEmpty()) return List.of();
        List<Map<String,Object>> jobs=db.queryForList("SELECT j.id,j.title,j.description,j.requirements,j.category,j.location,j.work_type,j.salary_min,j.salary_max,c.name AS company_name,1 AS is_vip FROM jobs j JOIN companies c ON c.id=j.company_id WHERE " + JobVisibility.publicSql(time) + " AND "+BillingService.vipSql(time)+"=1 ORDER BY j.created_at DESC OFFSET 0 ROWS FETCH NEXT 100 ROWS ONLY");
        for (Map<String,Object> job : jobs) {
            String text=normalize(job.get("title")+" "+job.get("description")+" "+job.get("requirements")+" "+job.get("category"));
            List<String> matches=skills.stream().filter(skill -> text.contains(normalize(skill))).toList();
            job.put("match_score",matches.size());
            job.put("match_reason",String.join(", ",matches));
        }
        return jobs.stream().filter(job -> ((Number)job.get("match_score")).intValue()>0)
            .sorted(Comparator.comparingInt((Map<String,Object> job) -> ((Number)job.get("match_score")).intValue()).reversed()).limit(6).toList();
    }

    private String normalize(String value) { return Normalizer.normalize(value.toLowerCase(),Normalizer.Form.NFD).replaceAll("\\p{M}","").replace('đ','d'); }
}
