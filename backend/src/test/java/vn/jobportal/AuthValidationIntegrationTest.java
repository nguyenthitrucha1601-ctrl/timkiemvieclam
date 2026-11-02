package vn.jobportal;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import jakarta.servlet.http.Cookie;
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
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties={
    "spring.profiles.active=test",
    "spring.datasource.url=jdbc:h2:mem:authvalidationtest;MODE=MSSQLServer;DATABASE_TO_UPPER=false;DB_CLOSE_DELAY=-1",
    "spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa", "spring.datasource.password=",
    "app.demo-seed=false", "SMTP_ENABLED=false", "app.cookie-secure=false",
    "app.upload-dir=${java.io.tmpdir}/jobportal-auth-validation-tests", "debug=false"
})
@Transactional
class AuthValidationIntegrationTest {
    private static final String TEST_PASSWORD = "validation-test-password";
    private static final BCryptPasswordEncoder ENCODER = new BCryptPasswordEncoder();
    private static final String TEST_HASH = ENCODER.encode(TEST_PASSWORD);
    private final JsonMapper json = JsonMapper.builder().build();

    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;
    @Autowired SessionService sessions;
    MockMvc mvc;

    record UserFixture(long id, String email, Cookie cookie) {}

    @BeforeEach
    void setUpHttpValidation() {
        mvc = MockMvcBuilders.webAppContextSetup(context).build();
    }

    static Stream<String> invalidNewPasswords() {
        return Stream.of(null, "", "        ", "1234567", "a".repeat(73), "ấ".repeat(25));
    }

    static Stream<Arguments> invalidRegistrationFields() {
        return Stream.of(
            Arguments.of("email", null), Arguments.of("email", "   "),
            Arguments.of("email", "invalid-email"),
            Arguments.of("email", "a".repeat(56) + "@" + "b".repeat(63) + "." + "c".repeat(40)),
            Arguments.of("fullName", null), Arguments.of("fullName", "   "),
            Arguments.of("fullName", "n".repeat(121)),
            Arguments.of("role", null), Arguments.of("role", "  "),
            Arguments.of("role", "ADMIN"), Arguments.of("role", "UNKNOWN")
        );
    }

    static Stream<String> invalidCompanyNames() {
        return Stream.of(null, "", "    ", "c".repeat(161));
    }

    static Stream<String> tooLongPasswords() {
        return Stream.of("a".repeat(73), "ấ".repeat(25));
    }

    static Stream<String> validBoundaryPasswords() {
        return Stream.of("12345678", "a".repeat(72), "ấ".repeat(24));
    }

    Map<String,Object> registration() {
        Map<String,Object> input = new LinkedHashMap<>();
        input.put("email", "registration-" + UUID.randomUUID() + "@test.local");
        input.put("password", TEST_PASSWORD);
        input.put("fullName", "Test Candidate");
        input.put("role", "CANDIDATE");
        return input;
    }

