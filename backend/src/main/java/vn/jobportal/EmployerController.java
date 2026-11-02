package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.PositiveOrZero;
import java.net.URI;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.sql.Timestamp;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/employer")
@Profile("!legacy13")
public class EmployerController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    private final ApplicationEventPublisher events;
    private final DatabaseTime time;
    public EmployerController(JdbcTemplate db, SessionService sessions, ApplicationEventPublisher events,DatabaseTime time) { this.db = db; this.sessions = sessions; this.events=events; this.time=time; }

    public record CompanyInput(@NotBlank @Size(max=160) String name,@Size(max=10000) String description,@Size(max=120) String location,@Size(max=250) String website) {}
    public record JobInput(@NotBlank @Size(max=200) String title,@NotBlank @Size(max=10000) String description,@Size(max=10000) String requirements,@Size(max=10000) String benefits,
                           @NotBlank @Size(max=120) String location,@NotBlank @Size(max=100) String category,@NotBlank String workType,@Size(max=80) String experience,
                           @PositiveOrZero @Max(99999999999999L) Long salaryMin,@PositiveOrZero @Max(99999999999999L) Long salaryMax,LocalDate expiresAt) {}
    public record StatusInput(@NotBlank String status,LocalDateTime interviewAt,@Size(max=250) String interviewPlace) {}

    private long companyId(long ownerId) {
        List<Long> found = db.queryForList("SELECT id FROM companies WHERE owner_id=?", Long.class,ownerId);
        if (found.isEmpty()) throw new ApiException(HttpStatus.FORBIDDEN,"Bạn chưa có công ty.");
        return found.get(0);
    }

    @GetMapping("/company")
    public Object company(HttpServletRequest request) {
        long id = sessions.require(request,"EMPLOYER").id();
        return db.queryForMap("SELECT id,name,description,location,website,verification,license_path FROM companies WHERE owner_id=?",id);
    }

    @PutMapping("/company")
    public Object updateCompany(HttpServletRequest request,@Valid @RequestBody CompanyInput input) {
        long id = sessions.require(request,"EMPLOYER").id();
        if (input.website()!=null && !input.website().isBlank()) {
            try {
                URI site=URI.create(input.website().trim());
                if (!("https".equalsIgnoreCase(site.getScheme()) || "http".equalsIgnoreCase(site.getScheme())) || site.getHost()==null)
                    throw new IllegalArgumentException();
            } catch (IllegalArgumentException ex) {
                throw new ApiException(HttpStatus.BAD_REQUEST,"Website phải là URL HTTP hoặc HTTPS hợp lệ.");
            }
        }
        db.update("UPDATE companies SET name=?,description=?,location=?,website=? WHERE owner_id=?",input.name().trim(),input.description(),input.location(),input.website(),id);
        return Map.of("message","Đã cập nhật hồ sơ doanh nghiệp.");
    }

    @GetMapping("/jobs")
    public Object jobs(HttpServletRequest request) {
        long id = sessions.require(request,"EMPLOYER").id();
        return db.queryForList("SELECT j.*, (SELECT COUNT(*) FROM applications a WHERE a.job_id=j.id) AS application_count FROM jobs j JOIN companies c ON c.id=j.company_id WHERE c.owner_id=? ORDER BY j.created_at DESC",id);
    }

    @PostMapping("/jobs")
    public Object createJob(HttpServletRequest request,@Valid @RequestBody JobInput input) {
        long ownerId = sessions.require(request,"EMPLOYER").id();
        validateJob(input);
        long companyId = companyId(ownerId);
        db.update("INSERT INTO jobs(company_id,title,description,requirements,benefits,location,category,work_type,experience,salary_min,salary_max,expires_at,status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'OPEN')",
            companyId,input.title().trim(),input.description().trim(),input.requirements(),input.benefits(),input.location().trim(),input.category().trim(),input.workType(),input.experience(),input.salaryMin(),input.salaryMax(),input.expiresAt());
        return Map.of("message","Đã đăng tin tuyển dụng.");
    }

    @PutMapping("/jobs/{jobId}")
    public Object updateJob(HttpServletRequest request,@PathVariable long jobId,@Valid @RequestBody JobInput input) {
        long ownerId = sessions.require(request,"EMPLOYER").id();
        validateJob(input);
        int count = db.update("UPDATE jobs SET title=?,description=?,requirements=?,benefits=?,location=?,category=?,work_type=?,experience=?,salary_min=?,salary_max=?,expires_at=? WHERE id=? AND company_id=?",
            input.title().trim(),input.description().trim(),input.requirements(),input.benefits(),input.location().trim(),input.category().trim(),input.workType(),input.experience(),input.salaryMin(),input.salaryMax(),input.expiresAt(),jobId,companyId(ownerId));
        if (count == 0) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy tin của công ty.");
        return Map.of("message","Đã cập nhật tin tuyển dụng.");
    }

    @PatchMapping("/jobs/{jobId}/status")
    public Object jobStatus(HttpServletRequest request,@PathVariable long jobId,@Valid @RequestBody StatusInput input) {
        long ownerId = sessions.require(request,"EMPLOYER").id();
        if (!List.of("OPEN","CLOSED").contains(input.status())) throw new ApiException(HttpStatus.BAD_REQUEST,"Trạng thái không hợp lệ.");
        long companyId = companyId(ownerId);
        int count = db.update("UPDATE jobs SET status=? WHERE id=? AND company_id=? AND (?='CLOSED' OR moderation_status='ALLOWED')",input.status(),jobId,companyId,input.status());
        if (count == 0) {
            if (!db.queryForList("SELECT id FROM jobs WHERE id=? AND company_id=? AND moderation_status='BLOCKED'",jobId,companyId).isEmpty())
                throw new ApiException(HttpStatus.CONFLICT,"Tin đã bị quản trị viên chặn. Chỉ quản trị viên có thể gỡ chặn.");
            throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy tin của công ty.");
        }
        return Map.of("message","Đã cập nhật trạng thái tin.");
    }

    @GetMapping("/applications")
    public Object applications(HttpServletRequest request) {
        long ownerId = sessions.require(request,"EMPLOYER").id();
        return DatabaseTime.interviewTimes(db.queryForList("SELECT a.id,a.status,a.message,a.created_at,a.interview_at,a.interview_place,j.id AS job_id,j.title AS job_title,u.full_name,u.email,r.id AS resume_id,r.title AS resume_title,r.summary,r.skills,r.experience,r.education,r.file_path FROM applications a JOIN jobs j ON j.id=a.job_id JOIN companies c ON c.id=j.company_id JOIN users u ON u.id=a.candidate_id JOIN resumes r ON r.id=a.resume_id WHERE c.owner_id=? ORDER BY a.created_at DESC",ownerId));
    }

    @PatchMapping("/applications/{applicationId}")
    @Transactional
    public Object updateApplication(HttpServletRequest request,@PathVariable long applicationId,@Valid @RequestBody StatusInput input) {
        long ownerId = sessions.require(request,"EMPLOYER").id();
        List<Map<String,Object>> found = db.queryForList("SELECT a.status,a.candidate_id,a.interview_at,a.interview_place,j.title,u.email AS candidate_email FROM applications a JOIN jobs j ON j.id=a.job_id JOIN companies c ON c.id=j.company_id JOIN users u ON u.id=a.candidate_id WHERE a.id=? AND c.owner_id=?",applicationId,ownerId);
        if (found.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy đơn ứng tuyển của công ty.");
        String current = String.valueOf(found.get(0).get("status"));
        String next = input.status();
        Map<String,List<String>> allowed = Map.of("NEW",List.of("VIEWED","REJECTED"),"VIEWED",List.of("INTERVIEW","REJECTED"),"INTERVIEW",List.of("HIRED","REJECTED"));
        if (!allowed.getOrDefault(current,List.of()).contains(next)) throw new ApiException(HttpStatus.BAD_REQUEST,"Chuyển trạng thái không hợp lệ.");
        if (next.equals("INTERVIEW") && (input.interviewAt()==null || input.interviewPlace()==null || input.interviewPlace().isBlank())) throw new ApiException(HttpStatus.BAD_REQUEST,"Cần nhập thời gian và địa điểm/link phỏng vấn.");
        LocalDateTime interviewAt;
        String interviewPlace;
        if (next.equals("INTERVIEW")) {
            interviewAt=input.interviewAt();
            interviewPlace=input.interviewPlace().trim();
            db.update("UPDATE applications SET status=?,interview_at=?,interview_place=? WHERE id=?",next,interviewAt,interviewPlace,applicationId);
        } else {
            if (input.interviewAt()!=null || input.interviewPlace()!=null)
                throw new ApiException(HttpStatus.BAD_REQUEST,"Chỉ cập nhật lịch khi chuyển sang Hẹn phỏng vấn. Thay đổi kết quả tuyển dụng sẽ giữ lịch đã lưu.");
            Timestamp savedTime=(Timestamp)found.get(0).get("interview_at");
            interviewAt=savedTime==null ? null : savedTime.toLocalDateTime();
            interviewPlace=(String)found.get(0).get("interview_place");
            db.update("UPDATE applications SET status=? WHERE id=?",next,applicationId);
        }
        long candidateId = ((Number)found.get(0).get("candidate_id")).longValue();
        String label=Map.of("VIEWED","Đã xem","INTERVIEW","Hẹn phỏng vấn","REJECTED","Từ chối","HIRED","Trúng tuyển").get(next);
        String body = "Hồ sơ ứng tuyển " + found.get(0).get("title") + " đã chuyển sang trạng thái " + label + (next.equals("INTERVIEW") ? ". Lịch: " + interviewAt + " tại " + interviewPlace : "");
        db.update("INSERT INTO notifications(user_id,title,body) VALUES (?,?,?)",candidateId,"Cập nhật ứng tuyển",body);
        events.publishEvent(new EmailService.EmailEvent(String.valueOf(found.get(0).get("candidate_email")),"APPLICATION_STATUS","Cập nhật hồ sơ ứng tuyển",body,
            Map.of("jobTitle",String.valueOf(found.get(0).get("title")),"status",label,"interviewAt",interviewAt==null ? "Không có" : interviewAt.toString(),"interviewPlace",interviewPlace==null ? "Không có" : interviewPlace)));
        return Map.of("message","Đã cập nhật trạng thái ứng tuyển.");
    }

    private void validateJob(JobInput input) {
        if (!List.of("ONSITE","HYBRID","REMOTE").contains(input.workType())) throw new ApiException(HttpStatus.BAD_REQUEST,"Hình thức làm việc không hợp lệ.");
        if (input.salaryMin()!=null && input.salaryMax()!=null && input.salaryMin()>input.salaryMax()) throw new ApiException(HttpStatus.BAD_REQUEST,"Khoảng lương không hợp lệ.");
        if (input.expiresAt()!=null && input.expiresAt().isBefore(time.today())) throw new ApiException(HttpStatus.BAD_REQUEST,"Ngày hết hạn phải từ hôm nay.");
        String content = (input.title()+" "+input.description()+" "+input.requirements()+" "+input.benefits()).toLowerCase(Locale.ROOT);
        for (String term : db.queryForList("SELECT term FROM blacklist",String.class)) {
            if (content.contains(term.toLowerCase(Locale.ROOT))) throw new ApiException(HttpStatus.BAD_REQUEST,"Tin chứa từ khóa không được phép: " + term);
        }
    }
}
