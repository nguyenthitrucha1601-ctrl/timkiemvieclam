package vn.jobportal.legacy;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;
import java.io.IOException;
import java.nio.file.*;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.locks.ReentrantReadWriteLock;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

/**
 * Lưu trữ bền vững các dữ liệu mở rộng (CV trực tuyến, lịch phỏng vấn, đánh giá nội bộ,
 * kiểm duyệt tin, xác minh doanh nghiệp, báo cáo vi phạm, CMS bài viết, nhật ký hoạt động,
 * cảnh báo việc làm, mã xác thực...) dưới dạng JSON trên đĩa, hoàn toàn không chỉnh sửa
 * schema SQL Server hiện có.
 */
@Service
@Profile("legacy13")
public class LegacyExtensionStore {
    private static final Logger log = LoggerFactory.getLogger(LegacyExtensionStore.class);
    private final Path storePath;
    private final ObjectMapper mapper;
    private final ReentrantReadWriteLock lock = new ReentrantReadWriteLock();
    private ExtensionState state;

    public LegacyExtensionStore(@Value("${app.upload-dir:./data/uploads}") String uploadDir) {
        Path base = Path.of(uploadDir).toAbsolutePath().normalize();
        Path parent = base.getParent() != null ? base.getParent() : base;
        this.storePath = parent.resolve("extensions").resolve("trucha-extensions.json");
        this.mapper = JsonMapper.builder()
            .enable(SerializationFeature.INDENT_OUTPUT)
            .build();
        this.state = loadOrInit();
    }

    public static class ExtensionState {
        public long nextId = 1000L;
        public Map<String, Map<String, Object>> candidateProfiles = new LinkedHashMap<>();
        public Map<String, Map<String, Object>> onlineCvs = new LinkedHashMap<>();
        public List<Map<String, Object>> jobAlerts = new ArrayList<>();
        public List<Map<String, Object>> interviews = new ArrayList<>();
        public Map<String, Map<String, Object>> applicationMeta = new LinkedHashMap<>();
        public List<Map<String, Object>> applicationHistory = new ArrayList<>();
        public Map<String, Map<String, Object>> evaluations = new LinkedHashMap<>();
        public Map<String, Map<String, Object>> jobViews = new LinkedHashMap<>();
        public Map<String, Map<String, Object>> jobModeration = new LinkedHashMap<>();
        public Map<String, Map<String, Object>> companyVerifications = new LinkedHashMap<>();
        public List<Map<String, Object>> reports = new ArrayList<>();
        public List<Map<String, Object>> articles = new ArrayList<>();
        public List<Map<String, Object>> auditLogs = new ArrayList<>();
        public Map<String, Boolean> emailVerified = new LinkedHashMap<>();
        public List<Map<String, Object>> authTokens = new ArrayList<>();
    }

    public <T> T read(Function<ExtensionState, T> fn) {
        lock.readLock().lock();
        try {
            return fn.apply(state);
        } finally {
            lock.readLock().unlock();
        }
    }

    public <T> T write(Function<ExtensionState, T> fn) {
        lock.writeLock().lock();
        try {
            T result = fn.apply(state);
            saveLocked();
            return result;
        } finally {
            lock.writeLock().unlock();
        }
    }

    public long nextId(ExtensionState s) {
        return ++s.nextId;
    }

    public void recordAudit(Long userId, String userName, String role, String action, String targetType, Object targetId, String detail) {
        write(s -> {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("id", nextId(s));
            entry.put("user_id", userId);
            entry.put("user_name", userName == null || userName.isBlank() ? "Hệ thống" : userName);
            entry.put("role", role == null ? "SYSTEM" : role);
            entry.put("action", action);
            entry.put("target_type", targetType);
            entry.put("target_id", targetId == null ? "" : String.valueOf(targetId));
            entry.put("detail", detail == null ? "" : detail);
            entry.put("created_at", LocalDateTime.now().toString());
            s.auditLogs.add(0, entry);
            if (s.auditLogs.size() > 2000) {
                s.auditLogs = new ArrayList<>(s.auditLogs.subList(0, 2000));
            }
            return null;
        });
    }

    private ExtensionState loadOrInit() {
        try {
            if (Files.isRegularFile(storePath)) {
                ExtensionState loaded = mapper.readValue(storePath.toFile(), ExtensionState.class);
                if (loaded != null) {
                    ensureDefaults(loaded);
                    return loaded;
                }
            }
        } catch (Exception ex) {
            log.warn("Không thể đọc file extension store, khởi tạo mới: {}", ex.getMessage());
        }
        ExtensionState fresh = new ExtensionState();
        ensureDefaults(fresh);
        try {
            Files.createDirectories(storePath.getParent());
            mapper.writeValue(storePath.toFile(), fresh);
        } catch (IOException ex) {
            log.warn("Không thể tạo file extension store ban đầu: {}", ex.getMessage());
        }
        return fresh;
    }

