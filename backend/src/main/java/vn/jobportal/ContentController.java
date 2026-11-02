package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.net.URI;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@Profile("!legacy13")
public class ContentController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    public ContentController(JdbcTemplate db,SessionService sessions) { this.db=db; this.sessions=sessions; }
    public record ArticleInput(@NotBlank @Size(max=200) String title,@NotBlank @Size(max=1000) String excerpt,
        @NotBlank @Size(max=20000) String body,boolean published) {}
    public record BannerInput(@NotBlank @Size(max=160) String title,@NotBlank @Size(max=800) String subtitle,
        @NotBlank @Size(max=300) String targetUrl,boolean enabled) {}
    public record TemplateInput(@Pattern(regexp="APPLICATION_NEW|APPLICATION_STATUS") @NotBlank String code,
        @NotBlank @Size(max=200) String subject,@NotBlank @Size(max=6000) String body) {}

    @GetMapping("/articles")
    public Object articles() { return db.queryForList("SELECT id,title,excerpt,created_at FROM articles WHERE published=1 ORDER BY created_at DESC OFFSET 0 ROWS FETCH NEXT 30 ROWS ONLY"); }

    @GetMapping("/articles/{id}")
    public Object article(@PathVariable long id) {
        List<Map<String,Object>> found=db.queryForList("SELECT id,title,excerpt,body,created_at FROM articles WHERE id=? AND published=1",id);
        if (found.isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Bài viết chưa được xuất bản hoặc không tồn tại.");
        return found.get(0);
    }

    @GetMapping("/banners")
    public Object banners() { return db.queryForList("SELECT id,title,subtitle,target_url FROM banners WHERE enabled=1 ORDER BY id DESC"); }

    @GetMapping("/admin/articles")
    public Object adminArticles(HttpServletRequest request) { sessions.require(request,"ADMIN"); return db.queryForList("SELECT * FROM articles ORDER BY created_at DESC"); }

    @PostMapping("/admin/articles")
    public Object createArticle(HttpServletRequest request,@Valid @RequestBody ArticleInput input) {
        sessions.require(request,"ADMIN");
        db.update("INSERT INTO articles(title,excerpt,body,published) VALUES (?,?,?,?)",input.title().trim(),input.excerpt().trim(),input.body().trim(),input.published());
        return Map.of("message","Đã lưu bài viết.");
    }

    @PutMapping("/admin/articles/{id}")
    public Object updateArticle(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody ArticleInput input) {
        sessions.require(request,"ADMIN");
        if (db.update("UPDATE articles SET title=?,excerpt=?,body=?,published=? WHERE id=?",input.title().trim(),input.excerpt().trim(),input.body().trim(),input.published(),id)==0)
            throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy bài viết.");
        return Map.of("message","Đã cập nhật bài viết.");
    }

    @DeleteMapping("/admin/articles/{id}")
    public Object deleteArticle(HttpServletRequest request,@PathVariable long id) { sessions.require(request,"ADMIN");db.update("DELETE FROM articles WHERE id=?",id);return Map.of("message","Đã xóa bài viết."); }

    @GetMapping("/admin/banners")
    public Object adminBanners(HttpServletRequest request) { sessions.require(request,"ADMIN");return db.queryForList("SELECT * FROM banners ORDER BY id DESC"); }

    @PostMapping("/admin/banners")
    public Object createBanner(HttpServletRequest request,@Valid @RequestBody BannerInput input) {
        sessions.require(request,"ADMIN");validateUrl(input.targetUrl());
        db.update("INSERT INTO banners(title,subtitle,target_url,enabled) VALUES (?,?,?,?)",input.title().trim(),input.subtitle().trim(),input.targetUrl().trim(),input.enabled());
        return Map.of("message","Đã tạo banner.");
    }

    @PutMapping("/admin/banners/{id}")
    public Object updateBanner(HttpServletRequest request,@PathVariable long id,@Valid @RequestBody BannerInput input) {
        sessions.require(request,"ADMIN");validateUrl(input.targetUrl());
        if (db.update("UPDATE banners SET title=?,subtitle=?,target_url=?,enabled=? WHERE id=?",input.title().trim(),input.subtitle().trim(),input.targetUrl().trim(),input.enabled(),id)==0)
            throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy banner.");
        return Map.of("message","Đã cập nhật banner.");
    }

    @DeleteMapping("/admin/banners/{id}")
    public Object deleteBanner(HttpServletRequest request,@PathVariable long id) { sessions.require(request,"ADMIN");db.update("DELETE FROM banners WHERE id=?",id);return Map.of("message","Đã xóa banner."); }

    @GetMapping("/admin/email-templates")
    public Object templates(HttpServletRequest request) { sessions.require(request,"ADMIN");return db.queryForList("SELECT code,subject,body FROM email_templates ORDER BY code"); }

    @PutMapping("/admin/email-templates")
    public Object template(HttpServletRequest request,@Valid @RequestBody TemplateInput input) {
        sessions.require(request,"ADMIN");
        int count=db.update("UPDATE email_templates SET subject=?,body=? WHERE code=?",input.subject().trim(),input.body().trim(),input.code());
        if (count==0) db.update("INSERT INTO email_templates(code,subject,body) VALUES (?,?,?)",input.code(),input.subject().trim(),input.body().trim());
        return Map.of("message","Đã lưu mẫu email.");
    }

    private void validateUrl(String raw) {
        String value=raw.trim();
        if (value.startsWith("/") && !value.startsWith("//") && !value.contains("\\")) return;
        try {
            URI url=URI.create(value);
            if (url.getHost()!=null && ("https".equalsIgnoreCase(url.getScheme()) || "http".equalsIgnoreCase(url.getScheme()))) return;
        } catch (IllegalArgumentException ignored) {}
        throw new ApiException(HttpStatus.BAD_REQUEST,"Liên kết cần là đường dẫn trong web hoặc URL HTTP/HTTPS.");
    }
}
