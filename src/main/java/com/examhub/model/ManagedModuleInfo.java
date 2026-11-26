package com.examhub.model;

/** Module row with registrar-management details such as lecturer and enrolment count. */
public class ManagedModuleInfo {

    private final int id;
    private final String code;
    private final String name;
    private final int credits;
    private final int lecturerId;
    private final String lecturerUsername;
    private final int enrollmentCount;

    public ManagedModuleInfo(int id, String code, String name, int credits, int lecturerId,
                             String lecturerUsername, int enrollmentCount) {
        this.id = id;
        this.code = code;
        this.name = name;
        this.credits = credits;
        this.lecturerId = lecturerId;
        this.lecturerUsername = lecturerUsername;
        this.enrollmentCount = enrollmentCount;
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

    public String getLecturerUsername() {
        return lecturerUsername;
    }

    public int getEnrollmentCount() {
        return enrollmentCount;
    }
}
