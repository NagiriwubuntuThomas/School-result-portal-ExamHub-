package com.examhub.model;

import java.math.BigDecimal;

/** One completed module result with server-calculated grade and workflow data. */
public class ResultInfo {

    public static final String STATUS_DRAFT = "DRAFT";
    public static final String STATUS_SUBMITTED = "SUBMITTED";
    public static final String STATUS_APPROVED = "APPROVED";
    public static final String STATUS_REJECTED = "REJECTED";

    private final int resultId;
    private final int studentId;
    private final String regNumber;
    private final String studentName;
    private final String programme;
    private final int moduleId;
    private final String moduleCode;
    private final String moduleName;
    private final int credits;
    private final BigDecimal caMark;
    private final BigDecimal examMark;
    private final BigDecimal total;
    private final String grade;
    private final boolean passed;

    private final String workflowStatus;
    private final String submittedAt;
    private final Integer submittedBy;
    private final String submittedByUsername;
    private final String reviewedAt;
    private final Integer reviewedBy;
    private final String reviewedByUsername;
    private final String reviewNote;

    public ResultInfo(int resultId, int studentId, String regNumber, String studentName, String programme,
                      int moduleId, String moduleCode, String moduleName, int credits,
                      BigDecimal caMark, BigDecimal examMark, BigDecimal total,
                      String grade, boolean passed,
                      String workflowStatus, String submittedAt, Integer submittedBy,
                      String submittedByUsername, String reviewedAt, Integer reviewedBy,
                      String reviewedByUsername, String reviewNote) {
        this.resultId = resultId;
        this.studentId = studentId;
        this.regNumber = regNumber;
        this.studentName = studentName;
        this.programme = programme;
        this.moduleId = moduleId;
        this.moduleCode = moduleCode;
        this.moduleName = moduleName;
        this.credits = credits;
        this.caMark = caMark;
        this.examMark = examMark;
        this.total = total;
        this.grade = grade;
        this.passed = passed;
        this.workflowStatus = workflowStatus;
        this.submittedAt = submittedAt;
        this.submittedBy = submittedBy;
        this.submittedByUsername = submittedByUsername;
        this.reviewedAt = reviewedAt;
        this.reviewedBy = reviewedBy;
        this.reviewedByUsername = reviewedByUsername;
        this.reviewNote = reviewNote;
    }

    public int getResultId() {
        return resultId;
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

    public BigDecimal getCaMark() {
        return caMark;
    }

    public BigDecimal getExamMark() {
        return examMark;
    }

    public BigDecimal getTotal() {
        return total;
    }

    public String getGrade() {
        return grade;
    }

    public boolean isPassed() {
        return passed;
    }

    public String getWorkflowStatus() {
        return workflowStatus;
    }

    public boolean isApproved() {
        return STATUS_APPROVED.equals(workflowStatus);
    }

    public String getSubmittedAt() {
        return submittedAt;
    }

    public Integer getSubmittedBy() {
        return submittedBy;
    }

    public String getSubmittedByUsername() {
        return submittedByUsername;
    }

    public String getReviewedAt() {
        return reviewedAt;
    }

    public Integer getReviewedBy() {
        return reviewedBy;
    }

    public String getReviewedByUsername() {
        return reviewedByUsername;
    }

    public String getReviewNote() {
        return reviewNote;
    }
}
