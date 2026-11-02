package vn.jobportal;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Service
public class EmailService {
    private static final Logger log=LoggerFactory.getLogger(EmailService.class);
    private final JavaMailSender sender;
    private final boolean enabled;
    private final String from;
    private final JdbcTemplate db;
    public EmailService(JavaMailSender sender,JdbcTemplate db,@Value("${SMTP_ENABLED:false}") boolean enabled,@Value("${SMTP_FROM:no-reply@jobportal.local}") String from) {
        this.sender=sender; this.db=db; this.enabled=enabled; this.from=from;
    }
    public record EmailEvent(String to,String templateCode,String subject,String body,Map<String,String> variables) {}

    @TransactionalEventListener(phase=TransactionPhase.AFTER_COMMIT)
    public void afterCommit(EmailEvent event) {
        if (!enabled) return;
        try {
            SimpleMailMessage message=new SimpleMailMessage();
            List<Map<String,Object>> templates=db.queryForList("SELECT subject,body FROM email_templates WHERE code=?",event.templateCode());
            String subject=templates.isEmpty() ? event.subject() : String.valueOf(templates.get(0).get("subject"));
            String body=templates.isEmpty() ? event.body() : String.valueOf(templates.get(0).get("body"));
            for (Map.Entry<String,String> entry : event.variables().entrySet()) {
                subject=subject.replace("{{"+entry.getKey()+"}}",entry.getValue());
                body=body.replace("{{"+entry.getKey()+"}}",entry.getValue());
            }
            message.setFrom(from); message.setTo(event.to()); message.setSubject(subject); message.setText(body);
            sender.send(message);
        } catch (Exception ex) {
            log.warn("Email could not be sent to {}: {}",event.to(),ex.getMessage());
        }
    }
}
