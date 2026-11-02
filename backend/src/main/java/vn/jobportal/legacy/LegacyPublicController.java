package vn.jobportal.legacy;

import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api")
public class LegacyPublicController {
    private static final String SAMPLE_NAMES="N'Công ty TNHH Giải pháp Số An Hòa',N'Công ty TNHH Giáo dục Khai Minh',N'Công ty TNHH Thương mại Sông Việt'";
    private static final String PUBLIC_JOB="c.TenCongTy NOT IN ("+SAMPLE_NAMES+")";
    private final JdbcTemplate db;
    private final LegacyData data;
    public LegacyPublicController(JdbcTemplate db,LegacyData data) { this.db=db; this.data=data; }

    @GetMapping("/capabilities")
    public Object capabilities() { return Map.of("schema","legacy13","tableCount",13,"onlineCv",false,"billing",true,"content",false,"verification",false,"reports",false); }

    @GetMapping("/jobs")
    public Object jobs(@RequestParam(defaultValue="") String keyword,@RequestParam(defaultValue="") String location,
        @RequestParam(defaultValue="") String district,@RequestParam(defaultValue="") String category,
        @RequestParam(defaultValue="") String workType,@RequestParam(defaultValue="") String level,
        @RequestParam(defaultValue="") String skill,@RequestParam(defaultValue="0") @Min(0) @Max(999999999999L) long minSalary,
        @RequestParam(defaultValue="1") @Min(1) @Max(1000000) int page) {
        List<Object> values=new ArrayList<>();
        StringBuilder where=new StringBuilder(" WHERE "+LegacyData.ELIGIBLE+" AND "+PUBLIC_JOB);
        if (!keyword.isBlank()) {
            where.append(" AND (j.TieuDe LIKE ? OR c.TenCongTy LIKE ? OR j.MoTaCongViec LIKE ?)");
            for (int i=0;i<3;i++) values.add("%"+keyword.strip()+"%");
        }
        filter(where,values,"l.TinhThanhPho",location);
        filter(where,values,"l.QuanHuyen",district);
        filter(where,values,"d.TenDanhMuc",category);
        filter(where,values,"j.LoaiHinh",workType);
        filter(where,values,"j.CapBac",level);
        if (!skill.isBlank()) {
            where.append(" AND EXISTS (SELECT 1 FROM Tin_KyNang jk JOIN KyNang k ON k.MaKyNang=jk.MaKyNang WHERE jk.MaTin=j.MaTin AND k.TenKyNang=?)");
            values.add(skill);
        }
        if (minSalary>0) { where.append(" AND COALESCE(j.MucLuongMax,j.MucLuongMin)>=?"); values.add(minSalary); }
        long total=db.queryForObject("SELECT COUNT(*)"+LegacyData.JOB_FROM+where,Long.class,values.toArray());
        values.add((page-1)*12);
        var rows=data.rows(LegacyData.JOB_SELECT+LegacyData.JOB_FROM+where+" ORDER BY "+LegacyData.VIP_SQL+" DESC,j.NgayDang DESC,j.MaTin DESC OFFSET ? ROWS FETCH NEXT 12 ROWS ONLY",values.toArray());
        rows.forEach(row -> row.put("skills", db.queryForList(
            "SELECT k.TenKyNang FROM KyNang k JOIN Tin_KyNang jk ON jk.MaKyNang=k.MaKyNang WHERE jk.MaTin=? ORDER BY k.TenKyNang",
            String.class, row.get("id"))));
        return Map.of("items",rows,"total",total,"page",page,"pageSize",12);
    }

    @GetMapping("/jobs/{id}")
    public Object job(@PathVariable long id) {
        var row=data.one(LegacyData.JOB_SELECT+LegacyData.JOB_FROM+" WHERE j.MaTin=? AND "+LegacyData.ELIGIBLE+" AND "+PUBLIC_JOB,id);
        row.put("skills",db.queryForList("SELECT k.TenKyNang FROM KyNang k JOIN Tin_KyNang jk ON jk.MaKyNang=k.MaKyNang WHERE jk.MaTin=?",String.class,id));
        return row;
    }

    @GetMapping("/companies/{id}")
    public Object company(@PathVariable long id) {
        return Map.of("company",data.one(LegacyData.COMPANY_SELECT+" WHERE MaCongTy=? AND TenCongTy NOT IN ("+SAMPLE_NAMES+")",id),
            "jobs",data.rows(LegacyData.JOB_SELECT+LegacyData.JOB_FROM+" WHERE c.MaCongTy=? AND "+LegacyData.ELIGIBLE+" ORDER BY j.NgayDang DESC",id));
    }

    @GetMapping("/companies")
    public Object companies(@RequestParam(defaultValue="") String keyword,@RequestParam(defaultValue="1") @Min(1) @Max(1000000) int page) {
        String term="%"+keyword.strip()+"%";
        var rows=data.rows("SELECT co.MaCongTy AS id,co.TenCongTy AS name,co.MoTa AS description,co.DiaChi AS location,co.Logo AS logo,(SELECT COUNT(*)"+LegacyData.JOB_FROM+" WHERE n.MaCongTy=co.MaCongTy AND "+LegacyData.ELIGIBLE+") AS job_count FROM CongTy co WHERE co.TenCongTy NOT IN ("+SAMPLE_NAMES+") AND (co.TenCongTy LIKE ? OR co.DiaChi LIKE ?) ORDER BY co.MaCongTy OFFSET ? ROWS FETCH NEXT 12 ROWS ONLY",term,term,(page-1)*12);
        return Map.of("items",rows,"total",db.queryForObject("SELECT COUNT(*) FROM CongTy WHERE TenCongTy NOT IN ("+SAMPLE_NAMES+") AND (TenCongTy LIKE ? OR DiaChi LIKE ?)",Long.class,term,term),"page",page);
    }

    @GetMapping("/filters")
    public Object filters() {
        var districtsByLocation=new LinkedHashMap<String,List<String>>();
        db.query("SELECT TinhThanhPho,QuanHuyen FROM DiaDiem WHERE QuanHuyen IS NOT NULL ORDER BY TinhThanhPho,QuanHuyen",rs -> {
            districtsByLocation.computeIfAbsent(rs.getString("TinhThanhPho"),key -> new ArrayList<>()).add(rs.getString("QuanHuyen"));
        });
        return Map.of("locations",db.queryForList("SELECT DISTINCT TinhThanhPho FROM DiaDiem ORDER BY TinhThanhPho",String.class),
            "districts",db.queryForList("SELECT DISTINCT QuanHuyen FROM DiaDiem WHERE QuanHuyen IS NOT NULL ORDER BY QuanHuyen",String.class),
            "districtsByLocation",districtsByLocation,
            "categories",db.queryForList("SELECT TenDanhMuc FROM DanhMucNghe ORDER BY TenDanhMuc",String.class),
            "skills",db.queryForList("SELECT TenKyNang FROM KyNang ORDER BY TenKyNang",String.class),
            "levels",db.queryForList("SELECT DISTINCT CapBac FROM TinTuyenDung WHERE CapBac IS NOT NULL ORDER BY CapBac",String.class),
            "workTypes",List.of("Toan thoi gian","Ban thoi gian","Thuc tap","Tu xa"));
    }
    private static void filter(StringBuilder where,List<Object> values,String column,String value) {
        if (!value.isBlank()) { where.append(" AND "+column+"=?"); values.add(value); }
    }
}
