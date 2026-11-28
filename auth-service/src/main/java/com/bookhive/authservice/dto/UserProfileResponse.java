package com.bookhive.authservice.dto;

public class UserProfileResponse {
    private final Long id;
    private final String username;
    private final String email;
    private final String phone;
    private final String role;

    public UserProfileResponse(Long id, String username, String email, String phone, String role) {
        this.id = id;
        this.username = username;
        this.email = email;
        this.phone = phone;
        this.role = role;
    }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public String getEmail() { return email; }
    public String getPhone() { return phone; }
    public String getRole() { return role; }
}
