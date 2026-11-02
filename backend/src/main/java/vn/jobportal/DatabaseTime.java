package vn.jobportal;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** SQL Server audit/session/subscription times are UTC; legacy H2 keeps its clock. */
@Component
public class DatabaseTime {
    private final JdbcTemplate db;
    private final boolean sqlServerUtc;

    public DatabaseTime(JdbcTemplate db,@Value("${app.sqlserver-utc:false}") boolean sqlServerUtc) {
        this.db=db;
        this.sqlServerUtc=sqlServerUtc;
    }

    public String nowSql() { return sqlServerUtc ? "SYSUTCDATETIME()" : "CURRENT_TIMESTAMP"; }
    public boolean storesUtc() { return sqlServerUtc; }

    // A DATE deadline means the whole Vietnam calendar day, independently of audit UTC.
    public String todaySql() {
        return sqlServerUtc ? "CAST(DATEADD(HOUR,7,SYSUTCDATETIME()) AS DATE)" : "CAST(CURRENT_TIMESTAMP AS DATE)";
    }

    public LocalDateTime now() {
        return db.queryForObject("SELECT "+nowSql(),(rs,row)->rs.getObject(1,LocalDateTime.class));
    }

    public LocalDate today() {
        return db.queryForObject("SELECT "+todaySql(),(rs,row)->rs.getObject(1,LocalDate.class));
    }

    public LocalDateTime businessTime(LocalDateTime value) {
        return sqlServerUtc ? value.atOffset(ZoneOffset.UTC).atZoneSameInstant(ZoneOffset.ofHours(7)).toLocalDateTime() : value;
    }

    /** Interview schedules keep the API's Vietnam wall-clock meaning, without a UTC suffix. */
    public static List<Map<String,Object>> interviewTimes(List<Map<String,Object>> rows) {
        for (Map<String,Object> row:rows) {
            if (row.get("interview_at") instanceof Timestamp time) row.put("interview_at",time.toLocalDateTime());
        }
        return rows;
    }
}
