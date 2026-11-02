package vn.jobportal;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class LoginAttemptLimiter {
    private record Attempts(int count,Instant first) {}
    private final ConcurrentHashMap<String,Attempts> attempts=new ConcurrentHashMap<>();
    private static final Duration WINDOW=Duration.ofMinutes(15);

    public void check(String key) {
        Attempts current=attempts.get(key);
        if (current!=null && current.first().plus(WINDOW).isAfter(Instant.now()) && current.count()>=5)
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,"Thử đăng nhập quá nhiều lần. Vui lòng chờ 15 phút.");
    }

    public void failed(String key) {
        Instant now=Instant.now();
        attempts.compute(key,(ignored,current) -> current==null || current.first().plus(WINDOW).isBefore(now)
            ? new Attempts(1,now) : new Attempts(current.count()+1,current.first()));
    }

    public void success(String key) { attempts.remove(key); }
}
