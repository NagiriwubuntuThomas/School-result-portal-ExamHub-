package com.examhub.model;

/** Module data used by lecturer and registrar JSON endpoints. */
public class ModuleInfo {

    private final int id;
    private final String code;
    private final String name;
    private final int credits;
    private final int lecturerId;

    public ModuleInfo(int id, String code, String name, int credits, int lecturerId) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.credits = credits;
        this.lecturerId = lecturerId;
    }

    public int getId() {
        return id;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public int getCredits() {
        return credits;
    }

    public int getLecturerId() {
        return lecturerId;
    }
}
