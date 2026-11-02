package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api/candidate")
public class LegacyCandidateController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    public LegacyCandidateController(JdbcTemplate db,LegacyData data,SessionService sessions) { this.db=db; this.data=data; this.sessions=sessions; }
    public record ResumeInput(@NotBlank @Size(max=140) String title,@NotBlank String visibility) {
        public ResumeInput { title=title==null ? null : title.strip(); }
    }
    public record ApplyInput(@Positive long jobId,@Positive long resumeId,@Size(max=450) String message) {}

    @GetMapping("/resumes")
    public Object resumes(HttpServletRequest request) {
        return data.rows("SELECT MaHoSo AS id,TenHoSo AS title,FileDinhKem AS file_path,TrangThai AS visibility,NgayTao AS created_at FROM HoSo WHERE MaUngVien=? ORDER BY MaHoSo DESC",sessions.require(request,"CANDIDATE").id());
    }
    @PostMapping("/resumes")
    public Object create(HttpServletRequest request,@Valid @RequestBody ResumeInput input) {
        long user=sessions.require(request,"CANDIDATE").id(); validate(input);
        long id=data.insert("INSERT INTO HoSo(MaUngVien,TenHoSo,TrangThai) VALUES (?,?,?)",user,input.title(),input.visibility());
        return Map.of("id",id,"message","Đã tạo hồ sơ. Bạn có thể tải CV đính kèm.");
    }
    @PutMapping("/resumes/{id}")
    public Object update(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody ResumeInput input) {
        long user=sessions.require(request,"CANDIDATE").id(); validate(input);
        LegacyData.changed(db.update("UPDATE HoSo SET TenHoSo=?,TrangThai=? WHERE MaHoSo=? AND MaUngVien=?",input.title(),input.visibility(),id,user));
        return Map.of("message","Đã cập nhật hồ sơ.");
    }
    @DeleteMapping("/resumes/{id}") @Transactional
    public Object delete(HttpServletRequest request,@PathVariable long id) {
        long user=sessions.require(request,"CANDIDATE").id();
        data.one("SELECT MaHoSo FROM HoSo WHERE MaHoSo=? AND MaUngVien=?",id,user);
        if (db.queryForObject("SELECT COUNT(*) FROM UngTuyen WHERE MaHoSo=?",Integer.class,id)>0) throw new ApiException(HttpStatus.CONFLICT,"Hồ sơ đã dùng ứng tuyển, không thể xóa.");
        LegacyData.changed(db.update("DELETE FROM HoSo WHERE MaHoSo=? AND MaUngVien=?",id,user));
        return Map.of("message","Đã xóa hồ sơ.");
    }
    @PostMapping("/applications") @Transactional
    public Object apply(HttpServletRequest request,@Valid @RequestBody ApplyInput input) {
        long user=sessions.require(request,"CANDIDATE").id();
        data.one("SELECT MaHoSo FROM HoSo WHERE MaHoSo=? AND MaUngVien=?",input.resumeId(),user);
        var job=data.one(LegacyData.JOB_SELECT+LegacyData.JOB_FROM+" WHERE j.MaTin=? AND "+LegacyData.ELIGIBLE,input.jobId());
        data.insert("INSERT INTO UngTuyen(MaHoSo,MaTin,GhiChu) VALUES (?,?,?)",input.resumeId(),input.jobId(),input.message());
        data.notify(((Number)job.get("employer_id")).longValue(),"UngTuyen","Có ứng viên mới ứng tuyển vào tin tuyển dụng: "+job.get("title"));
        return Map.of("message","Ứng tuyển thành công.");
    }
    @GetMapping("/applications")
    public Object applications(HttpServletRequest request) {
        return data.rows(LegacyData.APPLICATION_SELECT+LegacyData.APPLICATION_DETAILS+LegacyData.APPLICATION_FROM+" WHERE r.MaUngVien=? ORDER BY a.MaUngTuyen DESC",sessions.require(request,"CANDIDATE").id());
    }
    @GetMapping("/bookmarks")
    public Object bookmarks(HttpServletRequest request,@RequestParam(defaultValue="false") boolean includeUnavailable) {
        return data.rows(LegacyData.JOB_SELECT+",y.NgayThem AS saved_at,"+LegacyData.AVAILABILITY+" AS availability"+LegacyData.JOB_FROM+" JOIN YeuThich y ON y.MaTin=j.MaTin WHERE y.MaUngVien=?"+(includeUnavailable ? "" : " AND "+LegacyData.ELIGIBLE)+" ORDER BY y.NgayThem DESC,y.MaTin DESC",sessions.require(request,"CANDIDATE").id());
    }
    @PostMapping("/bookmarks/{id}")
    public Object bookmark(HttpServletRequest request,@PathVariable long id) {
        long user=sessions.require(request,"CANDIDATE").id();
        data.one(LegacyData.JOB_SELECT+LegacyData.JOB_FROM+" WHERE j.MaTin=? AND "+LegacyData.ELIGIBLE,id);
        if (db.queryForObject("SELECT COUNT(*) FROM YeuThich WHERE MaUngVien=? AND MaTin=?",Integer.class,user,id)==0) {
            try { db.update("INSERT INTO YeuThich(MaUngVien,MaTin) VALUES (?,?)",user,id); }
            catch (org.springframework.dao.DuplicateKeyException alreadySaved) { /* Another request saved the same pair. */ }
        }
        return Map.of("message","Đã lưu việc làm.");
    }
    @DeleteMapping("/bookmarks/{id}")
    public Object unbookmark(HttpServletRequest request,@PathVariable long id) {
        db.update("DELETE FROM YeuThich WHERE MaUngVien=? AND MaTin=?",sessions.require(request,"CANDIDATE").id(),id);
        return Map.of("message","Đã bỏ lưu việc làm.");
    }
    private void validate(ResumeInput input) {
        if (!"Cong khai".equals(input.visibility()) && !"An".equals(input.visibility())) LegacyData.bad("Trạng thái hồ sơ không hợp lệ.");
    }
}
