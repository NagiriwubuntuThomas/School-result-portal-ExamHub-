package com.examhub.model;

import java.math.BigDecimal;

/** One validated row in a marks save request. */
public class MarkUpdate {

    private final int rowIndex;
    private final int studentId;
    private final String regNumber;
    private final BigDecimal caMark;
    private final BigDecimal examMark;

    public MarkUpdate(int rowIndex, int studentId, String regNumber,
                      BigDecimal caMark, BigDecimal examMark) {
        this.rowIndex = rowIndex;
        this.studentId = studentId;
        this.regNumber = regNumber;
        this.caMark = caMark;
        this.examMark = examMark;
    }

    public int getRowIndex() {
        return rowIndex;
    }

    public int getStudentId() {
        return studentId;
    }

    public String getRegNumber() {
        return regNumber;
    }

    public BigDecimal getCaMark() {
        return caMark;
    }

    public BigDecimal getExamMark() {
        return examMark;
    }
}
