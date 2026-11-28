package com.bookhive.authservice.security;

import com.bookhive.authservice.config.SecurityConfig;
import jakarta.servlet.DispatcherType;
import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.mock.mockito.MockBean;
import com.bookhive.authservice.service.AuthService;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;

@WebMvcTest
@Import({SecurityConfig.class, JwtAuthFilter.class, SecurityConfigurationTest.EmptyController.class})
@AutoConfigureMockMvc
class SecurityConfigurationTest {

    @Autowired MockMvc mockMvc;
    @MockBean JwtService jwtService;
    @MockBean PasswordEncoder passwordEncoder;
    @MockBean AuthService authService;

    @Test
    void authHealthIsPublic() throws Exception {
        mockMvc.perform(get("/api/auth/health")).andExpect(status().isOk());
    }

    @Test
    void registrationAndLoginArePublicWithoutCsrfTokens() throws Exception {
        mockMvc.perform(post("/api/auth/register")
                        .contentType("application/json")
                        .content("{\"username\":\"reader\",\"email\":\"reader@kluniversity.in\",\"password\":\"Reader123!\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/auth/login")
                        .contentType("application/json")
                        .content("{\"username\":\"reader\",\"password\":\"Reader123!\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void currentUserEndpointRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/auth/me")).andExpect(status().isForbidden());
    }

    @Test
    void authenticatedUserCanAccessCurrentUserEndpoint() throws Exception {
        mockMvc.perform(get("/api/auth/me").with(user("reader").roles("USER")))
                .andExpect(status().isOk());
    }

    @Test
    void actuatorHealthIsPublic() throws Exception {
        mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());
    }

    @Test
    void protectedPathWithoutTokenIsRejected() throws Exception {
        mockMvc.perform(get("/test/protected")).andExpect(status().isForbidden());
    }

    @Test
    void errorDispatchIsAllowedWithoutAuthentication() throws Exception {
        mockMvc.perform(get("/test/protected").with(request -> {
                    request.setDispatcherType(DispatcherType.ERROR);
                    return request;
                }))
                .andExpect(status().isOk());
    }

    @Test
    void authenticatedAdminCanAccessProtectedPath() throws Exception {
        mockMvc.perform(get("/test/protected").with(user("admin").roles("ADMIN")))
                .andExpect(status().isOk());
    }

    @Test
    void authenticatedUserCanAccessProtectedPath() throws Exception {
        mockMvc.perform(get("/test/protected").with(user("reader").roles("USER")))
                .andExpect(status().isOk());
    }

    @TestConfiguration
    static class EmptyController {
        @org.springframework.web.bind.annotation.RestController
        static class Controller {
            @org.springframework.web.bind.annotation.GetMapping("/test/protected")
            String protectedEndpoint() { return "protected"; }

            @org.springframework.web.bind.annotation.GetMapping("/actuator/health")
            String actuatorHealth() { return "UP"; }
        }
    }
}
