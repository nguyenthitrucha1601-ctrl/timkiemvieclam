package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api/admin")
public class LegacyAdminController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    private final AdminActivityService activity;
    public LegacyAdminController(JdbcTemplate db,LegacyData data,SessionService sessions,AdminActivityService activity) { this.db=db; this.data=data; this.sessions=sessions; this.activity=activity; }
    public record StatusInput(@NotBlank String value) {}
    public record CatalogInput(@NotBlank @Size(max=90) String name,@Size(max=90) String district) {}
    public record AdminJobCreateInput(
        @Positive long companyId,
        @NotBlank @Size(max=190) String title,
        @Size(max=3000) String description,
        @Size(max=2500) String requirements,
        @Size(max=2000) String benefits,
        @Positive long categoryId,
        @Positive long locationId,
        @Size(max=190) String address,
        @NotBlank String workType,
        @Size(max=25) String level,
        @Min(1) int headcount,
        @PositiveOrZero @Max(999999999999L) Long salaryMin,
        @PositiveOrZero @Max(999999999999L) Long salaryMax,
        @NotNull LocalDate expiresAt,
        List<@Positive Long> skillIds
    ) {}
    public record AdminJobEditInput(
        @NotBlank @Size(max=190) String title,
        @Size(max=3000) String description,
        @Size(max=2500) String requirements,
        @Size(max=2000) String benefits,
        @Positive long categoryId,
        @Positive long locationId,
        @Size(max=190) String address,
        @NotBlank String workType,
        @Size(max=25) String level,
        @Min(1) int headcount,
        @PositiveOrZero @Max(999999999999L) Long salaryMin,
        @PositiveOrZero @Max(999999999999L) Long salaryMax,
        @NotNull LocalDate expiresAt,
        String status,
        List<@Positive Long> skillIds
    ) {}
    public record BulkJobIdsInput(List<Long> ids) {}
    private record Catalog(String table,String id,String name) {}
    private static final Map<String,Catalog> CATALOGS=Map.of("categories",new Catalog("DanhMucNghe","MaDanhMuc","TenDanhMuc"),
        "locations",new Catalog("DiaDiem","MaDiaDiem","TinhThanhPho"),"skills",new Catalog("KyNang","MaKyNang","TenKyNang"));

    @GetMapping("/overview")
    public Object overview(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return Map.of("users",count("NguoiDung"),"jobs",count("TinTuyenDung"),"applications",count("UngTuyen"),"companies",count("CongTy"));
    }
    @GetMapping("/companies")
    public Object companies(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return data.rows("SELECT c.MaCongTy AS id,c.TenCongTy AS name,c.DiaChi AS location,COALESCE(MAX(u.Email),N'Chưa gán tài khoản') AS owner_email,N'APPROVED' AS verification,CAST(NULL AS NVARCHAR(1)) AS license_path FROM CongTy c LEFT JOIN NhaTuyenDung n ON n.MaCongTy=c.MaCongTy LEFT JOIN NguoiDung u ON u.MaNguoiDung=n.MaNTD GROUP BY c.MaCongTy,c.TenCongTy,c.DiaChi ORDER BY c.MaCongTy DESC");
    }
    @GetMapping("/activity")
    public Object activity(HttpServletRequest request,@RequestParam(defaultValue="week") String period) {
        sessions.require(request,"ADMIN");
        return activity.trend(period,true);
    }
    @GetMapping("/users")
    public Object users(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        var rows=data.rows("SELECT MaNguoiDung AS id,Email AS email,HoTen AS full_name,VaiTro AS role,CASE TrangThai WHEN N'HoatDong' THEN 'ACTIVE' ELSE 'LOCKED' END AS status,NgayTao AS created_at FROM NguoiDung ORDER BY MaNguoiDung DESC");
        rows.forEach(row->row.put("role",SessionService.legacyRole(String.valueOf(row.get("role")))));
        return rows;
    }
    @PatchMapping("/users/{id}/status")
    public Object userStatus(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody StatusInput input) {
        sessions.require(request,"ADMIN");
        if (!"ACTIVE".equals(input.value()) && !"LOCKED".equals(input.value())) LegacyData.bad("Trạng thái không hợp lệ.");
        LegacyData.changed(db.update("UPDATE NguoiDung SET TrangThai=? WHERE MaNguoiDung=? AND VaiTro<>N'Admin'","ACTIVE".equals(input.value()) ? "HoatDong" : "Khoa",id));
        if ("LOCKED".equals(input.value())) sessions.revokeAll(id);
        return Map.of("message","Đã cập nhật tài khoản.");
    }
    @GetMapping("/jobs")
    public Object jobs(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return data.rows(LegacyData.JOB_SELECT+LegacyData.JOB_FROM+" ORDER BY j.MaTin DESC");
    }
    @PatchMapping("/jobs/{id}/close")
    public Object close(HttpServletRequest request,@PathVariable long id) {
        sessions.require(request,"ADMIN");
        LegacyData.changed(db.update("UPDATE TinTuyenDung SET TrangThai=N'Da dong' WHERE MaTin=?",id));
        return Map.of("message","Đã đóng tin tuyển dụng.");
    }
    @PatchMapping("/jobs/{id}/reopen")
    public Object reopen(HttpServletRequest request,@PathVariable long id) {
        sessions.require(request,"ADMIN");
        var job=data.one("SELECT NgayHetHan AS deadline FROM TinTuyenDung WHERE MaTin=?",id);
        Object deadlineObj=job.get("deadline");
        LocalDate deadline=null;
        if (deadlineObj instanceof java.sql.Date d) deadline=d.toLocalDate();
        else if (deadlineObj instanceof LocalDateTime dt) deadline=dt.toLocalDate();
        else if (deadlineObj instanceof LocalDate ld) deadline=ld;
        if (deadline!=null && deadline.isBefore(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")))) {
            throw new ApiException(HttpStatus.BAD_REQUEST,"Không thể mở lại tin đã hết hạn. Hãy chỉnh sửa gia hạn ngày hết hạn trước khi mở lại.");
        }
        LegacyData.changed(db.update("UPDATE TinTuyenDung SET TrangThai=N'Dang tuyen' WHERE MaTin=?",id));
        return Map.of("message","Đã mở lại tin tuyển dụng thành công.");
    }
    @PostMapping("/jobs")
    @Transactional
    public Object createJob(HttpServletRequest request,@Valid @RequestBody AdminJobCreateInput input) {
        sessions.require(request,"ADMIN");
        validateJob(input.workType(),input.salaryMin(),input.salaryMax(),input.expiresAt(),input.categoryId(),input.locationId(),input.skillIds());
        var employerRows=db.queryForList("SELECT TOP 1 MaNTD FROM NhaTuyenDung WHERE MaCongTy=?",input.companyId());
        long employerId;
        if (!employerRows.isEmpty()) {
            employerId=((Number)employerRows.get(0).get("MaNTD")).longValue();
        } else {
            var anyEmp=db.queryForList("SELECT TOP 1 MaNguoiDung FROM NguoiDung WHERE VaiTro=N'NhaTuyenDung'");
            if (anyEmp.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST,"Hệ thống chưa có tài khoản nhà tuyển dụng.");
            employerId=((Number)anyEmp.get(0).get("MaNguoiDung")).longValue();
        }
        long id=data.insert("INSERT INTO TinTuyenDung(MaNTD,MaDanhMuc,MaDiaDiem,DiaChiChiTiet,TieuDe,MoTaCongViec,YeuCau,QuyenLoi,LoaiHinh,CapBac,SoLuongTuyen,MucLuongMin,MucLuongMax,NgayHetHan,TrangThai) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,N'Dang tuyen')",
            employerId,input.categoryId(),input.locationId(),input.address()==null?null:input.address().strip(),input.title().strip(),input.description(),input.requirements(),input.benefits(),input.workType(),input.level(),input.headcount(),input.salaryMin(),input.salaryMax(),input.expiresAt().atTime(LocalTime.of(23,59,59)));
        skills(id,input.skillIds());
        return Map.of("id",id,"message","Đã tạo tin tuyển dụng thành công.");
    }
    @PutMapping("/jobs/{id}")
    @Transactional
    public Object updateJob(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody AdminJobEditInput input) {
        sessions.require(request,"ADMIN");
        validateJob(input.workType(),input.salaryMin(),input.salaryMax(),input.expiresAt(),input.categoryId(),input.locationId(),input.skillIds());
        String dbStatus=null;
        if (input.status()!=null) {
            if ("OPEN".equals(input.status())) dbStatus="Dang tuyen";
            else if ("CLOSED".equals(input.status())) dbStatus="Da dong";
            else if ("EXPIRED".equals(input.status())) dbStatus="Het han";
        }
        String sql = dbStatus!=null
            ? "UPDATE TinTuyenDung SET MaDanhMuc=?,MaDiaDiem=?,DiaChiChiTiet=?,TieuDe=?,MoTaCongViec=?,YeuCau=?,QuyenLoi=?,LoaiHinh=?,CapBac=?,SoLuongTuyen=?,MucLuongMin=?,MucLuongMax=?,NgayHetHan=?,TrangThai=? WHERE MaTin=?"
            : "UPDATE TinTuyenDung SET MaDanhMuc=?,MaDiaDiem=?,DiaChiChiTiet=?,TieuDe=?,MoTaCongViec=?,YeuCau=?,QuyenLoi=?,LoaiHinh=?,CapBac=?,SoLuongTuyen=?,MucLuongMin=?,MucLuongMax=?,NgayHetHan=? WHERE MaTin=?";
        int updated = dbStatus!=null
            ? db.update(sql,input.categoryId(),input.locationId(),input.address()==null?null:input.address().strip(),input.title().strip(),input.description(),input.requirements(),input.benefits(),input.workType(),input.level(),input.headcount(),input.salaryMin(),input.salaryMax(),input.expiresAt().atTime(LocalTime.of(23,59,59)),dbStatus,id)
            : db.update(sql,input.categoryId(),input.locationId(),input.address()==null?null:input.address().strip(),input.title().strip(),input.description(),input.requirements(),input.benefits(),input.workType(),input.level(),input.headcount(),input.salaryMin(),input.salaryMax(),input.expiresAt().atTime(LocalTime.of(23,59,59)),id);
        LegacyData.changed(updated);
        skills(id,input.skillIds());
        return Map.of("message","Đã cập nhật tin tuyển dụng thành công.");
    }
    @PostMapping("/jobs/bulk-close")
    @Transactional
    public Object bulkClose(HttpServletRequest request,@RequestBody BulkJobIdsInput input) {
        sessions.require(request,"ADMIN");
        if (input.ids()==null || input.ids().isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST,"Chưa chọn tin tuyển dụng nào.");
        int updated=0;
        for (Long id : input.ids()) {
            updated += db.update("UPDATE TinTuyenDung SET TrangThai=N'Da dong' WHERE MaTin=?",id);
        }
        LegacyData.changed(updated);
        return Map.of("message","Đã đóng "+updated+" tin tuyển dụng thành công.");
    }
    @PostMapping("/jobs/bulk-delete")
    @Transactional
    public Object bulkDelete(HttpServletRequest request,@RequestBody BulkJobIdsInput input) {
        sessions.require(request,"ADMIN");
        if (input.ids()==null || input.ids().isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST,"Chưa chọn tin tuyển dụng nào.");
        int deleted=0;
        int skipped=0;
        for (Long id : input.ids()) {
            try {
                int count=db.update("DELETE FROM TinTuyenDung WHERE MaTin=? AND NOT EXISTS (SELECT 1 FROM UngTuyen WHERE MaTin=?)",id,id);
                if (count>0) deleted++;
                else skipped++;
            } catch (Exception ex) {
                skipped++;
            }
        }
        LegacyData.changed(deleted);
        if (skipped>0) {
            return Map.of("message","Đã xóa "+deleted+" tin. Bỏ qua "+skipped+" tin do đã có hồ sơ ứng tuyển.");
        }
        return Map.of("message","Đã xóa thành công "+deleted+" tin tuyển dụng.");
    }
    @DeleteMapping("/jobs/{id}")
    public Object deleteJob(HttpServletRequest request,@PathVariable long id) {
        sessions.require(request,"ADMIN");
        try {
            int deleted=db.update("DELETE FROM TinTuyenDung WHERE MaTin=? AND NOT EXISTS (SELECT 1 FROM UngTuyen WHERE MaTin=?)",id,id);
            if (deleted==0 && db.queryForObject("SELECT COUNT(*) FROM TinTuyenDung WHERE MaTin=?",Integer.class,id)>0)
                throw new ApiException(HttpStatus.CONFLICT,"Tin đã có hồ sơ ứng tuyển. Hãy đóng tin để giữ lịch sử.");
            LegacyData.changed(deleted);
        }
        catch (DataIntegrityViolationException ex) { throw new ApiException(HttpStatus.CONFLICT,"Tin có hồ sơ ứng tuyển hoặc dữ liệu liên quan. Hãy đóng tin để giữ lịch sử."); }
        return Map.of("message","Đã xóa tin.");
    }
    private void validateJob(String workType,Long salaryMin,Long salaryMax,LocalDate expiresAt,long categoryId,long locationId,List<Long> skillIds) {
        if (!List.of("Toan thoi gian","Ban thoi gian","Thuc tap","Tu xa").contains(workType)) LegacyData.bad("Hình thức làm việc không hợp lệ.");
        if (salaryMin!=null && salaryMax!=null && salaryMin>salaryMax) LegacyData.bad("Mức lương tối thiểu không được lớn hơn tối đa.");
        if (expiresAt.isBefore(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")))) LegacyData.bad("Hạn nộp hồ sơ phải từ hôm nay trở đi.");
        data.one("SELECT MaDanhMuc FROM DanhMucNghe WHERE MaDanhMuc=?",categoryId);
        data.one("SELECT MaDiaDiem FROM DiaDiem WHERE MaDiaDiem=?",locationId);
        if (skillIds!=null) for (long skill:skillIds) data.one("SELECT MaKyNang FROM KyNang WHERE MaKyNang=?",skill);
    }
    private void skills(long job,List<Long> skills) {
        db.update("DELETE FROM Tin_KyNang WHERE MaTin=?",job);
        if (skills!=null) for (long skill:new LinkedHashSet<>(skills)) db.update("INSERT INTO Tin_KyNang(MaTin,MaKyNang) VALUES (?,?)",job,skill);
    }
    @GetMapping("/catalogs/{type}")
    public Object catalogs(HttpServletRequest request,@PathVariable String type) {
        sessions.require(request,"ADMIN"); Catalog c=catalog(type);
        if (type.equals("skills")) return data.rows("SELECT k.MaKyNang AS id,k.TenKyNang AS name,(SELECT COUNT(*) FROM Tin_KyNang tk WHERE tk.MaKyNang=k.MaKyNang) AS job_count FROM KyNang k ORDER BY k.TenKyNang");
        return data.rows("SELECT "+c.id()+" AS id,"+c.name()+" AS name"+(type.equals("locations") ? ",QuanHuyen AS district" : "")+" FROM "+c.table()+" ORDER BY "+c.id());
    }
    @GetMapping("/skills/{id}/jobs")
    public Object skillJobs(HttpServletRequest request,@PathVariable long id) {
        sessions.require(request,"ADMIN");
        if (db.queryForObject("SELECT COUNT(*) FROM KyNang WHERE MaKyNang=?",Integer.class,id)==0)
            throw new ApiException(HttpStatus.NOT_FOUND,"Kỹ năng không tồn tại.");
        return data.rows(LegacyData.JOB_SELECT+LegacyData.JOB_FROM+" JOIN Tin_KyNang tk ON tk.MaTin=j.MaTin WHERE tk.MaKyNang=? ORDER BY j.NgayDang DESC",id);
    }
    @PostMapping("/catalogs/{type}")
    public Object create(HttpServletRequest request,@PathVariable String type,@Valid @RequestBody CatalogInput input) {
        sessions.require(request,"ADMIN"); Catalog c=catalog(type);
        long id=type.equals("locations") ? data.insert("INSERT INTO DiaDiem(TinhThanhPho,QuanHuyen) VALUES (?,?)",input.name().strip(),input.district())
            : data.insert("INSERT INTO "+c.table()+"("+c.name()+") VALUES (?)",input.name().strip());
        return Map.of("id",id,"message","Đã thêm danh mục.");
    }
    @PutMapping("/catalogs/{type}/{id}")
    public Object update(HttpServletRequest request,@PathVariable String type,@PathVariable long id,@Valid @RequestBody CatalogInput input) {
        sessions.require(request,"ADMIN"); Catalog c=catalog(type);
        int count=type.equals("locations") ? db.update("UPDATE DiaDiem SET TinhThanhPho=?,QuanHuyen=? WHERE MaDiaDiem=?",input.name().strip(),input.district(),id)
            : db.update("UPDATE "+c.table()+" SET "+c.name()+"=? WHERE "+c.id()+"=?",input.name().strip(),id);
        LegacyData.changed(count); return Map.of("message","Đã cập nhật danh mục.");
    }
    @DeleteMapping("/catalogs/{type}/{id}")
    public Object delete(HttpServletRequest request,@PathVariable String type,@PathVariable long id) {
        sessions.require(request,"ADMIN"); Catalog c=catalog(type);
        try { LegacyData.changed(db.update("DELETE FROM "+c.table()+" WHERE "+c.id()+"=?",id)); }
        catch (DataIntegrityViolationException ex) { throw new ApiException(HttpStatus.CONFLICT,"Danh mục đang được sử dụng, không thể xóa."); }
        return Map.of("message","Đã xóa danh mục.");
    }
    private Catalog catalog(String type) {
        Catalog c=CATALOGS.get(type);
        if (c==null) throw new ApiException(HttpStatus.NOT_FOUND,"Danh mục không tồn tại.");
        return c;
    }
    private long count(String table) { return db.queryForObject("SELECT COUNT(*) FROM "+table,Long.class); }
}
