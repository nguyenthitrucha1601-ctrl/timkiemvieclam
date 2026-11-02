package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.zip.ZipInputStream;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.PathResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/files")
@Profile("!legacy13")
public class FileController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    private final Path uploadRoot;
    private final ResumeAccessService resumeAccess;

    public FileController(JdbcTemplate db,SessionService sessions,ResumeAccessService resumeAccess,@Value("${app.upload-dir}") String uploadRoot) {
        this.db=db; this.sessions=sessions; this.resumeAccess=resumeAccess; this.uploadRoot=Path.of(uploadRoot).toAbsolutePath().normalize();
    }

    @PostMapping("/resumes/{resumeId}")
    public Object uploadResume(HttpServletRequest request,@PathVariable long resumeId,@RequestParam("file") MultipartFile file) throws IOException {
        long userId=sessions.require(request,"CANDIDATE").id();
        if (db.queryForList("SELECT id FROM resumes WHERE id=? AND user_id=?",resumeId,userId).isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy hồ sơ của bạn.");
        String path=store(file,"resumes");
        db.update("UPDATE resumes SET file_path=? WHERE id=? AND user_id=?",path,resumeId,userId);
        return Map.of("message","Đã tải CV lên.");
    }

    @GetMapping("/resumes/{resumeId}")
    public ResponseEntity<?> downloadResume(HttpServletRequest request,@PathVariable long resumeId) {
        Map<String,Object> resume=resumeAccess.get(request,resumeId);
        if (resume.get("file_path")==null) throw new ApiException(HttpStatus.NOT_FOUND,"Hồ sơ chưa có file CV đính kèm.");
        return download(String.valueOf(resume.get("file_path")));
    }

    @PostMapping("/license")
    public Object uploadLicense(HttpServletRequest request,@RequestParam("file") MultipartFile file) throws IOException {
        long id=sessions.require(request,"EMPLOYER").id();
        String path=store(file,"licenses");
        int count=db.update("UPDATE companies SET license_path=?,verification='PENDING' WHERE owner_id=?",path,id);
        if (count==0) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy công ty của bạn.");
        return Map.of("message","Đã gửi giấy phép để duyệt.");
    }

    @GetMapping("/licenses/{companyId}")
    public ResponseEntity<?> downloadLicense(HttpServletRequest request,@PathVariable long companyId) {
        SessionService.User user=sessions.require(request);
        List<Map<String,Object>> found=db.queryForList("SELECT owner_id,license_path FROM companies WHERE id=?",companyId);
        if (found.isEmpty() || found.get(0).get("license_path")==null) throw new ApiException(HttpStatus.NOT_FOUND,"Chưa có GPKD.");
        if (!user.role().equals("ADMIN") && user.id()!=((Number)found.get(0).get("owner_id")).longValue()) throw new ApiException(HttpStatus.FORBIDDEN,"Bạn không có quyền xem GPKD này.");
        return download(String.valueOf(found.get(0).get("license_path")));
    }

    private String store(MultipartFile file,String folder) throws IOException {
        if (file.isEmpty() || file.getSize()>5L*1024*1024) throw new ApiException(HttpStatus.BAD_REQUEST,"Tệp phải có dung lượng từ 1 byte đến 5 MB.");
        String original=file.getOriginalFilename()==null ? "" : file.getOriginalFilename().toLowerCase();
        String ext=original.endsWith(".pdf") ? ".pdf" : original.endsWith(".docx") ? ".docx" : original.endsWith(".doc") ? ".doc" : "";
        if (ext.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST,"Chỉ hỗ trợ PDF, DOC và DOCX.");
        byte[] bytes=file.getBytes();
        boolean valid=switch(ext) {
            case ".pdf" -> starts(bytes,new byte[]{37,80,68,70,45});
            case ".doc" -> starts(bytes,new byte[]{(byte)0xD0,(byte)0xCF,0x11,(byte)0xE0,(byte)0xA1,(byte)0xB1,0x1A,(byte)0xE1});
            default -> docx(bytes);
        };
        if (!valid) throw new ApiException(HttpStatus.BAD_REQUEST,"Nội dung tệp không khớp định dạng.");
        String relative=folder+"/"+UUID.randomUUID()+ext;
        Path target=uploadRoot.resolve(relative).normalize();
        if (!target.startsWith(uploadRoot)) throw new ApiException(HttpStatus.BAD_REQUEST,"Đường dẫn không hợp lệ.");
        Files.createDirectories(target.getParent());
        Files.write(target,bytes);
        return relative;
    }

    private boolean starts(byte[] bytes,byte[] prefix) { return bytes.length>=prefix.length && Arrays.equals(Arrays.copyOf(bytes,prefix.length),prefix); }

    private boolean docx(byte[] bytes) throws IOException {
        if (!starts(bytes,new byte[]{80,75,3,4})) return false;
        try (ZipInputStream zip=new ZipInputStream(new ByteArrayInputStream(bytes))) {
            var entry=zip.getNextEntry();
            while (entry!=null) {
                if (entry.getName().equals("word/document.xml")) return true;
                entry=zip.getNextEntry();
            }
        }
        return false;
    }

    private ResponseEntity<?> download(String relative) {
        Path path=uploadRoot.resolve(relative).normalize();
        if (!path.startsWith(uploadRoot) || !Files.isRegularFile(path)) throw new ApiException(HttpStatus.NOT_FOUND,"Tệp không còn tồn tại.");
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"document"+extension(path)+"\"").contentType(MediaType.APPLICATION_OCTET_STREAM).body(new PathResource(path));
    }

    private String extension(Path path) {
        String name=path.getFileName().toString();
        return name.substring(name.lastIndexOf('.'));
    }
}
