package vn.jobportal.legacy;

import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.util.HtmlUtils;

import java.util.concurrent.CompletableFuture;

@Service
@Profile("legacy13")
public class LegacyMailService {
    private static final Logger log = LoggerFactory.getLogger(LegacyMailService.class);
    private final JavaMailSender sender;
    private final boolean enabled;
    private final String from;
    private final String smtpUser;

    public LegacyMailService(
            JavaMailSender sender,
            @Value("${SMTP_ENABLED:false}") boolean enabled,
            @Value("${SMTP_FROM:}") String from,
            @Value("${SMTP_USER:}") String smtpUser) {
        this.sender = sender;
        this.enabled = enabled;
        this.smtpUser = smtpUser == null ? "" : smtpUser.trim();
        String resolvedFrom = (from == null || from.isBlank()) ? this.smtpUser : from.trim();
        this.from = resolvedFrom.isBlank() ? "no-reply@trucha.local" : resolvedFrom;
    }

    public boolean sendApplicationEmail(
            String to,
            String candidateName,
            String companyName,
            String jobTitle,
            String status,
            String interviewAt,
            String interviewPlace,
            String note) {
        if (!enabled || to == null || to.isBlank() || smtpUser.isBlank()) {
            return false;
        }
        String subject;
        String heading;
        String accent;
        String intro;
        String detailsHtml = "";

        String safeName = esc(candidateName == null || candidateName.isBlank() ? "Ứng viên" : candidateName);
        String safeCompany = esc(companyName == null || companyName.isBlank() ? "Doanh nghiệp TRUCHA" : companyName);
        String safeJob = esc(jobTitle == null ? "" : jobTitle);

        switch (status) {
            case "INTERVIEW" -> {
                subject = "[TRUCHA] Thư mời phỏng vấn — " + jobTitle + " tại " + companyName;
                heading = "Thư mời phỏng vấn";
                accent = "#702D43";
                intro = "Chúc mừng <strong>" + safeName + "</strong>! Hồ sơ ứng tuyển vị trí <strong>" + safeJob
                        + "</strong> tại <strong>" + safeCompany + "</strong> đã được chọn vào vòng phỏng vấn.";
                StringBuilder box = new StringBuilder();
                box.append("<div style='background:#FFF6F8;border:1px solid #F3D4DC;border-radius:10px;padding:14px 16px;margin:16px 0;'>");
                if (interviewAt != null && !interviewAt.isBlank()) {
                    box.append("<p style='margin:0 0 6px;'><strong>Thời gian:</strong> ").append(esc(interviewAt)).append("</p>");
                }
                if (interviewPlace != null && !interviewPlace.isBlank()) {
                    box.append("<p style='margin:0 0 6px;'><strong>Địa điểm / Link:</strong> ").append(esc(interviewPlace)).append("</p>");
                }
                if (note != null && !note.isBlank()) {
                    box.append("<p style='margin:0;'><strong>Lời nhắn từ NTD:</strong> ").append(esc(note)).append("</p>");
                }
                box.append("</div>");
                detailsHtml = box.toString();
            }
            case "HIRED" -> {
                subject = "[TRUCHA] Chúc mừng trúng tuyển — " + jobTitle + " tại " + companyName;
                heading = "Chúc mừng bạn đã trúng tuyển!";
                accent = "#047857";
                intro = "Xin chúc mừng <strong>" + safeName + "</strong>! <strong>" + safeCompany
                        + "</strong> đã xác nhận bạn <strong>TRÚNG TUYỂN</strong> cho vị trí <strong>" + safeJob + "</strong>.";
                detailsHtml = "<div style='background:#ECFDF5;border:1px solid #A7F3D0;border-radius:10px;padding:14px 16px;margin:16px 0;color:#065F46;'>"
                        + "<p style='margin:0;'>Vui lòng kiểm tra thông tin trên TRUCHA và chủ động liên hệ với nhà tuyển dụng để trao đổi chi tiết Offer, phúc lợi và ngày bắt đầu nhận việc.</p>"
                        + "</div>";
            }
            case "REJECTED" -> {
                subject = "[TRUCHA] Thông báo kết quả ứng tuyển — " + jobTitle + " tại " + companyName;
                heading = "Cảm ơn bạn đã ứng tuyển";
                accent = "#6B7280";
                intro = "Chào <strong>" + safeName + "</strong>, cảm ơn bạn đã dành thời gian ứng tuyển vị trí <strong>"
                        + safeJob + "</strong> tại <strong>" + safeCompany + "</strong>.";
                detailsHtml = "<p style='color:#4B5563;'>Rất tiếc ở thời điểm hiện tại hồ sơ của bạn chưa thật sự phù hợp với tiêu chí của vị trí này. Chúc bạn sớm tìm được cơ hội nghề nghiệp phù hợp trên TRUCHA!</p>";
            }
            default -> {
                return false;
            }
        }

        return sendHtmlEmail(to, subject, heading, accent, intro, detailsHtml);
    }

