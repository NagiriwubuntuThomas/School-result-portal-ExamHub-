package com.examhub.config;

import java.math.BigDecimal;

import javax.servlet.ServletContext;

/** Grading thresholds and labels loaded from web.xml context parameters. */
public final class GradingConfig {

    private static BigDecimal passMark;
    private static BigDecimal caMax;
    private static BigDecimal examMax;
    private static BigDecimal firstClassMin;
    private static BigDecimal middleClassMin;
    private static BigDecimal lowerClassMin;
    private static String firstClassLabel;
    private static String middleClassLabel;
    private static String lowerClassLabel;
    private static String failedLabel;
    private static String universityName;
    private static String academicYear;
    private static boolean configured;

    private GradingConfig() {
        // Utility class.
    }

    /** Loads all grading values from the servlet context. */
    public static synchronized void initialize(ServletContext context) {
        if (context == null) {
            throw new IllegalArgumentException("ServletContext must not be null.");
        }

        passMark = decimalParam(context, "pass.mark");
        caMax = decimalParam(context, "mark.ca.max");
        examMax = decimalParam(context, "mark.exam.max");
        firstClassMin = decimalParam(context, "grade.firstClass.min");
        middleClassMin = decimalParam(context, "grade.middleClass.min");
        lowerClassMin = decimalParam(context, "grade.lowerClass.min");
        firstClassLabel = textParam(context, "grade.firstClass.label");
        middleClassLabel = textParam(context, "grade.middleClass.label");
        lowerClassLabel = textParam(context, "grade.lowerClass.label");
        failedLabel = textParam(context, "grade.failed.label");
        universityName = optionalParam(context, "university.name", "Kigali Independent University (ULK)");
        academicYear = optionalParam(context, "academic.year", "2025/2026");
        configured = true;
    }

    public static synchronized boolean isConfigured() {
        return configured;
    }

    public static synchronized BigDecimal getPassMark() {
        return requireConfigured(passMark);
    }

    public static synchronized BigDecimal getCaMax() {
        return requireConfigured(caMax);
    }

    public static synchronized BigDecimal getExamMax() {
        return requireConfigured(examMax);
    }

    public static synchronized BigDecimal getFirstClassMin() {
        return requireConfigured(firstClassMin);
    }

    public static synchronized BigDecimal getMiddleClassMin() {
        return requireConfigured(middleClassMin);
    }

    public static synchronized BigDecimal getLowerClassMin() {
        return requireConfigured(lowerClassMin);
    }

    public static synchronized String getFirstClassLabel() {
        return requireConfigured(firstClassLabel);
    }

    public static synchronized String getMiddleClassLabel() {
        return requireConfigured(middleClassLabel);
    }

    public static synchronized String getLowerClassLabel() {
        return requireConfigured(lowerClassLabel);
    }

    public static synchronized String getFailedLabel() {
        return requireConfigured(failedLabel);
    }

    public static synchronized String getUniversityName() {
        return configured ? universityName : "Kigali Independent University (ULK)";
    }

    public static synchronized String getAcademicYear() {
        return configured ? academicYear : "2025/2026";
    }

    private static BigDecimal decimalParam(ServletContext context, String name) {
        String value = textParam(context, name);
        try {
            return new BigDecimal(value);
        } catch (NumberFormatException ex) {
            throw new IllegalStateException("Context parameter " + name + " is not a number.", ex);
        }
    }

    private static String textParam(ServletContext context, String name) {
        String value = context.getInitParameter(name);
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalStateException("Missing required context parameter: " + name);
        }
        return value.trim();
    }

    private static String optionalParam(ServletContext context, String name, String fallback) {
        String value = context.getInitParameter(name);
        return value == null || value.trim().isEmpty() ? fallback : value.trim();
    }

    private static <T> T requireConfigured(T value) {
        if (!configured || value == null) {
            throw new IllegalStateException("Grading configuration has not been initialized.");
        }
        return value;
    }
}
