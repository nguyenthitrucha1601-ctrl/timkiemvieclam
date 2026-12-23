package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api/candidate")
public class LegacyCandidateController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    private final LegacyExtensionStore store;

    public LegacyCandidateController(JdbcTemplate db, LegacyData data, SessionService sessions, LegacyExtensionStore store) {
        this.db = db;
        this.data = data;
        this.sessions = sessions;
        this.store = store;
    }

    public record ResumeInput(@NotBlank @Size(max = 140) String title, @NotBlank String visibility) {
        public ResumeInput { title = title == null ? null : title.strip(); }
    }

    public record OnlineCvInput(
            @NotBlank @Size(max = 140) String title,
            @NotBlank String visibility,
            @NotBlank @Size(max = 40) String template,
            @NotNull Map<String, Object> cvData) {
        public OnlineCvInput {
            title = title == null ? null : title.strip();
            template = template == null ? "modern" : template.strip();
        }
    }

    public record ApplyInput(@Positive long jobId, @Positive long resumeId, @Size(max = 450) String message) {}
    public record WithdrawInput(@Size(max = 450) String reason) {}

    public record JobAlertInput(
            @Size(max = 120) String keyword,
            Long categoryId,
            Long locationId,
            Long salaryMin,
            @Size(max = 40) String workType,
            Boolean active) {}

    public record InterviewRespondInput(@NotBlank String response, @Size(max = 450) String note) {}

    @GetMapping("/resumes")
    public Object resumes(HttpServletRequest request) {
        long userId = sessions.require(request, "CANDIDATE").id();
        var list = data.rows("SELECT MaHoSo AS id,TenHoSo AS title,FileDinhKem AS file_path,TrangThai AS visibility,NgayTao AS created_at FROM HoSo WHERE MaUngVien=? ORDER BY MaHoSo DESC", userId);
        Map<String, Map<String, Object>> onlineMap = store.read(s -> new LinkedHashMap<>(s.onlineCvs));
        for (var r : list) {
            String key = String.valueOf(r.get("id"));
            Map<String, Object> online = onlineMap.get(key);
            if (online != null) {
                r.put("cv_type", "ONLINE");
                r.put("template", online.getOrDefault("template", "modern"));
                r.put("cv_data", online.get("cv_data"));
                r.put("updated_at", online.get("updated_at"));
            } else {
                r.put("cv_type", "FILE");
            }
        }
        return list;
    }

    @PostMapping("/resumes")
    public Object create(HttpServletRequest request, @Valid @RequestBody ResumeInput input) {
        long user = sessions.require(request, "CANDIDATE").id();
        validate(input.visibility());
        long id = data.insert("INSERT INTO HoSo(MaUngVien,TenHoSo,TrangThai) VALUES (?,?,?)", user, input.title(), input.visibility());
        return Map.of("id", id, "message", "Đã tạo hồ sơ. Bạn có thể tải CV đính kèm.");
    }

    @PutMapping("/resumes/{id}")
    public Object update(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody ResumeInput input) {
        long user = sessions.require(request, "CANDIDATE").id();
        validate(input.visibility());
        LegacyData.changed(db.update("UPDATE HoSo SET TenHoSo=?,TrangThai=? WHERE MaHoSo=? AND MaUngVien=?", input.title(), input.visibility(), id, user));
        return Map.of("message", "Đã cập nhật hồ sơ.");
    }

    @PostMapping("/resumes/online")
    @Transactional
    public Object createOnlineCv(HttpServletRequest request, @Valid @RequestBody OnlineCvInput input) {
        var user = sessions.require(request, "CANDIDATE");
        validate(input.visibility());
        long id = data.insert("INSERT INTO HoSo(MaUngVien,TenHoSo,TrangThai) VALUES (?,?,?)", user.id(), input.title(), input.visibility());
        store.write(s -> {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("resume_id", id);
            entry.put("user_id", user.id());
            entry.put("template", input.template());
            entry.put("cv_data", new LinkedHashMap<>(input.cvData()));
            entry.put("updated_at", LocalDateTime.now().toString());
            s.onlineCvs.put(String.valueOf(id), entry);
            return null;
        });
        store.recordAudit(user.id(), user.fullName(), user.role(), "CREATE_ONLINE_CV", "RESUME", id, "Tạo CV trực tuyến: " + input.title());
        return Map.of("id", id, "message", "Đã lưu CV trực tuyến thành công.");
    }

    @PutMapping("/resumes/online/{id}")
    @Transactional
    public Object updateOnlineCv(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody OnlineCvInput input) {
        var user = sessions.require(request, "CANDIDATE");
        validate(input.visibility());
        LegacyData.changed(db.update("UPDATE HoSo SET TenHoSo=?,TrangThai=? WHERE MaHoSo=? AND MaUngVien=?", input.title(), input.visibility(), id, user.id()));
        store.write(s -> {
            Map<String, Object> entry = new LinkedHashMap<>();
            entry.put("resume_id", id);
            entry.put("user_id", user.id());
            entry.put("template", input.template());
            entry.put("cv_data", new LinkedHashMap<>(input.cvData()));
            entry.put("updated_at", LocalDateTime.now().toString());
            s.onlineCvs.put(String.valueOf(id), entry);
            return null;
        });
        return Map.of("id", id, "message", "Đã cập nhật CV trực tuyến.");
    }

    @DeleteMapping("/resumes/{id}")
    @Transactional
    public Object delete(HttpServletRequest request, @PathVariable long id) {
        long user = sessions.require(request, "CANDIDATE").id();
        data.one("SELECT MaHoSo FROM HoSo WHERE MaHoSo=? AND MaUngVien=?", id, user);
        if (db.queryForObject("SELECT COUNT(*) FROM UngTuyen WHERE MaHoSo=?", Integer.class, id) > 0)
            throw new ApiException(HttpStatus.CONFLICT, "Hồ sơ đã dùng ứng tuyển, không thể xóa.");
        LegacyData.changed(db.update("DELETE FROM HoSo WHERE MaHoSo=? AND MaUngVien=?", id, user));
        store.write(s -> {
            s.onlineCvs.remove(String.valueOf(id));
            return null;
        });
        return Map.of("message", "Đã xóa hồ sơ.");
    }

    @PostMapping("/applications")
    @Transactional
    public Object apply(HttpServletRequest request, @Valid @RequestBody ApplyInput input) {
        var user = sessions.require(request, "CANDIDATE");
        data.one("SELECT MaHoSo FROM HoSo WHERE MaHoSo=? AND MaUngVien=?", input.resumeId(), user.id());
        var job = data.one(LegacyData.JOB_SELECT + LegacyData.JOB_FROM + " WHERE j.MaTin=? AND " + LegacyData.ELIGIBLE, input.jobId());
        long appId = data.insert("INSERT INTO UngTuyen(MaHoSo,MaTin,GhiChu) VALUES (?,?,?)", input.resumeId(), input.jobId(), input.message());
        store.write(s -> {
            s.applicationMeta.remove(String.valueOf(appId));
            Map<String, Object> h = new LinkedHashMap<>();
            h.put("id", store.nextId(s));
            h.put("application_id", appId);
            h.put("from_status", "");
            h.put("to_status", "NEW");
            h.put("actor_name", user.fullName());
            h.put("actor_role", "CANDIDATE");
            h.put("note", "Ứng viên nộp hồ sơ ứng tuyển.");
            h.put("created_at", LocalDateTime.now().toString());
            s.applicationHistory.add(0, h);
            return null;
        });
        data.notify(((Number) job.get("employer_id")).longValue(), "UngTuyen", "Có ứng viên mới ứng tuyển vào tin tuyển dụng: " + job.get("title"));
        return Map.of("id", appId, "message", "Ứng tuyển thành công.");
    }

    @GetMapping("/applications")
    public Object applications(HttpServletRequest request) {
        long userId = sessions.require(request, "CANDIDATE").id();
        var list = data.rows(LegacyData.APPLICATION_SELECT + LegacyData.APPLICATION_DETAILS + LegacyData.APPLICATION_FROM + " WHERE r.MaUngVien=? ORDER BY a.MaUngTuyen DESC", userId);
        Map<String, Map<String, Object>> metaMap = store.read(s -> new LinkedHashMap<>(s.applicationMeta));
        Map<String, Map<String, Object>> onlineMap = store.read(s -> new LinkedHashMap<>(s.onlineCvs));
        for (var app : list) {
            String key = String.valueOf(app.get("id"));
            Map<String, Object> meta = metaMap.get(key);
            if (meta != null) {
                if (meta.get("stage") != null) app.put("status", meta.get("stage"));
                if (meta.get("withdrawn_at") != null) app.put("withdrawn_at", meta.get("withdrawn_at"));
                if (meta.get("withdraw_reason") != null) app.put("withdraw_reason", meta.get("withdraw_reason"));
            }
            app.put("cv_type", onlineMap.containsKey(String.valueOf(app.get("resume_id"))) ? "ONLINE" : "FILE");
        }
        return list;
    }

    @PatchMapping("/applications/{id}/withdraw")
    @Transactional
    public Object withdrawApplication(HttpServletRequest request, @PathVariable long id, @RequestBody(required = false) WithdrawInput input) {
        var user = sessions.require(request, "CANDIDATE");
        var app = data.one(
                "SELECT a.MaUngTuyen AS id,a.TrangThai AS db_status,j.MaNTD AS employer_id,j.TieuDe AS job_title " +
                "FROM UngTuyen a JOIN HoSo r ON r.MaHoSo=a.MaHoSo JOIN TinTuyenDung j ON j.MaTin=a.MaTin " +
                "WHERE a.MaUngTuyen=? AND r.MaUngVien=?", id, user.id());
        String dbStatus = String.valueOf(app.get("db_status"));
        String currentStage = store.read(s -> {
            Map<String, Object> m = s.applicationMeta.get(String.valueOf(id));
            return m != null && m.get("stage") != null ? String.valueOf(m.get("stage")) : mapDbStatus(dbStatus);
        });
        if ("HIRED".equals(currentStage) || "REJECTED".equals(currentStage) || "WITHDRAWN".equals(currentStage)) {
            LegacyData.bad("Không thể rút hồ sơ đã kết thúc quy trình tuyển dụng hoặc đã rút trước đó.");
        }
        String reason = input == null || input.reason() == null ? "" : input.reason().strip();
        String now = LocalDateTime.now().toString();
        store.write(s -> {
            Map<String, Object> m = s.applicationMeta.computeIfAbsent(String.valueOf(id), k -> new LinkedHashMap<>());
            m.put("stage", "WITHDRAWN");
            m.put("withdrawn_at", now);
            m.put("withdraw_reason", reason);
            Map<String, Object> h = new LinkedHashMap<>();
            h.put("id", store.nextId(s));
            h.put("application_id", id);
            h.put("from_status", currentStage);
            h.put("to_status", "WITHDRAWN");
            h.put("actor_name", user.fullName());
            h.put("actor_role", "CANDIDATE");
            h.put("note", reason.isBlank() ? "Ứng viên đã rút hồ sơ." : "Ứng viên rút hồ sơ: " + reason);
            h.put("created_at", now);
            s.applicationHistory.add(0, h);
            return null;
        });
        data.notify(((Number) app.get("employer_id")).longValue(), "RutHoSo",
                "Ứng viên " + user.fullName() + " đã rút hồ sơ khỏi vị trí: " + app.get("job_title"));
        store.recordAudit(user.id(), user.fullName(), user.role(), "WITHDRAW_APPLICATION", "APPLICATION", id, "Rút hồ sơ khỏi tin: " + app.get("job_title"));
        return Map.of("message", "Đã rút hồ sơ ứng tuyển.", "status", "WITHDRAWN", "withdrawn_at", now);
    }

    @GetMapping("/profile-completeness")
    public Object profileCompleteness(HttpServletRequest request) {
        long userId = sessions.require(request, "CANDIDATE").id();
        var u = data.one("SELECT HoTen,SoDienThoai,AnhDaiDien FROM NguoiDung WHERE MaNguoiDung=?", userId);
        var c = data.one("SELECT NgaySinh,GioiTinh,DiaChi FROM UngVien WHERE MaUngVien=?", userId);
        int resumeCount = db.queryForObject("SELECT COUNT(*) FROM HoSo WHERE MaUngVien=?", Integer.class, userId);
        Map<String, Object> extra = store.read(s -> new LinkedHashMap<>(s.candidateProfiles.getOrDefault(String.valueOf(userId), Map.of())));

        List<Map<String, Object>> items = new ArrayList<>();
        items.add(checkItem("basic", "Họ tên & số điện thoại", hasText(u.get("HoTen")) && hasText(u.get("SoDienThoai")), "Bổ sung số điện thoại để nhà tuyển dụng dễ liên hệ.", "/dashboard?tab=account"));
        items.add(checkItem("avatar", "Ảnh đại diện", hasText(u.get("AnhDaiDien")), "Tải ảnh đại diện chuyên nghiệp giúp tăng 30% độ tin cậy.", "/dashboard?tab=account"));
        items.add(checkItem("personal", "Ngày sinh, giới tính & địa chỉ", c.get("NgaySinh") != null && hasText(c.get("DiaChi")), "Cập nhật địa chỉ và ngày sinh trong hồ sơ tài khoản.", "/dashboard?tab=account"));
        items.add(checkItem("bio", "Giới thiệu bản thân", hasText(extra.get("bio")), "Viết đoạn giới thiệu ngắn về định hướng nghề nghiệp của bạn.", "/dashboard?tab=account"));
        items.add(checkItem("education", "Học vấn", hasText(extra.get("education")), "Thêm thông tin trường học, chuyên ngành hoặc bằng cấp.", "/dashboard?tab=account"));
        items.add(checkItem("experience", "Kinh nghiệm làm việc", hasText(extra.get("experience")), "Mô tả kinh nghiệm làm việc hoặc dự án bạn đã tham gia.", "/dashboard?tab=account"));
        items.add(checkItem("skills", "Kỹ năng chuyên môn", hasText(extra.get("skills")), "Liệt kê các kỹ năng nổi bật để tăng độ khớp công việc.", "/dashboard?tab=account"));
        items.add(checkItem("resume", "Hồ sơ CV", resumeCount > 0, "Tạo CV trực tuyến hoặc tải lên file CV PDF/Word.", "/dashboard?tab=resumes"));

        long completed = items.stream().filter(i -> Boolean.TRUE.equals(i.get("completed"))).count();
        int pct = (int) Math.round(completed * 100.0 / items.size());
        return Map.of(
                "percentage", pct,
                "completedCount", completed,
                "totalCount", items.size(),
                "items", items
        );
    }

    @GetMapping("/job-alerts")
    public Object listJobAlerts(HttpServletRequest request) {
        long userId = sessions.require(request, "CANDIDATE").id();
        return store.read(s -> s.jobAlerts.stream()
                .filter(a -> Objects.equals(String.valueOf(a.get("user_id")), String.valueOf(userId)))
                .toList());
    }

    @PostMapping("/job-alerts")
    public Object createJobAlert(HttpServletRequest request, @Valid @RequestBody JobAlertInput input) {
        var user = sessions.require(request, "CANDIDATE");
        if ((input.keyword() == null || input.keyword().isBlank()) && input.categoryId() == null && input.locationId() == null) {
            LegacyData.bad("Vui lòng chọn ít nhất từ khóa, ngành nghề hoặc địa điểm.");
        }
        Map<String, Object> created = store.write(s -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", store.nextId(s));
            item.put("user_id", user.id());
            item.put("keyword", input.keyword() == null ? "" : input.keyword().strip());
            item.put("category_id", input.categoryId());
            item.put("location_id", input.locationId());
            item.put("salary_min", input.salaryMin());
            item.put("work_type", input.workType() == null ? "" : input.workType().strip());
            item.put("active", input.active() == null || input.active());
            item.put("created_at", LocalDateTime.now().toString());
            item.put("updated_at", LocalDateTime.now().toString());
            s.jobAlerts.add(0, item);
            return item;
        });
        return Map.of("item", created, "message", "Đã lưu tiêu chí nhận thông báo việc làm phù hợp.");
    }

    @PutMapping("/job-alerts/{id}")
    public Object updateJobAlert(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody JobAlertInput input) {
        long userId = sessions.require(request, "CANDIDATE").id();
        boolean updated = store.write(s -> {
            for (Map<String, Object> item : s.jobAlerts) {
                if (Objects.equals(String.valueOf(item.get("id")), String.valueOf(id))
                        && Objects.equals(String.valueOf(item.get("user_id")), String.valueOf(userId))) {
                    item.put("keyword", input.keyword() == null ? "" : input.keyword().strip());
                    item.put("category_id", input.categoryId());
                    item.put("location_id", input.locationId());
                    item.put("salary_min", input.salaryMin());
                    item.put("work_type", input.workType() == null ? "" : input.workType().strip());
                    if (input.active() != null) item.put("active", input.active());
                    item.put("updated_at", LocalDateTime.now().toString());
                    return true;
                }
            }
            return false;
        });
        if (!updated) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tiêu chí thông báo.");
        return Map.of("message", "Đã cập nhật tiêu chí thông báo việc làm.");
    }

    @PatchMapping("/job-alerts/{id}/toggle")
    public Object toggleJobAlert(HttpServletRequest request, @PathVariable long id) {
        long userId = sessions.require(request, "CANDIDATE").id();
        Boolean next = store.write(s -> {
            for (Map<String, Object> item : s.jobAlerts) {
                if (Objects.equals(String.valueOf(item.get("id")), String.valueOf(id))
                        && Objects.equals(String.valueOf(item.get("user_id")), String.valueOf(userId))) {
                    boolean val = !Boolean.TRUE.equals(item.get("active"));
                    item.put("active", val);
                    item.put("updated_at", LocalDateTime.now().toString());
                    return val;
                }
            }
            return null;
        });
        if (next == null) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tiêu chí thông báo.");
        return Map.of("active", next, "message", next ? "Đã bật nhận thông báo." : "Đã tạm tắt nhận thông báo.");
    }

    @DeleteMapping("/job-alerts/{id}")
    public Object deleteJobAlert(HttpServletRequest request, @PathVariable long id) {
        long userId = sessions.require(request, "CANDIDATE").id();
        boolean removed = store.write(s -> s.jobAlerts.removeIf(item ->
                Objects.equals(String.valueOf(item.get("id")), String.valueOf(id))
                        && Objects.equals(String.valueOf(item.get("user_id")), String.valueOf(userId))));
        if (!removed) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy tiêu chí thông báo.");
        return Map.of("message", "Đã xóa tiêu chí thông báo.");
    }

    @GetMapping("/interviews")
    public Object listCandidateInterviews(HttpServletRequest request) {
        long userId = sessions.require(request, "CANDIDATE").id();
        // Tự động đồng bộ các đơn đang ở trạng thái 'Phong van' từ SQL Server nếu chưa có trong store.interviews
        var dbInterviews = data.rows(
                "SELECT a.MaUngTuyen AS app_id,a.GhiChu AS note,a.NgayUngTuyen AS created_at,j.MaTin AS job_id,j.MaNTD AS employer_id,j.TieuDe AS job_title,c.TenCongTy AS company_name,u.HoTen AS candidate_name,u.Email AS candidate_email " +
                "FROM UngTuyen a JOIN HoSo r ON r.MaHoSo=a.MaHoSo JOIN NguoiDung u ON u.MaNguoiDung=r.MaUngVien JOIN TinTuyenDung j ON j.MaTin=a.MaTin JOIN NhaTuyenDung n ON n.MaNTD=j.MaNTD JOIN CongTy c ON c.MaCongTy=n.MaCongTy " +
                "WHERE r.MaUngVien=? AND a.TrangThai=N'Phong van' ORDER BY a.MaUngTuyen DESC", userId);
        if (!dbInterviews.isEmpty()) {
            store.write(s -> {
                for (var row : dbInterviews) {
                    String appKey = String.valueOf(row.get("app_id"));
                    boolean exists = s.interviews.stream().anyMatch(iv -> Objects.equals(String.valueOf(iv.get("application_id")), appKey));
                    if (!exists) {
                        String rawNote = row.get("note") == null ? "" : String.valueOf(row.get("note"));
                        String sched = "Theo lịch nhà tuyển dụng";
                        String place = "Xem ghi chú chi tiết";
                        String extraNote = rawNote;
                        for (String part : rawNote.split("\\|")) {
                            String p = part.trim();
                            if (p.startsWith("Lịch PV:")) sched = p.substring("Lịch PV:".length()).trim();
                            else if (p.startsWith("Địa điểm/Link:")) place = p.substring("Địa điểm/Link:".length()).trim();
                            else if (p.startsWith("Ghi chú:")) extraNote = p.substring("Ghi chú:".length()).trim();
                        }
                        Map<String, Object> iv = new LinkedHashMap<>();
                        iv.put("id", store.nextId(s));
                        iv.put("application_id", row.get("app_id"));
                        iv.put("job_id", row.get("job_id"));
                        iv.put("job_title", row.get("job_title"));
                        iv.put("company_name", row.get("company_name"));
                        iv.put("employer_id", row.get("employer_id"));
                        iv.put("candidate_id", userId);
                        iv.put("candidate_name", row.get("candidate_name"));
                        iv.put("candidate_email", row.get("candidate_email"));
                        iv.put("scheduled_at", sched);
                        iv.put("mode", place.toLowerCase(Locale.ROOT).contains("trực tuyến") || place.toLowerCase(Locale.ROOT).contains("meet") || place.toLowerCase(Locale.ROOT).contains("zoom") || place.toLowerCase(Locale.ROOT).contains("online") ? "ONLINE" : "OFFLINE");
                        iv.put("location", place);
                        iv.put("notes", extraNote.equals(rawNote) ? "" : extraNote);
                        iv.put("status", "PENDING");
                        iv.put("candidate_note", "");
                        iv.put("created_at", LocalDateTime.now().toString());
                        iv.put("updated_at", LocalDateTime.now().toString());
                        s.interviews.add(0, iv);
                    }
                }
                return null;
            });
        }
        return store.read(s -> s.interviews.stream()
                .filter(i -> Objects.equals(String.valueOf(i.get("candidate_id")), String.valueOf(userId)))
                .toList());
    }

    @PatchMapping("/interviews/{id}/respond")
    public Object respondInterview(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody InterviewRespondInput input) {
        var user = sessions.require(request, "CANDIDATE");
        String resp = input.response().trim().toUpperCase(Locale.ROOT);
        if (!"CONFIRMED".equals(resp) && !"DECLINED".equals(resp)) {
            LegacyData.bad("Phản hồi không hợp lệ (chỉ chấp nhận CONFIRMED hoặc DECLINED).");
        }
        Map<String, Object> target = store.write(s -> {
            for (Map<String, Object> iv : s.interviews) {
                if (Objects.equals(String.valueOf(iv.get("id")), String.valueOf(id))
                        && Objects.equals(String.valueOf(iv.get("candidate_id")), String.valueOf(user.id()))) {
                    if ("CANCELLED".equals(iv.get("status"))) {
                        LegacyData.bad("Lịch phỏng vấn này đã bị nhà tuyển dụng hủy.");
                    }
                    iv.put("status", resp);
                    iv.put("candidate_note", input.note() == null ? "" : input.note().strip());
                    iv.put("updated_at", LocalDateTime.now().toString());
                    return new LinkedHashMap<>(iv);
                }
            }
            return null;
        });
        if (target == null) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy lịch phỏng vấn.");
        long employerId = ((Number) target.get("employer_id")).longValue();
        String label = "CONFIRMED".equals(resp) ? "đã xác nhận tham gia" : "đã từ chối";
        data.notify(employerId, "LichPhongVan", "Ứng viên " + user.fullName() + " " + label + " phỏng vấn vị trí: " + target.get("job_title"));
        return Map.of("item", target, "message", "CONFIRMED".equals(resp) ? "Đã xác nhận tham gia phỏng vấn." : "Đã từ chối lời mời phỏng vấn.");
    }

    @GetMapping("/bookmarks")
    public Object bookmarks(HttpServletRequest request, @RequestParam(defaultValue = "false") boolean includeUnavailable) {
        return data.rows(LegacyData.JOB_SELECT + ",y.NgayThem AS saved_at," + LegacyData.AVAILABILITY + " AS availability" + LegacyData.JOB_FROM + " JOIN YeuThich y ON y.MaTin=j.MaTin WHERE y.MaUngVien=?" + (includeUnavailable ? "" : " AND " + LegacyData.ELIGIBLE) + " ORDER BY y.NgayThem DESC,y.MaTin DESC", sessions.require(request, "CANDIDATE").id());
    }

    @PostMapping("/bookmarks/{id}")
    public Object bookmark(HttpServletRequest request, @PathVariable long id) {
        long user = sessions.require(request, "CANDIDATE").id();
        data.one(LegacyData.JOB_SELECT + LegacyData.JOB_FROM + " WHERE j.MaTin=? AND " + LegacyData.ELIGIBLE, id);
        if (db.queryForObject("SELECT COUNT(*) FROM YeuThich WHERE MaUngVien=? AND MaTin=?", Integer.class, user, id) == 0) {
            try { db.update("INSERT INTO YeuThich(MaUngVien,MaTin) VALUES (?,?)", user, id); }
            catch (org.springframework.dao.DuplicateKeyException alreadySaved) {}
        }
        return Map.of("message", "Đã lưu việc làm.");
    }

    @DeleteMapping("/bookmarks/{id}")
    public Object unbookmark(HttpServletRequest request, @PathVariable long id) {
        db.update("DELETE FROM YeuThich WHERE MaUngVien=? AND MaTin=?", sessions.require(request, "CANDIDATE").id(), id);
        return Map.of("message", "Đã bỏ lưu việc làm.");
    }

    private void validate(String visibility) {
        if (!"Cong khai".equals(visibility) && !"An".equals(visibility)) LegacyData.bad("Trạng thái hồ sơ không hợp lệ.");
    }

    private static boolean hasText(Object o) { return o != null && !String.valueOf(o).trim().isEmpty(); }

    private static Map<String, Object> checkItem(String key, String label, boolean completed, String hint, String link) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("key", key);
        m.put("label", label);
        m.put("completed", completed);
        m.put("hint", hint);
        m.put("link", link);
        return m;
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
