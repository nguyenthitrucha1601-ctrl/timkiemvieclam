package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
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
    private record Catalog(String table,String id,String name) {}
    private static final Map<String,Catalog> CATALOGS=Map.of("categories",new Catalog("DanhMucNghe","MaDanhMuc","TenDanhMuc"),
        "locations",new Catalog("DiaDiem","MaDiaDiem","TinhThanhPho"),"skills",new Catalog("KyNang","MaKyNang","TenKyNang"));

    @GetMapping("/overview")
    public Object overview(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return Map.of("users",count("NguoiDung"),"jobs",count("TinTuyenDung"),"applications",count("UngTuyen"),"companies",count("CongTy"));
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
