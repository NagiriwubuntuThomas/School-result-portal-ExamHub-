package com.examhub.model;

/** Authenticated user data loaded from the users and students tables. */
public class AuthUser {

    private final int userId;
    private final String username;
    private final String passwordHash;
    private final String role;
    private final Integer studentId;
    private final String fullName;
    private final String regNumber;
    private final String programme;

    public AuthUser(int userId, String username, String passwordHash, String role,
                    Integer studentId, String fullName, String regNumber, String programme) {
        this.userId = userId;
        this.username = username;
        this.passwordHash = passwordHash;
        this.role = role;
        this.studentId = studentId;
        this.fullName = fullName;
        this.regNumber = regNumber;
        this.programme = programme;
    }

    public int getUserId() {
        return userId;
    }

    public String getUsername() {
        return username;
    }

    public String getPasswordHash() {
        return passwordHash;
    }

    public String getRole() {
        return role;
    }

    public Integer getStudentId() {
        return studentId;
    }

    public String getFullName() {
        return fullName;
    }

    public String getRegNumber() {
        return regNumber;
    }

    public String getProgramme() {
        return programme;
    }

    /** Returns the best name to show in the portal header. */
    public String getDisplayName() {
        return fullName == null || fullName.trim().isEmpty() ? username : fullName;
    }
}
