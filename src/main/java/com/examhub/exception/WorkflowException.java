package com.examhub.exception;

/** Controlled error from the results submit and review workflow. */
public class WorkflowException extends ExamHubException {

    private static final long serialVersionUID = 1L;

    public WorkflowException(String code, int httpStatus, String message) {
        super(code, httpStatus, message);
    }

    public WorkflowException(String code, int httpStatus, String message, Throwable cause) {
        super(code, httpStatus, message, cause);
    }
}
