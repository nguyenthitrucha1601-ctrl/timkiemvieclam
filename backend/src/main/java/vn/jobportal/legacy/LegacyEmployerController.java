package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.net.URI;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api/employer")
public class LegacyEmployerController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    public LegacyEmployerController(JdbcTemplate db,LegacyData data,SessionService sessions) { this.db=db; this.data=data; this.sessions=sessions; }
    public record CompanyInput(@NotBlank @Size(max=140) String name,@Size(max=3000) String description,@Size(max=190) String location,
        @Size(max=190) String website,@Size(max=45) String size,@Size(max=90) String industry) {}
    public record JobInput(@NotBlank @Size(max=190) String title,@Size(max=3000) String description,@Size(max=2500) String requirements,
        @Size(max=2000) String benefits,@Positive long categoryId,@Positive long locationId,@Size(max=190) String address,@NotBlank String workType,
        @Size(max=25) String level,@Min(1) int headcount,@PositiveOrZero @Max(999999999999L) Long salaryMin,
        @PositiveOrZero @Max(999999999999L) Long salaryMax,@NotNull LocalDate expiresAt,List<@Positive Long> skillIds) {}
    public record StatusInput(@NotBlank String status) {}
    public record ApplicationInput(@NotBlank String status,@Size(max=450) String note) {}

    @GetMapping("/company")
    public Object company(HttpServletRequest request) {
        return data.one(LegacyData.COMPANY_SELECT+" WHERE MaCongTy=?",data.companyId(sessions.require(request,"EMPLOYER").id()));
    }
    @PutMapping("/company")
    public Object company(HttpServletRequest request,@Valid @RequestBody CompanyInput input) {
        long id=data.companyId(sessions.require(request,"EMPLOYER").id());
        if (input.website()!=null && !input.website().isBlank()) {
            try {
                URI uri=URI.create(input.website());
                if ((!"https".equalsIgnoreCase(uri.getScheme()) && !"http".equalsIgnoreCase(uri.getScheme())) || uri.getHost()==null) throw new IllegalArgumentException();
            } catch (IllegalArgumentException ex) { LegacyData.bad("Website phải là URL HTTP hoặc HTTPS hợp lệ."); }
        }
        LegacyData.changed(db.update("UPDATE CongTy SET TenCongTy=?,MoTa=?,DiaChi=?,Website=?,QuyMo=?,NganhNghe=? WHERE MaCongTy=?",input.name().strip(),input.description(),input.location(),input.website(),input.size(),input.industry(),id));
        return Map.of("message","Đã cập nhật công ty.");
    }
    @GetMapping("/catalogs")
    public Object catalogs(HttpServletRequest request) {
        sessions.require(request,"EMPLOYER");
        return Map.of("categories",data.rows("SELECT MaDanhMuc AS id,TenDanhMuc AS name FROM DanhMucNghe ORDER BY TenDanhMuc"),
            "locations",data.rows("SELECT MaDiaDiem AS id,TinhThanhPho AS name,QuanHuyen AS district FROM DiaDiem ORDER BY TinhThanhPho,QuanHuyen"),
            "skills",data.rows("SELECT MaKyNang AS id,TenKyNang AS name FROM KyNang ORDER BY TenKyNang"));
    }
    @GetMapping("/jobs")
    public Object jobs(HttpServletRequest request) {
        long owner=sessions.require(request,"EMPLOYER").id();
        var jobs=data.rows(LegacyData.JOB_SELECT+",(SELECT COUNT(*) FROM UngTuyen a WHERE a.MaTin=j.MaTin) AS application_count"+LegacyData.JOB_FROM+" WHERE j.MaNTD=? ORDER BY j.MaTin DESC",owner);
        for (var job:jobs) job.put("skill_ids",db.queryForList("SELECT MaKyNang FROM Tin_KyNang WHERE MaTin=?",Long.class,job.get("id")));
        return jobs;
    }
    @PostMapping("/jobs") @Transactional
    public Object create(HttpServletRequest request,@Valid @RequestBody JobInput input) {
        long owner=sessions.require(request,"EMPLOYER").id(); validate(input);
        long id=data.insert("INSERT INTO TinTuyenDung(MaNTD,MaDanhMuc,MaDiaDiem,DiaChiChiTiet,TieuDe,MoTaCongViec,YeuCau,QuyenLoi,LoaiHinh,CapBac,SoLuongTuyen,MucLuongMin,MucLuongMax,NgayHetHan) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            owner,input.categoryId(),input.locationId(),input.address()==null ? null : input.address().strip(),input.title().strip(),input.description(),input.requirements(),input.benefits(),input.workType(),input.level(),input.headcount(),input.salaryMin(),input.salaryMax(),input.expiresAt().atTime(LocalTime.of(23,59,59)));
        skills(id,input.skillIds());
        return Map.of("id",id,"message","Đã đăng tin tuyển dụng.");
    }
    @PutMapping("/jobs/{id}") @Transactional
    public Object update(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody JobInput input) {
        long owner=sessions.require(request,"EMPLOYER").id(); validate(input);
        LegacyData.changed(db.update("UPDATE TinTuyenDung SET MaDanhMuc=?,MaDiaDiem=?,DiaChiChiTiet=?,TieuDe=?,MoTaCongViec=?,YeuCau=?,QuyenLoi=?,LoaiHinh=?,CapBac=?,SoLuongTuyen=?,MucLuongMin=?,MucLuongMax=?,NgayHetHan=? WHERE MaTin=? AND MaNTD=?",
            input.categoryId(),input.locationId(),input.address()==null ? null : input.address().strip(),input.title().strip(),input.description(),input.requirements(),input.benefits(),input.workType(),input.level(),input.headcount(),input.salaryMin(),input.salaryMax(),input.expiresAt().atTime(LocalTime.of(23,59,59)),id,owner));
        skills(id,input.skillIds());
        return Map.of("message","Đã cập nhật tin.");
    }
    @PatchMapping("/jobs/{id}/status")
    public Object status(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody StatusInput input) {
        long owner=sessions.require(request,"EMPLOYER").id();
        if (!List.of("OPEN","CLOSED").contains(input.status())) LegacyData.bad("Trạng thái không hợp lệ.");
        if ("OPEN".equals(input.status())) {
            var job=data.one("SELECT NgayHetHan AS deadline FROM TinTuyenDung WHERE MaTin=? AND MaNTD=?",id,owner);
            if (((LocalDateTime)job.get("deadline")).toLocalDate().isBefore(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")))) LegacyData.bad("Cần cập nhật hạn tuyển dụng trước khi mở lại tin.");
        }
        LegacyData.changed(db.update("UPDATE TinTuyenDung SET TrangThai=? WHERE MaTin=? AND MaNTD=?","OPEN".equals(input.status()) ? "Dang tuyen" : "Da dong",id,owner));
        return Map.of("message","Đã cập nhật trạng thái tin.");
    }
    @GetMapping("/applications")
    public Object applications(HttpServletRequest request) {
        return data.rows(LegacyData.APPLICATION_SELECT+LegacyData.APPLICATION_FROM+" WHERE j.MaNTD=? ORDER BY a.MaUngTuyen DESC",sessions.require(request,"EMPLOYER").id());
    }
    @PatchMapping("/applications/{id}") @Transactional
    public Object application(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody ApplicationInput input) {
        long owner=sessions.require(request,"EMPLOYER").id();
        var row=data.one("SELECT a.TrangThai,r.MaUngVien,j.TieuDe"+LegacyData.APPLICATION_FROM+" WHERE a.MaUngTuyen=? AND j.MaNTD=?",id,owner);
        Map<String,List<String>> allowed=Map.of("Cho duyet",List.of("VIEWED"),"Da xem",List.of("INTERVIEW","REJECTED"),"Phong van",List.of("HIRED","REJECTED"));
        Map<String,String> statuses=Map.of("VIEWED","Da xem","INTERVIEW","Phong van","REJECTED","Tu choi","HIRED","Trung tuyen");
        String next=statuses.get(input.status());
        boolean same=Objects.equals(next,row.get("TrangThai"));
        if (next==null || (!same && !allowed.getOrDefault(String.valueOf(row.get("TrangThai")),List.of()).contains(input.status()))) LegacyData.bad("Chuyển trạng thái không hợp lệ.");
        int changed=db.update("UPDATE UngTuyen SET TrangThai=?,GhiChu=COALESCE(?,GhiChu) WHERE MaUngTuyen=? AND TrangThai=?",next,input.note(),id,row.get("TrangThai"));
        if (changed==0) throw new ApiException(org.springframework.http.HttpStatus.CONFLICT,"Đơn vừa được cập nhật. Vui lòng tải lại.");
        if (!same) data.notify(((Number)row.get("MaUngVien")).longValue(),"UngTuyen","Hồ sơ ứng tuyển vị trí "+row.get("TieuDe")+" đã cập nhật trạng thái: "+next);
        return Map.of("message","Đã cập nhật hồ sơ ứng tuyển.");
    }
    private void validate(JobInput input) {
        if (!List.of("Toan thoi gian","Ban thoi gian","Thuc tap","Tu xa").contains(input.workType())) LegacyData.bad("Hình thức làm việc không hợp lệ.");
        if (input.salaryMin()!=null && input.salaryMax()!=null && input.salaryMin()>input.salaryMax()) LegacyData.bad("Khoảng lương không hợp lệ.");
        if (input.expiresAt().isBefore(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")))) LegacyData.bad("Hạn tuyển dụng phải từ hôm nay.");
        data.one("SELECT MaDanhMuc FROM DanhMucNghe WHERE MaDanhMuc=?",input.categoryId());
        data.one("SELECT MaDiaDiem FROM DiaDiem WHERE MaDiaDiem=?",input.locationId());
        if (input.skillIds()!=null) for (long skill:input.skillIds()) data.one("SELECT MaKyNang FROM KyNang WHERE MaKyNang=?",skill);
    }
    private void skills(long job,List<Long> skills) {
        db.update("DELETE FROM Tin_KyNang WHERE MaTin=?",job);
        if (skills!=null) for (long skill:new LinkedHashSet<>(skills)) db.update("INSERT INTO Tin_KyNang(MaTin,MaKyNang) VALUES (?,?)",job,skill);
    }
}
