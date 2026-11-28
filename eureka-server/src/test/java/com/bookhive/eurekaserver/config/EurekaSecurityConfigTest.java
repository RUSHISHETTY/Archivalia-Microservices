package com.bookhive.eurekaserver.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(controllers = EurekaTestController.class)
@Import(EurekaSecurityConfig.class)
@TestPropertySource(properties = {
        "EUREKA_USERNAME=test-registry",
        "EUREKA_PASSWORD=test-password",
        "RENDER_EXTERNAL_HOSTNAME=registry.example"
})
class EurekaSecurityConfigTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void registryRequiresBasicAuthWhileHealthIsPublic() throws Exception {
        mockMvc.perform(get("/actuator/health")).andExpect(status().isOk());
        mockMvc.perform(get("/eureka/")).andExpect(status().isUnauthorized());

        String credentials = Base64.getEncoder().encodeToString(
                "test-registry:test-password".getBytes(StandardCharsets.UTF_8));
        mockMvc.perform(get("/eureka/").header("Authorization", "Basic " + credentials))
                .andExpect(status().isOk());
    }
}
