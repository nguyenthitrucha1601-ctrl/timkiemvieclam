package vn.jobportal;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import jakarta.servlet.RequestDispatcher;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Profile;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.BadSqlGrammarException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.context.WebApplicationContext;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties={
    "spring.profiles.active=test,legacy13,contract-test",
    "spring.datasource.url=${LEGACY13_TEST_URL:jdbc:h2:mem:apicontracttest;MODE=MSSQLServer;DATABASE_TO_UPPER=false;DB_CLOSE_DELAY=-1}",
    "spring.datasource.driver-class-name=${LEGACY13_TEST_DRIVER:org.h2.Driver}","spring.datasource.username=${LEGACY13_TEST_USER:sa}","spring.datasource.password=${LEGACY13_TEST_PASSWORD:}",
    "spring.sql.init.mode=${LEGACY13_TEST_INIT:always}","spring.sql.init.schema-locations=classpath:legacy13-h2.sql",
    "app.demo-seed=false","SMTP_ENABLED=false","debug=false","logging.level.vn.jobportal.ApiErrors=OFF",
    "app.upload-dir=${java.io.tmpdir}/jobportal-api-contract-tests"
})
@Import(ApiContractIntegrationTest.FaultController.class)
@Transactional
class ApiContractIntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired OriginFilter origin;
    MockMvc mvc;
    final JsonMapper json=JsonMapper.builder().build();
    @BeforeEach void setup() { mvc=MockMvcBuilders.webAppContextSetup(context).addFilters(origin).build(); }

    Map<?,?> payload(MvcResult result) throws Exception {
        Map<?,?> payload=json.readValue(result.getResponse().getContentAsString(StandardCharsets.UTF_8),Map.class);
        assertEquals(Set.of("success","message","data","errorCode"),payload.keySet());
        assertInstanceOf(String.class,payload.get("message"));
        return payload;
    }
    void failure(ResultActions result,int status,String code) throws Exception {
        MvcResult response=result.andExpect(status().is(status)).andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON)).andReturn();
        Map<?,?> payload=payload(response);
        assertEquals(false,payload.get("success")); assertNull(payload.get("data")); assertEquals(code,payload.get("errorCode"));
        String body=response.getResponse().getContentAsString(StandardCharsets.UTF_8);
        for (String secret:new String[]{"private-marker","SQLException","SELECT MatKhau","stackTrace","org.springframework"}) assertFalse(body.contains(secret),body);
    }

    @Test void publicObjectsAndListsUseExactlyFourFields() throws Exception {
        Map<?,?> object=payload(mvc.perform(get("/api/capabilities")).andExpect(status().isOk()).andReturn());
        assertEquals(true,object.get("success")); assertNull(object.get("errorCode")); assertEquals("legacy13",((Map<?,?>)object.get("data")).get("schema"));
        Map<?,?> page=payload(mvc.perform(get("/api/jobs")).andExpect(status().isOk()).andReturn());
        assertEquals(0,((Number)((Map<?,?>)page.get("data")).get("total")).intValue());
    }
    @Test void createdResponsePreservesStatusCookieAndMessage() throws Exception {
        var result=mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"contract@test.local\",\"password\":\"Password123!\",\"fullName\":\"Ứng viên\",\"role\":\"CANDIDATE\"}"))
            .andExpect(status().isCreated()).andReturn();
        assertTrue(result.getResponse().getHeader("Set-Cookie").contains("HttpOnly"));
        assertEquals("CANDIDATE",((Map<?,?>)payload(result).get("data")).get("role"));
        assertEquals("Đã lưu.",payload(mvc.perform(get("/api/__contract/message")).andReturn()).get("message"));
    }
    @Test void businessErrorsKeepHttpStatusAndVietnameseMessage() throws Exception {
        failure(mvc.perform(get("/api/auth/me")),401,"AUTHENTICATION_REQUIRED");
        failure(mvc.perform(get("/api/jobs/99999999")),404,"NOT_FOUND");
    }
    @Test void bodyValidationIsLocalizedAndDoesNotEchoInput() throws Exception {
        var result=mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"valid@test.local\",\"password\":\"Password123!\",\"fullName\":\" \",\"role\":\"CANDIDATE\"}"));
        failure(result,400,"VALIDATION_ERROR");
        assertEquals("Họ tên không được để trống.",payload(result.andReturn()).get("message"));
    }
    @Test void malformedJsonWrongTypesAndNullBodiesAreBadRequests() throws Exception {
        for (String body:new String[]{"{private-marker", "null", "{\"email\":[],\"password\":\"Password123!\"}"})
            failure(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body)),400,"INVALID_REQUEST_BODY");
    }
    @Test void queryAndPathValidationHaveConsistentErrors() throws Exception {
        failure(mvc.perform(get("/api/jobs").param("page","wrong")),400,"INVALID_PARAMETER");
        failure(mvc.perform(get("/api/jobs/wrong")),400,"INVALID_PARAMETER");
        failure(mvc.perform(get("/api/jobs").param("page","0")),400,"VALIDATION_ERROR");
    }
    @Test void unknownApiAndWrongMethodsAreNotServerErrors() throws Exception {
        failure(mvc.perform(get("/api/does-not-exist")),404,"NOT_FOUND");
        var result=mvc.perform(get("/api/auth/login")); failure(result,405,"METHOD_NOT_ALLOWED");
        assertTrue(result.andReturn().getResponse().getHeader("Allow").contains("POST"));
    }
    @Test void unsupportedContentAndMissingMultipartFileAreBadRequests() throws Exception {
        failure(mvc.perform(post("/api/auth/login").contentType(MediaType.TEXT_PLAIN).content("private-marker")),415,"UNSUPPORTED_MEDIA_TYPE");
        failure(mvc.perform(multipart("/api/files/resumes/1")),400,"INVALID_PARAMETER");
        failure(mvc.perform(get("/api/__contract/upload-limit")),400,"FILE_TOO_LARGE");
    }
    @Test void duplicateAndForeignKeyErrorsDoNotExposeSqlDetails() throws Exception {
        failure(mvc.perform(get("/api/__contract/duplicate")),409,"DUPLICATE_DATA");
        failure(mvc.perform(get("/api/__contract/foreign-key")),409,"DATA_INTEGRITY_VIOLATION");
    }
    @Test void databaseAndUnexpectedFailuresAreSanitized() throws Exception {
        failure(mvc.perform(get("/api/__contract/database")),500,"DATABASE_ERROR");
        failure(mvc.perform(get("/api/__contract/unexpected")),500,"INTERNAL_ERROR");
    }
    @Test void servletErrorsUseTheSameEnvelope() throws Exception {
        failure(mvc.perform(get("/error").requestAttr(RequestDispatcher.ERROR_STATUS_CODE,500).requestAttr(RequestDispatcher.ERROR_MESSAGE,"private-marker")),500,"INTERNAL_ERROR");
    }
    @Test void originRejectionIsJsonAndOccursBeforeController() throws Exception {
        failure(mvc.perform(post("/api/auth/login").header("Origin","https://untrusted.test").contentType(MediaType.APPLICATION_JSON).content("{}")),403,"ORIGIN_FORBIDDEN");
    }
    @Test void fileDownloadAndNoContentRemainUnwrapped() throws Exception {
        mvc.perform(get("/api/__contract/file")).andExpect(status().isOk()).andExpect(content().contentType(MediaType.APPLICATION_OCTET_STREAM)).andExpect(content().bytes(new byte[]{1,2,3}));
        mvc.perform(get("/api/__contract/no-content")).andExpect(status().isNoContent()).andExpect(content().string(""));
    }
    @Test void existingEnvelopeIsNotWrappedAgainAndJsonStringIsValid() throws Exception {
        var existing=payload(mvc.perform(get("/api/__contract/envelope")).andReturn());
        assertEquals(1,((Number)((Map<?,?>)existing.get("data")).get("id")).intValue());
        assertEquals("text",payload(mvc.perform(get("/api/__contract/string")).andReturn()).get("data"));
    }
    @Test void explicitErrorStatusCannotBecomeSuccessEnvelope() throws Exception {
        failure(mvc.perform(get("/api/__contract/raw-error")),400,"INVALID_REQUEST");
    }

    /** Fault injection exists only in this test profile, never in the packaged application. */
    @RestController @Profile("contract-test") @RequestMapping("/api/__contract")
    public static class FaultController {
        private final JdbcTemplate db;
        public FaultController(JdbcTemplate db) { this.db=db; }
        @GetMapping("/message") public Object message() { return Map.of("message","Đã lưu."); }
        @GetMapping("/unexpected") public Object unexpected() { throw new IllegalStateException("private-marker internal stack"); }
        @GetMapping("/database") public Object database() { throw new BadSqlGrammarException("internal","SELECT MatKhau",new SQLException("private-marker")); }
        @GetMapping("/foreign-key") public Object foreignKey() { db.update("INSERT INTO NhaTuyenDung(MaNTD,MaCongTy) VALUES (-1,-1)"); return null; }
        @GetMapping("/duplicate") public Object duplicate() { db.update("INSERT INTO DanhMucNghe(TenDanhMuc) VALUES ('Contract Duplicate')"); db.update("INSERT INTO DanhMucNghe(TenDanhMuc) VALUES ('Contract Duplicate')"); return null; }
        @GetMapping("/upload-limit") public Object upload() { throw new MaxUploadSizeExceededException(5*1024*1024); }
        @GetMapping("/file") public ResponseEntity<?> file() { return ResponseEntity.ok().contentType(MediaType.APPLICATION_OCTET_STREAM).body(new byte[]{1,2,3}); }
        @GetMapping("/no-content") public ResponseEntity<?> empty() { return ResponseEntity.noContent().build(); }
        @GetMapping("/envelope") public Object envelope() { return ApiResponse.ok(Map.of("id",1),"Thành công."); }
        @GetMapping(value="/string",produces="application/json") public String string() { return "text"; }
        @GetMapping("/raw-error") public ResponseEntity<?> rawError() { return ResponseEntity.badRequest().body(Map.of("message","private-marker")); }
    }
}
