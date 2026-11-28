package com.bookhive.eurekaserver.config;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class EurekaTestController {

    @GetMapping("/actuator/health")
    public String health() {
        return "UP";
    }

    @GetMapping("/eureka/")
    public String registry() {
        return "registry";
    }
}
