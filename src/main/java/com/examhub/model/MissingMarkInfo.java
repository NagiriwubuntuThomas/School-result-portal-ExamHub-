package com.examhub.model;

/** An enrollment that has no saved result record yet. */
public class MissingMarkInfo {

    private final int studentId;
    private final String regNumber;
    private final String studentName;
    private final String programme;
    private final int moduleId;
    private final String moduleCode;
    private final String moduleName;
    private final int credits;

    public MissingMarkInfo(int studentId, String regNumber, String studentName, String programme,
                           int moduleId, String moduleCode, String moduleName, int credits) {
        this.studentId = studentId;
        this.regNumber = regNumber;
        this.studentName = studentName;
        this.programme = programme;
        this.moduleId = moduleId;
        this.moduleCode = moduleCode;
        this.moduleName = moduleName;
        this.credits = credits;
    }

    public int getStudentId() {
        return studentId;
    }

    public String getRegNumber() {
        return regNumber;
    }

    public String getStudentName() {
        return studentName;
    }

    public String getProgramme() {
        return programme;
    }

    public int getModuleId() {
        return moduleId;
    }

    public String getModuleCode() {
        return moduleCode;
    }

    public String getModuleName() {
        return moduleName;
    }

    public int getCredits() {
        return credits;
    }
}
