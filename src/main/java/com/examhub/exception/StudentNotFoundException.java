package com.examhub.exception;

/** Raised when a session refers to a student record that does not exist. */
public class StudentNotFoundException extends ExamHubException {

    private static final long serialVersionUID = 1L;

    public StudentNotFoundException(int studentId) {
        super("STUDENT_NOT_FOUND", 404,
                "The student record linked to this account could not be found. Contact the registrar.");
    }

    public StudentNotFoundException(int studentId, Throwable cause) {
        super("STUDENT_NOT_FOUND", 404,
                "The student record linked to this account could not be found. Contact the registrar.", cause);
    }
}
