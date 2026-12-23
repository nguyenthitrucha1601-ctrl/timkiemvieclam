package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.IOException;
import java.net.URI;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api/employer")
public class LegacyEmployerController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    private final LegacyMailService mail;
    private final LegacyExtensionStore store;

    public LegacyEmployerController(JdbcTemplate db, LegacyData data, SessionService sessions, LegacyMailService mail, LegacyExtensionStore store) {
        this.db = db;
        this.data = data;
        this.sessions = sessions;
        this.mail = mail;
        this.store = store;
    }

    public record CompanyInput(@NotBlank @Size(max = 140) String name, @Size(max = 3000) String description, @Size(max = 190) String location,
            @Size(max = 190) String website, @Size(max = 45) String size, @Size(max = 90) String industry, @Size(max = 245) String logo) {}
    public record JobInput(@NotBlank @Size(max = 190) String title, @Size(max = 3000) String description, @Size(max = 2500) String requirements,
            @Size(max = 2000) String benefits, @Positive long categoryId, @Positive long locationId, @Size(max = 190) String address, @NotBlank String workType,
            @Size(max = 25) String level, @Min(1) int headcount, @PositiveOrZero @Max(999999999999L) Long salaryMin,
            @PositiveOrZero @Max(999999999999L) Long salaryMax, @NotNull LocalDate expiresAt, List<@Positive Long> skillIds) {}
    public record StatusInput(@NotBlank String status) {}
    public record ApplicationInput(@NotBlank String status, @Size(max = 450) String note, @Size(max = 60) String interviewAt, @Size(max = 220) String interviewPlace) {}
    public record EvaluationInput(
            @Min(1) @Max(5) int experienceScore,
            @Min(1) @Max(5) int skillScore,
            @Min(1) @Max(5) int expertiseScore,
            @Min(1) @Max(5) int fitScore,
            @Size(max = 2000) String internalNote) {}
    public record InterviewInput(
            @Positive long applicationId,
            @NotBlank @Size(max = 60) String scheduledAt,
            @NotBlank String mode,
            @NotBlank @Size(max = 250) String location,
            @Size(max = 1000) String notes) {}
    public record VerificationInput(
            @NotBlank @Size(max = 50) String taxCode,
            @NotBlank @Size(max = 255) String documentUrl,
            @Size(max = 500) String note) {}
    public record ExcelExportInput(
            String sheetName,
            String filename,
            List<String> headers,
            List<List<Object>> rows) {}

    @GetMapping("/companies")
    public Object companies(HttpServletRequest request) {
        long company = data.companyId(sessions.require(request, "EMPLOYER").id());
        var rows = data.rows("SELECT c.MaCongTy AS id, c.TenCongTy AS name, c.MoTa AS description, c.DiaChi AS location, c.Website AS website, c.QuyMo AS size, c.NganhNghe AS industry, c.Logo AS logo, (SELECT COUNT(1) FROM TinTuyenDung j JOIN NhaTuyenDung n ON n.MaNTD = j.MaNTD WHERE n.MaCongTy = c.MaCongTy) AS jobs_count, (SELECT COUNT(1) FROM UngTuyen a JOIN TinTuyenDung j2 ON a.MaTin = j2.MaTin JOIN NhaTuyenDung n2 ON n2.MaNTD = j2.MaNTD WHERE n2.MaCongTy = c.MaCongTy) AS applicants_count FROM CongTy c WHERE c.MaCongTy=?", company);
        Map<String, Object> ver = store.read(s -> s.companyVerifications.get(String.valueOf(company)));
        String vStatus = ver == null ? "UNVERIFIED" : String.valueOf(ver.getOrDefault("status", "UNVERIFIED"));
        rows.forEach(r -> {
            r.put("verification_status", vStatus);
            r.put("verified", "VERIFIED".equals(vStatus));
        });
        return rows;
    }

    @PostMapping("/companies")
    public Object createCompany(HttpServletRequest request, @Valid @RequestBody CompanyInput input) {
        sessions.require(request, "EMPLOYER");
        throw new ApiException(HttpStatus.CONFLICT, "Doanh nghiệp đã được tạo khi đăng ký tài khoản. Bạn chỉ có thể cập nhật doanh nghiệp của mình.");
    }

    @PutMapping("/companies/{id}")
    public Object updateCompany(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody CompanyInput input) {
        requireCompany(request, id);
        return company(request, input);
    }

    @DeleteMapping("/companies/{id}")
    public Object deleteCompany(HttpServletRequest request, @PathVariable long id) {
        requireCompany(request, id);
        throw new ApiException(HttpStatus.CONFLICT, "Không thể xóa doanh nghiệp đang gắn với tài khoản nhà tuyển dụng.");
    }

    private void requireCompany(HttpServletRequest request, long id) {
        if (id != data.companyId(sessions.require(request, "EMPLOYER").id()))
            throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy dữ liệu thuộc quyền của bạn.");
    }

    @GetMapping("/company")
    public Object company(HttpServletRequest request) {
        long cid = data.companyId(sessions.require(request, "EMPLOYER").id());
        var co = data.one(LegacyData.COMPANY_SELECT + " WHERE MaCongTy=?", cid);
        Map<String, Object> ver = store.read(s -> s.companyVerifications.get(String.valueOf(cid)));
        co.put("verification_status", ver == null ? "UNVERIFIED" : ver.getOrDefault("status", "UNVERIFIED"));
        co.put("verification", ver);
        return co;
    }

    @PutMapping("/company")
    public Object company(HttpServletRequest request, @Valid @RequestBody CompanyInput input) {
        long id = data.companyId(sessions.require(request, "EMPLOYER").id());
        if (input.website() != null && !input.website().isBlank()) {
            try {
                URI uri = URI.create(input.website());
                if ((!"https".equalsIgnoreCase(uri.getScheme()) && !"http".equalsIgnoreCase(uri.getScheme())) || uri.getHost() == null)
                    throw new IllegalArgumentException();
            } catch (IllegalArgumentException ex) {
                LegacyData.bad("Website phải là URL HTTP hoặc HTTPS hợp lệ.");
            }
        }
        LegacyData.changed(db.update("UPDATE CongTy SET TenCongTy=?,MoTa=?,DiaChi=?,Website=?,QuyMo=?,NganhNghe=?,Logo=? WHERE MaCongTy=?",
                input.name().strip(), input.description(), input.location(), input.website(), input.size(), input.industry(), input.logo(), id));
        return Map.of("message", "Đã cập nhật công ty.");
    }

    @GetMapping("/company/verification")
    public Object getCompanyVerification(HttpServletRequest request) {
        long cid = data.companyId(sessions.require(request, "EMPLOYER").id());
        Map<String, Object> ver = store.read(s -> s.companyVerifications.get(String.valueOf(cid)));
        if (ver == null) return Map.of("company_id", cid, "status", "UNVERIFIED");
        return ver;
    }

    @PostMapping("/company/verification")
    public Object submitCompanyVerification(HttpServletRequest request, @Valid @RequestBody VerificationInput input) {
        var user = sessions.require(request, "EMPLOYER");
        long cid = data.companyId(user.id());
        var co = data.one("SELECT TenCongTy FROM CongTy WHERE MaCongTy=?", cid);
        Map<String, Object> saved = store.write(s -> {
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("company_id", cid);
            v.put("company_name", co.get("TenCongTy"));
            v.put("employer_id", user.id());
            v.put("employer_name", user.fullName());
            v.put("tax_code", input.taxCode().strip());
            v.put("document_url", input.documentUrl().strip());
            v.put("note", input.note() == null ? "" : input.note().strip());
            v.put("status", "PENDING");
            v.put("rejection_reason", "");
            v.put("submitted_at", LocalDateTime.now().toString());
            v.put("updated_at", LocalDateTime.now().toString());
            s.companyVerifications.put(String.valueOf(cid), v);
            return new LinkedHashMap<>(v);
        });
        notifyAdmins("XacMinhDN", "Doanh nghiệp " + co.get("TenCongTy") + " vừa gửi yêu cầu xác minh (MST: " + input.taxCode().strip() + ").");
        store.recordAudit(user.id(), user.fullName(), user.role(), "SUBMIT_COMPANY_VERIFICATION", "COMPANY", cid, "Gửi hồ sơ xác minh doanh nghiệp.");
        return Map.of("item", saved, "message", "Đã gửi hồ sơ xác minh doanh nghiệp. Vui lòng chờ Quản trị viên phê duyệt.");
    }

    @GetMapping("/catalogs")
    public Object catalogs(HttpServletRequest request) {
        sessions.require(request, "EMPLOYER");
        return Map.of("categories", data.rows("SELECT MaDanhMuc AS id,TenDanhMuc AS name FROM DanhMucNghe ORDER BY TenDanhMuc"),
                "locations", data.rows("SELECT MaDiaDiem AS id,TinhThanhPho AS name,QuanHuyen AS district FROM DiaDiem ORDER BY TinhThanhPho,QuanHuyen"),
                "skills", data.rows("SELECT MaKyNang AS id,TenKyNang AS name FROM KyNang ORDER BY TenKyNang"));
    }

    @GetMapping("/jobs")
    public Object jobs(HttpServletRequest request) {
        long owner = sessions.require(request, "EMPLOYER").id();
        var jobs = data.rows(LegacyData.JOB_SELECT + ",(SELECT COUNT(*) FROM UngTuyen a WHERE a.MaTin=j.MaTin) AS application_count" + LegacyData.JOB_FROM + " WHERE j.MaNTD=? ORDER BY j.MaTin DESC", owner);
        Map<String, Map<String, Object>> modMap = store.read(s -> new LinkedHashMap<>(s.jobModeration));
        Map<String, Map<String, Object>> viewMap = store.read(s -> new LinkedHashMap<>(s.jobViews));
        for (var job : jobs) {
            String key = String.valueOf(job.get("id"));
            job.put("skill_ids", db.queryForList("SELECT MaKyNang FROM Tin_KyNang WHERE MaTin=?", Long.class, job.get("id")));
            Map<String, Object> mod = modMap.get(key);
            if (mod != null) {
                job.put("moderation_status", mod.getOrDefault("status", "APPROVED"));
                job.put("rejection_reason", mod.getOrDefault("reason", ""));
                if ("PENDING_REVIEW".equals(mod.get("status"))) job.put("status", "PENDING_REVIEW");
                else if ("REJECTED".equals(mod.get("status"))) job.put("status", "REJECTED");
            } else {
                job.put("moderation_status", "APPROVED");
                job.put("rejection_reason", "");
            }
            Map<String, Object> v = viewMap.get(key);
            job.put("view_count", v != null && v.get("total") instanceof Number n ? n.longValue() : 0L);
        }
        return jobs;
    }

    @PostMapping("/jobs")
    @Transactional
    public Object create(HttpServletRequest request, @Valid @RequestBody JobInput input) {
        var user = sessions.require(request, "EMPLOYER");
        validate(input);
        long id = data.insert("INSERT INTO TinTuyenDung(MaNTD,MaDanhMuc,MaDiaDiem,DiaChiChiTiet,TieuDe,MoTaCongViec,YeuCau,QuyenLoi,LoaiHinh,CapBac,SoLuongTuyen,MucLuongMin,MucLuongMax,NgayHetHan,TrangThai) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,N'Da dong')",
                user.id(), input.categoryId(), input.locationId(), input.address() == null ? null : input.address().strip(),
                input.title().strip(), input.description(), input.requirements(), input.benefits(), input.workType(), input.level(),
                input.headcount(), input.salaryMin(), input.salaryMax(), input.expiresAt().atTime(LocalTime.of(23, 59, 59)));
        skills(id, input.skillIds());
        store.write(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("status", "PENDING_REVIEW");
            m.put("reason", "");
            m.put("submitted_at", LocalDateTime.now().toString());
            s.jobModeration.put(String.valueOf(id), m);
            return null;
        });
        notifyAdmins("DuyetTin", "Tin tuyển dụng mới \"" + input.title().strip() + "\" đang chờ kiểm duyệt.");
        store.recordAudit(user.id(), user.fullName(), user.role(), "CREATE_JOB", "JOB", id, "Đăng tin tuyển dụng mới (Chờ duyệt): " + input.title().strip());
        return Map.of("id", id, "moderation_status", "PENDING_REVIEW", "message", "Đã đăng tin tuyển dụng. Tin đang ở trạng thái Chờ duyệt để Quản trị viên kiểm duyệt trước khi hiển thị công khai.");
    }

    @PutMapping("/jobs/{id}")
    @Transactional
    public Object update(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody JobInput input) {
        var user = sessions.require(request, "EMPLOYER");
        validate(input);
        var old = data.one("SELECT TieuDe,MoTaCongViec,YeuCau,MucLuongMin,MucLuongMax,TrangThai FROM TinTuyenDung WHERE MaTin=? AND MaNTD=?", id, user.id());
        boolean majorChanged = !Objects.equals(String.valueOf(old.get("TieuDe")).trim(), input.title().strip())
                || !Objects.equals(String.valueOf(old.get("MoTaCongViec") == null ? "" : old.get("MoTaCongViec")).trim(), input.description() == null ? "" : input.description().trim())
                || !Objects.equals(old.get("MucLuongMin") == null ? null : ((Number) old.get("MucLuongMin")).longValue(), input.salaryMin())
                || !Objects.equals(old.get("MucLuongMax") == null ? null : ((Number) old.get("MucLuongMax")).longValue(), input.salaryMax());

        LegacyData.changed(db.update("UPDATE TinTuyenDung SET MaDanhMuc=?,MaDiaDiem=?,DiaChiChiTiet=?,TieuDe=?,MoTaCongViec=?,YeuCau=?,QuyenLoi=?,LoaiHinh=?,CapBac=?,SoLuongTuyen=?,MucLuongMin=?,MucLuongMax=?,NgayHetHan=? WHERE MaTin=? AND MaNTD=?",
                input.categoryId(), input.locationId(), input.address() == null ? null : input.address().strip(), input.title().strip(),
                input.description(), input.requirements(), input.benefits(), input.workType(), input.level(), input.headcount(),
                input.salaryMin(), input.salaryMax(), input.expiresAt().atTime(LocalTime.of(23, 59, 59)), id, user.id()));
        skills(id, input.skillIds());
        if (majorChanged) {
            db.update("UPDATE TinTuyenDung SET TrangThai=N'Da dong' WHERE MaTin=? AND MaNTD=?", id, user.id());
            store.write(s -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("status", "PENDING_REVIEW");
                m.put("reason", "");
                m.put("submitted_at", LocalDateTime.now().toString());
                s.jobModeration.put(String.valueOf(id), m);
                return null;
            });
            notifyAdmins("DuyetTin", "Tin tuyển dụng #" + id + " (" + input.title().strip() + ") vừa chỉnh sửa nội dung quan trọng và cần kiểm duyệt lại.");
        }
        store.recordAudit(user.id(), user.fullName(), user.role(), "UPDATE_JOB", "JOB", id, "Chỉnh sửa tin tuyển dụng: " + input.title().strip());
        return Map.of("message", majorChanged ? "Đã cập nhật tin. Do thay đổi nội dung quan trọng, tin đã chuyển sang Chờ duyệt lại." : "Đã cập nhật tin.");
    }

    @PatchMapping("/jobs/{id}/status")
    public Object status(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody StatusInput input) {
        long owner = sessions.require(request, "EMPLOYER").id();
        if (!List.of("OPEN", "CLOSED").contains(input.status())) LegacyData.bad("Trạng thái không hợp lệ.");
        if ("OPEN".equals(input.status())) {
            Map<String, Object> mod = store.read(s -> s.jobModeration.get(String.valueOf(id)));
            if (mod != null && ("PENDING_REVIEW".equals(mod.get("status")) || "REJECTED".equals(mod.get("status")))) {
                LegacyData.bad("Tin chưa được Quản trị viên phê duyệt nên chưa thể mở công khai.");
            }
            var job = data.one("SELECT NgayHetHan AS deadline FROM TinTuyenDung WHERE MaTin=? AND MaNTD=?", id, owner);
            if (((LocalDateTime) job.get("deadline")).toLocalDate().isBefore(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh"))))
                LegacyData.bad("Cần cập nhật hạn tuyển dụng trước khi mở lại tin.");
        }
        LegacyData.changed(db.update("UPDATE TinTuyenDung SET TrangThai=? WHERE MaTin=? AND MaNTD=?", "OPEN".equals(input.status()) ? "Dang tuyen" : "Da dong", id, owner));
        return Map.of("message", "Đã cập nhật trạng thái tin.");
    }

    @DeleteMapping("/jobs/{id}")
    public Object deleteJob(HttpServletRequest request, @PathVariable long id) {
        long owner = sessions.require(request, "EMPLOYER").id();
        try {
            db.update("DELETE FROM Tin_KyNang WHERE MaTin=?", id);
            int deleted = db.update("DELETE FROM TinTuyenDung WHERE MaTin=? AND MaNTD=? AND NOT EXISTS (SELECT 1 FROM UngTuyen WHERE MaTin=?)", id, owner, id);
            if (deleted == 0) {
                db.update("UPDATE TinTuyenDung SET TrangThai='Da dong' WHERE MaTin=? AND MaNTD=?", id, owner);
                return Map.of("message", "Tin đã có hồ sơ nên hệ thống đã chuyển sang Đã đóng.");
            }
            store.write(s -> { s.jobModeration.remove(String.valueOf(id)); return null; });
            return Map.of("message", "Đã xóa tin tuyển dụng thành công.");
        } catch (Exception ex) {
            db.update("UPDATE TinTuyenDung SET TrangThai='Da dong' WHERE MaTin=? AND MaNTD=?", id, owner);
            return Map.of("message", "Đã đóng tin tuyển dụng.");
        }
    }

    @GetMapping("/applications")
    public Object applications(HttpServletRequest request) {
        long owner = sessions.require(request, "EMPLOYER").id();
        var list = data.rows(LegacyData.APPLICATION_SELECT + LegacyData.APPLICATION_FROM + " WHERE j.MaNTD=? ORDER BY a.MaUngTuyen DESC", owner);
        Map<String, Map<String, Object>> metaMap = store.read(s -> new LinkedHashMap<>(s.applicationMeta));
        Map<String, Map<String, Object>> evalMap = store.read(s -> new LinkedHashMap<>(s.evaluations));
        Map<String, Map<String, Object>> onlineMap = store.read(s -> new LinkedHashMap<>(s.onlineCvs));
        List<Map<String, Object>> ivs = store.read(s -> new ArrayList<>(s.interviews));
        for (var app : list) {
            String key = String.valueOf(app.get("id"));
            Map<String, Object> meta = metaMap.get(key);
            if (meta != null) {
                if (meta.get("stage") != null) app.put("status", meta.get("stage"));
                if (meta.get("withdrawn_at") != null) app.put("withdrawn_at", meta.get("withdrawn_at"));
                if (meta.get("withdraw_reason") != null) app.put("withdraw_reason", meta.get("withdraw_reason"));
            }
            app.put("evaluation", evalMap.get(key));
            app.put("cv_type", onlineMap.containsKey(String.valueOf(app.get("resume_id"))) ? "ONLINE" : "FILE");
            ivs.stream()
                    .filter(i -> Objects.equals(String.valueOf(i.get("application_id")), key))
                    .findFirst()
                    .ifPresent(i -> app.put("latest_interview", i));
        }
        return list;
    }

    @PatchMapping("/applications/{id}")
    @Transactional
    public Object application(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody ApplicationInput input) {
        var user = sessions.require(request, "EMPLOYER");
        var row = data.one("SELECT a.TrangThai,r.MaUngVien,v.HoTen,v.Email,c.TenCongTy,j.MaTin,j.TieuDe,j.SoLuongTuyen" + LegacyData.APPLICATION_FROM + " WHERE a.MaUngTuyen=? AND j.MaNTD=?", id, user.id());
        String dbStatus = String.valueOf(row.get("TrangThai"));
        String currentMetaStage = store.read(s -> {
            Map<String, Object> m = s.applicationMeta.get(String.valueOf(id));
            return m == null || m.get("stage") == null ? null : String.valueOf(m.get("stage"));
        });
        if ("WITHDRAWN".equals(currentMetaStage)) {
            LegacyData.bad("Ứng viên đã rút hồ sơ này, không thể tiếp tục chuyển vòng.");
        }
        String prevStage = currentMetaStage != null ? currentMetaStage : mapDbStatus(dbStatus);
        String targetStage = input.status().trim().toUpperCase(Locale.ROOT);
        Map<String, String> dbStatuses = Map.of(
                "NEW", "Cho duyet",
                "VIEWED", "Da xem",
                "APPROVED", "Da xem",
                "INTERVIEW", "Phong van",
                "EVALUATION", "Phong van",
                "REJECTED", "Tu choi",
                "HIRED", "Trung tuyen");
        Map<String, String> labels = Map.of(
                "NEW", "Hồ sơ mới",
                "VIEWED", "Đã sàng lọc",
                "APPROVED", "Đã duyệt hồ sơ",
                "INTERVIEW", "Phỏng vấn",
                "EVALUATION", "Đánh giá",
                "REJECTED", "Từ chối",
                "HIRED", "Trúng tuyển");
        String nextDb = dbStatuses.get(targetStage);
        if (nextDb == null) LegacyData.bad("Trạng thái tuyển dụng không hợp lệ.");

        boolean same = Objects.equals(prevStage, targetStage);
        Map<String, List<String>> allowed = Map.of(
                "NEW", List.of("VIEWED", "APPROVED", "INTERVIEW", "REJECTED"),
                "VIEWED", List.of("APPROVED", "INTERVIEW", "REJECTED"),
                "APPROVED", List.of("INTERVIEW", "REJECTED"),
                "INTERVIEW", List.of("EVALUATION", "HIRED", "REJECTED"),
                "EVALUATION", List.of("HIRED", "REJECTED"));
        if (!same && !allowed.getOrDefault(prevStage, List.of()).contains(targetStage)) {
            LegacyData.bad("Chuyển trạng thái không hợp lệ.");
        }

        String interviewAt = input.interviewAt() == null ? "" : input.interviewAt().strip();
        String interviewPlace = input.interviewPlace() == null ? "" : input.interviewPlace().strip();
        String customNote = input.note() == null ? "" : input.note().strip();
        String savedNote = customNote.isEmpty() ? null : customNote;
        if ("INTERVIEW".equals(targetStage) && (!interviewAt.isEmpty() || !interviewPlace.isEmpty())) {
            List<String> parts = new ArrayList<>();
            if (!interviewAt.isEmpty()) parts.add("Lịch PV: " + interviewAt);
            if (!interviewPlace.isEmpty()) parts.add("Địa điểm/Link: " + interviewPlace);
            if (!customNote.isEmpty()) parts.add("Ghi chú: " + customNote);
            String combined = String.join(" | ", parts);
            savedNote = combined.length() > 450 ? combined.substring(0, 450) : combined;
        }
        final String finalSavedNote = savedNote;
        db.update("UPDATE UngTuyen SET TrangThai=?,GhiChu=COALESCE(?,GhiChu) WHERE MaUngTuyen=?", nextDb, finalSavedNote, id);
        store.write(s -> {
            Map<String, Object> m = s.applicationMeta.computeIfAbsent(String.valueOf(id), k -> new LinkedHashMap<>());
            m.put("stage", targetStage);
            m.put("updated_at", LocalDateTime.now().toString());
            if (!same || (finalSavedNote != null && !finalSavedNote.isBlank())) {
                Map<String, Object> h = new LinkedHashMap<>();
                h.put("id", store.nextId(s));
                h.put("application_id", id);
                h.put("from_status", prevStage);
                h.put("to_status", targetStage);
                h.put("actor_name", user.fullName());
                h.put("actor_role", "EMPLOYER");
                h.put("note", customNote.isEmpty() ? ("Chuyển sang vòng " + labels.getOrDefault(targetStage, targetStage)) : customNote);
                h.put("created_at", LocalDateTime.now().toString());
                s.applicationHistory.add(0, h);
            }
            if ("INTERVIEW".equals(targetStage)) {
                boolean exists = s.interviews.stream().anyMatch(iv ->
                        Objects.equals(String.valueOf(iv.get("application_id")), String.valueOf(id))
                                && !"CANCELLED".equals(iv.get("status")));
                if (!exists) {
                    Map<String, Object> iv = new LinkedHashMap<>();
                    iv.put("id", store.nextId(s));
                    iv.put("application_id", id);
                    iv.put("job_id", row.get("MaTin"));
                    iv.put("job_title", row.get("TieuDe"));
                    iv.put("company_name", row.get("TenCongTy"));
                    iv.put("employer_id", user.id());
                    iv.put("candidate_id", ((Number) row.get("MaUngVien")).longValue());
                    iv.put("candidate_name", row.get("HoTen"));
                    iv.put("candidate_email", row.get("Email"));
                    iv.put("scheduled_at", interviewAt.isEmpty() ? "Đang cập nhật" : interviewAt);
                    iv.put("mode", interviewPlace.toLowerCase(Locale.ROOT).contains("trực tuyến") || interviewPlace.toLowerCase(Locale.ROOT).contains("meet") || interviewPlace.toLowerCase(Locale.ROOT).contains("zoom") || interviewPlace.toLowerCase(Locale.ROOT).contains("online") ? "ONLINE" : "OFFLINE");
                    iv.put("location", interviewPlace.isEmpty() ? "Xem ghi chú từ nhà tuyển dụng" : interviewPlace);
                    iv.put("notes", customNote);
                    iv.put("status", "PENDING");
                    iv.put("candidate_note", "");
                    iv.put("created_at", LocalDateTime.now().toString());
                    iv.put("updated_at", LocalDateTime.now().toString());
                    s.interviews.add(0, iv);
                }
            }
            return null;
        });

        boolean emailSent = false;
        if (!same) {
            String notifBody;
            if ("HIRED".equals(targetStage)) {
                notifBody = "Chúc mừng! Hồ sơ ứng tuyển vị trí " + row.get("TieuDe") + " đã trúng tuyển. Hãy kiểm tra chi tiết đơn và liên hệ doanh nghiệp.";
            } else if ("INTERVIEW".equals(targetStage) && savedNote != null) {
                notifBody = "Bạn được mời phỏng vấn vị trí " + row.get("TieuDe") + " (" + savedNote + ").";
            } else {
                notifBody = "Hồ sơ ứng tuyển vị trí " + row.get("TieuDe") + " đã chuyển sang trạng thái: " + labels.getOrDefault(targetStage, targetStage) + ".";
            }
            data.notify(((Number) row.get("MaUngVien")).longValue(), "UngTuyen", notifBody);
            if (List.of("INTERVIEW", "HIRED", "REJECTED").contains(targetStage)) {
                emailSent = mail.sendApplicationEmail(
                        String.valueOf(row.get("Email")),
                        String.valueOf(row.get("HoTen")),
                        String.valueOf(row.get("TenCongTy")),
                        String.valueOf(row.get("TieuDe")),
                        targetStage,
                        interviewAt,
                        interviewPlace,
                        customNote);
            }
        }
        String emailSuffix = emailSent ? " và đã gửi email cho ứng viên." : ".";
        if ("HIRED".equals(targetStage)) {
            int headcount = row.get("SoLuongTuyen") == null ? 1 : ((Number) row.get("SoLuongTuyen")).intValue();
            long hiredCount = db.queryForObject("SELECT COUNT(*) FROM UngTuyen WHERE MaTin=? AND TrangThai=N'Trung tuyen'", Long.class, row.get("MaTin"));
            boolean reached = headcount > 0 && hiredCount >= headcount;
            return Map.of("message", "Đã xác nhận Trúng tuyển (" + hiredCount + "/" + headcount + ")" + emailSuffix, "headcountReached", reached, "hiredCount", hiredCount, "headcount", headcount, "emailSent", emailSent);
        }
        return Map.of("message", "Đã chuyển ứng viên sang vòng " + labels.getOrDefault(targetStage, targetStage) + emailSuffix, "emailSent", emailSent);
    }

    @GetMapping("/applications/{id}/history")
    public Object applicationHistory(HttpServletRequest request, @PathVariable long id) {
        long owner = sessions.require(request, "EMPLOYER").id();
        data.one("SELECT a.MaUngTuyen FROM UngTuyen a JOIN TinTuyenDung j ON j.MaTin=a.MaTin WHERE a.MaUngTuyen=? AND j.MaNTD=?", id, owner);
        return store.read(s -> s.applicationHistory.stream()
                .filter(h -> Objects.equals(String.valueOf(h.get("application_id")), String.valueOf(id)))
                .toList());
    }

    @GetMapping("/applications/{id}/evaluation")
    public Object getEvaluation(HttpServletRequest request, @PathVariable long id) {
        long owner = sessions.require(request, "EMPLOYER").id();
        data.one("SELECT a.MaUngTuyen FROM UngTuyen a JOIN TinTuyenDung j ON j.MaTin=a.MaTin WHERE a.MaUngTuyen=? AND j.MaNTD=?", id, owner);
        Map<String, Object> ev = store.read(s -> s.evaluations.get(String.valueOf(id)));
        return ev == null ? Map.of("application_id", id, "experience_score", 3, "skill_score", 3, "expertise_score", 3, "fit_score", 3, "internal_note", "") : ev;
    }

    @PutMapping("/applications/{id}/evaluation")
    public Object saveEvaluation(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody EvaluationInput input) {
        var user = sessions.require(request, "EMPLOYER");
        data.one("SELECT a.MaUngTuyen FROM UngTuyen a JOIN TinTuyenDung j ON j.MaTin=a.MaTin WHERE a.MaUngTuyen=? AND j.MaNTD=?", id, user.id());
        double avg = Math.round((input.experienceScore() + input.skillScore() + input.expertiseScore() + input.fitScore()) * 25.0) / 100.0;
        Map<String, Object> saved = store.write(s -> {
            Map<String, Object> ev = new LinkedHashMap<>();
            ev.put("application_id", id);
            ev.put("employer_id", user.id());
            ev.put("experience_score", input.experienceScore());
            ev.put("skill_score", input.skillScore());
            ev.put("expertise_score", input.expertiseScore());
            ev.put("fit_score", input.fitScore());
            ev.put("average_score", avg);
            ev.put("internal_note", input.internalNote() == null ? "" : input.internalNote().strip());
            ev.put("updated_at", LocalDateTime.now().toString());
            s.evaluations.put(String.valueOf(id), ev);
            return new LinkedHashMap<>(ev);
        });
        return Map.of("item", saved, "message", "Đã lưu đánh giá và ghi chú nội bộ (chỉ nhà tuyển dụng xem được).");
    }

    @GetMapping("/interviews")
    public Object listInterviews(HttpServletRequest request) {
        long owner = sessions.require(request, "EMPLOYER").id();
        return store.read(s -> s.interviews.stream()
                .filter(i -> Objects.equals(String.valueOf(i.get("employer_id")), String.valueOf(owner)))
                .toList());
    }

    @PostMapping("/interviews")
    @Transactional
    public Object createInterview(HttpServletRequest request, @Valid @RequestBody InterviewInput input) {
        var user = sessions.require(request, "EMPLOYER");
        String mode = "ONLINE".equalsIgnoreCase(input.mode()) ? "ONLINE" : "OFFLINE";
        var row = data.one("SELECT a.MaUngTuyen,r.MaUngVien,v.HoTen,v.Email,c.TenCongTy,j.MaTin,j.TieuDe" + LegacyData.APPLICATION_FROM + " WHERE a.MaUngTuyen=? AND j.MaNTD=?", input.applicationId(), user.id());
        long candidateId = ((Number) row.get("MaUngVien")).longValue();
        db.update("UPDATE UngTuyen SET TrangThai=N'Phong van' WHERE MaUngTuyen=?", input.applicationId());
        Map<String, Object> iv = store.write(s -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", store.nextId(s));
            item.put("application_id", input.applicationId());
            item.put("job_id", row.get("MaTin"));
            item.put("job_title", row.get("TieuDe"));
            item.put("company_name", row.get("TenCongTy"));
            item.put("employer_id", user.id());
            item.put("candidate_id", candidateId);
            item.put("candidate_name", row.get("HoTen"));
            item.put("candidate_email", row.get("Email"));
            item.put("scheduled_at", input.scheduledAt().strip());
            item.put("mode", mode);
            item.put("location", input.location().strip());
            item.put("notes", input.notes() == null ? "" : input.notes().strip());
            item.put("status", "PENDING");
            item.put("candidate_note", "");
            item.put("created_at", LocalDateTime.now().toString());
            item.put("updated_at", LocalDateTime.now().toString());
            s.interviews.add(0, item);
            Map<String, Object> m = s.applicationMeta.computeIfAbsent(String.valueOf(input.applicationId()), k -> new LinkedHashMap<>());
            m.put("stage", "INTERVIEW");
            return new LinkedHashMap<>(item);
        });
        data.notify(candidateId, "LichPhongVan",
                "Bạn nhận được lời mời phỏng vấn vị trí " + row.get("TieuDe") + " tại " + row.get("TenCongTy")
                        + " lúc " + input.scheduledAt().strip() + ". Vào mục Lịch phỏng vấn để xác nhận.");
        mail.sendApplicationEmail(String.valueOf(row.get("Email")), String.valueOf(row.get("HoTen")),
                String.valueOf(row.get("TenCongTy")), String.valueOf(row.get("TieuDe")), "INTERVIEW",
                input.scheduledAt().strip(), input.location().strip(), input.notes());
        return Map.of("item", iv, "message", "Đã gửi lời mời phỏng vấn tới ứng viên.");
    }

    @PutMapping("/interviews/{id}")
    public Object updateInterview(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody InterviewInput input) {
        var user = sessions.require(request, "EMPLOYER");
        String mode = "ONLINE".equalsIgnoreCase(input.mode()) ? "ONLINE" : "OFFLINE";
        Map<String, Object> updated = store.write(s -> {
            for (Map<String, Object> iv : s.interviews) {
                if (Objects.equals(String.valueOf(iv.get("id")), String.valueOf(id))
                        && Objects.equals(String.valueOf(iv.get("employer_id")), String.valueOf(user.id()))) {
                    iv.put("scheduled_at", input.scheduledAt().strip());
                    iv.put("mode", mode);
                    iv.put("location", input.location().strip());
                    iv.put("notes", input.notes() == null ? "" : input.notes().strip());
                    iv.put("status", "PENDING");
                    iv.put("updated_at", LocalDateTime.now().toString());
                    return new LinkedHashMap<>(iv);
                }
            }
            return null;
        });
        if (updated == null) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch phỏng vấn.");
        data.notify(((Number) updated.get("candidate_id")).longValue(), "LichPhongVan",
                "Lịch phỏng vấn vị trí " + updated.get("job_title") + " đã được cập nhật sang " + input.scheduledAt().strip() + ". Vui lòng xác nhận lại.");
        return Map.of("item", updated, "message", "Đã cập nhật lịch phỏng vấn và gửi thông báo cho ứng viên.");
    }

    @PatchMapping("/interviews/{id}/cancel")
    public Object cancelInterview(HttpServletRequest request, @PathVariable long id) {
        var user = sessions.require(request, "EMPLOYER");
        Map<String, Object> cancelled = store.write(s -> {
            for (Map<String, Object> iv : s.interviews) {
                if (Objects.equals(String.valueOf(iv.get("id")), String.valueOf(id))
                        && Objects.equals(String.valueOf(iv.get("employer_id")), String.valueOf(user.id()))) {
                    iv.put("status", "CANCELLED");
                    iv.put("updated_at", LocalDateTime.now().toString());
                    return new LinkedHashMap<>(iv);
                }
            }
            return null;
        });
        if (cancelled == null) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch phỏng vấn.");
        data.notify(((Number) cancelled.get("candidate_id")).longValue(), "LichPhongVan",
                "Nhà tuyển dụng đã hủy lịch phỏng vấn vị trí " + cancelled.get("job_title") + ".");
        return Map.of("item", cancelled, "message", "Đã hủy lịch phỏng vấn.");
    }

    @GetMapping("/analytics")
    public Object analytics(
            HttpServletRequest request,
            @RequestParam(required = false) Long jobId,
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        long owner = sessions.require(request, "EMPLOYER").id();
        var jobs = data.rows("SELECT MaTin AS id,TieuDe AS title,TrangThai AS status,NgayDang AS created_at FROM TinTuyenDung WHERE MaNTD=? ORDER BY MaTin DESC", owner);
        var apps = data.rows("SELECT a.MaUngTuyen AS id,a.MaTin AS job_id,a.TrangThai AS db_status,a.NgayUngTuyen AS created_at FROM UngTuyen a JOIN TinTuyenDung j ON j.MaTin=a.MaTin WHERE j.MaNTD=?", owner);
        Map<String, Map<String, Object>> metaMap = store.read(s -> new LinkedHashMap<>(s.applicationMeta));
        Map<String, Map<String, Object>> viewMap = store.read(s -> new LinkedHashMap<>(s.jobViews));

        Set<Long> targetJobs = new LinkedHashSet<>();
        for (var j : jobs) {
            long jid = ((Number) j.get("id")).longValue();
            if (jobId == null || jobId == jid) targetJobs.add(jid);
        }

        long totalViews = 0;
        Map<Long, Long> viewsByJob = new LinkedHashMap<>();
        for (long jid : targetJobs) {
            long jViews = 0;
            Map<String, Object> v = viewMap.get(String.valueOf(jid));
            if (v != null) {
                if (from == null && to == null) {
                    jViews = v.get("total") instanceof Number n ? n.longValue() : 0L;
                } else if (v.get("daily") instanceof Map<?, ?> daily) {
                    for (var entry : daily.entrySet()) {
                        try {
                            LocalDate d = LocalDate.parse(String.valueOf(entry.getKey()));
                            if ((from == null || !d.isBefore(from)) && (to == null || !d.isAfter(to))) {
                                jViews += entry.getValue() instanceof Number n ? n.longValue() : 0L;
                            }
                        } catch (Exception ignored) {}
                    }
                }
            }
            viewsByJob.put(jid, jViews);
            totalViews += jViews;
        }

        Map<String, Long> counts = new LinkedHashMap<>();
        for (String st : List.of("NEW", "VIEWED", "APPROVED", "INTERVIEW", "EVALUATION", "HIRED", "REJECTED", "WITHDRAWN")) counts.put(st, 0L);
        Map<Long, Long> appsByJob = new LinkedHashMap<>();
        long totalApps = 0;
        for (var a : apps) {
            long jid = ((Number) a.get("job_id")).longValue();
            if (!targetJobs.contains(jid)) continue;
            LocalDate created = a.get("created_at") instanceof LocalDateTime dt ? dt.toLocalDate() : null;
            if (created != null && ((from != null && created.isBefore(from)) || (to != null && created.isAfter(to)))) continue;
            totalApps++;
            appsByJob.merge(jid, 1L, Long::sum);
            Map<String, Object> meta = metaMap.get(String.valueOf(a.get("id")));
            String stage = meta != null && meta.get("stage") != null ? String.valueOf(meta.get("stage")) : mapDbStatus(String.valueOf(a.get("db_status")));
            counts.merge(stage, 1L, Long::sum);
        }

        List<Map<String, Object>> byJob = new ArrayList<>();
        for (var j : jobs) {
            long jid = ((Number) j.get("id")).longValue();
            if (!targetJobs.contains(jid)) continue;
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("job_id", jid);
            row.put("title", j.get("title"));
            row.put("views", viewsByJob.getOrDefault(jid, 0L));
            row.put("applications", appsByJob.getOrDefault(jid, 0L));
            byJob.add(row);
        }

        return Map.of(
                "totalViews", totalViews,
                "totalApplications", totalApps,
                "stages", counts,
                "byJob", byJob,
                "jobs", jobs
        );
    }

    private void notifyAdmins(String type, String body) {
        List<Long> admins = db.queryForList("SELECT MaNguoiDung FROM NguoiDung WHERE VaiTro=N'Admin' AND TrangThai=N'HoatDong'", Long.class);
        for (long aid : admins) data.notify(aid, type, body);
    }

    private void validate(JobInput input) {
        if (!List.of("Toan thoi gian", "Ban thoi gian", "Thuc tap", "Tu xa").contains(input.workType())) LegacyData.bad("Hình thức làm việc không hợp lệ.");
        if (input.salaryMin() != null && input.salaryMax() != null && input.salaryMin() > input.salaryMax()) LegacyData.bad("Khoảng lương không hợp lệ.");
        if (input.expiresAt().isBefore(LocalDate.now(ZoneId.of("Asia/Ho_Chi_Minh")))) LegacyData.bad("Hạn tuyển dụng phải từ hôm nay.");
        data.one("SELECT MaDanhMuc FROM DanhMucNghe WHERE MaDanhMuc=?", input.categoryId());
        data.one("SELECT MaDiaDiem FROM DiaDiem WHERE MaDiaDiem=?", input.locationId());
        if (input.skillIds() != null) for (long skill : input.skillIds()) data.one("SELECT MaKyNang FROM KyNang WHERE MaKyNang=?", skill);
    }

    private void skills(long job, List<Long> skills) {
        db.update("DELETE FROM Tin_KyNang WHERE MaTin=?", job);
        if (skills != null) for (long skill : new LinkedHashSet<>(skills)) db.update("INSERT INTO Tin_KyNang(MaTin,MaKyNang) VALUES (?,?)", job, skill);
    }

    @PostMapping("/applications/export-xlsx")
    public ResponseEntity<byte[]> exportApplicationsXlsx(HttpServletRequest request, @RequestBody ExcelExportInput input) throws IOException {
        sessions.require(request, "EMPLOYER");
        String sheetName = (input.sheetName() == null || input.sheetName().isBlank()) ? "DanhSachUngVien" : input.sheetName();
        String filename = (input.filename() == null || input.filename().isBlank())
                ? "danh-sach-ung-vien-" + LocalDate.now() + ".xlsx"
                : input.filename().replaceAll("[^a-zA-Z0-9._-]", "");
        if (!filename.toLowerCase(Locale.ROOT).endsWith(".xlsx")) filename += ".xlsx";
        List<String> headers = input.headers() == null ? List.of() : input.headers();
        List<List<Object>> rows = input.rows() == null ? List.of() : input.rows();
        byte[] xlsx = SimpleXlsxWriter.build(sheetName, headers, rows);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(xlsx);
    }

    private static String mapDbStatus(String dbStatus) {
        return switch (dbStatus) {
            case "Cho duyet" -> "NEW";
            case "Da xem" -> "VIEWED";
            case "Phong van" -> "INTERVIEW";
            case "Tu choi" -> "REJECTED";
            default -> "HIRED";
        };
    }
}
