package vn.jobportal;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ResumeAccessService {
    private final JdbcTemplate db;
    private final SessionService sessions;
    public ResumeAccessService(JdbcTemplate db,SessionService sessions) {this.db=db;this.sessions=sessions;}

    public Map<String,Object> get(HttpServletRequest request,long id) {
        SessionService.User user=sessions.require(request);
        List<Map<String,Object>> found=db.queryForList("SELECT r.*,u.full_name,u.email FROM resumes r JOIN users u ON u.id=r.user_id WHERE r.id=?",id);
        if (found.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy hồ sơ.");
        long owner=((Number)found.get(0).get("user_id")).longValue();
        if (owner!=user.id() && (!user.role().equals("EMPLOYER") || db.queryForList("SELECT a.id FROM applications a JOIN jobs j ON j.id=a.job_id JOIN companies c ON c.id=j.company_id WHERE a.resume_id=? AND c.owner_id=?",id,user.id()).isEmpty())) {
            throw new ApiException(HttpStatus.FORBIDDEN,"Bạn không có quyền xem hồ sơ này.");
        }
        return found.get(0);
    }
}
