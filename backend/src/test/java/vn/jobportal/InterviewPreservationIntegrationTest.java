package vn.jobportal;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.servlet.http.Cookie;
import java.sql.Timestamp;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

@SpringBootTest(properties={
    "spring.datasource.url=jdbc:h2:mem:interviewtest;MODE=MSSQLServer;DATABASE_TO_UPPER=false;DB_CLOSE_DELAY=-1",
    "spring.profiles.active=test","spring.datasource.driver-class-name=org.h2.Driver",
    "spring.datasource.username=sa","spring.datasource.password=","spring.sql.init.mode=always",
    "app.upload-dir=${java.io.tmpdir}/jobportal-interview-tests",
    "app.demo-seed=false","SMTP_ENABLED=false","debug=false"
})
@Transactional
@RecordApplicationEvents
class InterviewPreservationIntegrationTest {
    @Autowired JdbcTemplate db;
    @Autowired SessionService sessions;
    @Autowired WebApplicationContext context;
    @Autowired ApplicationEvents events;
    MockMvc mvc;
    static final LocalDateTime INTERVIEW_TIME=LocalDateTime.of(2027,1,10,9,0);
    record Fixture(long employer,long candidate,long application,Cookie cookie) {}

    @BeforeEach
    void setup() {
        mvc=MockMvcBuilders.webAppContextSetup(context).build();
    }

    long user(String role) {
        String email=UUID.randomUUID()+"@interview.test";
        db.update("INSERT INTO users(email,password_hash,full_name,role) VALUES (?,'test','Interview Test',?)",email,role);
        return db.queryForObject("SELECT id FROM users WHERE email=?",Long.class,email);
    }

    Fixture fixture(String state) {
        long employer=user("EMPLOYER");
        long candidate=user("CANDIDATE");
        db.update("INSERT INTO companies(owner_id,name) VALUES (?,'Interview Company')",employer);
        long company=db.queryForObject("SELECT id FROM companies WHERE owner_id=?",Long.class,employer);
        db.update("INSERT INTO jobs(company_id,title,description,location,category,work_type) VALUES (?,'Interview Role','Role description','Ha Noi','IT','ONSITE')",company);
        long job=db.queryForObject("SELECT id FROM jobs WHERE company_id=?",Long.class,company);
        db.update("INSERT INTO resumes(user_id,title) VALUES (?,'Interview CV')",candidate);
        long resume=db.queryForObject("SELECT id FROM resumes WHERE user_id=?",Long.class,candidate);
        db.update("INSERT INTO applications(job_id,resume_id,candidate_id,status,interview_at,interview_place) VALUES (?,?,?,?,?,?)",
            job,resume,candidate,state,state.equals("INTERVIEW") ? Timestamp.valueOf(INTERVIEW_TIME) : null,
            state.equals("INTERVIEW") ? "Online meeting" : null);
        long application=db.queryForObject("SELECT id FROM applications WHERE job_id=?",Long.class,job);
        return new Fixture(employer,candidate,application,new Cookie("jobportal_session",sessions.newSession(employer)));
    }

    void update(Fixture f,String payload,int expectedStatus) throws Exception {
        mvc.perform(patch("/api/employer/applications/"+f.application()).cookie(f.cookie())
            .contentType(MediaType.APPLICATION_JSON).content(payload)).andExpect(status().is(expectedStatus));
    }

    void assertSavedInterview(Fixture f,String state) {
        Map<String,Object> row=db.queryForMap("SELECT status,interview_at,interview_place FROM applications WHERE id=?",f.application());
        assertEquals(state,row.get("status"));
        assertEquals(INTERVIEW_TIME,((Timestamp)row.get("interview_at")).toLocalDateTime());
        assertEquals("Online meeting",row.get("interview_place"));
    }

    EmailService.EmailEvent emailEvent() {
        return events.stream(EmailService.EmailEvent.class).findFirst().orElseThrow();
    }

    @Test
    void hiredWithOmittedInterviewFieldsPreservesScheduleAndEmailVariables() throws Exception {
        Fixture f=fixture("INTERVIEW");
        update(f,"{\"status\":\"HIRED\"}",200);
        assertSavedInterview(f,"HIRED");
        assertEquals(INTERVIEW_TIME.toString(),emailEvent().variables().get("interviewAt"));
        assertEquals("Online meeting",emailEvent().variables().get("interviewPlace"));
        assertEquals("Trúng tuyển",emailEvent().variables().get("status"));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id=?",Integer.class,f.candidate()));
    }

    @Test
    void rejectionWithLegacyNullInterviewFieldsPreservesSchedule() throws Exception {
        Fixture f=fixture("INTERVIEW");
        update(f,"{\"status\":\"REJECTED\",\"interviewAt\":null,\"interviewPlace\":null}",200);
        assertSavedInterview(f,"REJECTED");
        assertEquals(INTERVIEW_TIME.toString(),emailEvent().variables().get("interviewAt"));
        assertEquals("Online meeting",emailEvent().variables().get("interviewPlace"));
    }

    @Test
    void transitionIntoInterviewStoresScheduleAndPublishesNormalizedValues() throws Exception {
        Fixture f=fixture("VIEWED");
        update(f,"{\"status\":\"INTERVIEW\",\"interviewAt\":\"2027-01-10T09:00:00\",\"interviewPlace\":\"  Online meeting  \"}",200);
        assertSavedInterview(f,"INTERVIEW");
        assertEquals("Online meeting",emailEvent().variables().get("interviewPlace"));
        String notice=db.queryForObject("SELECT body FROM notifications WHERE user_id=?",String.class,f.candidate());
        assertTrue(notice.contains(INTERVIEW_TIME.toString()));
        assertTrue(notice.endsWith("Online meeting"));
    }

    @Test
    void resultUpdateCannotSilentlyReplaceInterviewSchedule() throws Exception {
        Fixture f=fixture("INTERVIEW");
        update(f,"{\"status\":\"HIRED\",\"interviewAt\":\"2027-01-11T10:00:00\",\"interviewPlace\":\"Elsewhere\"}",400);
        assertSavedInterview(f,"INTERVIEW");
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id=?",Integer.class,f.candidate()));
        assertEquals(0,events.stream(EmailService.EmailEvent.class).count());
    }

    @Test
    void interviewRequiresCompleteSchedule() throws Exception {
        Fixture f=fixture("VIEWED");
        update(f,"{\"status\":\"INTERVIEW\",\"interviewPlace\":\"Online\"}",400);
        update(f,"{\"status\":\"INTERVIEW\",\"interviewAt\":\"2027-01-10T09:00:00\",\"interviewPlace\":\"   \"}",400);
        assertEquals("VIEWED",db.queryForObject("SELECT status FROM applications WHERE id=?",String.class,f.application()));
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id=?",Integer.class,f.candidate()));
    }

    @Test
    void forbiddenTransitionLeavesInterviewAndNotificationUntouched() throws Exception {
        Fixture f=fixture("INTERVIEW");
        update(f,"{\"status\":\"VIEWED\"}",400);
        assertSavedInterview(f,"INTERVIEW");
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id=?",Integer.class,f.candidate()));
    }

    @Test
    void anotherEmployerCannotChangeOrEraseInterview() throws Exception {
        Fixture f=fixture("INTERVIEW");
        Cookie other=new Cookie("jobportal_session",sessions.newSession(user("EMPLOYER")));
        mvc.perform(patch("/api/employer/applications/"+f.application()).cookie(other)
            .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"REJECTED\"}")).andExpect(status().isNotFound());
        assertSavedInterview(f,"INTERVIEW");
    }
}

