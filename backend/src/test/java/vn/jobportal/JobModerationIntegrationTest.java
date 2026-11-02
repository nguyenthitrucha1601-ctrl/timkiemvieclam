package vn.jobportal;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.servlet.http.Cookie;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.transaction.annotation.Transactional;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:moderationtest;MODE=MSSQLServer;DATABASE_TO_UPPER=false;DB_CLOSE_DELAY=-1",
    "spring.profiles.active=test","spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa","spring.datasource.password=","spring.sql.init.mode=always","SMTP_ENABLED=false",
    "app.demo-seed=false","debug=false","app.upload-dir=${java.io.tmpdir}/jobportal-moderationtest-uploads",
    "BANK_NAME=Test Bank","BANK_ACCOUNT=TEST-ACCOUNT","BANK_OWNER=Test Owner"
})
@Transactional
class JobModerationIntegrationTest {
    @Autowired JdbcTemplate db;
    @Autowired AdminController adminApi;
    @Autowired EmployerController employerApi;
    @Autowired PublicController publicApi;
    @Autowired CandidateController candidateApi;
    @Autowired BillingService billing;
    @Autowired SessionService sessions;

    record Fixture(long employer,long admin,long candidate,long company,long job,long resume,String location,String category) {}

    Fixture fixture() {
        String suffix=UUID.randomUUID().toString();
        long employer=user("employer"+suffix,"EMPLOYER");
        long admin=user("admin"+suffix,"ADMIN");
        long candidate=user("candidate"+suffix,"CANDIDATE");
        db.update("INSERT INTO companies(owner_id,name,location) VALUES (?,?,?)",employer,"Company "+suffix,"City "+suffix);
        long company=db.queryForObject("SELECT id FROM companies WHERE owner_id=?",Long.class,employer);
        String location="Place "+suffix;
        String category="Category "+suffix;
        db.update("INSERT INTO jobs(company_id,title,description,location,category,work_type) VALUES (?,'React Developer','Build React apps',?,?,'REMOTE')",company,location,category);
        long job=db.queryForObject("SELECT id FROM jobs WHERE company_id=?",Long.class,company);
        db.update("INSERT INTO resumes(user_id,title,skills) VALUES (?,'React CV','React')",candidate);
        long resume=db.queryForObject("SELECT id FROM resumes WHERE user_id=?",Long.class,candidate);
        db.update("INSERT INTO plans(name,description,price,duration_days,featured,enabled) VALUES (?,?,1000,30,1,1)","Plan "+suffix,"Test priority");
        long plan=db.queryForObject("SELECT id FROM plans WHERE name=?",Long.class,"Plan "+suffix);
        long order=((Number)((Map<?,?>)billing.createOrder(employer,plan)).get("id")).longValue();
        billing.confirmOrder(order,admin,"RECEIPT-"+suffix);
        candidateApi.bookmark(request(candidate),job);
        return new Fixture(employer,admin,candidate,company,job,resume,location,category);
    }

    long user(String email,String role) {
        db.update("INSERT INTO users(email,password_hash,full_name,role) VALUES (?,'test','Test User',?)",email+"@test.local",role);
        return db.queryForObject("SELECT id FROM users WHERE email=?",Long.class,email+"@test.local");
    }

    MockHttpServletRequest request(long userId) {
        var request=new MockHttpServletRequest();
        request.setCookies(new Cookie("jobportal_session",sessions.newSession(userId)));
        return request;
    }

    void moderate(Fixture f,String status,String reason) {
        adminApi.moderateJob(request(f.admin()),f.job(),new AdminController.ModerationInput(status,reason));
    }

    boolean containsJob(Object rows,long jobId) {
        return ((List<?>)rows).stream().map(row -> (Map<?,?>)row)
            .anyMatch(row -> ((Number)row.get("id")).longValue()==jobId);
    }