    MvcResult register(Map<String,Object> input) throws Exception {
        return mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(input))).andReturn();
    }

    void assertRejectedRegistration(Map<String,Object> input) throws Exception {
        long usersBefore = count("users");
        long companiesBefore = count("companies");
        long sessionsBefore = count("sessions");
        MvcResult result = register(input);
        assertEquals(400, result.getResponse().getStatus());
        assertNull(result.getResponse().getHeader(HttpHeaders.SET_COOKIE));
        assertEquals(usersBefore, count("users"));
        assertEquals(companiesBefore, count("companies"));
        assertEquals(sessionsBefore, count("sessions"));
    }

    long count(String table) {
        return db.queryForObject("SELECT COUNT(*) FROM " + table, Long.class);
    }

    Cookie cookie(MvcResult result) {
        String header = result.getResponse().getHeader(HttpHeaders.SET_COOKIE);
        assertNotNull(header);
        assertTrue(header.contains("HttpOnly"));
        assertTrue(header.contains("SameSite=Lax"));
        return new Cookie("jobportal_session", header.split(";", 2)[0].split("=", 2)[1]);
    }

    UserFixture userFixture() {
        String email = "existing-" + UUID.randomUUID() + "@test.local";
        db.update("INSERT INTO users(email,password_hash,full_name,role) VALUES (?,?,'Existing Candidate','CANDIDATE')", email, TEST_HASH);
        long id = db.queryForObject("SELECT id FROM users WHERE email=?", Long.class, email);
        return new UserFixture(id, email, new Cookie("jobportal_session", sessions.newSession(id)));
    }

    @Test
    void missingRegistrationPasswordReturnsBadRequestWithoutDatabaseChanges() throws Exception {
        Map<String,Object> input = registration();
        input.remove("password");
        assertRejectedRegistration(input);
    }

    @ParameterizedTest(name="registration password validation case {index}")
    @MethodSource("invalidNewPasswords")
    void invalidRegistrationPasswordReturnsBadRequestWithoutDatabaseChanges(String password) throws Exception {
        Map<String,Object> input = registration();
        input.put("password", password);
        assertRejectedRegistration(input);
    }

    @ParameterizedTest(name="registration field validation case {index}")
    @MethodSource("invalidRegistrationFields")
    void invalidRegistrationFieldReturnsBadRequestWithoutDatabaseChanges(String field, String value) throws Exception {
        Map<String,Object> input = registration();
        input.put(field, value);
        assertRejectedRegistration(input);
    }

    @ParameterizedTest(name="employer company validation case {index}")
    @MethodSource("invalidCompanyNames")
    void invalidEmployerCompanyReturnsBadRequestWithoutDatabaseChanges(String name) throws Exception {
        Map<String,Object> input = registration();
        input.put("role", "EMPLOYER");
        input.put("companyName", name);
        assertRejectedRegistration(input);
    }

    @Test
    void candidateRegistrationNormalizesTextBeforeCheckingColumnLimitsAndCreatesSession() throws Exception {
        String email = "a".repeat(55) + "@" + "b".repeat(63) + "." + "c".repeat(40);
        String fullName = "n".repeat(120);
        String password = "  password with spaces  ";
        Map<String,Object> input = registration();
        input.put("email", "  " + email.toUpperCase(java.util.Locale.ROOT) + "  ");
        input.put("fullName", "  " + fullName + "  ");
        input.put("role", "  candidate  ");
        input.put("password", password);
        MvcResult result = register(input);
        assertEquals(201, result.getResponse().getStatus());
        Map<String,Object> saved = db.queryForMap("SELECT id,email,full_name,role,password_hash FROM users WHERE email=?", email);
        assertEquals(fullName, saved.get("full_name"));
        assertEquals("CANDIDATE", saved.get("role"));
        assertTrue(ENCODER.matches(password, String.valueOf(saved.get("password_hash"))));
        assertFalse(ENCODER.matches(password.strip(), String.valueOf(saved.get("password_hash"))));
        long id = ((Number)saved.get("id")).longValue();
        assertEquals(0, db.queryForObject("SELECT COUNT(*) FROM companies WHERE owner_id=?", Integer.class, id));
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM sessions WHERE user_id=?", Integer.class, id));
        mvc.perform(get("/api/auth/me").cookie(cookie(result))).andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(email)).andExpect(jsonPath("$.fullName").value(fullName));
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("email", " " + email.toUpperCase(java.util.Locale.ROOT) + " ", "password", password))))
            .andExpect(status().isOk()).andExpect(header().exists(HttpHeaders.SET_COOKIE));
    }

    @Test
    void employerRegistrationCreatesTrimmedCompanyAndDuplicateEmailReturnsConflict() throws Exception {
        Map<String,Object> input = registration();
        String company = "c".repeat(160);
        input.put("role", " employer ");
        input.put("companyName", "  " + company + "  ");
        MvcResult result = register(input);
        assertEquals(201, result.getResponse().getStatus());
        long id = db.queryForObject("SELECT id FROM users WHERE email=?", Long.class, input.get("email"));
        assertEquals(company, db.queryForObject("SELECT name FROM companies WHERE owner_id=?", String.class, id));
        mvc.perform(get("/api/auth/me").cookie(cookie(result))).andExpect(status().isOk())
            .andExpect(jsonPath("$.role").value("EMPLOYER"));
        input.put("email", "  " + String.valueOf(input.get("email")).toUpperCase(java.util.Locale.ROOT) + "  ");
        assertEquals(409, register(input).getResponse().getStatus());
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM companies WHERE owner_id=?", Integer.class, id));
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM sessions WHERE user_id=?", Integer.class, id));
    }

    @ParameterizedTest(name="password boundary accepted case {index}")
    @MethodSource("validBoundaryPasswords")
    void validPasswordBoundariesRegisterAndLogin(String password) throws Exception {
        Map<String,Object> input = registration();
        input.put("password", password);
        assertEquals(201, register(input).getResponse().getStatus());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("email", input.get("email"), "password", password))))
            .andExpect(status().isOk());
    }

    @ParameterizedTest(name="password change validation case {index}")
    @MethodSource("invalidNewPasswords")
    void invalidNewPasswordDoesNotChangeHashOrRevokeSessions(String password) throws Exception {
        UserFixture user = userFixture();
        sessions.newSession(user.id());
        Map<String,Object> input = new LinkedHashMap<>();
        input.put("currentPassword", TEST_PASSWORD);
        input.put("newPassword", password);
        mvc.perform(post("/api/auth/password").cookie(user.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(input))).andExpect(status().isBadRequest());
        assertEquals(TEST_HASH, db.queryForObject("SELECT password_hash FROM users WHERE id=?", String.class, user.id()));
        assertEquals(2, db.queryForObject("SELECT COUNT(*) FROM sessions WHERE user_id=?", Integer.class, user.id()));
    }

    @ParameterizedTest(name="BCrypt input length rejected case {index}")
    @MethodSource("tooLongPasswords")
    void oversizedLoginAndCurrentPasswordsReturnBadRequest(String password) throws Exception {
        UserFixture user = userFixture();
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("email", user.email(), "password", password))))
            .andExpect(status().isBadRequest());
        mvc.perform(post("/api/auth/password").cookie(user.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("currentPassword", password, "newPassword", "new-test-password"))))
            .andExpect(status().isBadRequest());
        assertEquals(TEST_HASH, db.queryForObject("SELECT password_hash FROM users WHERE id=?", String.class, user.id()));
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM sessions WHERE user_id=?", Integer.class, user.id()));
    }

    @Test
    void successfulPasswordChangeKeepsCurrentSessionAndRevokesOtherSession() throws Exception {
        UserFixture user = userFixture();
        Cookie other = new Cookie("jobportal_session", sessions.newSession(user.id()));
        String newPassword = "ấ".repeat(24);
        mvc.perform(post("/api/auth/password").cookie(user.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("currentPassword", TEST_PASSWORD, "newPassword", newPassword))))
            .andExpect(status().isOk());
        assertTrue(ENCODER.matches(newPassword, db.queryForObject("SELECT password_hash FROM users WHERE id=?", String.class, user.id())));
        assertEquals(1, db.queryForObject("SELECT COUNT(*) FROM sessions WHERE user_id=?", Integer.class, user.id()));
        mvc.perform(get("/api/auth/me").cookie(user.cookie())).andExpect(status().isOk());
        mvc.perform(get("/api/auth/me").cookie(other)).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("email", user.email(), "password", TEST_PASSWORD))))
            .andExpect(status().isUnauthorized());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("email", user.email(), "password", newPassword))))
            .andExpect(status().isOk());
    }

    @Test
    void profileUsesTrimmedColumnLengthAndRejectsBlankOrOversizedName() throws Exception {
        UserFixture user = userFixture();
        String name = "n".repeat(120);
        mvc.perform(patch("/api/auth/profile").cookie(user.cookie()).contentType(MediaType.APPLICATION_JSON)
            .content(json.writeValueAsString(Map.of("fullName", "  " + name + "  "))))
            .andExpect(status().isOk()).andExpect(jsonPath("$.fullName").value(name));
        for (String invalid : new String[]{"   ", "n".repeat(121)}) {
            mvc.perform(patch("/api/auth/profile").cookie(user.cookie()).contentType(MediaType.APPLICATION_JSON)
                .content(json.writeValueAsString(Map.of("fullName", invalid))))
                .andExpect(status().isBadRequest());
        }
        assertEquals(name, db.queryForObject("SELECT full_name FROM users WHERE id=?", String.class, user.id()));
    }
}
