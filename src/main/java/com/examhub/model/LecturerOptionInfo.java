package com.examhub.model;

/** A lecturer account that can be assigned to a module. */
public class LecturerOptionInfo {

    private final int id;
    private final String username;

    public LecturerOptionInfo(int id, String username) {
        this.id = id;
        this.username = username;
    }

    public int getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }
}
