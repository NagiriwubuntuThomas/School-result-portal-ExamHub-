package com.examhub.exception;

/** Raised when a numeric input is outside its allowed range. */
public class ValueOutOfRangeException extends ExamHubException {

    private static final long serialVersionUID = 1L;

    public ValueOutOfRangeException(String fieldName, String minimum, String maximum) {
        super("VALUE_OUT_OF_RANGE", 400,
                friendly(fieldName, minimum, maximum));
    }

    public ValueOutOfRangeException(String fieldName, String minimum, String maximum, Throwable cause) {
        super("VALUE_OUT_OF_RANGE", 400,
                friendly(fieldName, minimum, maximum), cause);
    }

    private static String friendly(String fieldName, String minimum, String maximum) {
        String label = fieldName == null || fieldName.trim().isEmpty() ? "Value" : fieldName.trim();
        return label + " must be between " + minimum + " and " + maximum + ".";
    }
}
