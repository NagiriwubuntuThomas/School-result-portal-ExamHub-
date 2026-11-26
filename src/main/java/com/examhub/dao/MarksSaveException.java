package com.examhub.dao;

/** Controlled error from the marks save transaction. */
public class MarksSaveException extends Exception {

    private static final long serialVersionUID = 1L;

    private final String code;

    public MarksSaveException(String code, String message) {
        super(message);
        this.code = code;
    }

    public String getCode() {
        return code;
    }
}
