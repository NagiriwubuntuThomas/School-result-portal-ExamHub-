package com.examhub.model;

/** Aggregate counts used by the lecturer dashboard. */
public class LecturerSummary {

    private final int modules;
    private final int students;
    private final int enrollments;
    private final int results;
    private final int pending;

    public LecturerSummary(int modules, int students, int enrollments, int results) {
        this.modules = modules;
        this.students = students;
        this.enrollments = enrollments;
        this.results = results;
        this.pending = Math.max(0, enrollments - results);
    }

    public int getModules() {
        return modules;
    }

    public int getStudents() {
        return students;
    }

    public int getEnrollments() {
        return enrollments;
    }

    public int getResults() {
        return results;
    }

    public int getPending() {
        return pending;
    }
}
