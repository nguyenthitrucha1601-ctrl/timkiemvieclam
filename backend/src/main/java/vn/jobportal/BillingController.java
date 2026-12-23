package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Profile("!legacy13")
public class BillingController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    private final BillingService billing;
    private final DatabaseTime time;
    public BillingController(JdbcTemplate db,SessionService sessions,BillingService billing,DatabaseTime time) { this.db=db; this.sessions=sessions; this.billing=billing; this.time=time; }
    public record PlanInput(@NotBlank @Size(max=120) String name,@NotBlank @Size(max=1200) String description,
            @NotNull @PositiveOrZero @Digits(integer=14,fraction=0) BigDecimal price,@Min(1) @Max(365) int durationDays,boolean featured,boolean enabled) {}
    public record OrderInput(@Positive long planId,String method) {}
    public record ConfirmInput(@NotBlank @Size(min=8,max=160) String transactionReference) {}

    @GetMapping("/plans")
    public Object plans() {
        return Map.of("items",db.queryForList("SELECT id,name,description,price,duration_days,featured FROM plans WHERE enabled=1 ORDER BY price,id"),
            "bankTransferAvailable",billing.available(),"gatewayAvailable",false);
    }

    @GetMapping("/employer/subscriptions")
    public Object subscriptions(HttpServletRequest request) {
        long userId=sessions.require(request,"EMPLOYER").id();
        return Map.of("items",db.queryForList("SELECT s.id,s.plan_id,p.name,s.featured,s.starts_at,s.ends_at,CASE WHEN s.starts_at>"+time.nowSql()+" THEN 'SCHEDULED' WHEN s.ends_at>"+time.nowSql()+" THEN 'ACTIVE' ELSE 'EXPIRED' END AS status FROM subscriptions s JOIN plans p ON p.id=s.plan_id JOIN companies c ON c.id=s.company_id WHERE c.owner_id=? ORDER BY s.ends_at DESC",userId),
            "orders",db.queryForList("SELECT o.id,o.reference,o.amount,o.status,o.created_at,o.plan_id,p.name AS plan_name FROM payment_orders o JOIN plans p ON p.id=o.plan_id WHERE o.employer_id=? ORDER BY o.created_at DESC",userId),
            "payment",billing.paymentInfo());
    }

    @PostMapping("/employer/orders")
    public Object order(HttpServletRequest request,@Valid @RequestBody OrderInput input) {
        if (input.method()!=null && !"BANK".equals(input.method()) && !"MOMO".equals(input.method()))
            throw new ApiException(HttpStatus.BAD_REQUEST,"Phương thức thanh toán chưa được hỗ trợ.");
        return billing.createOrder(sessions.require(request,"EMPLOYER").id(),input.planId());
    }

    @PostMapping("/employer/orders/{id}/auto-confirm")
    public Object autoConfirm(HttpServletRequest request,@PathVariable long id) {
        long userId=sessions.require(request,"EMPLOYER").id();
        var orders=db.queryForList("SELECT id,status,reference FROM payment_orders WHERE id=? AND employer_id=?",id,userId);
        if (orders.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy đơn thanh toán.");
        if (!"PENDING".equals(orders.get(0).get("status"))) throw new ApiException(HttpStatus.CONFLICT,"Đơn đã được xử lý trước đó.");
        String autoRef="AUTO"+java.util.UUID.randomUUID().toString().replace("-","").substring(0,10).toUpperCase(java.util.Locale.ROOT);
        billing.confirmOrder(id,userId,autoRef);
        return Map.of("message","Đã xác nhận thanh toán tự động và kích hoạt gói thành công!","confirmationReference",autoRef);
    }

    @PatchMapping("/employer/orders/{id}/cancel")
    public Object cancel(HttpServletRequest request,@PathVariable long id) {
        long userId=sessions.require(request,"EMPLOYER").id();
        int count=db.update("UPDATE payment_orders SET status='CANCELLED' WHERE id=? AND employer_id=? AND status='PENDING'",id,userId);
        if (count==0) throw new ApiException(HttpStatus.CONFLICT,"Không thể hủy đơn này.");
        return Map.of("message","Đã hủy đơn.");
    }

    @GetMapping("/admin/plans")
    public Object adminPlans(HttpServletRequest request) { sessions.require(request,"ADMIN"); return db.queryForList("SELECT * FROM plans ORDER BY id"); }

    @PostMapping("/admin/plans")
    public Object createPlan(HttpServletRequest request,@Valid @RequestBody PlanInput input) {
        sessions.require(request,"ADMIN");
        db.update("INSERT INTO plans(name,description,price,duration_days,featured,enabled) VALUES (?,?,?,?,?,?)",
            input.name().trim(),input.description().trim(),input.price(),input.durationDays(),input.featured(),input.enabled());
        return Map.of("message","Đã tạo gói dịch vụ.");
    }

    @PutMapping("/admin/plans/{id}")
    public Object updatePlan(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody PlanInput input) {
        sessions.require(request,"ADMIN");
        int count=db.update("UPDATE plans SET name=?,description=?,price=?,duration_days=?,featured=?,enabled=? WHERE id=?",
            input.name().trim(),input.description().trim(),input.price(),input.durationDays(),input.featured(),input.enabled(),id);
        if (count==0) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy gói.");
        return Map.of("message","Đã cập nhật gói.");
    }

    @GetMapping("/admin/orders")
    public Object orders(HttpServletRequest request) {
        sessions.require(request,"ADMIN");
        return db.queryForList("SELECT o.id,o.reference,o.amount,o.status,o.created_at,o.confirmation_reference,p.name AS plan_name,u.email AS employer_email FROM payment_orders o JOIN plans p ON p.id=o.plan_id JOIN users u ON u.id=o.employer_id ORDER BY o.created_at DESC OFFSET 0 ROWS FETCH NEXT 200 ROWS ONLY");
    }

    @PatchMapping("/admin/orders/{id}/confirm")
    public Object confirm(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody ConfirmInput input) {
        billing.confirmOrder(id,sessions.require(request,"ADMIN").id(),input.transactionReference());
        return Map.of("message","Đã ghi nhận chuyển khoản và kích hoạt gói.");
    }
}
