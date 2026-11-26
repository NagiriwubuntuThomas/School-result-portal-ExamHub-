package com.examhub.util;

import java.math.BigDecimal;

import com.examhub.config.GradingConfig;

/** Server-side total, grade and pass/fail rules. */
public final class GradeCalculator {

    private GradeCalculator() {
        // Utility class.
    }

    /** Result of evaluating one CA and examination mark pair. */
    public static final class Evaluation {
        private final BigDecimal total;
        private final String grade;
        private final boolean passed;

        public Evaluation(BigDecimal total, String grade, boolean passed) {
            this.total = total;
            this.grade = grade;
            this.passed = passed;
        }

        public BigDecimal getTotal() {
            return total;
        }

        public String getGrade() {
            return grade;
        }

        public boolean isPassed() {
            return passed;
        }
    }

    /** Calculates total, grade and pass status from configured boundaries. */
    public static Evaluation evaluate(BigDecimal caMark, BigDecimal examMark) {
        if (caMark == null || examMark == null) {
            return new Evaluation(null, GradingConfig.getFailedLabel(), false);
        }

        BigDecimal total = caMark.add(examMark);
        String grade;

        if (total.compareTo(GradingConfig.getFirstClassMin()) >= 0) {
            grade = GradingConfig.getFirstClassLabel();
        } else if (total.compareTo(GradingConfig.getMiddleClassMin()) >= 0) {
            grade = GradingConfig.getMiddleClassLabel();
        } else if (total.compareTo(GradingConfig.getLowerClassMin()) >= 0) {
            grade = GradingConfig.getLowerClassLabel();
        } else {
            grade = GradingConfig.getFailedLabel();
        }

        boolean passed = total.compareTo(GradingConfig.getPassMark()) >= 0;
        return new Evaluation(total, grade, passed);
    }
}
