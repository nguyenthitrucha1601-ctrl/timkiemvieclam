package vn.jobportal.legacy;

import vn.jobportal.ApiException;
import vn.jobportal.SessionService;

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
@Profile("legacy13")
public class LegacyFileController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    private final Path uploadRoot;
    private final LegacyResumeAccess resumeAccess;
    private final LegacyData data;

    public LegacyFileController(JdbcTemplate db,SessionService sessions,LegacyResumeAccess resumeAccess,LegacyData data,@Value("${app.upload-dir}") String uploadRoot) {
        this.db=db; this.sessions=sessions; this.resumeAccess=resumeAccess; this.data=data; this.uploadRoot=Path.of(uploadRoot).toAbsolutePath().normalize();
    }

    @PostMapping("/resumes/{resumeId}")
    public Object uploadResume(HttpServletRequest request,@PathVariable long resumeId,@RequestParam("file") MultipartFile file) throws IOException {
        long userId=sessions.require(request,"CANDIDATE").id();
        if (db.queryForList("SELECT MaHoSo FROM HoSo WHERE MaHoSo=? AND MaUngVien=?",resumeId,userId).isEmpty()) throw new ApiException(HttpStatus.NOT_FOUND,"Không tìm thấy hồ sơ của bạn.");
        String path=store(file,"resumes");
        db.update("UPDATE HoSo SET FileDinhKem=? WHERE MaHoSo=? AND MaUngVien=?",path,resumeId,userId);
        return Map.of("message","Đã tải CV lên.");
    }

    @GetMapping("/resumes/{resumeId}")
    public ResponseEntity<?> downloadResume(HttpServletRequest request,@PathVariable long resumeId) {
        Map<String,Object> resume=resumeAccess.get(request,resumeId);
        if (resume.get("file_path")==null) throw new ApiException(HttpStatus.NOT_FOUND,"Hồ sơ chưa có file CV đính kèm.");
        return download(String.valueOf(resume.get("file_path")));
    }

    @PostMapping("/company/logo")
    public Object uploadCompanyLogo(HttpServletRequest request,@RequestParam("file") MultipartFile file) throws IOException {
        long employerId=sessions.require(request,"EMPLOYER").id();
        long companyId=data.companyId(employerId);
        String filename=storeImage(file,"logos");
        String publicUrl="/api/files/company-logos/"+filename;
        db.update("UPDATE CongTy SET Logo=? WHERE MaCongTy=?",publicUrl,companyId);
        return Map.of("logo",publicUrl,"message","Đã tải ảnh logo lên.");
    }

    @GetMapping("/company-logos/{filename}")
    public ResponseEntity<?> viewCompanyLogo(@PathVariable String filename) {
        return viewPublicImage("logos", filename, "Ảnh logo không tồn tại.");
    }

    @PostMapping("/avatar")
    public Object uploadAvatar(HttpServletRequest request, @RequestParam("file") MultipartFile file) throws IOException {
        var user = sessions.require(request);
        String filename = storeImage(file, "avatars");
        String publicUrl = "/api/files/avatars/" + filename;
        db.update("UPDATE NguoiDung SET AnhDaiDien=? WHERE MaNguoiDung=?", publicUrl, user.id());
        return Map.of("avatar", publicUrl, "message", "Đã cập nhật ảnh đại diện.");
    }

    @GetMapping("/avatars/{filename}")
    public ResponseEntity<?> viewAvatar(@PathVariable String filename) {
        return viewPublicImage("avatars", filename, "Ảnh đại diện không tồn tại.");
    }

    @PostMapping("/company/verification-doc")
    public Object uploadVerificationDoc(HttpServletRequest request, @RequestParam("file") MultipartFile file) throws IOException {
        sessions.require(request, "EMPLOYER");
        String original = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
        String relative;
        if (original.endsWith(".png") || original.endsWith(".jpg") || original.endsWith(".jpeg") || original.endsWith(".webp")) {
            relative = "verifications/" + storeImage(file, "verifications");
        } else {
            relative = store(file, "verifications");
        }
        String filename = Path.of(relative).getFileName().toString();
        return Map.of("documentUrl", "/api/files/verifications/" + filename, "filename", filename, "message", "Đã tải tài liệu xác minh lên.");
    }

    @GetMapping("/verifications/{filename}")
    public ResponseEntity<?> downloadVerificationDoc(HttpServletRequest request, @PathVariable String filename) {
        sessions.require(request, "ADMIN", "EMPLOYER");
        if (!filename.matches("[a-zA-Z0-9._-]+") || filename.contains(".."))
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên tệp không hợp lệ.");
        return download("verifications/" + filename);
    }

    private ResponseEntity<?> viewPublicImage(String folder, String filename, String notFoundMsg) {
        if (!filename.matches("[a-zA-Z0-9._-]+") || filename.contains(".."))
            throw new ApiException(HttpStatus.BAD_REQUEST, "Tên tệp không hợp lệ.");
        Path path = uploadRoot.resolve(folder).resolve(filename).normalize();
        if (!path.startsWith(uploadRoot.resolve(folder)) || !Files.isRegularFile(path))
            throw new ApiException(HttpStatus.NOT_FOUND, notFoundMsg);
        String lower = filename.toLowerCase();
        MediaType type = lower.endsWith(".png") ? MediaType.IMAGE_PNG
            : lower.endsWith(".webp") ? MediaType.parseMediaType("image/webp")
            : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok()
            .header(HttpHeaders.CACHE_CONTROL, "public, max-age=86400")
            .contentType(type)
            .body(new PathResource(path));
    }

    private String storeImage(MultipartFile file,String folder) throws IOException {
        if (file.isEmpty() || file.getSize()>5L*1024*1024)
            throw new ApiException(HttpStatus.BAD_REQUEST,"Ảnh phải có dung lượng từ 1 byte đến 5 MB.");
        String original=file.getOriginalFilename()==null ? "" : file.getOriginalFilename().toLowerCase();
        String ext=original.endsWith(".png") ? ".png"
            : original.endsWith(".jpg") ? ".jpg"
            : original.endsWith(".jpeg") ? ".jpeg"
            : original.endsWith(".webp") ? ".webp" : "";
        if (ext.isEmpty()) throw new ApiException(HttpStatus.BAD_REQUEST,"Chỉ hỗ trợ ảnh PNG, JPG, JPEG hoặc WEBP.");
        byte[] bytes=file.getBytes();
        boolean valid=switch(ext) {
            case ".png" -> starts(bytes,new byte[]{(byte)0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A});
            case ".jpg",".jpeg" -> starts(bytes,new byte[]{(byte)0xFF,(byte)0xD8,(byte)0xFF});
            default -> bytes.length>=12 && starts(bytes,new byte[]{0x52,0x49,0x46,0x46})
                && bytes[8]==0x57 && bytes[9]==0x45 && bytes[10]==0x42 && bytes[11]==0x50;
        };
        if (!valid) throw new ApiException(HttpStatus.BAD_REQUEST,"Nội dung tệp không phải ảnh hợp lệ.");
        String name=UUID.randomUUID()+ext;
        Path target=uploadRoot.resolve(folder).resolve(name).normalize();
        if (!target.startsWith(uploadRoot)) throw new ApiException(HttpStatus.BAD_REQUEST,"Đường dẫn không hợp lệ.");
        Files.createDirectories(target.getParent());
        Files.write(target,bytes);
        return name;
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
        Path path=uploadRoot.resolve(relative.replace('\\','/')).normalize();
        if (!path.startsWith(uploadRoot) || !Files.isRegularFile(path)) throw new ApiException(HttpStatus.NOT_FOUND,"Tệp không còn tồn tại.");
        return ResponseEntity.ok().header(HttpHeaders.CONTENT_DISPOSITION,"attachment; filename=\"document"+extension(path)+"\"").contentType(MediaType.APPLICATION_OCTET_STREAM).body(new PathResource(path));
    }

    private String extension(Path path) {
        String name=path.getFileName().toString();
        return name.substring(name.lastIndexOf('.'));
    }
}