    public boolean sendOtpEmail(String to, String fullName, String purpose, String code) {
        String safeName = esc(fullName == null || fullName.isBlank() ? "Bạn" : fullName);
        boolean isReset = "RESET_PASSWORD".equals(purpose);
        String subject = isReset ? "[TRUCHA] Mã đặt lại mật khẩu" : "[TRUCHA] Xác thực địa chỉ email tài khoản";
        String heading = isReset ? "Yêu cầu đặt lại mật khẩu" : "Xác thực email tài khoản";
        String accent = "#1E5631";
        String intro = isReset
                ? "Chào <strong>" + safeName + "</strong>, bạn vừa yêu cầu đặt lại mật khẩu tài khoản TRUCHA. Nhập mã xác thực dưới đây (hiệu lực trong 15 phút):"
                : "Chào <strong>" + safeName + "</strong>, cảm ơn bạn đã đăng ký TRUCHA. Nhập mã xác thực dưới đây để kích hoạt email của bạn (hiệu lực trong 15 phút):";
        String detailsHtml = "<div style='background:#F1F8F4;border:1px dashed #1E5631;border-radius:10px;padding:16px;margin:16px 0;text-align:center;'>"
                + "<div style='font-size:28px;font-weight:700;letter-spacing:6px;color:#1E5631;'>" + esc(code) + "</div>"
                + "</div>";
        return sendHtmlEmail(to, subject, heading, accent, intro, detailsHtml);
    }

    private boolean sendHtmlEmail(String to, String subject, String heading, String accent, String intro, String detailsHtml) {
        if (!enabled || to == null || to.isBlank() || smtpUser.isBlank()) {
            return false;
        }
        String html = """
                <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#2B141E;line-height:1.6;">
                  <div style="background:%s;color:#ffffff;padding:18px 24px;border-radius:12px 12px 0 0;">
                    <div style="font-size:12px;letter-spacing:1px;opacity:0.9;text-transform:uppercase;">TRUCHA · Cổng Tuyển Dụng</div>
                    <h2 style="margin:6px 0 0;font-size:20px;">%s</h2>
                  </div>
                  <div style="background:#ffffff;border:1px solid #E2ECE6;border-top:0;padding:22px 24px;border-radius:0 0 12px 12px;">
                    <p style="margin-top:0;">%s</p>
                    %s
                    <p style="margin-bottom:0;font-size:12px;color:#5B6E63;border-top:1px solid #E2ECE6;padding-top:12px;">
                      Email này được gửi tự động từ hệ thống tuyển dụng TRUCHA.
                    </p>
                  </div>
                </div>
                """.formatted(accent, heading, intro, detailsHtml);

        final String recipient = to.trim();
        CompletableFuture.runAsync(() -> {
            try {
                MimeMessage mime = sender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(mime, true, "UTF-8");
                helper.setFrom(from);
                helper.setTo(recipient);
                helper.setSubject(subject);
                helper.setText(html, true);
                sender.send(mime);
                log.info("Đã gửi Gmail tới {}: {}", recipient, subject);
            } catch (Exception ex) {
                log.warn("Không thể gửi Gmail tới {}: {}", recipient, ex.getMessage());
            }
        });
        return true;
    }

    private String esc(String value) {
        return HtmlUtils.htmlEscape(value == null ? "" : value);
    }
}
