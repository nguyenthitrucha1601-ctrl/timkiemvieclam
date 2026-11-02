package vn.jobportal;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.servlet.http.Cookie;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:billingtest;MODE=MSSQLServer;DATABASE_TO_UPPER=false;DB_CLOSE_DELAY=-1",
    "spring.profiles.active=test","spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa","spring.datasource.password=","spring.sql.init.mode=always",
    "app.upload-dir=${java.io.tmpdir}/jobportal-billing-tests","SMTP_ENABLED=false",
    "app.demo-seed=false","BANK_NAME=Test Bank","BANK_ACCOUNT=TEST-ACCOUNT","BANK_OWNER=Test Owner","debug=false"
})
@Transactional
class BillingIntegrationTest {
    @Autowired JdbcTemplate db;
    @Autowired BillingService billing;
    @Autowired PublicController publicApi;
    @Autowired CandidateController candidateApi;
    @Autowired SessionService sessions;
    record Fixture(long employer,long admin,long candidate,long company,long plan,long job) {}

    Fixture fixture() {
        String suffix=UUID.randomUUID().toString();
        long employer=user("e"+suffix,"EMPLOYER");
        long admin=user("a"+suffix,"ADMIN");
        long candidate=user("c"+suffix,"CANDIDATE");
        db.update("INSERT INTO companies(owner_id,name) VALUES (?,?)",employer,"Company "+suffix);
        long company=db.queryForObject("SELECT id FROM companies WHERE owner_id=?",Long.class,employer);
        db.update("INSERT INTO plans(name,description,price,duration_days,featured,enabled) VALUES (?,?,490000,30,1,1)","Plan "+suffix,"Priority plan");
        long plan=db.queryForObject("SELECT id FROM plans WHERE name=?",Long.class,"Plan "+suffix);
        db.update("INSERT INTO jobs(company_id,title,description,location,category,work_type) VALUES (?,'React Developer','Build React apps','Ha Noi','IT','REMOTE')",company);
        long job=db.queryForObject("SELECT id FROM jobs WHERE company_id=?",Long.class,company);
        db.update("INSERT INTO resumes(user_id,title,skills) VALUES (?,'React CV','React')",candidate);
        return new Fixture(employer,admin,candidate,company,plan,job);
    }

    long user(String email,String role) {
        db.update("INSERT INTO users(email,password_hash,full_name,role) VALUES (?,'test','Test User',?)",email+"@test.local",role);
        return db.queryForObject("SELECT id FROM users WHERE email=?",Long.class,email+"@test.local");
    }

    long createOrder(Fixture f) {
        var order=(Map<?,?>)billing.createOrder(f.employer(),f.plan());
        return ((Number)order.get("id")).longValue();
    }

    Map<?,?> publicJob(long jobId) {
        var response=(Map<?,?>)publicApi.jobs("","","","","",0,1);
        return ((List<?>)response.get("items")).stream().map(row -> (Map<?,?>)row)
            .filter(row -> ((Number)row.get("id")).longValue()==jobId).findFirst().orElseThrow();
    }

    MockHttpServletRequest candidateRequest(long candidateId) {
        var request=new MockHttpServletRequest();
        request.setCookies(new Cookie("jobportal_session",sessions.newSession(candidateId)));
        return request;
    }

    @Test
    void pendingOrderDoesNotActivatePriority() {
        Fixture f=fixture();
        createOrder(f);
        assertEquals(0,((Number)publicJob(f.job()).get("is_vip")).intValue());
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM subscriptions WHERE company_id=?",Integer.class,f.company()));
    }

    @Test
    void confirmationUsesOrderSnapshotAndCannotBeRepeated() {
        Fixture f=fixture();
        long orderId=createOrder(f);
        db.update("UPDATE plans SET price=990000,duration_days=90,featured=0 WHERE id=?",f.plan());
        billing.confirmOrder(orderId,f.admin(),"BANK-TEST-0001");
        Map<String,Object> subscription=db.queryForMap("SELECT starts_at,ends_at,featured FROM subscriptions WHERE order_id=?",orderId);
        LocalDateTime start=((Timestamp)subscription.get("starts_at")).toLocalDateTime();
        LocalDateTime end=((Timestamp)subscription.get("ends_at")).toLocalDateTime();
        assertEquals(30,Duration.between(start,end).toDays());
        assertEquals(490000,db.queryForObject("SELECT amount FROM payment_orders WHERE id=?",Long.class,orderId));
        assertEquals(1,((Number)publicJob(f.job()).get("is_vip")).intValue());
        assertThrows(ApiException.class,()->billing.confirmOrder(orderId,f.admin(),"BANK-TEST-0001"));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM subscriptions WHERE order_id=?",Integer.class,orderId));
    }

    @Test
    void expiryRemovesPriorityAndRecommendationsWhileJobStaysVisible() {
        Fixture f=fixture();
        long orderId=createOrder(f);
        billing.confirmOrder(orderId,f.admin(),"BANK-TEST-0002");
        var request=candidateRequest(f.candidate());
        assertEquals(1,((List<?>)candidateApi.recommendations(request)).size());
        LocalDateTime now=db.queryForObject("SELECT CURRENT_TIMESTAMP",Timestamp.class).toLocalDateTime();
        db.update("UPDATE subscriptions SET starts_at=?,ends_at=? WHERE order_id=?",now.minusDays(2),now.minusDays(1),orderId);
        assertEquals(0,((Number)publicJob(f.job()).get("is_vip")).intValue());
        assertEquals(0,((List<?>)candidateApi.recommendations(request)).size());
        assertEquals("OPEN",db.queryForObject("SELECT status FROM jobs WHERE id=?",String.class,f.job()));
    }

    @Test
    void sameBankReceiptCannotActivateTwoDifferentOrders() {
        Fixture f=fixture();
        long first=createOrder(f);
        long second=createOrder(f);
        billing.confirmOrder(first,f.admin(),"BANK-TEST-UNIQUE");
        assertThrows(ApiException.class,()->billing.confirmOrder(second,f.admin(),"bank-test-unique"));
        assertEquals("PENDING",db.queryForObject("SELECT status FROM payment_orders WHERE id=?",String.class,second));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM subscriptions WHERE company_id=?",Integer.class,f.company()));
    }
}
