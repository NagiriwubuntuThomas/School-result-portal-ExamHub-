package com.examhub.exception;

/** Raised when a mark or other numeric input is below zero. */
public class NegativeValueException extends ExamHubException {

    private static final long serialVersionUID = 1L;

    public NegativeValueException(String fieldName) {
        super("NEGATIVE_VALUE", 400,
                friendly(fieldName));
    }

    public NegativeValueException(String fieldName, Throwable cause) {
        super("NEGATIVE_VALUE", 400,
                friendly(fieldName), cause);
    }

    private static String friendly(String fieldName) {
        String label = fieldName == null || fieldName.trim().isEmpty() ? "Value" : fieldName.trim();
        return label + " cannot be negative. Enter zero or a positive value.";
    }
}
