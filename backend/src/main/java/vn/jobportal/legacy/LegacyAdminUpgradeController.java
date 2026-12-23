package vn.jobportal.legacy;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.io.IOException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import vn.jobportal.*;

@RestController
@Profile("legacy13")
@RequestMapping("/api/admin")
public class LegacyAdminUpgradeController {
    private final JdbcTemplate db;
    private final LegacyData data;
    private final SessionService sessions;
    private final LegacyExtensionStore store;
    private final LegacyJobAlertMatcher alertMatcher;

    public LegacyAdminUpgradeController(
            JdbcTemplate db,
            LegacyData data,
            SessionService sessions,
            LegacyExtensionStore store,
            LegacyJobAlertMatcher alertMatcher) {
        this.db = db;
        this.data = data;
        this.sessions = sessions;
        this.store = store;
        this.alertMatcher = alertMatcher;
    }

    public record RejectInput(@NotBlank @Size(max = 500) String reason) {}
    public record VerifyDecisionInput(@NotBlank String decision, @Size(max = 500) String reason) {}
    public record ReportHandleInput(@NotBlank String status, @Size(max = 1000) String note, Boolean lockJob, Boolean lockAccount) {}
    public record ArticleInput(
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 80) String category,
            @Size(max = 300) String image,
            @NotBlank @Size(max = 500) String excerpt,
            @NotBlank @Size(max = 15000) String body,
            @NotBlank String status) {}

    // ===================== 1. KIỂM DUYỆT TIN TUYỂN DỤNG =====================

    @GetMapping("/moderation/jobs")
    public Object listModerationJobs(
            HttpServletRequest request,
            @RequestParam(defaultValue = "ALL") String status,
            @RequestParam(defaultValue = "") String keyword) {
        sessions.require(request, "ADMIN");
        var jobs = data.rows(LegacyData.JOB_SELECT + ",(SELECT COUNT(*) FROM UngTuyen a WHERE a.MaTin=j.MaTin) AS application_count" + LegacyData.JOB_FROM + " ORDER BY j.MaTin DESC");
        Map<String, Map<String, Object>> modMap = store.read(s -> new LinkedHashMap<>(s.jobModeration));
        String kw = keyword.trim().toLowerCase(Locale.ROOT);
        List<Map<String, Object>> result = new ArrayList<>();
        for (var j : jobs) {
            Map<String, Object> mod = modMap.get(String.valueOf(j.get("id")));
            String mStatus = mod == null ? "APPROVED" : String.valueOf(mod.getOrDefault("status", "APPROVED"));
            j.put("moderation_status", mStatus);
            j.put("rejection_reason", mod == null ? "" : mod.getOrDefault("reason", ""));
            if (!"ALL".equalsIgnoreCase(status) && !mStatus.equalsIgnoreCase(status)) continue;
            if (!kw.isBlank()) {
                String text = (j.get("title") + " " + j.get("company_name")).toLowerCase(Locale.ROOT);
                if (!text.contains(kw)) continue;
            }
            result.add(j);
        }
        return result;
    }

    @PatchMapping("/jobs/{id}/approve")
    @Transactional
    public Object approveJob(HttpServletRequest request, @PathVariable long id) {
        var admin = sessions.require(request, "ADMIN");
        var job = data.one(LegacyData.JOB_SELECT + LegacyData.JOB_FROM + " WHERE j.MaTin=?", id);
        db.update("UPDATE TinTuyenDung SET TrangThai=N'Dang tuyen' WHERE MaTin=?", id);
        store.write(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("status", "APPROVED");
            m.put("reason", "");
            m.put("reviewed_by", admin.fullName());
            m.put("reviewed_at", LocalDateTime.now().toString());
            s.jobModeration.put(String.valueOf(id), m);
            return null;
        });
        data.notify(((Number) job.get("employer_id")).longValue(), "DuyetTin",
                "Tin tuyển dụng \"" + job.get("title") + "\" đã được Quản trị viên phê duyệt và hiển thị công khai.");
        int matched = alertMatcher.notifyMatchingCandidates(job);
        store.recordAudit(admin.id(), admin.fullName(), admin.role(), "APPROVE_JOB", "JOB", id,
                "Duyệt tin tuyển dụng: " + job.get("title") + (matched > 0 ? " (đã gửi " + matched + " cảnh báo việc làm)" : ""));
        return Map.of("message", "Đã duyệt tin tuyển dụng và công khai trên hệ thống.", "matchedAlerts", matched);
    }

    @PatchMapping("/jobs/{id}/reject")
    @Transactional
    public Object rejectJob(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody RejectInput input) {
        var admin = sessions.require(request, "ADMIN");
        var job = data.one("SELECT MaTin,MaNTD,TieuDe FROM TinTuyenDung WHERE MaTin=?", id);
        db.update("UPDATE TinTuyenDung SET TrangThai=N'Da dong' WHERE MaTin=?", id);
        String reason = input.reason().strip();
        store.write(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("status", "REJECTED");
            m.put("reason", reason);
            m.put("reviewed_by", admin.fullName());
            m.put("reviewed_at", LocalDateTime.now().toString());
            s.jobModeration.put(String.valueOf(id), m);
            return null;
        });
        data.notify(((Number) job.get("MaNTD")).longValue(), "DuyetTin",
                "Tin tuyển dụng \"" + job.get("TieuDe") + "\" chưa được duyệt. Lý do: " + reason);
        store.recordAudit(admin.id(), admin.fullName(), admin.role(), "REJECT_JOB", "JOB", id,
                "Từ chối tin \"" + job.get("TieuDe") + "\". Lý do: " + reason);
        return Map.of("message", "Đã từ chối tin tuyển dụng và gửi lý do cho nhà tuyển dụng.");
    }

    // ===================== 2. XÁC MINH DOANH NGHIỆP =====================

    @GetMapping("/verifications")
    public Object listVerifications(HttpServletRequest request, @RequestParam(defaultValue = "ALL") String status) {
        sessions.require(request, "ADMIN");
        var companies = data.rows("SELECT c.MaCongTy AS id,c.TenCongTy AS name,c.DiaChi AS location,c.Website AS website,c.NganhNghe AS industry,c.Logo AS logo FROM CongTy c ORDER BY c.MaCongTy DESC");
        Map<String, Map<String, Object>> verMap = store.read(s -> new LinkedHashMap<>(s.companyVerifications));
        List<Map<String, Object>> out = new ArrayList<>();
        for (var co : companies) {
            Map<String, Object> ver = verMap.get(String.valueOf(co.get("id")));
            String st = ver == null ? "UNVERIFIED" : String.valueOf(ver.getOrDefault("status", "UNVERIFIED"));
            co.put("verification_status", st);
            co.put("tax_code", ver == null ? "" : ver.getOrDefault("tax_code", ""));
            co.put("document_url", ver == null ? "" : ver.getOrDefault("document_url", ""));
            co.put("note", ver == null ? "" : ver.getOrDefault("note", ""));
            co.put("rejection_reason", ver == null ? "" : ver.getOrDefault("rejection_reason", ""));
            co.put("submitted_at", ver == null ? null : ver.get("submitted_at"));
            if (!"ALL".equalsIgnoreCase(status) && !st.equalsIgnoreCase(status)) continue;
            out.add(co);
        }
        out.sort((a, b) -> {
            int pa = "PENDING".equals(a.get("verification_status")) ? 0 : 1;
            int pb = "PENDING".equals(b.get("verification_status")) ? 0 : 1;
            return Integer.compare(pa, pb);
        });
        return out;
    }

    @PatchMapping("/companies/{companyId}/verify")
    public Object decideVerification(HttpServletRequest request, @PathVariable long companyId, @Valid @RequestBody VerifyDecisionInput input) {
        var admin = sessions.require(request, "ADMIN");
        String decision = input.decision().trim().toUpperCase(Locale.ROOT);
        if (!"VERIFIED".equals(decision) && !"REJECTED".equals(decision)) LegacyData.bad("Quyết định xác minh không hợp lệ.");
        if ("REJECTED".equals(decision) && (input.reason() == null || input.reason().isBlank())) {
            LegacyData.bad("Vui lòng nhập lý do từ chối xác minh.");
        }
        var co = data.one("SELECT MaCongTy,TenCongTy FROM CongTy WHERE MaCongTy=?", companyId);
        store.write(s -> {
            Map<String, Object> v = s.companyVerifications.computeIfAbsent(String.valueOf(companyId), k -> new LinkedHashMap<>());
            v.put("company_id", companyId);
            v.put("company_name", co.get("TenCongTy"));
            v.put("status", decision);
            v.put("rejection_reason", "REJECTED".equals(decision) ? input.reason().strip() : "");
            v.put("reviewed_by", admin.fullName());
            v.put("updated_at", LocalDateTime.now().toString());
            return null;
        });
        List<Long> employers = db.queryForList("SELECT MaNTD FROM NhaTuyenDung WHERE MaCongTy=?", Long.class, companyId);
        for (long eid : employers) {
            data.notify(eid, "XacMinhDN", "VERIFIED".equals(decision)
                    ? "Doanh nghiệp " + co.get("TenCongTy") + " đã được Quản trị viên xác minh thành công!"
                    : "Yêu cầu xác minh doanh nghiệp " + co.get("TenCongTy") + " bị từ chối. Lý do: " + input.reason().strip());
        }
        store.recordAudit(admin.id(), admin.fullName(), admin.role(),
                "VERIFIED".equals(decision) ? "VERIFY_COMPANY" : "REJECT_COMPANY", "COMPANY", companyId,
                "VERIFIED".equals(decision) ? "Xác minh doanh nghiệp: " + co.get("TenCongTy") : "Từ chối xác minh DN: " + input.reason().strip());
        return Map.of("message", "VERIFIED".equals(decision) ? "Đã xác minh doanh nghiệp." : "Đã từ chối xác minh doanh nghiệp.");
    }

    // ===================== 3. QUẢN LÝ BÁO CÁO VI PHẠM =====================

    @GetMapping("/reports")
    public Object listReports(
            HttpServletRequest request,
            @RequestParam(defaultValue = "ALL") String status,
            @RequestParam(defaultValue = "ALL") String targetType) {
        sessions.require(request, "ADMIN");
        return store.read(s -> s.reports.stream()
                .filter(r -> "ALL".equalsIgnoreCase(status) || status.equalsIgnoreCase(String.valueOf(r.get("status"))))
                .filter(r -> "ALL".equalsIgnoreCase(targetType) || targetType.equalsIgnoreCase(String.valueOf(r.get("target_type"))))
                .toList());
    }

    @PatchMapping("/reports/{id}")
    @Transactional
    public Object handleReport(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody ReportHandleInput input) {
        var admin = sessions.require(request, "ADMIN");
        String st = input.status().trim().toUpperCase(Locale.ROOT);
        if (!List.of("IN_PROGRESS", "RESOLVED", "REJECTED").contains(st)) LegacyData.bad("Trạng thái xử lý báo cáo không hợp lệ.");
        Map<String, Object> target = store.read(s -> s.reports.stream()
                .filter(r -> Objects.equals(String.valueOf(r.get("id")), String.valueOf(id)))
                .findFirst().orElse(null));
        if (target == null) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy báo cáo vi phạm.");

        List<String> actionsTaken = new ArrayList<>();
        String tType = String.valueOf(target.get("target_type"));
        long tId = ((Number) target.get("target_id")).longValue();

        if (Boolean.TRUE.equals(input.lockJob()) && "JOB".equals(tType)) {
            db.update("UPDATE TinTuyenDung SET TrangThai=N'Da dong' WHERE MaTin=?", tId);
            actionsTaken.add("Khóa tin tuyển dụng #" + tId);
        }
        if (Boolean.TRUE.equals(input.lockAccount())) {
            List<Long> ownerIds = "JOB".equals(tType)
                    ? db.queryForList("SELECT MaNTD FROM TinTuyenDung WHERE MaTin=?", Long.class, tId)
                    : db.queryForList("SELECT MaNTD FROM NhaTuyenDung WHERE MaCongTy=?", Long.class, tId);
            for (long uid : ownerIds) {
                db.update("UPDATE NguoiDung SET TrangThai=N'Khoa' WHERE MaNguoiDung=? AND VaiTro<>N'Admin'", uid);
                sessions.revokeAll(uid);
                actionsTaken.add("Khóa tài khoản #" + uid);
            }
        }

        String noteText = input.note() == null ? "" : input.note().strip();
        String actionSummary = actionsTaken.isEmpty() ? st : (st + " (" + String.join(", ", actionsTaken) + ")");
        store.write(s -> {
            for (Map<String, Object> r : s.reports) {
                if (Objects.equals(String.valueOf(r.get("id")), String.valueOf(id))) {
                    r.put("status", st);
                    r.put("resolution_note", noteText);
                    r.put("handled_by", admin.fullName());
                    r.put("updated_at", LocalDateTime.now().toString());
                    @SuppressWarnings("unchecked")
                    List<Map<String, Object>> history = (List<Map<String, Object>>) r.computeIfAbsent("history", k -> new ArrayList<>());
                    Map<String, Object> h = new LinkedHashMap<>();
                    h.put("actor", admin.fullName());
                    h.put("action", actionSummary);
                    h.put("note", noteText);
                    h.put("time", LocalDateTime.now().toString());
                    history.add(0, h);
                    break;
                }
            }
            return null;
        });
        store.recordAudit(admin.id(), admin.fullName(), admin.role(), "HANDLE_REPORT", "REPORT", id,
                "Xử lý báo cáo #" + id + ": " + actionSummary);
        return Map.of("message", "Đã cập nhật xử lý báo cáo vi phạm.");
    }

    // ===================== 4. CMS BÀI VIẾT GÓC NGHỀ NGHIỆP =====================

    @GetMapping("/articles")
    public Object listAdminArticles(HttpServletRequest request) {
        sessions.require(request, "ADMIN");
        return store.read(s -> new ArrayList<>(s.articles));
    }

    @PostMapping("/articles")
    public Object createArticle(HttpServletRequest request, @Valid @RequestBody ArticleInput input) {
        var admin = sessions.require(request, "ADMIN");
        String st = "HIDDEN".equalsIgnoreCase(input.status()) ? "HIDDEN" : "PUBLISHED";
        Map<String, Object> created = store.write(s -> {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("id", store.nextId(s));
            a.put("title", input.title().strip());
            a.put("category", input.category().strip());
            a.put("image", input.image() == null ? "" : input.image().strip());
            a.put("excerpt", input.excerpt().strip());
            a.put("body", input.body().strip());
            a.put("status", st);
            a.put("views", 0);
            a.put("author", admin.fullName());
            a.put("created_at", LocalDateTime.now().toString());
            a.put("updated_at", LocalDateTime.now().toString());
            s.articles.add(0, a);
            return new LinkedHashMap<>(a);
        });
        store.recordAudit(admin.id(), admin.fullName(), admin.role(), "CREATE_ARTICLE", "ARTICLE", created.get("id"), "Thêm bài viết: " + input.title().strip());
        return Map.of("item", created, "message", "Đã thêm bài viết mới.");
    }

    @PutMapping("/articles/{id}")
    public Object updateArticle(HttpServletRequest request, @PathVariable long id, @Valid @RequestBody ArticleInput input) {
        var admin = sessions.require(request, "ADMIN");
        String st = "HIDDEN".equalsIgnoreCase(input.status()) ? "HIDDEN" : "PUBLISHED";
        boolean ok = store.write(s -> {
            for (Map<String, Object> a : s.articles) {
                if (Objects.equals(String.valueOf(a.get("id")), String.valueOf(id))) {
                    a.put("title", input.title().strip());
                    a.put("category", input.category().strip());
                    a.put("image", input.image() == null ? "" : input.image().strip());
                    a.put("excerpt", input.excerpt().strip());
                    a.put("body", input.body().strip());
                    a.put("status", st);
                    a.put("updated_at", LocalDateTime.now().toString());
                    return true;
                }
            }
            return false;
        });
        if (!ok) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy bài viết.");
        store.recordAudit(admin.id(), admin.fullName(), admin.role(), "UPDATE_ARTICLE", "ARTICLE", id, "Cập nhật bài viết: " + input.title().strip());
        return Map.of("message", "Đã cập nhật bài viết.");
    }

    @DeleteMapping("/articles/{id}")
    public Object deleteArticle(HttpServletRequest request, @PathVariable long id) {
        var admin = sessions.require(request, "ADMIN");
        boolean ok = store.write(s -> s.articles.removeIf(a -> Objects.equals(String.valueOf(a.get("id")), String.valueOf(id))));
        if (!ok) throw new ApiException(HttpStatus.NOT_FOUND, "Không tìm thấy bài viết.");
        store.recordAudit(admin.id(), admin.fullName(), admin.role(), "DELETE_ARTICLE", "ARTICLE", id, "Xóa bài viết #" + id);
        return Map.of("message", "Đã xóa bài viết.");
    }

    // ===================== 5. NHẬT KÝ HOẠT ĐỘNG (AUDIT LOG) =====================

    @GetMapping("/audit-logs")
    public Object listAuditLogs(
            HttpServletRequest request,
            @RequestParam(defaultValue = "") String keyword,
            @RequestParam(defaultValue = "") String action,
            @RequestParam(defaultValue = "") String role,
            @RequestParam(defaultValue = "1") @Min(1) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        sessions.require(request, "ADMIN");
        String kw = keyword.trim().toLowerCase(Locale.ROOT);
        List<Map<String, Object>> filtered = store.read(s -> s.auditLogs.stream()
                .filter(l -> action.isBlank() || action.equalsIgnoreCase(String.valueOf(l.get("action"))))
                .filter(l -> role.isBlank() || role.equalsIgnoreCase(String.valueOf(l.get("role"))))
                .filter(l -> kw.isBlank()
                        || String.valueOf(l.getOrDefault("user_name", "")).toLowerCase(Locale.ROOT).contains(kw)
                        || String.valueOf(l.getOrDefault("detail", "")).toLowerCase(Locale.ROOT).contains(kw)
                        || String.valueOf(l.getOrDefault("action", "")).toLowerCase(Locale.ROOT).contains(kw))
                .toList());
        int total = filtered.size();
        int fromIdx = Math.min((page - 1) * size, total);
        int toIdx = Math.min(fromIdx + size, total);
        return Map.of("items", filtered.subList(fromIdx, toIdx), "total", total, "page", page, "size", size);
    }

    // ===================== 6. XUẤT BÁO CÁO EXCEL (.xlsx) =====================

    @GetMapping("/exports/{type}")
    public ResponseEntity<byte[]> exportExcel(
            HttpServletRequest request,
            @PathVariable String type,
            @RequestParam(defaultValue = "") String keyword,
            @RequestParam(defaultValue = "") String status,
            @RequestParam(defaultValue = "") String role) throws IOException {
        var admin = sessions.require(request, "ADMIN");
        String kw = keyword.trim().toLowerCase(Locale.ROOT);
        List<String> headers;
        List<List<Object>> rows = new ArrayList<>();
        String sheetName;

        switch (type.toLowerCase(Locale.ROOT)) {
            case "users" -> {
                sheetName = "NguoiDung";
                headers = List.of("Mã ND", "Họ và tên", "Email", "Số điện thoại", "Vai trò", "Trạng thái", "Ngày tạo");
                var list = data.rows("SELECT MaNguoiDung,HoTen,Email,SoDienThoai,VaiTro,TrangThai,NgayTao FROM NguoiDung ORDER BY MaNguoiDung DESC");
                for (var u : list) {
                    if (!role.isBlank() && !role.equalsIgnoreCase(SessionService.legacyRole(String.valueOf(u.get("VaiTro"))))) continue;
                    if (!status.isBlank() && !status.equalsIgnoreCase("ACTIVE".equalsIgnoreCase(status) ? ("HoatDong".equals(u.get("TrangThai")) ? "ACTIVE" : "LOCKED") : String.valueOf(u.get("TrangThai")))) continue;
                    if (!kw.isBlank() && !(u.get("HoTen") + " " + u.get("Email")).toLowerCase(Locale.ROOT).contains(kw)) continue;
                    rows.add(List.of(u.get("MaNguoiDung"), str(u.get("HoTen")), str(u.get("Email")), str(u.get("SoDienThoai")),
                            str(u.get("VaiTro")), str(u.get("TrangThai")), str(u.get("NgayTao"))));
                }
            }
            case "companies" -> {
                sheetName = "DoanhNghiep";
                headers = List.of("Mã DN", "Tên doanh nghiệp", "Ngành nghề", "Quy mô", "Địa chỉ", "Website", "Trạng thái xác minh");
                Map<String, Map<String, Object>> verMap = store.read(s -> new LinkedHashMap<>(s.companyVerifications));
                var list = data.rows("SELECT MaCongTy,TenCongTy,NganhNghe,QuyMo,DiaChi,Website FROM CongTy ORDER BY MaCongTy DESC");
                for (var c : list) {
                    Map<String, Object> v = verMap.get(String.valueOf(c.get("MaCongTy")));
                    String vStatus = v == null ? "Chưa xác minh" : String.valueOf(v.getOrDefault("status", "UNVERIFIED"));
                    if (!kw.isBlank() && !(c.get("TenCongTy") + " " + c.get("DiaChi")).toLowerCase(Locale.ROOT).contains(kw)) continue;
                    rows.add(List.of(c.get("MaCongTy"), str(c.get("TenCongTy")), str(c.get("NganhNghe")), str(c.get("QuyMo")),
                            str(c.get("DiaChi")), str(c.get("Website")), vStatus));
                }
            }
            case "jobs" -> {
                sheetName = "TinTuyenDung";
                headers = List.of("Mã tin", "Tiêu đề", "Doanh nghiệp", "Ngành nghề", "Địa điểm", "Lương Min", "Lương Max", "Trạng thái", "Hạn nộp");
                var list = data.rows(LegacyData.JOB_SELECT + LegacyData.JOB_FROM + " ORDER BY j.MaTin DESC");
                for (var j : list) {
                    if (!status.isBlank() && !status.equalsIgnoreCase(String.valueOf(j.get("status")))) continue;
                    if (!kw.isBlank() && !(j.get("title") + " " + j.get("company_name")).toLowerCase(Locale.ROOT).contains(kw)) continue;
                    rows.add(List.of(j.get("id"), str(j.get("title")), str(j.get("company_name")), str(j.get("category")),
                            str(j.get("location")), j.get("salary_min") == null ? "" : j.get("salary_min"),
                            j.get("salary_max") == null ? "" : j.get("salary_max"), str(j.get("status")), str(j.get("expires_at"))));
                }
            }
            case "applications" -> {
                sheetName = "HoSoUngTuyen";
                headers = List.of("Mã đơn", "Ứng viên", "Email", "Vị trí", "Doanh nghiệp", "Hồ sơ CV", "Trạng thái", "Ngày nộp");
                var list = data.rows(LegacyData.APPLICATION_SELECT + LegacyData.APPLICATION_FROM + " ORDER BY a.MaUngTuyen DESC");
                for (var a : list) {
                    if (!kw.isBlank() && !(a.get("full_name") + " " + a.get("job_title") + " " + a.get("company_name")).toLowerCase(Locale.ROOT).contains(kw)) continue;
                    rows.add(List.of(a.get("id"), str(a.get("full_name")), str(a.get("email")), str(a.get("job_title")),
                            str(a.get("company_name")), str(a.get("resume_title")), str(a.get("status")), str(a.get("created_at"))));
                }
            }
            case "revenue" -> {
                sheetName = "DoanhThu";
                headers = List.of("Mã đơn", "Mã tham chiếu", "Gói dịch vụ", "Số tiền (VNĐ)", "Phương thức", "Trạng thái", "Ngày tạo");
                try {
                    var list = data.rows("SELECT MaDon,MaThamChieu,TenGoi,SoTien,PhuongThuc,TrangThai,NgayTao FROM GoiDichVuDonHang ORDER BY MaDon DESC");
                    for (var o : list) {
                        if (!status.isBlank() && !status.equalsIgnoreCase(String.valueOf(o.get("TrangThai")))) continue;
                        rows.add(List.of(o.get("MaDon"), str(o.get("MaThamChieu")), str(o.get("TenGoi")),
                                o.get("SoTien") == null ? 0 : o.get("SoTien"), str(o.get("PhuongThuc")),
                                str(o.get("TrangThai")), str(o.get("NgayTao"))));
                    }
                } catch (Exception ignored) {}
            }
            default -> throw new ApiException(HttpStatus.BAD_REQUEST, "Loại báo cáo không hỗ trợ.");
        }

        byte[] xlsx = SimpleXlsxWriter.build(sheetName, headers, rows);
        store.recordAudit(admin.id(), admin.fullName(), admin.role(), "EXPORT_EXCEL", "EXPORT", type,
                "Xuất báo cáo Excel " + type + " (" + rows.size() + " dòng).");
        String filename = "bao-cao-" + type.toLowerCase(Locale.ROOT) + "-" + LocalDate.now() + ".xlsx";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(xlsx);
    }

    public record CustomExcelInput(String sheetName, String filename, List<String> headers, List<List<Object>> rows) {}

    @PostMapping("/exports/xlsx")
    public ResponseEntity<byte[]> exportCustomExcel(HttpServletRequest request, @RequestBody CustomExcelInput input) throws IOException {
        sessions.require(request, "ADMIN");
        String sheetName = (input.sheetName() == null || input.sheetName().isBlank()) ? "BaoCao" : input.sheetName();
        String filename = (input.filename() == null || input.filename().isBlank())
                ? "bao-cao-" + LocalDate.now() + ".xlsx"
                : input.filename().replaceAll("[^a-zA-Z0-9._-]", "");
        if (!filename.toLowerCase(Locale.ROOT).endsWith(".xlsx")) filename += ".xlsx";
        byte[] xlsx = SimpleXlsxWriter.build(sheetName, input.headers() == null ? List.of() : input.headers(), input.rows() == null ? List.of() : input.rows());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(xlsx);
    }

    private static String str(Object o) { return o == null ? "" : String.valueOf(o); }
}