    void assertEligibility(Fixture f,boolean visible) {
        Map<?,?> search=(Map<?,?>)publicApi.jobs("",f.location(),"","","",0,1);
        assertEquals(visible,containsJob(search.get("items"),f.job()));
        assertEquals(visible ? 1L : 0L,((Number)search.get("total")).longValue());
        if (visible) assertEquals(f.job(),((Number)((Map<?,?>)publicApi.job(f.job())).get("id")).longValue());
        else assertEquals(HttpStatus.NOT_FOUND,assertThrows(ApiException.class,()->publicApi.job(f.job())).status());
        assertEquals(visible,containsJob(((Map<?,?>)publicApi.company(f.company())).get("jobs"),f.job()));
        List<?> companies=(List<?>)((Map<?,?>)publicApi.companies("Company",1)).get("items");
        Map<?,?> company=companies.stream().map(row -> (Map<?,?>)row)
            .filter(row -> ((Number)row.get("id")).longValue()==f.company()).findFirst().orElseThrow();
        assertEquals(visible ? 1 : 0,((Number)company.get("job_count")).intValue());
        Map<?,?> filters=(Map<?,?>)publicApi.filters();
        assertEquals(visible,((List<?>)filters.get("locations")).contains(f.location()));
        assertEquals(visible,((List<?>)filters.get("categories")).contains(f.category()));
        assertEquals(visible,containsJob(candidateApi.bookmarks(request(f.candidate())),f.job()));
        assertEquals(visible,containsJob(candidateApi.recommendations(request(f.candidate())),f.job()));
        if (!visible) {
            assertEquals(HttpStatus.NOT_FOUND,assertThrows(ApiException.class,()->candidateApi.bookmark(request(f.candidate()),f.job())).status());
            assertEquals(HttpStatus.NOT_FOUND,assertThrows(ApiException.class,()->candidateApi.apply(request(f.candidate()),new CandidateController.ApplyInput(f.job(),f.resume(),null))).status());
            assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM applications WHERE job_id=?",Integer.class,f.job()));
        }
        // Hiding a job preserves the candidate's saved association for restoration later.
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM bookmarks WHERE job_id=?",Integer.class,f.job()));
    }

    @Test
    void blockedJobIsHiddenEverywhereAndOwnerCannotReopenIt() {
        Fixture f=fixture();
        assertEligibility(f,true);
        moderate(f,"BLOCKED","Thông tin cần kiểm tra");
        assertEquals("OPEN",db.queryForObject("SELECT status FROM jobs WHERE id=?",String.class,f.job()));
        assertEligibility(f,false);
        assertEquals(HttpStatus.CONFLICT,assertThrows(ApiException.class,()->employerApi.jobStatus(request(f.employer()),f.job(),new EmployerController.StatusInput("OPEN",null,null))).status());
        employerApi.jobStatus(request(f.employer()),f.job(),new EmployerController.StatusInput("CLOSED",null,null));
        assertEquals("BLOCKED",db.queryForObject("SELECT moderation_status FROM jobs WHERE id=?",String.class,f.job()));
        assertEquals(HttpStatus.CONFLICT,assertThrows(ApiException.class,()->employerApi.jobStatus(request(f.employer()),f.job(),new EmployerController.StatusInput("OPEN",null,null))).status());
    }

    @Test
    void adminUnblockRestoresEligibleJobAndPreservesAudit() {
        Fixture f=fixture();
        moderate(f,"BLOCKED","  Sai thông tin  ");
        moderate(f,"BLOCKED","Repeated request");
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM job_moderation_history WHERE job_id=?",Integer.class,f.job()));
        moderate(f,"ALLOWED","Đã sửa nội dung");
        assertEligibility(f,true);
        Map<String,Object> state=db.queryForMap("SELECT moderation_reason,moderated_by,moderated_at FROM jobs WHERE id=?",f.job());
        assertEquals("Đã sửa nội dung",state.get("moderation_reason"));
        assertEquals(f.admin(),((Number)state.get("moderated_by")).longValue());
        assertInstanceOf(Timestamp.class,state.get("moderated_at"));
        List<?> history=(List<?>)adminApi.moderationHistory(request(f.admin()),f.job());
        assertEquals(2,history.size());
        assertEquals("ALLOWED",((Map<?,?>)history.get(0)).get("status"));
        assertEquals("Sai thông tin",((Map<?,?>)history.get(1)).get("reason"));
        candidateApi.apply(request(f.candidate()),new CandidateController.ApplyInput(f.job(),f.resume(),null));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM applications WHERE job_id=?",Integer.class,f.job()));
    }

