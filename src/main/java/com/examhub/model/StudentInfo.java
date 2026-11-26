package com.examhub.model;

/** Student data used by registrar and transcript JSON endpoints. */
public class StudentInfo {

    private final int studentId;
    private final String regNumber;
    private final String fullName;
    private final String programme;

    public StudentInfo(int studentId, String regNumber, String fullName, String programme) {
        this.studentId = studentId;
        this.regNumber = regNumber;
        this.fullName = fullName;
        this.programme = programme;
    }

    public int getStudentId() {
        return studentId;
    }

    public String getRegNumber() {
        return regNumber;
    }

    public String getFullName() {
        return fullName;
    }

    public String getProgramme() {
        return programme;
    }
}
