package vn.jobportal;

import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.core.MethodParameter;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.http.converter.StringHttpMessageConverter;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpResponse;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.ResponseBodyAdvice;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import tools.jackson.databind.json.JsonMapper;

@RestControllerAdvice
@Profile("legacy13")
public class ApiResponseAdvice implements ResponseBodyAdvice<Object> {
    private final JsonMapper json;
    public ApiResponseAdvice(JsonMapper json) { this.json=json; }

    @Override
    public boolean supports(MethodParameter method, Class<? extends HttpMessageConverter<?>> converter) { return true; }

    @Override
    public Object beforeBodyWrite(Object body, MethodParameter method, MediaType mediaType,
        Class<? extends HttpMessageConverter<?>> converter, ServerHttpRequest request, ServerHttpResponse response) {
        String path=request.getURI().getPath();
        if (response instanceof ServletServerHttpResponse servlet &&
            (servlet.getServletResponse().getStatus()==204 || servlet.getServletResponse().getStatus()==304)) return body;
        if ((!path.startsWith("/api/") && !path.equals("/error")) || body instanceof ApiResponse<?>
            || body instanceof Resource || body instanceof byte[] || body instanceof StreamingResponseBody
            || !MediaType.APPLICATION_JSON.isCompatibleWith(mediaType)) return body;
        if (response instanceof ServletServerHttpResponse servlet && servlet.getServletResponse().getStatus()>=400) {
            int status=servlet.getServletResponse().getStatus();
            ApiResponse<?> failure=ApiResponse.failure(ApiErrorCodes.code(status),ApiErrorCodes.message(status));
            return StringHttpMessageConverter.class.isAssignableFrom(converter) ? json.writeValueAsString(failure) : failure;
        }
        String message="Thành công.";
        if (body instanceof Map<?,?> map && map.get("message") instanceof String value && !value.isBlank()) message=value;
        ApiResponse<?> result=ApiResponse.ok(body,message);
        if (StringHttpMessageConverter.class.isAssignableFrom(converter)) return json.writeValueAsString(result);
        return result;
    }
}