    @Test
    void unblockDoesNotReopenOwnerClosedOrExpiredJobs() {
        Fixture f=fixture();
        moderate(f,"BLOCKED","Review");
        employerApi.jobStatus(request(f.employer()),f.job(),new EmployerController.StatusInput("CLOSED",null,null));
        moderate(f,"ALLOWED","Reviewed");
        assertEligibility(f,false);
        employerApi.jobStatus(request(f.employer()),f.job(),new EmployerController.StatusInput("OPEN",null,null));
        db.update("UPDATE jobs SET expires_at=? WHERE id=?",LocalDate.now().minusDays(1),f.job());
        moderate(f,"BLOCKED","Review again");
        moderate(f,"ALLOWED","Reviewed again");
        assertEligibility(f,false);
    }

    @Test
    void lockingEmployerHidesJobsAndUnlockRestoresEligibility() {
        Fixture f=fixture();
        MockHttpServletRequest employerSession=request(f.employer());
        adminApi.userStatus(request(f.admin()),f.employer(),new AdminController.TextInput("LOCKED"));
        assertNull(sessions.optional(employerSession));
        assertEligibility(f,false);
        assertEquals("OPEN",db.queryForObject("SELECT status FROM jobs WHERE id=?",String.class,f.job()));
        assertEquals("ALLOWED",db.queryForObject("SELECT moderation_status FROM jobs WHERE id=?",String.class,f.job()));
        adminApi.userStatus(request(f.admin()),f.employer(),new AdminController.TextInput("ACTIVE"));
        assertEligibility(f,true);
        candidateApi.apply(request(f.candidate()),new CandidateController.ApplyInput(f.job(),f.resume(),null));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM applications WHERE job_id=?",Integer.class,f.job()));
    }

    @Test
    void unlockingEmployerDoesNotOverrideBlockCloseOrExpiry() {
        Fixture f=fixture();
        moderate(f,"BLOCKED","Must remain blocked");
        adminApi.userStatus(request(f.admin()),f.employer(),new AdminController.TextInput("LOCKED"));
        adminApi.userStatus(request(f.admin()),f.employer(),new AdminController.TextInput("ACTIVE"));
        assertEligibility(f,false);
        assertEquals("BLOCKED",db.queryForObject("SELECT moderation_status FROM jobs WHERE id=?",String.class,f.job()));
        moderate(f,"ALLOWED","Reviewed");
        employerApi.jobStatus(request(f.employer()),f.job(),new EmployerController.StatusInput("CLOSED",null,null));
        adminApi.userStatus(request(f.admin()),f.employer(),new AdminController.TextInput("LOCKED"));
        adminApi.userStatus(request(f.admin()),f.employer(),new AdminController.TextInput("ACTIVE"));
        assertEligibility(f,false);
        employerApi.jobStatus(request(f.employer()),f.job(),new EmployerController.StatusInput("OPEN",null,null));
        db.update("UPDATE jobs SET expires_at=? WHERE id=?",LocalDate.now().minusDays(1),f.job());
        adminApi.userStatus(request(f.admin()),f.employer(),new AdminController.TextInput("LOCKED"));
        adminApi.userStatus(request(f.admin()),f.employer(),new AdminController.TextInput("ACTIVE"));
        assertEligibility(f,false);
    }

    @Test
    void moderationRequiresAdminReasonAndExistingJob() {
        Fixture f=fixture();
        assertEquals(HttpStatus.FORBIDDEN,assertThrows(ApiException.class,()->adminApi.moderateJob(request(f.employer()),f.job(),new AdminController.ModerationInput("BLOCKED","Reason"))).status());
        assertEquals(HttpStatus.BAD_REQUEST,assertThrows(ApiException.class,()->adminApi.moderateJob(request(f.admin()),f.job(),new AdminController.ModerationInput("BLOCKED"," "))).status());
        assertEquals(HttpStatus.NOT_FOUND,assertThrows(ApiException.class,()->adminApi.moderateJob(request(f.admin()),Long.MAX_VALUE,new AdminController.ModerationInput("BLOCKED","Reason"))).status());
        adminApi.closeJob(request(f.admin()),f.job(),new AdminController.ModerationReason("Legacy API blocks too"));
        assertEquals("OPEN",db.queryForObject("SELECT status FROM jobs WHERE id=?",String.class,f.job()));
        assertEligibility(f,false);
    }
}
