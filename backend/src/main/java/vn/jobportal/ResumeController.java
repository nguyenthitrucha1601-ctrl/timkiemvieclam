package vn.jobportal;

import org.springframework.context.annotation.Profile;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/resumes")
@Profile("!legacy13")
public class ResumeController {
    private final ResumeAccessService access;
    public ResumeController(ResumeAccessService access) {this.access=access;}

    @GetMapping("/{id}")
    public Object preview(HttpServletRequest request,@PathVariable long id) {return access.get(request,id);}
}
