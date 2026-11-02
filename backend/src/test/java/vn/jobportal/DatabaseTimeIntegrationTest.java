package vn.jobportal;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.json.JsonMapper;

/** Exercises SQL Server clock semantics on an isolated H2 database with a UTC function. */
@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:utctimetest;MODE=MSSQLServer;DATABASE_TO_UPPER=false;DB_CLOSE_DELAY=-1",
    "spring.profiles.active=test","spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa","spring.datasource.password=","spring.sql.init.mode=always",
    "app.sqlserver-utc=true",
    "app.demo-seed=false","SMTP_ENABLED=false","debug=false",
    "app.upload-dir=${java.io.tmpdir}/jobportal-utc-tests",
    "BANK_NAME=Test Bank","BANK_ACCOUNT=TEST-ACCOUNT","BANK_OWNER=Test Owner"
})
@Transactional
public class DatabaseTimeIntegrationTest {
    @Autowired JdbcTemplate db;
    @Autowired DatabaseTime time;
    @Autowired AdminActivityService activity;
    @Autowired AdminController adminApi;
    @Autowired EmployerController employerApi;
    @Autowired BillingController billingApi;
    @Autowired BillingService billing;
    @Autowired PublicController publicApi;
    @Autowired SessionService sessions;
    @Autowired WebApplicationContext context;
    @Autowired JsonMapper json;
    MockMvc mvc;
    private static volatile LocalDateTime fixedUtc;

    public static LocalDateTime utcNow() {
        return fixedUtc==null ? LocalDateTime.now(ZoneOffset.UTC) : fixedUtc;
    }

    @BeforeEach
    void setup() {
        db.execute("CREATE ALIAS IF NOT EXISTS SYSUTCDATETIME FOR 'vn.jobportal.DatabaseTimeIntegrationTest.utcNow'");
        // SQL Server DATETIME2 and H2 TIMESTAMP both have no stored offset. Simulate
        // UTC defaults without changing H2's connection timezone/JDBC interpretation.
        for (String table:List.of("users","jobs","resumes","applications","notifications","job_reports","payment_orders","articles","job_moderation_history")) {
            db.execute("ALTER TABLE "+table+" ALTER COLUMN created_at SET DEFAULT SYSUTCDATETIME()");
        }
        mvc=MockMvcBuilders.webAppContextSetup(context).build();
    }

    @AfterEach
    void resetClock() { fixedUtc=null; }

    record Fixture(long employer,long candidate,long admin,long company,long job,long resume) {}

    long user(String role) {
        String email=UUID.randomUUID()+"@utc.test";
        db.update("INSERT INTO users(email,password_hash,full_name,role) VALUES (?,'test','UTC User',?)",email,role);
        return db.queryForObject("SELECT id FROM users WHERE email=?",Long.class,email);
    }

    Fixture fixture() {
        long employer=user("EMPLOYER"),candidate=user("CANDIDATE"),admin=user("ADMIN");
        db.update("INSERT INTO companies(owner_id,name) VALUES (?,'UTC Company')",employer);
        long company=db.queryForObject("SELECT id FROM companies WHERE owner_id=?",Long.class,employer);
        db.update("INSERT INTO jobs(company_id,title,description,location,category,work_type) VALUES (?,'UTC role','UTC description','Hà Nội','IT','REMOTE')",company);
        long job=db.queryForObject("SELECT id FROM jobs WHERE company_id=?",Long.class,company);
        db.update("INSERT INTO resumes(user_id,title) VALUES (?,'UTC CV')",candidate);
        long resume=db.queryForObject("SELECT id FROM resumes WHERE user_id=?",Long.class,candidate);
        return new Fixture(employer,candidate,admin,company,job,resume);
    }

    Cookie cookie(long userId) { return new Cookie("jobportal_session",sessions.newSession(userId)); }

    MockHttpServletRequest request(long userId) {
        MockHttpServletRequest request=new MockHttpServletRequest();
        request.setCookies(cookie(userId));
        return request;
    }

    @Test
    void adminActivityGroupsUtcEventsByVietnamCalendarDay() {
        fixedUtc=LocalDateTime.of(2026,10,31,18,30);
        Fixture f=fixture();
        db.update("INSERT INTO applications(job_id,resume_id,candidate_id) VALUES (?,?,?)",f.job(),f.resume(),f.candidate());
        Map<String,Object> result=activity.trend("week",false,LocalDate.of(2026,11,1));
        @SuppressWarnings("unchecked")
        List<Map<String,Object>> points=(List<Map<String,Object>>)result.get("points");
        assertEquals(7,points.size());
        assertEquals("2026-11-01",points.get(6).get("key"));
        assertEquals(3L,points.get(6).get("users"));
        assertEquals(1L,points.get(6).get("jobs"));
        assertEquals(1L,points.get(6).get("applications"));
        assertEquals(0L,points.get(5).get("jobs"));
    }

    @Test
    void moderationPersistsOneUtcInstantAndApiHasUtcOffset() throws Exception {
        Fixture f=fixture();
        adminApi.moderateJob(request(f.admin()),f.job(),new AdminController.ModerationInput("BLOCKED","Cần kiểm tra"));
        LocalDateTime jobTime=db.queryForObject("SELECT moderated_at FROM jobs WHERE id=?",(rs,row)->rs.getObject(1,LocalDateTime.class),f.job());
        LocalDateTime historyTime=db.queryForObject("SELECT created_at FROM job_moderation_history WHERE job_id=?",(rs,row)->rs.getObject(1,LocalDateTime.class),f.job());
        assertEquals(jobTime,historyTime);
        assertTrue(Duration.between(jobTime,LocalDateTime.now(ZoneOffset.UTC)).abs().toSeconds()<10);
        String response=mvc.perform(get("/api/admin/jobs/"+f.job()+"/moderation-history").cookie(cookie(f.admin())))
            .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String serialized=json.readTree(response).get(0).get("created_at").asString();
        assertEquals(historyTime.toInstant(ZoneOffset.UTC),Instant.parse(serialized));
    }

