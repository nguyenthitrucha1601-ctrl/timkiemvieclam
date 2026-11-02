package vn.jobportal;

import org.springframework.context.annotation.Profile;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Profile("!legacy13")
public class PublicController {
    private final JdbcTemplate db;
    private final DatabaseTime time;
    public PublicController(JdbcTemplate db,DatabaseTime time) { this.db = db; this.time=time; }

    @GetMapping("/jobs")
    public Object jobs(@RequestParam(defaultValue = "") String keyword,
                       @RequestParam(defaultValue = "") String location,
                       @RequestParam(defaultValue = "") String category,
                       @RequestParam(defaultValue = "") String workType,
                       @RequestParam(defaultValue = "") String experience,
                       @RequestParam(defaultValue = "0") int minSalary,
                       @RequestParam(defaultValue = "1") int page) {
        int safePage = Math.max(1, page);
        StringBuilder where = new StringBuilder(" FROM jobs j JOIN companies c ON c.id=j.company_id WHERE " + JobVisibility.publicSql(time));
        List<Object> args = new ArrayList<>();
        if (!keyword.isBlank()) {
            where.append(" AND (LOWER(j.title) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(j.description) LIKE ?)");
            String value = "%" + keyword.trim().toLowerCase() + "%";
            args.add(value); args.add(value); args.add(value);
        }
        if (!location.isBlank()) { where.append(" AND LOWER(j.location) LIKE ?"); args.add("%" + location.trim().toLowerCase() + "%"); }
        if (!category.isBlank()) { where.append(" AND j.category=?"); args.add(category.trim()); }
        if (!workType.isBlank()) { where.append(" AND j.work_type=?"); args.add(workType.trim()); }
        if (!experience.isBlank()) { where.append(" AND LOWER(j.experience) LIKE ?"); args.add("%" + experience.trim().toLowerCase() + "%"); }
        if (minSalary > 0) { where.append(" AND COALESCE(j.salary_max,j.salary_min,0)>=?"); args.add(minSalary); }
        Long total = db.queryForObject("SELECT COUNT(*)" + where, Long.class, args.toArray());
        String sql = "SELECT j.id,j.company_id,j.title,j.description,j.location,j.category,j.work_type,j.experience,j.salary_min,j.salary_max,j.created_at,c.name AS company_name,c.verification AS company_verification," + BillingService.vipSql(time) + " AS is_vip" + where + " ORDER BY is_vip DESC,j.created_at DESC,j.id DESC OFFSET ? ROWS FETCH NEXT ? ROWS ONLY";
        args.add((safePage - 1) * 12); args.add(12);
        return Map.of("items", db.queryForList(sql, args.toArray()), "total", total == null ? 0 : total, "page", safePage, "pageSize", 12);
    }

    @GetMapping("/jobs/{id}")
    public Object job(@PathVariable long id) {
        List<Map<String,Object>> jobs = db.queryForList("SELECT j.id,j.company_id,j.title,j.description,j.requirements,j.benefits,j.location,j.category,j.work_type,j.experience,j.salary_min,j.salary_max,j.status,j.expires_at,j.created_at,c.name AS company_name,c.description AS company_description,c.website AS company_website,c.verification AS company_verification," + BillingService.vipSql(time) + " AS is_vip FROM jobs j JOIN companies c ON c.id=j.company_id WHERE j.id=? AND " + JobVisibility.publicSql(time), id);
        if (jobs.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tin tuyển dụng.");
        return jobs.get(0);
    }

    @GetMapping("/companies/{id}")
    public Object company(@PathVariable long id) {
        List<Map<String,Object>> companies = db.queryForList("SELECT id,name,description,location,website,verification FROM companies WHERE id=?", id);
        if (companies.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy công ty.");
        return Map.of("company", companies.get(0), "jobs", db.queryForList("SELECT j.id,j.title,j.location,j.work_type,j.salary_min,j.salary_max FROM jobs j WHERE j.company_id=? AND " + JobVisibility.publicSql(time) + " ORDER BY j.created_at DESC", id));
    }

    @GetMapping("/companies")
    public Object companies(@RequestParam(defaultValue="") String keyword,@RequestParam(defaultValue="1") int page) {
        int safePage=Math.max(1,page);
        String term="%"+keyword.trim().toLowerCase()+"%";
        Long total=db.queryForObject("SELECT COUNT(*) FROM companies WHERE LOWER(name) LIKE ? OR LOWER(location) LIKE ?",Long.class,term,term);
        return Map.of("items",db.queryForList("SELECT c.id,c.name,c.description,c.location,c.verification,(SELECT COUNT(*) FROM jobs j WHERE j.company_id=c.id AND " + JobVisibility.publicSql(time) + ") AS job_count FROM companies c WHERE LOWER(c.name) LIKE ? OR LOWER(c.location) LIKE ? ORDER BY job_count DESC,c.id DESC OFFSET ? ROWS FETCH NEXT 12 ROWS ONLY",term,term,(safePage-1)*12),"total",total,"page",safePage,"pageSize",12);
    }

    @GetMapping("/filters")
    public Object filters() {
        return Map.of("locations", db.queryForList("SELECT DISTINCT j.location FROM jobs j WHERE " + JobVisibility.publicSql(time) + " ORDER BY j.location", String.class),
                      "categories", db.queryForList("SELECT DISTINCT j.category FROM jobs j WHERE " + JobVisibility.publicSql(time) + " ORDER BY j.category", String.class));
    }
}
