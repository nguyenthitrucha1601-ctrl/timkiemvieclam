package vn.jobportal;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import jakarta.servlet.http.Cookie;
import java.nio.file.*;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.web.servlet.*;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest(properties={
    "spring.profiles.active=test,legacy13",
    "spring.datasource.url=${LEGACY13_TEST_URL:jdbc:h2:mem:legacy13test;MODE=MSSQLServer;DATABASE_TO_UPPER=false;DB_CLOSE_DELAY=-1}",
    "spring.datasource.driver-class-name=${LEGACY13_TEST_DRIVER:org.h2.Driver}","spring.datasource.username=${LEGACY13_TEST_USER:sa}","spring.datasource.password=${LEGACY13_TEST_PASSWORD:}",
    "spring.sql.init.mode=${LEGACY13_TEST_INIT:always}","spring.sql.init.schema-locations=classpath:legacy13-h2.sql",
    "app.demo-seed=false","SMTP_ENABLED=false","debug=false","app.upload-dir=${java.io.tmpdir}/jobportal-legacy13-tests"
})
@Transactional
class Legacy13IntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired JdbcTemplate db;
    @Autowired SessionService sessions;
    MockMvc mvc;
    final JsonMapper json=JsonMapper.builder().build();
    record Fixture(long candidate,long employer,long otherEmployer,long admin,long company,long job,long resume,Cookie candidateCookie,Cookie employerCookie,Cookie adminCookie) {}
    final List<Path> files=new ArrayList<>();
    @BeforeEach void setup() { mvc=MockMvcBuilders.webAppContextSetup(context).build(); }
    @AfterEach void cleanFiles() throws Exception { for (Path file:files) Files.deleteIfExists(file); }
    long user(String role) {
        String email=UUID.randomUUID()+"@test.local";
        db.update("INSERT INTO NguoiDung(Email,MatKhau,HoTen,VaiTro) VALUES (?,'Legacy123!','Test User',?)",email,role);
        return db.queryForObject("SELECT MaNguoiDung FROM NguoiDung WHERE Email=?",Long.class,email);
    }
    Cookie cookie(long id) { return new Cookie("jobportal_session",sessions.newSession(id)); }
    Fixture fixture() {
        long candidate=user("UngVien"),employer=user("NhaTuyenDung"),other=user("NhaTuyenDung"),admin=user("Admin");
        db.update("INSERT INTO UngVien(MaUngVien) VALUES (?)",candidate);
        String companyName="Company "+UUID.randomUUID();
        db.update("INSERT INTO CongTy(TenCongTy) VALUES (?)",companyName);
        long company=db.queryForObject("SELECT MaCongTy FROM CongTy WHERE TenCongTy=?",Long.class,companyName);
        db.update("INSERT INTO NhaTuyenDung(MaNTD,MaCongTy) VALUES (?,?),(?,?)",employer,company,other,company);
        db.update("INSERT INTO DanhMucNghe(TenDanhMuc) VALUES ('Software')");
        long category=db.queryForObject("SELECT MaDanhMuc FROM DanhMucNghe WHERE TenDanhMuc='Software'",Long.class);
        db.update("INSERT INTO DiaDiem(TinhThanhPho,QuanHuyen) VALUES ('Test City','District')");
        long location=db.queryForObject("SELECT MaDiaDiem FROM DiaDiem WHERE TinhThanhPho='Test City'",Long.class);
        db.update("INSERT INTO TinTuyenDung(MaNTD,MaDanhMuc,MaDiaDiem,TieuDe,MoTaCongViec,LoaiHinh,NgayHetHan) VALUES (?,?,?,'Developer','Build apps','Toan thoi gian',?)",employer,category,location,LocalDate.now().plusDays(5).atTime(23,59));
        long job=db.queryForObject("SELECT MaTin FROM TinTuyenDung WHERE MaNTD=?",Long.class,employer);
        db.update("INSERT INTO HoSo(MaUngVien,TenHoSo) VALUES (?,'Candidate CV')",candidate);
        long resume=db.queryForObject("SELECT MaHoSo FROM HoSo WHERE MaUngVien=?",Long.class,candidate);
        return new Fixture(candidate,employer,other,admin,company,job,resume,cookie(candidate),cookie(employer),cookie(admin));
    }
    ResultActions send(String method,String path,Cookie cookie,Object body) throws Exception {
        var builder= switch(method) { case "POST" -> post(path); case "PUT" -> put(path); case "DELETE" -> delete(path); default -> patch(path); };
        if (cookie!=null) builder.cookie(cookie);
        if (body!=null) builder.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body));
        return mvc.perform(builder);
    }
    ResultActions apply(Fixture f,long resume) throws Exception { return send("POST","/api/candidate/applications",f.candidateCookie(),Map.of("jobId",f.job(),"resumeId",resume,"message","Ứng tuyển kiểm thử")); }
    long application(Fixture f) { return db.queryForObject("SELECT MaUngTuyen FROM UngTuyen WHERE MaTin=?",Long.class,f.job()); }

    long publicJob(Fixture source,String title,LocalDateTime posted) {
        long employer=user("NhaTuyenDung");
        String name="Public company "+UUID.randomUUID();
        db.update("INSERT INTO CongTy(TenCongTy) VALUES (?)",name);
        long company=db.queryForObject("SELECT MaCongTy FROM CongTy WHERE TenCongTy=?",Long.class,name);
        db.update("INSERT INTO NhaTuyenDung(MaNTD,MaCongTy) VALUES (?,?)",employer,company);
        db.update("INSERT INTO TinTuyenDung(MaNTD,MaDanhMuc,MaDiaDiem,TieuDe,LoaiHinh,NgayDang,NgayHetHan) SELECT ?,MaDanhMuc,MaDiaDiem,?,'Toan thoi gian',?,NgayHetHan FROM TinTuyenDung WHERE MaTin=?",employer,title,Timestamp.valueOf(posted),source.job());
        return db.queryForObject("SELECT MaTin FROM TinTuyenDung WHERE MaNTD=?",Long.class,employer);
    }

    void subscribeJob(long job,int plan,LocalDateTime start,LocalDateTime end) {
        var owner=db.queryForMap("SELECT j.MaNTD AS employer,n.MaCongTy AS company FROM TinTuyenDung j JOIN NhaTuyenDung n ON n.MaNTD=j.MaNTD WHERE j.MaTin=?",job);
        String reference="TEST-"+UUID.randomUUID();
        db.update("INSERT INTO GoiDichVuDonHang(MaNTD,MaGoi,TenGoi,SoTien,SoNgay,NoiBat,MaThamChieu,PhuongThuc,TrangThai) VALUES (?,?,?,0,60,1,?,'BANK','PAID')",owner.get("employer"),plan,plan==3 ? "Gói Doanh Nghiệp VIP" : "Gói Tuyển Dụng Nổi Bật",reference);
        long order=db.queryForObject("SELECT MaDon FROM GoiDichVuDonHang WHERE MaThamChieu=?",Long.class,reference);
        db.update("INSERT INTO GoiDichVuDangKy(MaCongTy,MaDon,TenGoi,NoiBat,BatDau,KetThuc) VALUES (?,?,?,1,?,?)",owner.get("company"),order,plan==3 ? "Gói Doanh Nghiệp VIP" : "Gói Tuyển Dụng Nổi Bật",Timestamp.valueOf(start),Timestamp.valueOf(end));
    }

    @Test void sampleCompanyJobsArePublicAcrossListsAndDetails() throws Exception {
        var f=fixture();
        for (String company:List.of("Công ty TNHH Giải pháp Số An Hòa","Công ty TNHH Giáo dục Khai Minh","Công ty TNHH Thương mại Sông Việt")) {
            db.update("UPDATE CongTy SET TenCongTy=? WHERE MaCongTy=?",company,f.company());
            mvc.perform(get("/api/jobs").param("keyword","Developer")).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1)).andExpect(jsonPath("$.data.items[0].company_name").value(company));
            mvc.perform(get("/api/jobs/"+f.job())).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.company_name").value(company));
            mvc.perform(get("/api/companies").param("keyword",company)).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.total").value(1)).andExpect(jsonPath("$.data.items[0].name").value(company))
                .andExpect(jsonPath("$.data.items[0].job_count").value(1));
            mvc.perform(get("/api/companies/"+f.company())).andExpect(status().isOk())
                .andExpect(jsonPath("$.data.company.name").value(company)).andExpect(jsonPath("$.data.jobs.length()").value(1));
        }
    }

    @Test void vipPriorityUsesActiveSubscriptionsAndPostingTime() throws Exception {
        var f=fixture();
        var now=LocalDateTime.now();
        db.update("UPDATE CongTy SET TenCongTy=? WHERE MaCongTy=?","Công ty TNHH Giải pháp Số An Hòa",f.company());
        db.update("UPDATE TinTuyenDung SET NgayDang=? WHERE MaTin=?",Timestamp.valueOf(now.minusDays(3)),f.job());
        subscribeJob(f.job(),3,now.minusDays(1),now.plusDays(1));
        long newerVip=publicJob(f,"Newer VIP",now.minusDays(2));
        subscribeJob(newerVip,3,now.minusDays(1),now.plusDays(1));
        long featured=publicJob(f,"Featured",now.minusDays(1));
        subscribeJob(featured,2,now.minusDays(1),now.plusDays(1));
        long normal=publicJob(f,"Newest normal",now);
        long expiredVip=publicJob(f,"Expired VIP",now.minusHours(1));
        subscribeJob(expiredVip,3,now.minusDays(30),now.minusDays(1));
        long scheduledVip=publicJob(f,"Scheduled VIP",now.minusHours(2));
        subscribeJob(scheduledVip,3,now.plusDays(1),now.plusDays(2));
        mvc.perform(get("/api/jobs")).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.total").value(6))
            .andExpect(jsonPath("$.data.items[0].id").value(newerVip)).andExpect(jsonPath("$.data.items[0].is_vip").value(2))
            .andExpect(jsonPath("$.data.items[1].id").value(f.job())).andExpect(jsonPath("$.data.items[1].is_vip").value(2))
            .andExpect(jsonPath("$.data.items[2].id").value(featured)).andExpect(jsonPath("$.data.items[2].is_vip").value(1))
            .andExpect(jsonPath("$.data.items[3].id").value(normal)).andExpect(jsonPath("$.data.items[3].is_vip").value(0))
            .andExpect(jsonPath("$.data.items[4].id").value(expiredVip)).andExpect(jsonPath("$.data.items[4].is_vip").value(0))
            .andExpect(jsonPath("$.data.items[5].id").value(scheduledVip)).andExpect(jsonPath("$.data.items[5].is_vip").value(0));
    }

    @Test void sampleCompanyVisibilityStillRejectsClosedExpiredAndLockedJobs() throws Exception {
        var f=fixture();
        var now=LocalDateTime.now();
        db.update("UPDATE CongTy SET TenCongTy=? WHERE MaCongTy=?","Công ty TNHH Giải pháp Số An Hòa",f.company());
        subscribeJob(f.job(),3,now.minusDays(1),now.plusDays(1));
        for (String status:List.of("Da dong","Het han")) {
            db.update("UPDATE TinTuyenDung SET TrangThai=? WHERE MaTin=?",status,f.job());
            mvc.perform(get("/api/jobs")).andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
            mvc.perform(get("/api/jobs/"+f.job())).andExpect(status().isNotFound());
            mvc.perform(get("/api/companies/"+f.company())).andExpect(status().isOk()).andExpect(jsonPath("$.data.jobs.length()").value(0));
        }
        db.update("UPDATE TinTuyenDung SET TrangThai='Dang tuyen',NgayDang=?,NgayHetHan=? WHERE MaTin=?",Timestamp.valueOf(LocalDate.now().minusDays(2).atStartOfDay()),Timestamp.valueOf(LocalDate.now().minusDays(1).atTime(23,59)),f.job());
        mvc.perform(get("/api/jobs")).andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(get("/api/jobs/"+f.job())).andExpect(status().isNotFound());
        db.update("UPDATE TinTuyenDung SET NgayHetHan=? WHERE MaTin=?",Timestamp.valueOf(LocalDate.now().atStartOfDay()),f.job());
        mvc.perform(get("/api/jobs")).andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(1));
        db.update("UPDATE NguoiDung SET TrangThai='Khoa' WHERE MaNguoiDung=?",f.employer());
        mvc.perform(get("/api/jobs")).andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(get("/api/jobs/"+f.job())).andExpect(status().isNotFound());
        mvc.perform(get("/api/companies/"+f.company())).andExpect(status().isOk()).andExpect(jsonPath("$.data.jobs.length()").value(0));
    }

    @Test void employersCanOnlyListAndUpdateTheirOwnCompany() throws Exception {
        var f=fixture();
        String foreignName="Foreign "+UUID.randomUUID();
        db.update("INSERT INTO CongTy(TenCongTy) VALUES (?)",foreignName);
        long foreign=db.queryForObject("SELECT MaCongTy FROM CongTy WHERE TenCongTy=?",Long.class,foreignName);
        db.update("UPDATE NhaTuyenDung SET MaCongTy=? WHERE MaNTD=?",foreign,f.otherEmployer());
        mvc.perform(get("/api/employer/companies").cookie(f.employerCookie())).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()").value(1)).andExpect(jsonPath("$.data[0].id").value(f.company()));
        mvc.perform(get("/api/employer/companies").cookie(cookie(f.otherEmployer()))).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()").value(1)).andExpect(jsonPath("$.data[0].id").value(foreign));
        send("PUT","/api/employer/companies/"+foreign,f.employerCookie(),Map.of("name","Unauthorized change"))
            .andExpect(status().isNotFound());
        send("DELETE","/api/employer/companies/"+foreign,f.employerCookie(),null).andExpect(status().isNotFound());
        assertEquals(foreignName,db.queryForObject("SELECT TenCongTy FROM CongTy WHERE MaCongTy=?",String.class,foreign));
        send("PUT","/api/employer/companies/"+f.company(),f.employerCookie(),Map.of("name","Updated own company","size","10-50"))
            .andExpect(status().isOk());
        mvc.perform(get("/api/employer/company").cookie(f.employerCookie())).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.name").value("Updated own company")).andExpect(jsonPath("$.data.size").value("10-50"));
        send("PUT","/api/employer/companies/"+f.company(),f.candidateCookie(),Map.of("name","Forbidden"))
            .andExpect(status().isForbidden());
    }
    @Test void employerCannotCreateOrDeleteLinkedCompany() throws Exception {
        var f=fixture();
        int count=db.queryForObject("SELECT COUNT(*) FROM CongTy",Integer.class);
        send("POST","/api/employer/companies",f.employerCookie(),Map.of("name","Orphan company"))
            .andExpect(status().isConflict());
        send("DELETE","/api/employer/companies/"+f.company(),f.employerCookie(),null).andExpect(status().isConflict());
        assertEquals(count,db.queryForObject("SELECT COUNT(*) FROM CongTy",Integer.class));
        assertEquals(f.company(),db.queryForObject("SELECT MaCongTy FROM NhaTuyenDung WHERE MaNTD=?",Long.class,f.employer()));
    }
    @Test void newEmployerHasOwnCompanyAndNoInheritedVipOrOrders() throws Exception {
        var f=fixture();
        subscribeJob(f.job(),3,LocalDateTime.now().minusDays(1),LocalDateTime.now().plusDays(30));
        String email=UUID.randomUUID()+"@new-employer.test";
        send("POST","/api/auth/register",null,Map.of("email",email,"password","NewEmployer123!","fullName","New employer","role","EMPLOYER","companyName","New company"))
            .andExpect(status().isCreated());
        long employer=db.queryForObject("SELECT MaNguoiDung FROM NguoiDung WHERE Email=?",Long.class,email);
        Cookie session=cookie(employer);
        long company=db.queryForObject("SELECT MaCongTy FROM NhaTuyenDung WHERE MaNTD=?",Long.class,employer);
        assertNotEquals(f.company(),company);
        mvc.perform(get("/api/employer/subscriptions").cookie(session)).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.items.length()").value(0)).andExpect(jsonPath("$.data.orders.length()").value(0));
        mvc.perform(get("/api/employer/companies").cookie(session)).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.length()").value(1)).andExpect(jsonPath("$.data[0].id").value(company));
        send("POST","/api/employer/orders",session,Map.of("planId",3,"method","BANK"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("PENDING"));
        mvc.perform(get("/api/employer/subscriptions").cookie(session)).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.items.length()").value(0)).andExpect(jsonPath("$.data.orders[0].status").value("PENDING"));
    }
    @Test void schemaHasThirteenCoreTablesAndBillingExtension() {
        assertEquals(15,db.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA IN ('PUBLIC','dbo') AND TABLE_TYPE='BASE TABLE'",Integer.class));
        mvcResultCapabilities();
    }
    @Test void billingOrderNeedsRealAdminConfirmationAndCannotBeConfirmedTwice() throws Exception {
        var f=fixture();
        mvc.perform(get("/api/plans")).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.items[1].price").value(1500000));
        send("POST","/api/employer/orders",f.candidateCookie(),Map.of("planId",2,"method","BANK"))
            .andExpect(status().isForbidden());
        send("POST","/api/employer/orders",f.employerCookie(),Map.of("planId",2,"method","VISA"))
            .andExpect(status().isBadRequest());
        send("POST","/api/employer/orders",f.employerCookie(),Map.of("planId",2,"method","MOMO"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.status").value("PENDING"));
        long order=db.queryForObject("SELECT MaDon FROM GoiDichVuDonHang WHERE MaNTD=?",Long.class,f.employer());
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM GoiDichVuDangKy",Integer.class));
        send("PATCH","/api/admin/orders/"+order+"/confirm",f.employerCookie(),Map.of("transactionReference","VCB123456"))
            .andExpect(status().isForbidden());
        send("PATCH","/api/admin/orders/"+order+"/confirm",f.adminCookie(),Map.of("transactionReference","VCB123456"))
            .andExpect(status().isOk());
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM GoiDichVuDangKy WHERE MaCongTy=?",Integer.class,f.company()));
        mvc.perform(get("/api/jobs")).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.items[0].is_vip").value(1));
        mvc.perform(get("/api/employer/subscriptions").cookie(f.employerCookie()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.orders[0].status").value("PAID"))
            .andExpect(jsonPath("$.data.items[0].status").value("ACTIVE"));
        send("PATCH","/api/admin/orders/"+order+"/confirm",f.adminCookie(),Map.of("transactionReference","VCB999999"))
            .andExpect(status().isConflict());
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM GoiDichVuDangKy",Integer.class));
    }
    @Test void adminActivityShowsDailyMonthlyYearlyBucketsAndRequiresAdmin() throws Exception {
        var f=fixture();
        apply(f,f.resume()).andExpect(status().isOk());
        db.update("UPDATE NguoiDung SET NgayTao=? WHERE MaNguoiDung=?",
            Timestamp.valueOf(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")).minusMonths(1).atTime(12,0)),f.candidate());
        mvc.perform(get("/api/admin/activity?period=week")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/admin/activity?period=week").cookie(f.candidateCookie())).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/activity?period=week").cookie(f.adminCookie()))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.data.points.length()").value(7))
            .andExpect(jsonPath("$.data.points[6].jobs").value(1))
            .andExpect(jsonPath("$.data.points[6].applications").value(1));
        mvc.perform(get("/api/admin/activity?period=month").cookie(f.adminCookie()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.points.length()").value(12))
            .andExpect(jsonPath("$.data.points[10].users").value(1));
        mvc.perform(get("/api/admin/activity?period=year").cookie(f.adminCookie()))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.points.length()").value(5));
        mvc.perform(get("/api/admin/activity?period=invalid").cookie(f.adminCookie()))
            .andExpect(status().isBadRequest());
    }
    void mvcResultCapabilities() { assertDoesNotThrow(()->mvc.perform(get("/api/capabilities")).andExpect(status().isOk()).andExpect(jsonPath("$.data.schema").value("legacy13"))); }
    @Test void existingPlaintextLoginAndBcryptLoginUseSameCookieContract() throws Exception {
        var f=fixture(); String email=db.queryForObject("SELECT Email FROM NguoiDung WHERE MaNguoiDung=?",String.class,f.candidate());
        var result=send("POST","/api/auth/login",null,Map.of("email",email,"password","Legacy123!")).andExpect(status().isOk()).andExpect(jsonPath("$.data.role").value("CANDIDATE")).andReturn();
        assertTrue(result.getResponse().getHeader("Set-Cookie").contains("HttpOnly"));
        assertEquals("Legacy123!",db.queryForObject("SELECT MatKhau FROM NguoiDung WHERE MaNguoiDung=?",String.class,f.candidate()));
        db.update("UPDATE NguoiDung SET MatKhau=? WHERE MaNguoiDung=?",new BCryptPasswordEncoder().encode("Bcrypt123!"),f.candidate());
        send("POST","/api/auth/login",null,Map.of("email",email,"password","Bcrypt123!")).andExpect(status().isOk());
        send("POST","/api/auth/login",null,Map.of("email",email,"password","wrong")).andExpect(status().isUnauthorized());
    }
    @Test void registrationCreatesRoleRecordsAndUsesBcrypt() throws Exception {
        send("POST","/api/auth/register",null,Map.of("email","candidate@test.local","password","Password123!","fullName","Ứng viên","role","CANDIDATE")).andExpect(status().isCreated());
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM UngVien",Integer.class));
        assertTrue(db.queryForObject("SELECT MatKhau FROM NguoiDung WHERE Email='candidate@test.local'",String.class).startsWith("$2"));
        send("POST","/api/auth/register",null,Map.of("email","employer@test.local","password","Password123!","fullName","Nhà tuyển dụng","role","EMPLOYER","companyName","Công ty thử nghiệm")).andExpect(status().isCreated());
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM NhaTuyenDung",Integer.class));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM NhaTuyenDung n JOIN CongTy c ON c.MaCongTy=n.MaCongTy WHERE c.TenCongTy=?",Integer.class,"Công ty thử nghiệm"));
    }
    @Test void invalidRegistrationDoesNotLeavePartialRows() throws Exception {
        send("POST","/api/auth/register",null,Map.of("email","invalid@test.local","password","Password123!","fullName","x".repeat(91),"role","CANDIDATE")).andExpect(status().isBadRequest());
        send("POST","/api/auth/register",null,Map.of("email","admin@test.local","password","Password123!","fullName","Admin","role","ADMIN")).andExpect(status().isBadRequest());
        send("POST","/api/auth/register",null,Map.of("email","utf8@test.local","password","ấ".repeat(25),"fullName","Candidate","role","CANDIDATE")).andExpect(status().isBadRequest());
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM NguoiDung",Integer.class));
    }
    @Test void publicSearchCountsOnlyEligibleJobsAndFiltersActualColumns() throws Exception {
        var f=fixture();
        mvc.perform(get("/api/jobs").param("keyword","Build").param("location","Test City").param("district","District").param("workType","Toan thoi gian"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(1))
            .andExpect(jsonPath("$.data.items[0].expires_at").value(LocalDate.now().plusDays(5).toString()))
            .andExpect(jsonPath("$.data.items[0].skills").isArray());
        mvc.perform(get("/api/companies")).andExpect(status().isOk()).andExpect(jsonPath("$.data.items[0].job_count").value(1));
        mvc.perform(get("/api/companies/"+f.company())).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.company.id").value(f.company()))
            .andExpect(jsonPath("$.data.jobs[0].id").value(f.job()));
        mvc.perform(get("/api/filters")).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.categories[0]").value("Software"))
            .andExpect(jsonPath("$.data.districtsByLocation['Test City'][0]").value("District"));
        db.update("UPDATE TinTuyenDung SET NgayDang=?,NgayHetHan=? WHERE MaTin=?",LocalDate.now().minusDays(3).atStartOfDay(),LocalDate.now().minusDays(1).atStartOfDay(),f.job());
        mvc.perform(get("/api/jobs")).andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(get("/api/jobs/"+f.job())).andExpect(status().isNotFound());
        apply(f,f.resume()).andExpect(status().isNotFound());
    }
    @Test void employerCanUpdateOnlyItsCompanyWithValidatedFields() throws Exception {
        var f=fixture();
        var body=Map.of("name","Công ty phần mềm thử nghiệm","description","Mô tả doanh nghiệp","location","Quận 1, TP. Hồ Chí Minh",
            "website","https://example.test","size","50-100 nhân viên","industry","Công nghệ thông tin");
        send("PUT","/api/employer/company",f.employerCookie(),body).andExpect(status().isOk());
        assertEquals("Công ty phần mềm thử nghiệm",db.queryForObject("SELECT TenCongTy FROM CongTy WHERE MaCongTy=?",String.class,f.company()));
        assertEquals("Công nghệ thông tin",db.queryForObject("SELECT NganhNghe FROM CongTy WHERE MaCongTy=?",String.class,f.company()));
        send("PUT","/api/employer/company",f.candidateCookie(),body).andExpect(status().isForbidden());
        var invalid=new HashMap<>(body); invalid.put("website","example.test");
        send("PUT","/api/employer/company",f.employerCookie(),invalid).andExpect(status().isBadRequest());
    }
    @Test void bookmarkHideAndRestorePreservesAssociation() throws Exception {
        var f=fixture();
        send("POST","/api/candidate/bookmarks/"+f.job(),f.candidateCookie(),null).andExpect(status().isOk());
        send("POST","/api/candidate/bookmarks/"+f.job(),f.candidateCookie(),null).andExpect(status().isOk());
        db.update("UPDATE NguoiDung SET TrangThai='Khoa' WHERE MaNguoiDung=?",f.employer());
        mvc.perform(get("/api/candidate/bookmarks").cookie(f.candidateCookie())).andExpect(jsonPath("$.data.length()").value(0));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM YeuThich",Integer.class));
        db.update("UPDATE NguoiDung SET TrangThai='HoatDong' WHERE MaNguoiDung=?",f.employer());
        mvc.perform(get("/api/candidate/bookmarks").cookie(f.candidateCookie())).andExpect(jsonPath("$.data.length()").value(1));
    }
    @Test void applicationsUseResumeJobUniquenessAndCreateUnicodeNotification() throws Exception {
        var f=fixture(); apply(f,f.resume()).andExpect(status().isOk()); apply(f,f.resume()).andExpect(status().isConflict());
        db.update("INSERT INTO HoSo(MaUngVien,TenHoSo) VALUES (?,'Another CV')",f.candidate());
        long second=db.queryForObject("SELECT MAX(MaHoSo) FROM HoSo",Long.class);
        apply(f,second).andExpect(status().isOk());
        assertEquals(2,db.queryForObject("SELECT COUNT(*) FROM UngTuyen",Integer.class));
        assertTrue(db.queryForObject("SELECT TOP 1 NoiDung FROM ThongBao WHERE MaNguoiDung=?",String.class,f.employer()).contains("ứng tuyển"));
    }
    @Test void savedHistoryIncludesUnavailableJobsOnlyForTheOwnerWhenRequested() throws Exception {
        var f=fixture();
        send("POST","/api/candidate/bookmarks/"+f.job(),f.candidateCookie(),null).andExpect(status().isOk());
        String path="/api/candidate/bookmarks";
        mvc.perform(get(path).cookie(f.candidateCookie()).param("includeUnavailable","true"))
            .andExpect(jsonPath("$.data[0].availability").value("OPEN"))
            .andExpect(jsonPath("$.data[0].saved_at").isNotEmpty());
        db.update("UPDATE NguoiDung SET TrangThai='Khoa' WHERE MaNguoiDung=?",f.employer());
        mvc.perform(get(path).cookie(f.candidateCookie())).andExpect(jsonPath("$.data.length()").value(0));
        mvc.perform(get(path).cookie(f.candidateCookie()).param("includeUnavailable","true"))
            .andExpect(jsonPath("$.data[0].availability").value("UNAVAILABLE"));
        db.update("UPDATE NguoiDung SET TrangThai='HoatDong' WHERE MaNguoiDung=?",f.employer());
        db.update("UPDATE TinTuyenDung SET NgayDang=?,NgayHetHan=? WHERE MaTin=?",LocalDate.now().minusDays(3).atStartOfDay(),LocalDate.now().atStartOfDay(),f.job());
        mvc.perform(get(path).cookie(f.candidateCookie())).andExpect(jsonPath("$.data[0].availability").value("OPEN"));
        db.update("UPDATE TinTuyenDung SET NgayHetHan=? WHERE MaTin=?",LocalDate.now().minusDays(1).atStartOfDay(),f.job());
        mvc.perform(get(path).cookie(f.candidateCookie()).param("includeUnavailable","true"))
            .andExpect(jsonPath("$.data[0].availability").value("EXPIRED"));
        db.update("UPDATE TinTuyenDung SET TrangThai='Da dong' WHERE MaTin=?",f.job());
        mvc.perform(get(path).cookie(f.candidateCookie()).param("includeUnavailable","true"))
            .andExpect(jsonPath("$.data[0].availability").value("CLOSED"));
        long other=user("UngVien"); db.update("INSERT INTO UngVien(MaUngVien) VALUES (?)",other);
        mvc.perform(get(path).cookie(cookie(other)).param("includeUnavailable","true"))
            .andExpect(jsonPath("$.data.length()").value(0));
        mvc.perform(get(path).cookie(f.employerCookie()).param("includeUnavailable","true"))
            .andExpect(status().isForbidden());
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM YeuThich",Integer.class));
        send("DELETE",path+"/"+f.job(),f.candidateCookie(),null).andExpect(status().isOk());
        assertEquals(0,db.queryForObject("SELECT COUNT(*) FROM YeuThich",Integer.class));
    }
    @Test void applicationHistoryKeepsItsResumeAndJobDetailsAfterTheJobExpires() throws Exception {
        var f=fixture(); apply(f,f.resume()).andExpect(status().isOk());
        String path="/api/candidate/applications";
        mvc.perform(get(path).cookie(f.candidateCookie()))
            .andExpect(jsonPath("$.data[0].company_id").value(f.company()))
            .andExpect(jsonPath("$.data[0].location").value("Test City"))
            .andExpect(jsonPath("$.data[0].job_availability").value("OPEN"));
        db.update("UPDATE TinTuyenDung SET NgayDang=?,NgayHetHan=? WHERE MaTin=?",LocalDate.now().minusDays(3).atStartOfDay(),LocalDate.now().minusDays(1).atStartOfDay(),f.job());
        mvc.perform(get(path).cookie(f.candidateCookie()))
            .andExpect(jsonPath("$.data.length()").value(1))
            .andExpect(jsonPath("$.data[0].job_availability").value("EXPIRED"))
            .andExpect(jsonPath("$.data[0].status").value("NEW"))
            .andExpect(jsonPath("$.data[0].resume_id").value(f.resume()))
            .andExpect(jsonPath("$.data[0].note").value("Ứng tuyển kiểm thử"));
        db.update("UPDATE TinTuyenDung SET TrangThai='Da dong' WHERE MaTin=?",f.job());
        mvc.perform(get(path).cookie(f.candidateCookie())).andExpect(jsonPath("$.data[0].job_availability").value("CLOSED"));
        long other=user("UngVien"); db.update("INSERT INTO UngVien(MaUngVien) VALUES (?)",other);
        mvc.perform(get(path).cookie(cookie(other))).andExpect(jsonPath("$.data.length()").value(0));
    }
    @Test void resumeIsRestrictedToOwnerAndEmployerWhoseJobReceivedIt() throws Exception {
        var f=fixture();
        mvc.perform(get("/api/resumes/"+f.resume()).cookie(f.employerCookie())).andExpect(status().isForbidden());
        apply(f,f.resume()).andExpect(status().isOk());
        assertEquals("Cho duyet",db.queryForObject("SELECT TrangThai FROM UngTuyen WHERE MaHoSo=?",String.class,f.resume()));
        mvc.perform(get("/api/resumes/"+f.resume()).cookie(f.employerCookie())).andExpect(status().isOk());
        assertEquals("Da xem",db.queryForObject("SELECT TrangThai FROM UngTuyen WHERE MaHoSo=?",String.class,f.resume()));
        mvc.perform(get("/api/resumes/"+f.resume()).cookie(cookie(f.otherEmployer()))).andExpect(status().isForbidden());
        mvc.perform(get("/api/resumes/"+f.resume()).cookie(f.adminCookie())).andExpect(status().isForbidden());
        send("DELETE","/api/candidate/resumes/"+f.resume(),f.candidateCookie(),null).andExpect(status().isConflict());
        send("PUT","/api/candidate/resumes/"+f.resume(),f.employerCookie(),Map.of("title","Stolen","visibility","Cong khai")).andExpect(status().isForbidden());
    }
    @Test void applicationPipelineRejectsSkippingAndPreservesNotes() throws Exception {
        var f=fixture(); apply(f,f.resume()).andExpect(status().isOk()); long id=application(f);
        send("PATCH","/api/employer/applications/"+id,f.employerCookie(),Map.of("status","HIRED")).andExpect(status().isBadRequest());
        send("PATCH","/api/employer/applications/"+id,cookie(f.otherEmployer()),Map.of("status","VIEWED")).andExpect(status().isNotFound());
        for (String status:List.of("VIEWED","APPROVED","INTERVIEW","HIRED")) send("PATCH","/api/employer/applications/"+id,f.employerCookie(),Map.of("status",status)).andExpect(status().isOk());
        assertEquals("Trung tuyen",db.queryForObject("SELECT TrangThai FROM UngTuyen WHERE MaUngTuyen=?",String.class,id));
        assertEquals("Ứng tuyển kiểm thử",db.queryForObject("SELECT GhiChu FROM UngTuyen WHERE MaUngTuyen=?",String.class,id));
        send("PATCH","/api/employer/applications/"+id,f.employerCookie(),Map.of("status","VIEWED")).andExpect(status().isBadRequest());
        assertEquals(4,db.queryForObject("SELECT COUNT(*) FROM ThongBao WHERE MaNguoiDung=?",Integer.class,f.candidate()));
    }
    @Test void employerJobCreateEditSkillsAndOwnershipWorkWithDecimal12() throws Exception {
        var f=fixture();
        long category=db.queryForObject("SELECT TOP 1 MaDanhMuc FROM DanhMucNghe",Long.class),location=db.queryForObject("SELECT TOP 1 MaDiaDiem FROM DiaDiem",Long.class);
        db.update("INSERT INTO KyNang(TenKyNang) VALUES ('Java')"); long skill=db.queryForObject("SELECT MaKyNang FROM KyNang",Long.class);
        Map<String,Object> body=new LinkedHashMap<>(Map.of("title","New Job","description","Work","categoryId",category,"locationId",location,"workType","Tu xa","headcount",2,"salaryMin",100,"salaryMax",999999999999L,"expiresAt",LocalDate.now().plusDays(5).toString(),"skillIds",List.of(skill)));
        body.put("address","141/15 đường số 17, phường 11, quận Gò Vấp");
        send("POST","/api/employer/jobs",f.employerCookie(),body).andExpect(status().isOk());
        long job=db.queryForObject("SELECT MaTin FROM TinTuyenDung WHERE TieuDe='New Job'",Long.class);
        assertEquals("141/15 đường số 17, phường 11, quận Gò Vấp",db.queryForObject("SELECT DiaChiChiTiet FROM TinTuyenDung WHERE MaTin=?",String.class,job));
        mvc.perform(get("/api/jobs/"+job)).andExpect(status().isNotFound());
        send("PATCH","/api/admin/jobs/"+job+"/approve",f.adminCookie(),null).andExpect(status().isOk());
        mvc.perform(get("/api/jobs/"+job)).andExpect(status().isOk()).andExpect(jsonPath("$.data.address").value("141/15 đường số 17, phường 11, quận Gò Vấp"));
        send("PUT","/api/employer/jobs/"+job,cookie(f.otherEmployer()),body).andExpect(status().isNotFound());
        body.put("title","Edited Job"); body.put("address","Lầu 2, 20 Nguyễn Huệ, Quận 1"); send("PUT","/api/employer/jobs/"+job,f.employerCookie(),body).andExpect(status().isOk());
        assertEquals("Lầu 2, 20 Nguyễn Huệ, Quận 1",db.queryForObject("SELECT DiaChiChiTiet FROM TinTuyenDung WHERE MaTin=?",String.class,job));
        assertEquals(1,db.queryForObject("SELECT COUNT(*) FROM Tin_KyNang WHERE MaTin=?",Integer.class,job));
        body.put("salaryMax",1000000000000L); send("POST","/api/employer/jobs",f.employerCookie(),body).andExpect(status().isBadRequest());
    }
    @Test void jobLifecycleSkillFilterAndPublicDetailRespectVisibility() throws Exception {
        var f=fixture();
        db.update("INSERT INTO KyNang(TenKyNang) VALUES ('Java')");
        long skill=db.queryForObject("SELECT MaKyNang FROM KyNang WHERE TenKyNang='Java'",Long.class);
        db.update("INSERT INTO Tin_KyNang(MaTin,MaKyNang) VALUES (?,?)",f.job(),skill);
        mvc.perform(get("/api/jobs").param("category","Software").param("skill","Java"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.total").value(1));
        mvc.perform(get("/api/jobs/"+f.job())).andExpect(status().isOk())
            .andExpect(jsonPath("$.data.title").value("Developer"))
            .andExpect(jsonPath("$.data.skills[0]").value("Java"));
        send("PATCH","/api/employer/jobs/"+f.job()+"/status",cookie(f.otherEmployer()),Map.of("status","CLOSED")).andExpect(status().isNotFound());
        send("PATCH","/api/employer/jobs/"+f.job()+"/status",f.employerCookie(),Map.of("status","CLOSED")).andExpect(status().isOk());
        mvc.perform(get("/api/jobs")).andExpect(jsonPath("$.data.total").value(0));
        mvc.perform(get("/api/jobs/"+f.job())).andExpect(status().isNotFound());
        send("PATCH","/api/employer/jobs/"+f.job()+"/status",f.employerCookie(),Map.of("status","OPEN")).andExpect(status().isOk());
        db.update("UPDATE TinTuyenDung SET NgayDang=?,NgayHetHan=? WHERE MaTin=?",LocalDate.now().minusDays(5).atStartOfDay(),LocalDate.now().minusDays(1).atTime(23,59),f.job());
        send("PATCH","/api/employer/jobs/"+f.job()+"/status",f.employerCookie(),Map.of("status","OPEN")).andExpect(status().isBadRequest());
    }
    @Test void lockedAccountRevokesSessionAndUnlockDoesNotReviveOldCookie() throws Exception {
        var f=fixture(); send("PATCH","/api/admin/users/"+f.candidate()+"/status",f.adminCookie(),Map.of("value","LOCKED")).andExpect(status().isOk());
        mvc.perform(get("/api/auth/me").cookie(f.candidateCookie())).andExpect(status().isUnauthorized());
        send("PATCH","/api/admin/users/"+f.candidate()+"/status",f.adminCookie(),Map.of("value","ACTIVE")).andExpect(status().isOk());
        mvc.perform(get("/api/auth/me").cookie(f.candidateCookie())).andExpect(status().isUnauthorized());
        send("PATCH","/api/admin/users/"+f.admin()+"/status",f.adminCookie(),Map.of("value","LOCKED")).andExpect(status().isNotFound());
    }
    @Test void logoutAndPasswordChangeRevokeCorrectSessions() throws Exception {
        var f=fixture(); Cookie other=cookie(f.candidate());
        send("POST","/api/auth/password",f.candidateCookie(),Map.of("currentPassword","Legacy123!","newPassword","NewPassword123!")).andExpect(status().isOk());
        mvc.perform(get("/api/auth/me").cookie(other)).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/me").cookie(f.candidateCookie())).andExpect(status().isOk());
        send("POST","/api/auth/logout",f.candidateCookie(),null).andExpect(status().isOk());
        mvc.perform(get("/api/auth/me").cookie(f.candidateCookie())).andExpect(status().isUnauthorized());
    }
    @Test void accountProfileReadsAndUpdatesOnlyTheSignedInUser() throws Exception {
        var f=fixture();
        db.update("UPDATE NguoiDung SET SoDienThoai='0901234567' WHERE MaNguoiDung=?",f.candidate());
        mvc.perform(get("/api/auth/profile")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/auth/profile").cookie(f.candidateCookie()).param("id",String.valueOf(f.employer())))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.id").value(f.candidate()))
            .andExpect(jsonPath("$.data.phone").value("0901234567"))
            .andExpect(jsonPath("$.data.role").value("CANDIDATE"))
            .andExpect(jsonPath("$.data.MatKhau").doesNotExist()).andExpect(jsonPath("$.data.password").doesNotExist());
        for (var entry:Map.of(f.candidateCookie(),"CANDIDATE",f.employerCookie(),"EMPLOYER",f.adminCookie(),"ADMIN").entrySet())
            mvc.perform(get("/api/auth/profile").cookie(entry.getKey())).andExpect(status().isOk()).andExpect(jsonPath("$.data.role").value(entry.getValue()));
        send("PATCH","/api/auth/profile",f.candidateCookie(),Map.of("fullName","  Nguyễn Văn Kiểm Thử  ","phone","+84912345678"))
            .andExpect(status().isOk()).andExpect(jsonPath("$.data.fullName").value("Nguyễn Văn Kiểm Thử"));
        mvc.perform(get("/api/auth/profile").cookie(f.candidateCookie()))
            .andExpect(jsonPath("$.data.phone").value("+84912345678"));
        send("PATCH","/api/auth/profile",f.candidateCookie(),Map.of(
                "fullName","Nguyễn Văn Kiểm Thử","phone","+84912345678",
                "birthDate","1998-04-12","gender","Nam","address","Quận 1, TP. Hồ Chí Minh"))
            .andExpect(status().isOk());
        mvc.perform(get("/api/auth/profile").cookie(f.candidateCookie()))
            .andExpect(jsonPath("$.data.birthDate").value("1998-04-12"))
            .andExpect(jsonPath("$.data.gender").value("Nam"))
            .andExpect(jsonPath("$.data.address").value("Quận 1, TP. Hồ Chí Minh"));
        send("PATCH","/api/auth/profile",f.candidateCookie(),Map.of(
                "fullName","Nguyễn Văn Kiểm Thử","gender","Khác"))
            .andExpect(status().isBadRequest());
        send("PATCH","/api/auth/profile",f.candidateCookie(),Map.of(
                "fullName","Nguyễn Văn Kiểm Thử","address","x".repeat(191)))
            .andExpect(status().isBadRequest());
        assertEquals("Test User",db.queryForObject("SELECT HoTen FROM NguoiDung WHERE MaNguoiDung=?",String.class,f.employer()));
        send("PATCH","/api/auth/profile",f.candidateCookie(),Map.of("fullName","Invalid","phone","abc"))
            .andExpect(status().isBadRequest());
        assertEquals("Nguyễn Văn Kiểm Thử",db.queryForObject("SELECT HoTen FROM NguoiDung WHERE MaNguoiDung=?",String.class,f.candidate()));
        send("PATCH","/api/auth/profile",f.candidateCookie(),Map.of("fullName","Nguyễn Văn Kiểm Thử","phone",""))
            .andExpect(status().isOk());
        mvc.perform(get("/api/auth/profile").cookie(f.candidateCookie())).andExpect(jsonPath("$.data.phone").value(""));
    }
    @Test void notificationReadAndCatalogCrudCheckOwnershipAndForeignKeys() throws Exception {
        var f=fixture(); apply(f,f.resume()).andExpect(status().isOk()); long id=db.queryForObject("SELECT MaThongBao FROM ThongBao",Long.class);
        mvc.perform(get("/api/notifications/count").cookie(f.employerCookie())).andExpect(status().isOk()).andExpect(jsonPath("$.data.unread").value(1));
        send("PATCH","/api/notifications/"+id+"/seen",f.candidateCookie(),null).andExpect(status().isNotFound());
        send("PATCH","/api/notifications/"+id+"/seen",f.employerCookie(),null).andExpect(status().isOk());
        mvc.perform(get("/api/notifications/count").cookie(f.employerCookie())).andExpect(status().isOk()).andExpect(jsonPath("$.data.unread").value(0));
        send("POST","/api/admin/catalogs/skills",f.candidateCookie(),Map.of("name","Java")).andExpect(status().isForbidden());
        send("POST","/api/admin/catalogs/skills",f.adminCookie(),Map.of("name","Java")).andExpect(status().isOk());
        long skill=db.queryForObject("SELECT MaKyNang FROM KyNang",Long.class);
        send("PUT","/api/admin/catalogs/skills/"+skill,f.adminCookie(),Map.of("name","SQL")).andExpect(status().isOk());
        send("DELETE","/api/admin/catalogs/skills/"+skill,f.adminCookie(),null).andExpect(status().isOk());
        long category=db.queryForObject("SELECT MaDanhMuc FROM DanhMucNghe",Long.class);
        send("DELETE","/api/admin/catalogs/categories/"+category,f.adminCookie(),null).andExpect(status().isConflict());
        send("DELETE","/api/admin/jobs/"+f.job(),f.adminCookie(),null).andExpect(status().isConflict());
    }
    @Test void uploadedCvChecksSignatureAndRecipientAccess() throws Exception {
        var f=fixture();
        var bad=new MockMultipartFile("file","bad.pdf","application/pdf","not pdf".getBytes());
        mvc.perform(multipart("/api/files/resumes/"+f.resume()).file(bad).cookie(f.candidateCookie())).andExpect(status().isBadRequest());
        var pdf=new MockMultipartFile("file","cv.pdf","application/pdf","%PDF-1.4 test".getBytes());
        mvc.perform(multipart("/api/files/resumes/"+f.resume()).file(pdf).cookie(f.employerCookie())).andExpect(status().isForbidden());
        mvc.perform(multipart("/api/files/resumes/"+f.resume()).file(pdf).cookie(f.candidateCookie())).andExpect(status().isOk());
        String relative=db.queryForObject("SELECT FileDinhKem FROM HoSo WHERE MaHoSo=?",String.class,f.resume());
        files.add(Path.of(System.getProperty("java.io.tmpdir"),"jobportal-legacy13-tests",relative));
        mvc.perform(get("/api/files/resumes/"+f.resume()).cookie(f.employerCookie())).andExpect(status().isForbidden());
        apply(f,f.resume()).andExpect(status().isOk());
        mvc.perform(get("/api/files/resumes/"+f.resume()).cookie(f.employerCookie())).andExpect(status().isOk()).andExpect(content().bytes(pdf.getBytes()));
        mvc.perform(get("/api/files/resumes/"+f.resume()).cookie(cookie(f.otherEmployer()))).andExpect(status().isForbidden());
        db.update("UPDATE HoSo SET FileDinhKem='../outside.pdf' WHERE MaHoSo=?",f.resume());
        mvc.perform(get("/api/files/resumes/"+f.resume()).cookie(f.candidateCookie())).andExpect(status().isNotFound());
    }
}
