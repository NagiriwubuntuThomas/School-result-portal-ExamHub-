package com.examhub.exception;

/**
 * Base class for friendly, controlled ExamHub errors.
 *
 * Every subclass carries a stable response code, an HTTP status and a message
 * that is safe to show to a user.
 */
public abstract class ExamHubException extends Exception {

    private static final long serialVersionUID = 1L;

    private final String code;
    private final int httpStatus;

    protected ExamHubException(String code, int httpStatus, String message) {
        super(message);
        this.code = code;
        this.httpStatus = httpStatus;
    }

    protected ExamHubException(String code, int httpStatus, String message, Throwable cause) {
        super(message, cause);
        this.code = code;
        this.httpStatus = httpStatus;
    }

    /** Stable machine-readable error code. */
    public String getCode() {
        return code;
    }

    /** HTTP status that matches this error. */
    public int getHttpStatus() {
        return httpStatus;
    }

    /** User-friendly message for the JSON response. */
    public String getFriendlyMessage() {
        return getMessage();
    }
}
