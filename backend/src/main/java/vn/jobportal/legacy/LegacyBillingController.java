package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.ApiException;
import vn.jobportal.SessionService;

/** Manual bank/VietQR orders for the live legacy database. No payment is auto-confirmed. */
@RestController
@Profile("legacy13")
@RequestMapping("/api")
public class LegacyBillingController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    private final String bankName;
    private final String account;
    private final String owner;

    public LegacyBillingController(JdbcTemplate db, LegacyData data, SessionService sessions,
            @Value("${BANK_NAME:Vietcombank}") String bankName,
            @Value("${BANK_ACCOUNT:1041847331}") String account,
            @Value("${BANK_OWNER:NGUYEN THI TRUC HA}") String owner) {
        this.db = db;
        this.data = data;
        this.sessions = sessions;
        this.bankName = bankName;
        this.account = account;
        this.owner = owner;
    }

    private record Plan(long id, String name, String description, long price, int days, boolean featured) {}
    private static final List<Plan> PLANS = List.of(
        new Plan(1, "Gói Đăng Tin Cơ Bản", "Đăng tin và quản lý hồ sơ ứng tuyển.", 0, 30, false),
        new Plan(2, "Gói Tuyển Dụng Nổi Bật", "Ưu tiên hiển thị tin đang tuyển trong danh sách việc làm trong 30 ngày.", 1500000, 30, true),
        new Plan(3, "Gói Doanh Nghiệp VIP", "Ưu tiên cao hơn trong danh sách việc làm và gắn nhãn VIP trong 60 ngày.", 3200000, 60, true)
    );
    public record OrderInput(@Positive long planId, @NotBlank String method) {}
    public record ConfirmInput(@NotBlank @Size(min = 6, max = 160) String transactionReference) {}

    private Map<String, Object> payment() {
        String bankBin = "Vietcombank".equalsIgnoreCase(bankName) && "1041847331".equals(account) ? "970436" : "";
        return Map.of("available", available(), "bankName", bankName, "account", account,
            "owner", owner, "bankBin", bankBin, "qrUrl", "");
    }
    private boolean available() { return !bankName.isBlank() && !account.isBlank() && !owner.isBlank(); }

    @GetMapping("/plans")
    public Object plans() {
        return Map.of("items", PLANS.stream().map(p -> Map.of(
            "id", p.id(), "name", p.name(), "description", p.description(),
            "price", p.price(), "duration_days", p.days(), "featured", p.featured())).toList(),
            "bankTransferAvailable", available(), "gatewayAvailable", false);
    }

    @GetMapping("/employer/subscriptions")
    public Object subscriptions(HttpServletRequest request) {
        long employer = sessions.require(request, "EMPLOYER").id();
        long company = data.companyId(employer);
        return Map.of("items", data.rows("SELECT MaDangKy AS id,TenGoi AS name,NoiBat AS featured,BatDau AS starts_at,KetThuc AS ends_at,CASE WHEN BatDau>CURRENT_TIMESTAMP THEN 'SCHEDULED' WHEN KetThuc>CURRENT_TIMESTAMP THEN 'ACTIVE' ELSE 'EXPIRED' END AS status FROM GoiDichVuDangKy WHERE MaCongTy=? ORDER BY KetThuc DESC", company),
            "orders", data.rows("SELECT MaDon AS id,MaThamChieu AS reference,SoTien AS amount,TrangThai AS status,NgayTao AS created_at,TenGoi AS plan_name,PhuongThuc AS method FROM GoiDichVuDonHang WHERE MaNTD=? ORDER BY NgayTao DESC", employer),
            "payment", payment());
    }

    @PostMapping("/employer/orders")
    public Object create(HttpServletRequest request, @Valid @RequestBody OrderInput input) {
        long employer = sessions.require(request, "EMPLOYER").id();
        if (!available()) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "Chưa cấu hình tài khoản nhận chuyển khoản.");
        data.companyId(employer);
        if (!"BANK".equals(input.method()) && !"MOMO".equals(input.method()))
            throw new ApiException(HttpStatus.BAD_REQUEST, "Phương thức thanh toán chưa được hỗ trợ.");
        Plan plan = PLANS.stream().filter(p -> p.id() == input.planId() && p.price() > 0).findFirst()
            .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "Gói dịch vụ không khả dụng."));
        String reference = "TC" + UUID.randomUUID().toString().replace("-", "").substring(0, 14).toUpperCase(Locale.ROOT);
        long id = data.insert("INSERT INTO GoiDichVuDonHang(MaNTD,MaGoi,TenGoi,SoTien,SoNgay,NoiBat,MaThamChieu,PhuongThuc) VALUES (?,?,?,?,?,?,?,?)",
            employer, plan.id(), plan.name(), BigDecimal.valueOf(plan.price()), plan.days(), plan.featured(), reference, input.method());
        return Map.of("id", id, "reference", reference, "amount", plan.price(), "status", "PENDING");
    }

    @PatchMapping("/employer/orders/{id}/cancel")
    public Object cancel(HttpServletRequest request, @PathVariable long id) {
        long employer = sessions.require(request, "EMPLOYER").id();
        int changed = db.update("UPDATE GoiDichVuDonHang SET TrangThai='CANCELLED' WHERE MaDon=? AND MaNTD=? AND TrangThai='PENDING'", id, employer);
        if (changed == 0) throw new ApiException(HttpStatus.CONFLICT, "Không thể hủy đơn này.");
        return Map.of("message", "Đã hủy đơn.");
    }

    @GetMapping("/admin/orders")
    public Object orders(HttpServletRequest request) {
        sessions.require(request, "ADMIN");
        return data.rows("SELECT TOP 200 o.MaDon AS id,o.MaThamChieu AS reference,o.SoTien AS amount,o.TrangThai AS status,o.NgayTao AS created_at,o.MaGiaoDich AS confirmation_reference,o.TenGoi AS plan_name,o.PhuongThuc AS method,u.Email AS employer_email FROM GoiDichVuDonHang o JOIN NguoiDung u ON u.MaNguoiDung=o.MaNTD ORDER BY o.NgayTao DESC");
    }

    @PatchMapping("/admin/orders/{id}/confirm")
    @Transactional
    public Object confirm(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody ConfirmInput input) {
        long admin = sessions.require(request, "ADMIN").id();
        String transaction = input.transactionReference().strip().toUpperCase(Locale.ROOT);
        if (!db.queryForList("SELECT MaDon FROM GoiDichVuDonHang WHERE MaGiaoDich=?", transaction).isEmpty())
            throw new ApiException(HttpStatus.CONFLICT, "Mã giao dịch đã được dùng.");
        var rows = data.rows("SELECT o.*,n.MaCongTy FROM GoiDichVuDonHang o JOIN NhaTuyenDung n ON n.MaNTD=o.MaNTD WHERE o.MaDon=?", id);
        if (rows.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy đơn.");
        var order = rows.get(0);
        int changed = db.update("UPDATE GoiDichVuDonHang SET TrangThai='PAID',MaGiaoDich=?,NguoiXacNhan=? WHERE MaDon=? AND TrangThai='PENDING'",
            transaction, admin, id);
        if (changed != 1) throw new ApiException(HttpStatus.CONFLICT, "Đơn đã được xử lý.");
        long company = ((Number) order.get("MaCongTy")).longValue();
        boolean featured = (Boolean) order.get("NoiBat");
        LocalDateTime start = LocalDateTime.now();
        LocalDateTime latest = db.queryForObject("SELECT MAX(KetThuc) FROM GoiDichVuDangKy WHERE MaCongTy=? AND NoiBat=?",
            (rs, row) -> rs.getObject(1, LocalDateTime.class), company, featured);
        if (latest != null && latest.isAfter(start)) start = latest;
        db.update("INSERT INTO GoiDichVuDangKy(MaCongTy,MaDon,TenGoi,NoiBat,BatDau,KetThuc) VALUES (?,?,?,?,?,?)",
            company, id, order.get("TenGoi"), featured, start, start.plusDays(((Number) order.get("SoNgay")).longValue()));
        data.notify(((Number) order.get("MaNTD")).longValue(), "HeThong", "Gói " + order.get("TenGoi") + " đã được xác nhận và kích hoạt.");
        return Map.of("message", "Đã xác nhận giao dịch và kích hoạt gói.");
    }
}
