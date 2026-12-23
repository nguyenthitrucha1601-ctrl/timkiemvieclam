package vn.jobportal.legacy;

import java.time.LocalDateTime;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Tác vụ định kỳ tự động cập nhật trạng thái tin tuyển dụng quá hạn trên SQL Server
 * (dùng đúng trạng thái N'Het han' sẵn có) và dọn mã xác thực hết hạn.
 */
@Component
@Profile("legacy13")
public class LegacyScheduledJobs {
    private static final Logger log = LoggerFactory.getLogger(LegacyScheduledJobs.class);
    private final JdbcTemplate db;
    private final LegacyExtensionStore store;

    public LegacyScheduledJobs(JdbcTemplate db, LegacyExtensionStore store) {
        this.db = db;
        this.store = store;
    }

    @Scheduled(fixedDelay = 300_000, initialDelay = 15_000)
    public void syncExpiredJobsAndTokens() {
        try {
            int expired = db.update(
                "UPDATE TinTuyenDung SET TrangThai=N'Het han' WHERE TrangThai=N'Dang tuyen' AND CAST(NgayHetHan AS DATE)<CAST(CURRENT_TIMESTAMP AS DATE)"
            );
            if (expired > 0) {
                log.info("Đã tự động cập nhật {} tin tuyển dụng quá hạn sang trạng thái Hết hạn.", expired);
                store.recordAudit(null, "Hệ thống", "SYSTEM", "AUTO_EXPIRE_JOBS", "JOB", "", "Tự động chuyển " + expired + " tin quá hạn sang Hết hạn.");
            }
        } catch (Exception ex) {
            log.debug("Bỏ qua chu kỳ cập nhật tin hết hạn: {}", ex.getMessage());
        }

        try {
            LocalDateTime now = LocalDateTime.now();
            store.write(s -> {
                s.authTokens.removeIf(t -> {
                    Object exp = t.get("expires_at");
                    if (exp == null) return true;
                    try {
                        return LocalDateTime.parse(String.valueOf(exp)).isBefore(now.minusHours(2));
                    } catch (Exception e) {
                        return true;
                    }
                });
                return null;
            });
        } catch (Exception ex) {
            log.debug("Bỏ qua chu kỳ dọn token: {}", ex.getMessage());
        }
    }
}