    @Test
    void sessionLifetimeAndExpiryUseSameUtcClock() {
        fixedUtc=LocalDateTime.of(2026,10,12,1,30);
        MockHttpServletRequest request=request(user("CANDIDATE"));
        LocalDateTime expires=db.queryForObject("SELECT expires_at FROM sessions",(rs,row)->rs.getObject(1,LocalDateTime.class));
        assertEquals(fixedUtc.plusDays(7),expires);
        assertNotNull(sessions.optional(request));
        db.update("UPDATE sessions SET expires_at=?",fixedUtc.minusSeconds(1));
        assertNull(sessions.optional(request));
    }

    String subscriptionStatus(long employer) {
        List<?> items=(List<?>)((Map<?,?>)billingApi.subscriptions(request(employer))).get("items");
        return String.valueOf(((Map<?,?>)items.get(0)).get("status"));
    }

    @Test
    void subscriptionActivationVipAndListStatusesUseUtc() {
        fixedUtc=LocalDateTime.of(2026,10,12,1,30);
        Fixture f=fixture();
        db.update("INSERT INTO plans(name,description,price,duration_days,featured,enabled) VALUES ('UTC Plan','Test',1000,30,1,1)");
        long plan=db.queryForObject("SELECT id FROM plans WHERE name='UTC Plan'",Long.class);
        long order=((Number)((Map<?,?>)billing.createOrder(f.employer(),plan)).get("id")).longValue();
        billing.confirmOrder(order,f.admin(),"UTC-"+UUID.randomUUID());
        LocalDateTime start=db.queryForObject("SELECT starts_at FROM subscriptions WHERE order_id=?",(rs,row)->rs.getObject(1,LocalDateTime.class),order);
        assertEquals(fixedUtc,start);
        assertEquals("ACTIVE",subscriptionStatus(f.employer()));
        assertEquals(1,((Number)((Map<?,?>)publicApi.job(f.job())).get("is_vip")).intValue());
        String notice=db.queryForObject("SELECT body FROM notifications WHERE user_id=?",String.class,f.employer());
        assertTrue(notice.contains("2026-10-12T08:30"));
        db.update("UPDATE subscriptions SET starts_at=?,ends_at=? WHERE order_id=?",fixedUtc.plusHours(1),fixedUtc.plusHours(2),order);
        assertEquals("SCHEDULED",subscriptionStatus(f.employer()));
        assertEquals(0,((Number)((Map<?,?>)publicApi.job(f.job())).get("is_vip")).intValue());
        db.update("UPDATE subscriptions SET starts_at=?,ends_at=? WHERE order_id=?",fixedUtc.minusHours(2),fixedUtc.minusHours(1),order);
        assertEquals("EXPIRED",subscriptionStatus(f.employer()));
        assertEquals(0,((Number)((Map<?,?>)publicApi.job(f.job())).get("is_vip")).intValue());
    }

    @Test
    void dateOnlyDeadlineAndValidationUseVietnamDayAtUtcBoundary() {
        fixedUtc=LocalDateTime.of(2026,10,11,18,0);
        assertEquals(LocalDate.of(2026,10,12),time.today());
        Fixture f=fixture();
        db.update("UPDATE jobs SET expires_at=? WHERE id=?",time.today(),f.job());
        assertNotNull(publicApi.job(f.job()));
        db.update("UPDATE jobs SET expires_at=? WHERE id=?",time.today().minusDays(1),f.job());
        assertThrows(ApiException.class,()->publicApi.job(f.job()));
        EmployerController.JobInput input=new EmployerController.JobInput("New role","Description",null,null,"Hà Nội","IT","REMOTE",null,null,null,time.today());
        assertDoesNotThrow(()->employerApi.createJob(request(f.employer()),input));
        EmployerController.JobInput expired=new EmployerController.JobInput("New role","Description",null,null,"Hà Nội","IT","REMOTE",null,null,null,time.today().minusDays(1));
        assertThrows(ApiException.class,()->employerApi.createJob(request(f.employer()),expired));
    }

    @Test
    void interviewApiKeepsVietnamCivilTimeThroughHiring() throws Exception {
        Fixture f=fixture();
        LocalDateTime interview=LocalDateTime.of(2027,1,10,9,0);
        db.update("INSERT INTO applications(job_id,resume_id,candidate_id,status,interview_at,interview_place) VALUES (?,?,?,'INTERVIEW',?,'Online')",f.job(),f.resume(),f.candidate(),interview);
        long application=db.queryForObject("SELECT id FROM applications WHERE job_id=?",Long.class,f.job());
        employerApi.updateApplication(request(f.employer()),application,new EmployerController.StatusInput("HIRED",null,null));
        for (long userId:List.of(f.employer(),f.candidate())) {
            String path=userId==f.employer() ? "/api/employer/applications" : "/api/candidate/applications";
            String response=mvc.perform(get(path).cookie(cookie(userId))).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
            String serialized=json.readTree(response).get(0).get("interview_at").asString();
            assertEquals(interview,LocalDateTime.parse(serialized));
            assertFalse(serialized.endsWith("Z"));
        }
        assertEquals(interview,db.queryForObject("SELECT interview_at FROM applications WHERE id=?",(rs,row)->rs.getObject(1,LocalDateTime.class),application));
    }
}
