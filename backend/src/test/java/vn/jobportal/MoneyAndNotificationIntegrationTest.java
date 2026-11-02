package vn.jobportal;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;
import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties={
    "spring.profiles.active=test",
    "spring.datasource.url=jdbc:h2:mem:moneyandnotificationtest;MODE=MSSQLServer;DATABASE_TO_UPPER=false;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa", "spring.datasource.password=", "spring.sql.init.mode=always",
    "app.demo-seed=false", "SMTP_ENABLED=false", "debug=false",
    "app.upload-dir=${java.io.tmpdir}/jobportal-money-notification-tests",
    "BANK_NAME=Test Bank", "BANK_ACCOUNT=TEST-ACCOUNT", "BANK_OWNER=Test Owner"
})
@Transactional
class MoneyAndNotificationIntegrationTest {
    private static final long MAX_MONEY = 99999999999999L;
    private final JsonMapper json = JsonMapper.builder().build();

    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;
    @Autowired SessionService sessions;
    @Autowired CandidateController candidateApi;
    @Autowired EmployerController employerApi;
    @Autowired BillingService billing;
    MockMvc mvc;

    record User(long id, Cookie cookie) {}
    record Employer(User user, long company) {}

    @BeforeEach
    void setUpHttpValidation() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    User user(String role) {
        String email = UUID.randomUUID() + "@test.local";
        db.update("INSERT INTO users(email,password_hash,full_name,role) VALUES (?,'test',?,?)",
            email, "Nguyễn Thị Hà", role);
        long id = db.queryForObject("SELECT id FROM users WHERE email=?", Long.class, email);
        return new User(id, new Cookie("jobportal_session", sessions.newSession(id)));
    }

    Employer employer() {
        User user = user("EMPLOYER");
        db.update("INSERT INTO companies(owner_id,name) VALUES (?,?)", user.id(), "Công ty Việt Nam");
        return new Employer(user, db.queryForObject("SELECT id FROM companies WHERE owner_id=?", Long.class, user.id()));
    }

    MockHttpServletRequest request(User user) {
        var request = new MockHttpServletRequest();
        request.setCookies(user.cookie());
        return request;
    }

    Map<String,Object> jobInput(Long min, Long max) {
        Map<String,Object> input = new LinkedHashMap<>();
        input.put("title", "Kỹ sư phần mềm");
        input.put("description", "Phát triển ứng dụng tìm việc làm");
        input.put("location", "Hồ Chí Minh");
        input.put("category", "Công nghệ thông tin");
        input.put("workType", "REMOTE");
        input.put("salaryMin", min);
        input.put("salaryMax", max);
        return input;
    }

    long job(Employer employer) throws Exception {
        mvc.perform(post("/api/employer/jobs").cookie(employer.user().cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(jobInput(1000L, 2000L)))).andExpect(status().isOk());
        return db.queryForObject("SELECT id FROM jobs WHERE company_id=?", Long.class, employer.company());
    }

    Map<String,Object> planInput(BigDecimal price) {
        Map<String,Object> input = new LinkedHashMap<>();
        input.put("name", "Gói ưu tiên");
        input.put("description", "Hỗ trợ tuyển dụng");
        input.put("price", price);
        input.put("durationDays", 30);
        input.put("featured", true);
        input.put("enabled", true);
        return input;
    }

    long plan(User admin) throws Exception {
        mvc.perform(post("/api/admin/plans").cookie(admin.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(planInput(BigDecimal.valueOf(1000))))).andExpect(status().isOk());
        return db.queryForObject("SELECT MAX(id) FROM plans", Long.class);
    }

    static Stream<Arguments> invalidSalaries() {
        return Stream.of(
            Arguments.of("salaryMin", MAX_MONEY + 1), Arguments.of("salaryMax", MAX_MONEY + 1),
            Arguments.of("salaryMin", Long.MAX_VALUE), Arguments.of("salaryMax", Long.MAX_VALUE),
            Arguments.of("salaryMin", -1L), Arguments.of("salaryMax", -1L),
            Arguments.of("salaryMin", new BigDecimal("1.5")), Arguments.of("salaryMax", new BigDecimal("1.5"))
        );
    }

    @ParameterizedTest(name="salary rejected for create and update: {0}={1}")
    @MethodSource("invalidSalaries")
    void salaryOutsideColumnRangeReturnsBadRequestWithoutChanges(String field, Number value) throws Exception {
        Employer employer = employer();
        long job = job(employer);
        Map<String,Object> input = jobInput(null, null);
        input.put(field, value);
        mvc.perform(post("/api/employer/jobs").cookie(employer.user().cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(input))).andExpect(status().isBadRequest());
        mvc.perform(put("/api/employer/jobs/{id}", job).cookie(employer.user().cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(input))).andExpect(status().isBadRequest());
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM jobs WHERE company_id=?", Integer.class, employer.company()));
        assertEquals(1000L, db.queryForObject("SELECT salary_min FROM jobs WHERE id=?", Long.class, job));
        assertEquals(2000L, db.queryForObject("SELECT salary_max FROM jobs WHERE id=?", Long.class, job));
    }

    static Stream<Arguments> validSalaries() {
        return Stream.of(Arguments.of(null, null), Arguments.of(0L, MAX_MONEY), Arguments.of(MAX_MONEY, MAX_MONEY));
    }

