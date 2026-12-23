package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api")
public class LegacyPublicController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final LegacyExtensionStore store;
    private final SessionService sessions;

    public LegacyPublicController(JdbcTemplate db, LegacyData data, LegacyExtensionStore store, SessionService sessions) {
        this.db = db;
        this.data = data;
        this.store = store;
        this.sessions = sessions;
    }

    public record ReportInput(
            @NotBlank String targetType,
            @Positive long targetId,
            @NotBlank @Size(max = 120) String reason,
            @Size(max = 1000) String description) {}

    @GetMapping("/capabilities")
    public Object capabilities() {
        return Map.of("schema", "legacy13", "tableCount", 13, "onlineCv", true, "billing", true, "content", true, "verification", true, "reports", true);
    }

    @GetMapping("/jobs")
    public Object jobs(@RequestParam(defaultValue = "") String keyword, @RequestParam(defaultValue = "") String location,
            @RequestParam(defaultValue = "") String district, @RequestParam(defaultValue = "") String category,
            @RequestParam(defaultValue = "") String workType, @RequestParam(defaultValue = "") String level,
            @RequestParam(defaultValue = "") String skill, @RequestParam(defaultValue = "0") @Min(0) @Max(999999999999L) long minSalary,
            @RequestParam(defaultValue = "1") @Min(1) @Max(1000000) int page) {
        List<Object> values = new ArrayList<>();
        StringBuilder where = new StringBuilder(" WHERE " + LegacyData.ELIGIBLE);
        if (!keyword.isBlank()) {
            where.append(" AND (j.TieuDe LIKE ? OR c.TenCongTy LIKE ? OR j.MoTaCongViec LIKE ?)");
            for (int i = 0; i < 3; i++) values.add("%" + keyword.strip() + "%");
        }
        filter(where, values, "l.TinhThanhPho", location);
        filter(where, values, "l.QuanHuyen", district);
        filter(where, values, "d.TenDanhMuc", category);
        filter(where, values, "j.LoaiHinh", workType);
        filter(where, values, "j.CapBac", level);
        if (!skill.isBlank()) {
            where.append(" AND EXISTS (SELECT 1 FROM Tin_KyNang jk JOIN KyNang k ON k.MaKyNang=jk.MaKyNang WHERE jk.MaTin=j.MaTin AND k.TenKyNang=?)");
            values.add(skill);
        }
        if (minSalary > 0) {
            where.append(" AND COALESCE(j.MucLuongMax,j.MucLuongMin)>=?");
            values.add(minSalary);
        }
        long total = db.queryForObject("SELECT COUNT(*)" + LegacyData.JOB_FROM + where, Long.class, values.toArray());
        values.add((page - 1) * 12);
        var rows = data.rows(LegacyData.JOB_SELECT + LegacyData.JOB_FROM + where + " ORDER BY " + LegacyData.VIP_SQL + " DESC,j.NgayDang DESC,j.MaTin DESC OFFSET ? ROWS FETCH NEXT 12 ROWS ONLY", values.toArray());
        Map<String, Map<String, Object>> verifications = store.read(s -> new LinkedHashMap<>(s.companyVerifications));
        Map<String, Map<String, Object>> views = store.read(s -> new LinkedHashMap<>(s.jobViews));
        rows.forEach(row -> {
            row.put("skills", db.queryForList(
                    "SELECT k.TenKyNang FROM KyNang k JOIN Tin_KyNang jk ON jk.MaKyNang=k.MaKyNang WHERE jk.MaTin=? ORDER BY k.TenKyNang",
                    String.class, row.get("id")));
            enrichJobMeta(row, verifications, views);
        });
        return Map.of("items", rows, "total", total, "page", page, "pageSize", 12);
    }

    @GetMapping("/jobs/{id}")
    public Object job(@PathVariable long id) {
        var row = data.one(LegacyData.JOB_SELECT + LegacyData.JOB_FROM + " WHERE j.MaTin=? AND " + LegacyData.ELIGIBLE, id);
        row.put("skills", db.queryForList("SELECT k.TenKyNang FROM KyNang k JOIN Tin_KyNang jk ON jk.MaKyNang=k.MaKyNang WHERE jk.MaTin=?", String.class, id));
        String today = LocalDate.now().toString();
        long totalViews = store.write(s -> {
            Map<String, Object> v = s.jobViews.computeIfAbsent(String.valueOf(id), k -> new LinkedHashMap<>());
            long t = v.get("total") instanceof Number n ? n.longValue() + 1L : 1L;
            v.put("total", t);
            @SuppressWarnings("unchecked")
            Map<String, Object> daily = (Map<String, Object>) v.computeIfAbsent("daily", k -> new LinkedHashMap<String, Object>());
            long d = daily.get(today) instanceof Number n ? n.longValue() + 1L : 1L;
            daily.put(today, d);
            return t;
        });
        row.put("view_count", totalViews);
        Map<String, Object> ver = store.read(s -> s.companyVerifications.get(String.valueOf(row.get("company_id"))));
        String vStatus = ver == null ? "UNVERIFIED" : String.valueOf(ver.getOrDefault("status", "UNVERIFIED"));
        row.put("company_verification_status", vStatus);
        row.put("company_verified", "VERIFIED".equals(vStatus));
        return row;
    }

    @GetMapping("/companies/{id}")
    public Object company(@PathVariable long id) {
        var co = data.one(LegacyData.COMPANY_SELECT + " WHERE MaCongTy=?", id);
        Map<String, Object> ver = store.read(s -> s.companyVerifications.get(String.valueOf(id)));
        String vStatus = ver == null ? "UNVERIFIED" : String.valueOf(ver.getOrDefault("status", "UNVERIFIED"));
        co.put("verification_status", vStatus);
        co.put("verified", "VERIFIED".equals(vStatus));
        var jobs = data.rows(LegacyData.JOB_SELECT + LegacyData.JOB_FROM + " WHERE c.MaCongTy=? AND " + LegacyData.ELIGIBLE + " ORDER BY j.NgayDang DESC", id);
        return Map.of("company", co, "jobs", jobs);
    }

    @GetMapping("/companies")
    public Object companies(@RequestParam(defaultValue = "") String keyword, @RequestParam(defaultValue = "1") @Min(1) @Max(1000000) int page) {
        String term = "%" + keyword.strip() + "%";
        var rows = data.rows("SELECT co.MaCongTy AS id,co.TenCongTy AS name,co.MoTa AS description,co.DiaChi AS location,co.Logo AS logo,(SELECT COUNT(*)" + LegacyData.JOB_FROM + " WHERE n.MaCongTy=co.MaCongTy AND " + LegacyData.ELIGIBLE + ") AS job_count FROM CongTy co WHERE (co.TenCongTy LIKE ? OR co.DiaChi LIKE ?) ORDER BY co.MaCongTy OFFSET ? ROWS FETCH NEXT 12 ROWS ONLY", term, term, (page - 1) * 12);
        Map<String, Map<String, Object>> verifications = store.read(s -> new LinkedHashMap<>(s.companyVerifications));
        for (var r : rows) {
            Map<String, Object> ver = verifications.get(String.valueOf(r.get("id")));
            String vStatus = ver == null ? "UNVERIFIED" : String.valueOf(ver.getOrDefault("status", "UNVERIFIED"));
            r.put("verification_status", vStatus);
            r.put("verified", "VERIFIED".equals(vStatus));
        }
        return Map.of("items", rows, "total", db.queryForObject("SELECT COUNT(*) FROM CongTy WHERE (TenCongTy LIKE ? OR DiaChi LIKE ?)", Long.class, term, term), "page", page);
    }

    @GetMapping("/filters")
    public Object filters() {
        var districtsByLocation = new LinkedHashMap<String, List<String>>();
        db.query("SELECT TinhThanhPho,QuanHuyen FROM DiaDiem WHERE QuanHuyen IS NOT NULL ORDER BY TinhThanhPho,QuanHuyen", rs -> {
            districtsByLocation.computeIfAbsent(rs.getString("TinhThanhPho"), key -> new ArrayList<>()).add(rs.getString("QuanHuyen"));
        });
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("locations", db.queryForList("SELECT DISTINCT TinhThanhPho FROM DiaDiem ORDER BY TinhThanhPho", String.class));
        out.put("districts", db.queryForList("SELECT DISTINCT QuanHuyen FROM DiaDiem WHERE QuanHuyen IS NOT NULL ORDER BY QuanHuyen", String.class));
        out.put("districtsByLocation", districtsByLocation);
        out.put("categories", db.queryForList("SELECT TenDanhMuc FROM DanhMucNghe ORDER BY TenDanhMuc", String.class));
        out.put("skills", db.queryForList("SELECT TenKyNang FROM KyNang ORDER BY TenKyNang", String.class));
        out.put("levels", db.queryForList("SELECT DISTINCT CapBac FROM TinTuyenDung WHERE CapBac IS NOT NULL ORDER BY CapBac", String.class));
        out.put("workTypes", List.of("Toan thoi gian", "Ban thoi gian", "Thuc tap", "Tu xa"));
        out.put("categoryItems", data.rows("SELECT MaDanhMuc AS id,TenDanhMuc AS name FROM DanhMucNghe ORDER BY TenDanhMuc"));
        out.put("locationItems", data.rows("SELECT MaDiaDiem AS id,TinhThanhPho AS city,QuanHuyen AS district FROM DiaDiem ORDER BY TinhThanhPho,QuanHuyen"));
        return out;
    }

    @GetMapping("/articles")
    public Object articles(@RequestParam(defaultValue = "") String category, @RequestParam(defaultValue = "") String keyword) {
        String cat = category.trim().toLowerCase(Locale.ROOT);
        String kw = keyword.trim().toLowerCase(Locale.ROOT);
        return store.read(s -> s.articles.stream()
                .filter(a -> "PUBLISHED".equals(a.get("status")))
                .filter(a -> cat.isBlank() || String.valueOf(a.getOrDefault("category", "")).toLowerCase(Locale.ROOT).contains(cat))
                .filter(a -> kw.isBlank()
                        || String.valueOf(a.getOrDefault("title", "")).toLowerCase(Locale.ROOT).contains(kw)
                        || String.valueOf(a.getOrDefault("excerpt", "")).toLowerCase(Locale.ROOT).contains(kw))
                .toList());
    }

    @GetMapping("/articles/{id}")
    public Object article(@PathVariable long id) {
        Map<String, Object> found = store.write(s -> {
            for (Map<String, Object> a : s.articles) {
                if (Objects.equals(String.valueOf(a.get("id")), String.valueOf(id)) && "PUBLISHED".equals(a.get("status"))) {
                    int views = a.get("views") instanceof Number n ? n.intValue() + 1 : 1;
                    a.put("views", views);
                    return new LinkedHashMap<>(a);
                }
            }
            return null;
        });
        if (found == null) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy bài viết.");
        return found;
    }

    @GetMapping("/banners")
    public Object banners() {
        return List.of();
    }

    @PostMapping("/reports")
    public Object createReport(HttpServletRequest request, @Valid @RequestBody ReportInput input) {
        var user = sessions.require(request);
        String type = input.targetType().trim().toUpperCase(Locale.ROOT);
        if (!"JOB".equals(type) && !"COMPANY".equals(type)) LegacyData.bad("Loại đối tượng báo cáo không hợp lệ.");
        String targetName;
        if ("JOB".equals(type)) {
            var job = data.one("SELECT TieuDe FROM TinTuyenDung WHERE MaTin=?", input.targetId());
            targetName = String.valueOf(job.get("TieuDe"));
        } else {
            var co = data.one("SELECT TenCongTy FROM CongTy WHERE MaCongTy=?", input.targetId());
            targetName = String.valueOf(co.get("TenCongTy"));
        }
        Map<String, Object> created = store.write(s -> {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("id", store.nextId(s));
            r.put("reporter_id", user.id());
            r.put("reporter_name", user.fullName());
            r.put("reporter_email", user.email());
            r.put("target_type", type);
            r.put("target_id", input.targetId());
            r.put("target_name", targetName);
            r.put("reason", input.reason().strip());
            r.put("description", input.description() == null ? "" : input.description().strip());
            r.put("status", "NEW");
            r.put("resolution_note", "");
            r.put("history", new ArrayList<>());
            r.put("created_at", LocalDateTime.now().toString());
            r.put("updated_at", LocalDateTime.now().toString());
            s.reports.add(0, r);
            return r;
        });
        store.recordAudit(user.id(), user.fullName(), user.role(), "CREATE_REPORT", type, input.targetId(), "Báo cáo vi phạm: " + input.reason());
        return Map.of("item", created, "message", "Đã gửi báo cáo vi phạm tới Quản trị viên. Cảm ơn bạn đã phản hồi!");
    }

    private static void enrichJobMeta(Map<String, Object> row, Map<String, Map<String, Object>> verifications, Map<String, Map<String, Object>> views) {
        Map<String, Object> ver = verifications.get(String.valueOf(row.get("company_id")));
        String vStatus = ver == null ? "UNVERIFIED" : String.valueOf(ver.getOrDefault("status", "UNVERIFIED"));
        row.put("company_verification_status", vStatus);
        row.put("company_verified", "VERIFIED".equals(vStatus));
        Map<String, Object> v = views.get(String.valueOf(row.get("id")));
        row.put("view_count", v != null && v.get("total") instanceof Number n ? n.longValue() : 0L);
    }

    private static void filter(StringBuilder where, List<Object> values, String column, String value) {
        if (!value.isBlank()) {
            where.append(" AND " + column + "=?");
            values.add(value);
        }
    }
}
