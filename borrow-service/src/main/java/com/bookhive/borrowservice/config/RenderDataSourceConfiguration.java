package com.bookhive.borrowservice.config;

import com.zaxxer.hikari.HikariDataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.jdbc.DataSourceBuilder;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.util.StringUtils;

import javax.sql.DataSource;
import java.net.URI;

@Configuration(proxyBeanMethods = false)
public class RenderDataSourceConfiguration {

    @Bean
    @Primary
    @ConfigurationProperties("spring.datasource.hikari")
    public DataSource dataSource(
            DataSourceProperties properties,
            @Value("${DATABASE_URL:}") String databaseUrl) {
        if (!StringUtils.hasText(databaseUrl)) {
            return properties.initializeDataSourceBuilder()
                    .type(HikariDataSource.class)
                    .build();
        }

        URI uri = URI.create(databaseUrl);
        String userInfo = uri.getUserInfo();
        int separator = userInfo == null ? -1 : userInfo.indexOf(':');
        if (!("postgres".equals(uri.getScheme()) || "postgresql".equals(uri.getScheme()))
                || !StringUtils.hasText(uri.getHost())
                || !StringUtils.hasText(uri.getPath())
                || separator <= 0) {
            throw new IllegalStateException("DATABASE_URL must be a PostgreSQL connection URI with credentials");
        }

        String jdbcUrl = "jdbc:postgresql://" + uri.getHost()
                + (uri.getPort() > 0 ? ":" + uri.getPort() : "")
                + uri.getRawPath()
                + (uri.getRawQuery() == null ? "" : "?" + uri.getRawQuery());

        return DataSourceBuilder.create()
                .type(HikariDataSource.class)
                .driverClassName("org.postgresql.Driver")
                .url(jdbcUrl)
                .username(userInfo.substring(0, separator))
                .password(userInfo.substring(separator + 1))
                .build();
    }
}