    private void ensureDefaults(ExtensionState s) {
        if (s.candidateProfiles == null) s.candidateProfiles = new LinkedHashMap<>();
        if (s.onlineCvs == null) s.onlineCvs = new LinkedHashMap<>();
        if (s.jobAlerts == null) s.jobAlerts = new ArrayList<>();
        if (s.interviews == null) s.interviews = new ArrayList<>();
        if (s.applicationMeta == null) s.applicationMeta = new LinkedHashMap<>();
        if (s.applicationHistory == null) s.applicationHistory = new ArrayList<>();
        if (s.evaluations == null) s.evaluations = new LinkedHashMap<>();
        if (s.jobViews == null) s.jobViews = new LinkedHashMap<>();
        if (s.jobModeration == null) s.jobModeration = new LinkedHashMap<>();
        if (s.companyVerifications == null) s.companyVerifications = new LinkedHashMap<>();
        if (s.reports == null) s.reports = new ArrayList<>();
        if (s.articles == null) s.articles = new ArrayList<>();
        if (s.auditLogs == null) s.auditLogs = new ArrayList<>();
        if (s.emailVerified == null) s.emailVerified = new LinkedHashMap<>();
        if (s.authTokens == null) s.authTokens = new ArrayList<>();
        if (s.articles.isEmpty()) {
            seedDefaultArticles(s);
        }
    }

    private void seedDefaultArticles(ExtensionState s) {
        String[][] defaults = {
            {"1", "Bí quyết viết CV chuẩn ATS chinh phục nhà tuyển dụng công nghệ", "CV & Hồ sơ", "/images/article-cv.jpg",
                "Cách trình bày CV khoa học, tối ưu từ khóa và những lưu ý quan trọng để vượt qua hệ thống sàng lọc tự động.",
                "Trong kỷ nguyên tuyển dụng số, hệ thống ATS ngày càng được doanh nghiệp sử dụng rộng rãi. Để CV của bạn nổi bật:\n\n1. Sử dụng từ khóa chuyên môn khớp với mô tả công việc (JD).\n2. Định lượng thành tích bằng con số cụ thể (ví dụ: giảm 30% thời gian tải trang, tăng 20% tỷ lệ chuyển đổi).\n3. Giữ bố cục mạch lạc, tránh chia cột quá phức tạp hoặc nhồi nhét đồ họa khiến hệ thống đọc sai thứ tự.\n4. Kiểm tra kỹ lỗi chính tả, định dạng ngày tháng và xuất file PDF sắc nét trước khi nộp."},
            {"2", "10 câu hỏi phỏng vấn phổ biến và cách trả lời theo mô hình STAR", "Phỏng vấn", "/images/article-interview.jpg",
                "Tổng hợp những câu hỏi thường gặp nhất và phương pháp trả lời ngắn gọn, tự tin, thuyết phục.",
                "Hiểu rõ mục đích phía sau mỗi câu hỏi phỏng vấn sẽ giúp bạn làm chủ buổi trao đổi. Mô hình STAR (Situation - Task - Action - Result) giúp câu trả lời của bạn có trọng tâm:\n\n- Situation: Bối cảnh dự án hoặc vấn đề bạn gặp phải.\n- Task: Vai trò và trách nhiệm cụ thể của bạn.\n- Action: Các bước bạn đã thực hiện để giải quyết.\n- Result: Kết quả đo lường được và bài học rút ra."},
            {"3", "Xu hướng tuyển dụng ngành Công nghệ Thông tin và chuyển đổi số", "Công nghệ", "/images/article-tech.jpg",
                "Những vị trí đang được săn đón, bộ kỹ năng cốt lõi và mặt bằng thu nhập tham khảo hiện nay.",
                "Thị trường công nghệ đang dịch chuyển mạnh mẽ sang các kỹ năng ứng dụng AI, dữ liệu, bảo mật và tối ưu hệ thống. Ứng viên có nền tảng kỹ thuật vững chắc kết hợp tư duy sản phẩm và khả năng giao tiếp rõ ràng luôn nhận được mức đãi ngộ cạnh tranh."},
            {"4", "Kỹ năng làm việc nhóm và giải quyết xung đột trong môi trường Agile", "Kỹ năng làm việc", "/company-media/kms-cover.jpg",
                "Bí quyết giao tiếp hiệu quả, phân bổ trách nhiệm minh bạch và giữ năng lượng tích cực cho đội ngũ.",
                "Trong đội ngũ phát triển sản phẩm, xung đột quan điểm là điều không thể tránh khỏi. Hãy tập trung vào mục tiêu người dùng, lắng nghe chủ động, phản biện dựa trên dữ liệu và luôn thống nhất bước hành động cụ thể sau mỗi cuộc họp."}
        };
        for (String[] row : defaults) {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("id", Long.parseLong(row[0]));
            a.put("title", row[1]);
            a.put("category", row[2]);
            a.put("image", row[3]);
            a.put("excerpt", row[4]);
            a.put("body", row[5]);
            a.put("status", "PUBLISHED");
            a.put("views", 1200 + Integer.parseInt(row[0]) * 310);
            a.put("author", "Ban biên tập TRUCHA");
            a.put("created_at", "2026-10-28T09:00:00");
            a.put("updated_at", "2026-10-28T09:00:00");
            s.articles.add(a);
        }
    }

    private void saveLocked() {
        try {
            Files.createDirectories(storePath.getParent());
            Path tmp = storePath.resolveSibling(storePath.getFileName().toString() + ".tmp");
            mapper.writeValue(tmp.toFile(), state);
            Files.move(tmp, storePath, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (AtomicMoveNotSupportedException ex) {
            try {
                Path tmp = storePath.resolveSibling(storePath.getFileName().toString() + ".tmp");
                Files.move(tmp, storePath, StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException ioEx) {
                log.error("Không thể lưu extension store: {}", ioEx.getMessage());
            }
        } catch (IOException ex) {
            log.error("Không thể lưu extension store: {}", ex.getMessage());
        }
    }
}
