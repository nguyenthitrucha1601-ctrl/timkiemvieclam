package vn.jobportal;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class AdminActivityService {
    private static final ZoneId VIETNAM = ZoneId.of("Asia/Ho_Chi_Minh");
    private static final DateTimeFormatter DAY_LABEL = DateTimeFormatter.ofPattern("dd/MM");
    private static final DateTimeFormatter MONTH_LABEL = DateTimeFormatter.ofPattern("MM/yyyy");
    private final JdbcTemplate db;
    private final DatabaseTime time;

    public AdminActivityService(JdbcTemplate db, DatabaseTime time) { this.db = db; this.time = time; }

    public Map<String,Object> trend(String period, boolean legacy) {
        return trend(period, legacy, LocalDate.now(VIETNAM));
    }

    Map<String,Object> trend(String period, boolean legacy, LocalDate today) {
        int count = switch (period) {
            case "week" -> 7;
            case "month" -> 12;
            case "quarter" -> 4;
            case "year" -> 5;
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Khoảng thời gian không hợp lệ.");
        };
        LocalDate start = switch (period) {
            case "week" -> today.minusDays(count - 1);
            case "month" -> today.withDayOfMonth(1).minusMonths(count - 1);
            case "quarter" -> today.withDayOfMonth(1).withMonth(((today.getMonthValue() - 1) / 3) * 3 + 1).minusMonths(3L * (count - 1));
            default -> today.withDayOfYear(1).minusYears(count - 1);
        };
        Map<String,Map<String,Object>> buckets = new LinkedHashMap<>();
        for (int i = 0; i < count; i++) {
            LocalDate day = switch (period) {
                case "week" -> start.plusDays(i);
                case "month" -> start.plusMonths(i);
                case "quarter" -> start.plusMonths(3L * i);
                default -> start.plusYears(i);
            };
            String key = key(day, period);
            String label = switch (period) {
                case "week" -> day.format(DAY_LABEL);
                case "month" -> day.format(MONTH_LABEL);
                case "quarter" -> "Quý " + ((day.getMonthValue() - 1) / 3 + 1) + "/" + day.getYear();
                default -> String.valueOf(day.getYear());
            };
            Map<String,Object> point = new LinkedHashMap<>();
            point.put("key", key);
            point.put("label", label);
            point.put("users", 0L);
            point.put("jobs", 0L);
            point.put("applications", 0L);
            buckets.put(key, point);
        }
        LocalDate end = today.plusDays(1);
        if (legacy) {
            addCounts(buckets, period, "NguoiDung", "NgayTao", "users", start, end, false);
            addCounts(buckets, period, "TinTuyenDung", "NgayDang", "jobs", start, end, false);
            addCounts(buckets, period, "UngTuyen", "NgayUngTuyen", "applications", start, end, false);
        } else {
            addCounts(buckets, period, "users", "created_at", "users", start, end, time.storesUtc());
            addCounts(buckets, period, "jobs", "created_at", "jobs", start, end, time.storesUtc());
            addCounts(buckets, period, "applications", "created_at", "applications", start, end, time.storesUtc());
        }
        return Map.of("period", period, "from", start.toString(), "to", today.toString(),
            "points", new ArrayList<>(buckets.values()));
    }

    private void addCounts(Map<String,Map<String,Object>> buckets, String period, String table,
                           String column, String metric, LocalDate start, LocalDate end, boolean utc) {
        String dayExpression = utc ? "CAST(DATEADD(HOUR,7," + column + ") AS DATE)" : "CAST(" + column + " AS DATE)";
        String sql = "SELECT " + dayExpression + " AS activity_day, COUNT(*) AS total FROM " + table
            + " WHERE " + column + " >= ? AND " + column + " < ? GROUP BY " + dayExpression;
        Timestamp lower = Timestamp.valueOf(start.atStartOfDay().minusHours(utc ? 7 : 0));
        Timestamp upper = Timestamp.valueOf(end.atStartOfDay().minusHours(utc ? 7 : 0));
        db.query(sql, rs -> {
            String key = key(rs.getDate("activity_day").toLocalDate(), period);
            Map<String,Object> point = buckets.get(key);
            if (point != null) point.put(metric, ((Number) point.get(metric)).longValue() + rs.getLong("total"));
        }, lower, upper);
    }

    private String key(LocalDate day, String period) {
        return switch (period) {
            case "week" -> day.toString();
            case "month" -> YearMonth.from(day).toString();
            case "quarter" -> day.getYear() + "-Q" + ((day.getMonthValue() - 1) / 3 + 1);
            default -> String.valueOf(day.getYear());
        };
    }
}
