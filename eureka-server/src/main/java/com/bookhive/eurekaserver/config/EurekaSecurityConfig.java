package com.bookhive.eurekaserver.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.provisioning.InMemoryUserDetailsManager;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.util.StringUtils;

@Configuration(proxyBeanMethods = false)
@EnableWebSecurity
public class EurekaSecurityConfig {

    @Bean
    SecurityFilterChain eurekaSecurityFilterChain(HttpSecurity http) throws Exception {
        return http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(authorize -> authorize
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .anyRequest().authenticated())
                .httpBasic(Customizer.withDefaults())
                .build();
    }

    @Bean
    PasswordEncoder eurekaPasswordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    UserDetailsService eurekaUserDetailsService(
            @Value("${EUREKA_USERNAME:}") String username,
            @Value("${EUREKA_PASSWORD:}") String password,
            @Value("${RENDER_EXTERNAL_HOSTNAME:}") String renderHostname,
            PasswordEncoder passwordEncoder) {
        if (StringUtils.hasText(username) && StringUtils.hasText(password)) {
            return new InMemoryUserDetailsManager(User.withUsername(username)
                    .password(passwordEncoder.encode(password))
                    .roles("EUREKA")
                    .build());
        }

        if (StringUtils.hasText(renderHostname)) {
            return ignored -> {
                throw new UsernameNotFoundException("Eureka credentials must be configured for public deployment");
            };
        }

        return new InMemoryUserDetailsManager(User.withUsername("local")
                .password(passwordEncoder.encode("local"))
                .roles("EUREKA")
                .build());
    }
}
