package com.bookhive.authservice.config;

import com.zaxxer.hikari.HikariDataSource;
import org.junit.jupiter.api.Test;
import org.springframework.boot.autoconfigure.jdbc.DataSourceProperties;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

class RenderDataSourceConfigurationTest {

    private final RenderDataSourceConfiguration configuration = new RenderDataSourceConfiguration();

    @Test
    void convertsPostgresConnectionUriWithoutEmbeddingCredentialsInJdbcUrl() {
        HikariDataSource dataSource = (HikariDataSource) configuration.dataSource(
                new DataSourceProperties(),
                "postgresql://test-user:p%40ssword@db.example:5432/bookhive_auth");

        try {
            assertEquals("jdbc:postgresql://db.example:5432/bookhive_auth", dataSource.getJdbcUrl());
            assertEquals("test-user", dataSource.getUsername());
            assertEquals("p@ssword", dataSource.getPassword());
            assertFalse(dataSource.getJdbcUrl().contains("p@ssword"));
        } finally {
            dataSource.close();
        }
    }

    @Test
    void rejectsNonPostgresDatabaseUrls() {
        assertThrows(IllegalStateException.class, () -> configuration.dataSource(
                new DataSourceProperties(),
                "mysql://user:password@db.example:3306/bookhive_auth"));
    }
}
