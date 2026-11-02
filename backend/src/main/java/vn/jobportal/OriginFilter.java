package vn.jobportal;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import tools.jackson.databind.json.JsonMapper;

@Component
public class OriginFilter extends OncePerRequestFilter {
    private final String frontendOrigin;
    private final boolean legacySchema;
    private final JsonMapper json;
    public OriginFilter(@Value("${app.frontend-origin}") String frontendOrigin,@Value("${app.legacy-schema:false}") boolean legacySchema,JsonMapper json) {
        this.frontendOrigin=frontendOrigin; this.legacySchema=legacySchema; this.json=json;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain) throws ServletException, IOException {
        String method = request.getMethod();
        String origin = request.getHeader("Origin");
        boolean mutation = !("GET".equals(method) || "HEAD".equals(method) || "OPTIONS".equals(method));
        boolean sameOrigin = origin != null && origin.equals(request.getScheme() + "://" + request.getHeader("Host"));
        if (mutation && origin != null && !origin.equals(frontendOrigin) && !sameOrigin) {
            if (legacySchema) {
                response.setStatus(403);
                response.setCharacterEncoding("UTF-8");
                response.setContentType("application/json");
                response.getWriter().write(json.writeValueAsString(ApiResponse.failure("ORIGIN_FORBIDDEN","Nguồn yêu cầu không được phép.")));
            } else response.sendError(403, "Nguồn yêu cầu không được phép.");
            return;
        }
        chain.doFilter(request, response);
    }
}
