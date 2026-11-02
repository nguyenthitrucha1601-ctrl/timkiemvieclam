package vn.jobportal;

import org.springframework.context.annotation.Profile;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

@Configuration
@Profile("!legacy13")
public class DemoSeed {
    private final DatabaseTime time;

    public DemoSeed(DatabaseTime time) { this.time=time; }

    @Bean
    CommandLineRunner seed(JdbcTemplate db,@Value("${app.demo-seed:false}") boolean enabled,@Value("${DEMO_PASSWORD:}") String password) {
        return args -> {
            if (!enabled) return;
            try {
                Integer hasPlans = db.queryForObject("SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME='plans'", Integer.class);
                if (hasPlans == null || hasPlans == 0) return;
            } catch (Exception ignored) {
                return;
            }
            if (password.length()<8) throw new IllegalStateException("DEMO_PASSWORD phải có ít nhất 8 ký tự khi bật DEMO_SEED.");
            if (db.queryForObject("SELECT COUNT(*) FROM plans",Long.class)==0) {
                db.update("INSERT INTO plans(name,description,price,duration_days,featured,enabled) VALUES (?,?,?,?,?,?)","Tiêu chuẩn","Đăng tin và quản lý ứng viên với các chức năng cơ bản.",0,30,false,true);
                db.update("INSERT INTO plans(name,description,price,duration_days,featured,enabled) VALUES (?,?,?,?,?,?)","Ưu tiên","Ưu tiên hiển thị tin đang tuyển và đề xuất theo kỹ năng trong hồ sơ ứng viên.",490000,30,true,true);
            }
            if (db.queryForObject("SELECT COUNT(*) FROM email_templates",Long.class)==0) {
                db.update("INSERT INTO email_templates(code,subject,body) VALUES (?,?,?)","APPLICATION_NEW","Ứng viên mới cho {{jobTitle}}","Có hồ sơ ứng tuyển mới vào vị trí {{jobTitle}}. Vui lòng đăng nhập JobPortal để xem chi tiết.");
                db.update("INSERT INTO email_templates(code,subject,body) VALUES (?,?,?)","APPLICATION_STATUS","Cập nhật ứng tuyển: {{jobTitle}}","Hồ sơ ứng tuyển {{jobTitle}} đã chuyển sang {{status}}.\nThời gian phỏng vấn: {{interviewAt}}\nĐịa điểm/link: {{interviewPlace}}");
            }
            if (db.queryForObject("SELECT COUNT(*) FROM users",Long.class)>0) return;
            var encoder=new BCryptPasswordEncoder();
            createUser(db,encoder,"admin@demo.local",password,"Quản trị viên","ADMIN");
            createUser(db,encoder,"hr@demo.local",password,"Minh Anh","EMPLOYER");
            createUser(db,encoder,"user@demo.local",password,"Nguyễn Thanh Hà","CANDIDATE");
            long employer=db.queryForObject("SELECT id FROM users WHERE email='hr@demo.local'",Long.class);
            db.update("INSERT INTO companies(owner_id,name,description,location,website,verification) VALUES (?,?,?,?,?,?)",employer,"Aurora Digital","Công ty công nghệ phát triển sản phẩm số cho thị trường Việt Nam. Chúng tôi coi trọng sự rõ ràng, tinh thần hợp tác và chất lượng sản phẩm.","TP. Hồ Chí Minh","https://example.com","PENDING");
            long company=db.queryForObject("SELECT id FROM companies WHERE owner_id=?",Long.class,employer);
            createJob(db,company,"Chuyên viên Phân tích nghiệp vụ","Cùng đội ngũ sản phẩm phân tích nhu cầu người dùng, viết tài liệu yêu cầu và phối hợp với nhóm kỹ thuật.","Từ 2 năm kinh nghiệm BA; giao tiếp tốt; hiểu quy trình phát triển phần mềm.","Lộ trình phát triển rõ ràng, bảo hiểm và ngân sách học tập.","TP. Hồ Chí Minh","Công nghệ thông tin","HYBRID","2 năm",18000000L,28000000L);
            createJob(db,company,"Frontend Developer (React)","Xây dựng giao diện sản phẩm có hiệu năng tốt, dễ sử dụng và tương thích nhiều thiết bị.","Nắm vững React, JavaScript, CSS và kỹ năng phối hợp với đội ngũ thiết kế.","Giờ làm việc linh hoạt và cơ hội phát triển chuyên môn.","Hà Nội","Công nghệ thông tin","REMOTE","1–3 năm",20000000L,35000000L);
            createJob(db,company,"Chuyên viên Tuyển dụng","Phối hợp với các phòng ban để tìm kiếm, phỏng vấn và hỗ trợ ứng viên trong suốt hành trình tuyển dụng.","Giao tiếp tốt và có kinh nghiệm tuyển dụng nhân sự văn phòng.","Môi trường cởi mở, công cụ làm việc đầy đủ.","TP. Hồ Chí Minh","Nhân sự","ONSITE","1 năm",12000000L,18000000L);
            createJob(db,company,"Product Designer","Nghiên cứu nhu cầu, thiết kế luồng và giao diện cho sản phẩm web hướng đến trải nghiệm rõ ràng.","Thành thạo Figma, có portfolio về sản phẩm số.","Làm việc trực tiếp với đội ngũ sản phẩm và kỹ thuật.","Đà Nẵng","Thiết kế","HYBRID","2 năm",18000000L,30000000L);
            createJob(db,company,"Digital Marketing Executive","Lập kế hoạch và vận hành chiến dịch nội dung, đo lường hiệu quả và đề xuất tối ưu.","Hiểu các kênh digital, có khả năng phân tích số liệu.","Thưởng theo kết quả và ngân sách đào tạo.","Hà Nội","Marketing","ONSITE","1–2 năm",13000000L,20000000L);
            createJob(db,company,"Chuyên viên Chăm sóc khách hàng","Tiếp nhận và giải quyết yêu cầu của khách hàng qua các kênh trực tuyến, cải thiện trải nghiệm dịch vụ.","Giọng nói rõ ràng, kiên nhẫn và xử lý tình huống tốt.","Đào tạo từ đầu và cơ hội thăng tiến.","Cần Thơ","Dịch vụ khách hàng","ONSITE","Không yêu cầu",8000000L,12000000L);
        };
    }

    private void createUser(JdbcTemplate db,BCryptPasswordEncoder encoder,String email,String password,String name,String role) {
        db.update("INSERT INTO users(email,password_hash,full_name,role,status) VALUES (?,?,?,?, 'ACTIVE')",email,encoder.encode(password),name,role);
    }

    private void createJob(JdbcTemplate db,long company,String title,String description,String requirements,String benefits,String location,String category,String workType,String experience,long min,long max) {
        db.update("INSERT INTO jobs(company_id,title,description,requirements,benefits,location,category,work_type,experience,salary_min,salary_max,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",company,title,description,requirements,benefits,location,category,workType,experience,min,max,time.today().plusDays(40));
    }
}
