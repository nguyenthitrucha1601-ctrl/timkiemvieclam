package vn.jobportal;

import org.springframework.context.annotation.Profile;

import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Endpoint và cơ chế kiểm tra kết nối CSDL WebsiteTimViecLam (13 bảng thực thể OOAD).
 */
@RestController
@RequestMapping("/api")
@Profile("legacy13")
public class WebsiteTimViecLamHealth {
    private static final Logger log = LoggerFactory.getLogger(WebsiteTimViecLamHealth.class);
    private final JdbcTemplate db;

    public WebsiteTimViecLamHealth(JdbcTemplate db) {
        this.db = db;
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onStartupCheck() {
        try {
            String dbName = db.queryForObject("SELECT DB_NAME()", String.class);
            log.info("================================================================================");
            log.info(" [WebsiteTimViecLam] KET NOI SQL SERVER THANH CONG!");
            log.info(" - Database hien tai: {}", dbName);

            Map<String, Long> tables = getTableCounts();
            for (Map.Entry<String, Long> entry : tables.entrySet()) {
                log.info("   + Bang {}: {} ban ghi", entry.getKey(), entry.getValue());
            }
            log.info(" Sẵn sàng phục vụ 13 bảng thực thể theo Timkiemvieclam.sql!");
            log.info("================================================================================");
        } catch (Exception e) {
            log.error("[WebsiteTimViecLam] Loi kiem tra CSDL: {}", e.getMessage());
        }
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        Map<String, Object> res = new LinkedHashMap<>();
        try {
            String dbName = db.queryForObject("SELECT DB_NAME()", String.class);
            Map<String,Long> tables=getTableCounts();
            if (tables.values().stream().anyMatch(count -> count<0)) throw new IllegalStateException("Required table unavailable");
            res.put("status", "UP");
            res.put("database", dbName);
            res.put("message", "Ket noi CSDL WebsiteTimViecLam hoat dong tot.");
            res.put("tables", tables);
        } catch (Exception e) {
            log.error("Health check failed",e);
            throw new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,"Dịch vụ tạm thời không sẵn sàng.");
        }
        return res;
    }

    private Map<String, Long> getTableCounts() {
        Map<String, Long> counts = new LinkedHashMap<>();
        String[] tableNames = {
            "NguoiDung", "UngVien", "CongTy", "NhaTuyenDung", "HoSo",
            "DanhMucNghe", "DiaDiem", "TinTuyenDung", "KyNang", "Tin_KyNang",
            "UngTuyen", "YeuThich", "ThongBao"
        };
        for (String table : tableNames) {
            try {
                Long count = db.queryForObject("SELECT COUNT(*) FROM [" + table + "]", Long.class);
                counts.put(table, count != null ? count : 0L);
            } catch (Exception e) {
                counts.put(table, -1L); // Chưa tồn tại bảng này
            }
        }
        return counts;
    }
}
