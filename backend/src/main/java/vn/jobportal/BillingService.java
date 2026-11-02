package vn.jobportal;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class BillingService {
    public static String vipSql(DatabaseTime time) {
        return "CASE WHEN EXISTS (SELECT 1 FROM subscriptions s WHERE s.company_id=j.company_id AND s.featured=1 AND s.starts_at<="+time.nowSql()+" AND s.ends_at>"+time.nowSql()+") THEN 1 ELSE 0 END";
    }
    private final JdbcTemplate db;
    private final DatabaseTime time;
    private final String bankName;
    private final String bankAccount;
    private final String bankOwner;
    private final String bankQr;

    public BillingService(JdbcTemplate db,DatabaseTime time,@Value("${BANK_NAME:Vietcombank}") String bankName,
            @Value("${BANK_ACCOUNT:1041847331}") String bankAccount,@Value("${BANK_OWNER:NGUYEN THI TRUC HA}") String bankOwner,
            @Value("${BANK_QR_URL:}") String bankQr) {
        this.db=db; this.time=time; this.bankName=bankName; this.bankAccount=bankAccount; this.bankOwner=bankOwner;
        this.bankQr=bankQr.startsWith("https://") ? bankQr : "";
    }

    public boolean available() { return !bankName.isBlank() && !bankAccount.isBlank() && !bankOwner.isBlank(); }
    public Map<String,Object> paymentInfo() {
        String bankBin = "Vietcombank".equalsIgnoreCase(bankName) && "1041847331".equals(bankAccount) ? "970436" : "";
        return Map.of("available",available(),"bankName",bankName,"account",bankAccount,"owner",bankOwner,"bankBin",bankBin,"qrUrl",bankQr);
    }

    @Transactional
    public Object createOrder(long employerId,long planId) {
        if (!available()) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"Chưa cấu hình tài khoản nhận chuyển khoản.");
        List<Map<String,Object>> found=db.queryForList("SELECT id,price,duration_days,featured FROM plans WHERE id=? AND enabled=1",planId);
        if (found.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Gói dịch vụ không còn khả dụng.");
        Map<String,Object> plan=found.get(0);
        if (((Number)plan.get("price")).longValue()<=0) throw new ApiException(HttpStatus.BAD_REQUEST,"Gói miễn phí không cần thanh toán.");
        String reference="JP"+UUID.randomUUID().toString().replace("-","").substring(0,16).toUpperCase();
        db.update("INSERT INTO payment_orders(employer_id,plan_id,reference,amount,duration_days,featured) VALUES (?,?,?,?,?,?)",
            employerId,planId,reference,plan.get("price"),plan.get("duration_days"),plan.get("featured"));
        return db.queryForMap("SELECT id,reference,amount,status FROM payment_orders WHERE reference=?",reference);
    }

    @Transactional
    public void confirmOrder(long orderId,long adminId,String confirmationReference) {
        String bankReference=confirmationReference.trim().toUpperCase(java.util.Locale.ROOT);
        if (!db.queryForList("SELECT id FROM payment_orders WHERE confirmation_reference=? AND status='PAID'",bankReference).isEmpty())
            throw new ApiException(HttpStatus.CONFLICT,"Mã giao dịch ngân hàng đã được ghi nhận cho một đơn khác.");
        List<Map<String,Object>> found=db.queryForList("SELECT o.*,c.id AS company_id FROM payment_orders o JOIN companies c ON c.owner_id=o.employer_id WHERE o.id=?",orderId);
        if (found.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy đơn thanh toán.");
        Map<String,Object> order=found.get(0);
        int changed=db.update("UPDATE payment_orders SET status='PAID',confirmation_reference=?,confirmed_by=? WHERE id=? AND status='PENDING'",
            bankReference,adminId,orderId);
        if (changed!=1) throw new ApiException(HttpStatus.CONFLICT,"Đơn đã được xử lý; không thể kích hoạt lần nữa.");
        long companyId=((Number)order.get("company_id")).longValue();
        LocalDateTime start=time.now();
        LocalDateTime latest=db.queryForObject("SELECT MAX(ends_at) FROM subscriptions WHERE company_id=? AND featured=?",(rs,row)->rs.getObject(1,LocalDateTime.class),companyId,order.get("featured"));
        if (latest!=null && latest.isAfter(start)) start=latest;
        LocalDateTime end=start.plusDays(((Number)order.get("duration_days")).longValue());
        db.update("INSERT INTO subscriptions(company_id,plan_id,order_id,featured,starts_at,ends_at) VALUES (?,?,?,?,?,?)",
            companyId,order.get("plan_id"),orderId,order.get("featured"),start,end);
        db.update("INSERT INTO notifications(user_id,title,body) VALUES (?,?,?)",
            order.get("employer_id"),"Gói dịch vụ đã kích hoạt","Đã xác nhận chuyển khoản cho đơn "+order.get("reference")+". Gói có hiệu lực từ "+time.businessTime(start)+" đến "+time.businessTime(end)+".");
    }
}
