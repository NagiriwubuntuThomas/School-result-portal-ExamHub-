package com.examhub.model;

/** Outcome of submitting one lecturer module for registrar review. */
public class SubmitSummary {

    private final int moduleId;
    private final int submittedRows;
    private final int missingRows;

    public SubmitSummary(int moduleId, int submittedRows, int missingRows) {
        this.moduleId = moduleId;
        this.submittedRows = submittedRows;
        this.missingRows = missingRows;
    }

    public int getModuleId() {
        return moduleId;
    }

    public int getSubmittedRows() {
        return submittedRows;
    }

    public int getMissingRows() {
        return missingRows;
    }
}
