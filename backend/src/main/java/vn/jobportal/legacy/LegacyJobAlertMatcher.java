package vn.jobportal.legacy;

import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

/**
 * So khớp tin tuyển dụng mới/được duyệt với danh sách tiêu chí cảnh báo việc làm của ứng viên
 * và gửi thông báo thực tế vào bảng ThongBao của SQL Server.
 */
@Service
@Profile("legacy13")
public class LegacyJobAlertMatcher {
    private final LegacyExtensionStore store;
    private final LegacyData data;

    public LegacyJobAlertMatcher(LegacyExtensionStore store, LegacyData data) {
        this.store = store;
        this.data = data;
    }

    public int notifyMatchingCandidates(Map<String, Object> job) {
        if (job == null) return 0;
        String title = str(job.get("title")).toLowerCase(Locale.ROOT);
        String desc = str(job.get("description")).toLowerCase(Locale.ROOT);
        String req = str(job.get("requirements")).toLowerCase(Locale.ROOT);
        String workType = str(job.get("work_type"));
        long categoryId = num(job.get("category_id"));
        long locationId = num(job.get("location_id"));
        long salaryMax = num(job.get("salary_max"));
        long salaryMin = num(job.get("salary_min"));
        long effectiveSalary = salaryMax > 0 ? salaryMax : salaryMin;

        List<Map<String, Object>> alerts = store.read(s -> new ArrayList<>(s.jobAlerts));
        Set<Long> notifiedUsers = new HashSet<>();
        int count = 0;

        for (Map<String, Object> alert : alerts) {
            if (!Boolean.TRUE.equals(alert.get("active"))) continue;
            long userId = num(alert.get("user_id"));
            if (userId <= 0 || notifiedUsers.contains(userId)) continue;

            String kw = str(alert.get("keyword")).toLowerCase(Locale.ROOT);
            if (!kw.isBlank() && !title.contains(kw) && !desc.contains(kw) && !req.contains(kw)) continue;

            long alertCat = num(alert.get("category_id"));
            if (alertCat > 0 && alertCat != categoryId) continue;

            long alertLoc = num(alert.get("location_id"));
            if (alertLoc > 0 && alertLoc != locationId) continue;

            long alertSalary = num(alert.get("salary_min"));
            if (alertSalary > 0 && effectiveSalary > 0 && effectiveSalary < alertSalary) continue;

            String alertWorkType = str(alert.get("work_type"));
            if (!alertWorkType.isBlank() && !alertWorkType.equalsIgnoreCase(workType)) continue;

            String msg = "Việc làm phù hợp với tiêu chí của bạn: " + str(job.get("title"))
                    + " tại " + str(job.get("company_name")) + " (Mã tin #" + job.get("id") + ")";
            data.notify(userId, "ViecLamPhuHop", msg);
            notifiedUsers.add(userId);
            count++;
        }
        return count;
    }

    private static String str(Object o) { return o == null ? "" : String.valueOf(o).trim(); }
    private static long num(Object o) { return o instanceof Number n ? n.longValue() : 0L; }
}
