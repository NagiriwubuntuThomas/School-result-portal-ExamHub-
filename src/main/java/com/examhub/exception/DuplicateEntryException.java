package com.examhub.exception;

/** Raised when the same academic entry is submitted more than once. */
public class DuplicateEntryException extends ExamHubException {

    private static final long serialVersionUID = 1L;

    public DuplicateEntryException(String detail) {
        super("DUPLICATE_ENTRY", 400,
                friendly(detail));
    }

    public DuplicateEntryException(String detail, Throwable cause) {
        super("DUPLICATE_ENTRY", 400,
                friendly(detail), cause);
    }

    private static String friendly(String detail) {
        String text = detail == null || detail.trim().isEmpty()
                ? "This entry already exists."
                : detail.trim();
        return text + " Remove the duplicate and try again.";
    }
}
