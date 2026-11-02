package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/notifications")
@Profile("!legacy13")
public class NotificationController {
    private final JdbcTemplate db;
    private final SessionService sessions;
    public NotificationController(JdbcTemplate db, SessionService sessions) { this.db=db; this.sessions=sessions; }

    @GetMapping
    public Object list(HttpServletRequest request) {
        long id=sessions.require(request).id();
        return db.queryForList("SELECT id,title,body,seen,created_at FROM notifications WHERE user_id=? ORDER BY created_at DESC OFFSET 0 ROWS FETCH NEXT 50 ROWS ONLY",id);
    }

    @GetMapping("/count")
    public Object count(HttpServletRequest request) {
        long id=sessions.require(request).id();
        return Map.of("unread",db.queryForObject("SELECT COUNT(*) FROM notifications WHERE user_id=? AND seen=0",Long.class,id));
    }

    @PatchMapping("/{id}/seen")
    public Object seen(HttpServletRequest request,@PathVariable long id) {
        long userId=sessions.require(request).id();
        db.update("UPDATE notifications SET seen=1 WHERE id=? AND user_id=?",id,userId);
        return Map.of("seen",true);
    }
}
