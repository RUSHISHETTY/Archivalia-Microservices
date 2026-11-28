package com.bookhive.bookservice.config;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class ProtectedTestController {

    @GetMapping("/actuator/health")
    public String health() {
        return "UP";
    }

    @GetMapping("/test/protected")
    public String protectedEndpoint() {
        return "protected";
    }
}