    @ParameterizedTest(name="salary boundary accepted: {0} to {1}")
    @MethodSource("validSalaries")
    void nullableAndBoundarySalariesArePreservedOnCreateAndUpdate(Long min, Long max) throws Exception {
        Employer employer = employer();
        Map<String,Object> input = jobInput(min, max);
        mvc.perform(post("/api/employer/jobs").cookie(employer.user().cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(input))).andExpect(status().isOk());
        long job = db.queryForObject("SELECT id FROM jobs WHERE company_id=?", Long.class, employer.company());
        assertEquals(min, db.queryForObject("SELECT salary_min FROM jobs WHERE id=?", Long.class, job));
        assertEquals(max, db.queryForObject("SELECT salary_max FROM jobs WHERE id=?", Long.class, job));
        // Give the update different saved values so its exact persistence is checked too.
        db.update("UPDATE jobs SET salary_min=10,salary_max=20 WHERE id=?", job);
        mvc.perform(put("/api/employer/jobs/{id}", job).cookie(employer.user().cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(input))).andExpect(status().isOk());
        assertEquals(min, db.queryForObject("SELECT salary_min FROM jobs WHERE id=?", Long.class, job));
        assertEquals(max, db.queryForObject("SELECT salary_max FROM jobs WHERE id=?", Long.class, job));
    }

    static Stream<Arguments> invalidPrices() {
        return Stream.of(
            Arguments.of(new BigDecimal("100000000000000")), Arguments.of(new BigDecimal("1.5")),
            Arguments.of(new BigDecimal("0.01")), Arguments.of(new BigDecimal("-1")), Arguments.of((Object)null)
        );
    }

    @ParameterizedTest(name="price rejected for create and update: {0}")
    @MethodSource("invalidPrices")
    void invalidPriceReturnsBadRequestWithoutRoundingOrChanges(BigDecimal price) throws Exception {
        User admin = user("ADMIN");
        long plan = plan(admin);
        long count = db.queryForObject("SELECT COUNT(*) FROM plans", Long.class);
        mvc.perform(post("/api/admin/plans").cookie(admin.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(planInput(price)))).andExpect(status().isBadRequest());
        mvc.perform(put("/api/admin/plans/{id}", plan).cookie(admin.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(planInput(price)))).andExpect(status().isBadRequest());
        assertEquals(count, db.queryForObject("SELECT COUNT(*) FROM plans", Long.class));
        assertEquals(1000L, db.queryForObject("SELECT price FROM plans WHERE id=?", Long.class, plan));
    }

    static Stream<BigDecimal> validPrices() {
        return Stream.of(BigDecimal.ZERO, BigDecimal.valueOf(MAX_MONEY));
    }

    @ParameterizedTest(name="whole VND boundary accepted: {0}")
    @MethodSource("validPrices")
    void wholeVndPriceBoundariesArePreservedOnCreateAndUpdate(BigDecimal price) throws Exception {
        User admin = user("ADMIN");
        mvc.perform(post("/api/admin/plans").cookie(admin.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(planInput(price)))).andExpect(status().isOk());
        long plan = db.queryForObject("SELECT MAX(id) FROM plans", Long.class);
        assertEquals(price.longValueExact(), db.queryForObject("SELECT price FROM plans WHERE id=?", Long.class, plan));
        db.update("UPDATE plans SET price=1000 WHERE id=?", plan);
        mvc.perform(put("/api/admin/plans/{id}", plan).cookie(admin.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(planInput(price)))).andExpect(status().isOk());
        assertEquals(price.longValueExact(), db.queryForObject("SELECT price FROM plans WHERE id=?", Long.class, plan));
    }

    @Test
    void applicationStatusAndPaymentNotificationsPreserveVietnameseText() throws Exception {
        Employer employer = employer();
        User candidate = user("CANDIDATE");
        User admin = user("ADMIN");
        long job = job(employer);
        db.update("INSERT INTO resumes(user_id,title) VALUES (?,?)", candidate.id(), "Hồ sơ ứng tuyển");
        long resume = db.queryForObject("SELECT id FROM resumes WHERE user_id=?", Long.class, candidate.id());
        candidateApi.apply(request(candidate), new CandidateController.ApplyInput(job, resume, "Mong được hợp tác"));
        assertEquals("Ứng viên mới", db.queryForObject("SELECT title FROM notifications WHERE user_id=?", String.class, employer.user().id()));
        assertEquals("Có ứng viên mới cho vị trí: Kỹ sư phần mềm",
            db.queryForObject("SELECT body FROM notifications WHERE user_id=?", String.class, employer.user().id()));

        long application = db.queryForObject("SELECT id FROM applications WHERE job_id=?", Long.class, job);
        employerApi.updateApplication(request(employer.user()), application, new EmployerController.StatusInput("VIEWED", null, null));
        assertEquals("Cập nhật ứng tuyển", db.queryForObject("SELECT title FROM notifications WHERE user_id=?", String.class, candidate.id()));
        assertEquals("Hồ sơ ứng tuyển Kỹ sư phần mềm đã chuyển sang trạng thái Đã xem",
            db.queryForObject("SELECT body FROM notifications WHERE user_id=?", String.class, candidate.id()));

        long plan = plan(admin);
        long order = ((Number)((Map<?,?>)billing.createOrder(employer.user().id(), plan)).get("id")).longValue();
        billing.confirmOrder(order, admin.id(), "BANK-" + UUID.randomUUID());
        Map<String,Object> notification = db.queryForMap("SELECT title,body FROM notifications WHERE user_id=? ORDER BY id DESC OFFSET 0 ROWS FETCH NEXT 1 ROWS ONLY", employer.user().id());
        assertEquals("Gói dịch vụ đã kích hoạt", notification.get("title"));
        assertTrue(String.valueOf(notification.get("body")).startsWith("Đã xác nhận chuyển khoản cho đơn JP"));
    }
}
