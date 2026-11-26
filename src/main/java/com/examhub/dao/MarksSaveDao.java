package com.examhub.dao;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.SQLIntegrityConstraintViolationException;
import java.util.List;

import com.examhub.config.GradingConfig;
import com.examhub.exception.DuplicateEntryException;
import com.examhub.exception.ExamHubException;
import com.examhub.exception.NegativeValueException;
import com.examhub.exception.ValueOutOfRangeException;
import com.examhub.model.MarkUpdate;
import com.examhub.util.DatabaseUtil;

/** Writes marks with a transaction and PreparedStatement only. */
public class MarksSaveDao {

    private static final String OWNED_MODULE_SQL =
            "SELECT COUNT(*) FROM modules WHERE module_id = ? AND lecturer_id = ?";

    private static final String ENROLLMENT_SQL =
            "SELECT enrollment_id FROM enrollments WHERE student_id = ? AND module_id = ?";

    private static final String RESULT_SQL =
            "SELECT result_id FROM results WHERE enrollment_id = ? FOR UPDATE";

    private static final String INSERT_SQL =
            "INSERT INTO results (enrollment_id, ca_mark, exam_mark) VALUES (?, ?, ?)";

    private static final String UPDATE_SQL =
            "UPDATE results "
            + "SET ca_mark = ?, exam_mark = ?, "
            + "workflow_status = 'DRAFT', submitted_at = NULL, submitted_by = NULL, "
            + "reviewed_at = NULL, reviewed_by = NULL, review_note = NULL "
            + "WHERE result_id = ? AND (ca_mark <> ? OR exam_mark <> ?)";

    /**
     * Saves every row as one transaction. If any row fails, no marks are saved.
     *
     * @return number of saved rows
     */
    public int saveMarks(int lecturerId, int moduleId, List<MarkUpdate> rows)
            throws SQLException, MarksSaveException, ExamHubException {

        boolean previousAutoCommit;
        try (Connection connection = DatabaseUtil.getConnection()) {
            previousAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);

            try {
                if (!isOwnedModule(connection, moduleId, lecturerId)) {
                    connection.rollback();
                    throw new MarksSaveException(
                            "MODULE_NOT_ALLOWED",
                            "You are not assigned to that module."
                    );
                }

                for (MarkUpdate row : rows) {
                    validateRange(row);

                    Integer enrollmentId = findEnrollmentId(connection, row.getStudentId(), moduleId);
                    if (enrollmentId == null) {
                        connection.rollback();
                        throw new MarksSaveException(
                                "ENROLLMENT_NOT_FOUND",
                                "Row " + row.getRowIndex() + " is not enrolled in this module."
                        );
                    }

                    Integer resultId = findResultId(connection, enrollmentId.intValue());
                    if (resultId == null) {
                        insertResult(connection, enrollmentId.intValue(), row);
                    } else {
                        updateResult(connection, resultId.intValue(), row);
                    }
                }

                connection.commit();
                return rows.size();
            } catch (SQLException | MarksSaveException | ExamHubException ex) {
                try {
                    connection.rollback();
                } catch (SQLException rollbackError) {
                    // The original error is more useful to the caller.
                }
                throw ex;
            } finally {
                try {
                    connection.setAutoCommit(previousAutoCommit);
                } catch (SQLException restoreError) {
                    // The connection is closed immediately after this method.
                }
            }
        }
    }

    private boolean isOwnedModule(Connection connection, int moduleId, int lecturerId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(OWNED_MODULE_SQL)) {
            statement.setInt(1, moduleId);
            statement.setInt(2, lecturerId);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() && result.getInt(1) > 0;
            }
        }
    }

    private Integer findEnrollmentId(Connection connection, int studentId, int moduleId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(ENROLLMENT_SQL)) {
            statement.setInt(1, studentId);
            statement.setInt(2, moduleId);
            try (ResultSet result = statement.executeQuery()) {
                if (result.next()) {
                    return Integer.valueOf(result.getInt("enrollment_id"));
                }
            }
        }
        return null;
    }

    private Integer findResultId(Connection connection, int enrollmentId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(RESULT_SQL)) {
            statement.setInt(1, enrollmentId);
            try (ResultSet result = statement.executeQuery()) {
                if (result.next()) {
                    return Integer.valueOf(result.getInt("result_id"));
                }
            }
        }
        return null;
    }

    private void insertResult(Connection connection, int enrollmentId, MarkUpdate row)
            throws SQLException, ExamHubException {
        try (PreparedStatement statement = connection.prepareStatement(INSERT_SQL)) {
            statement.setInt(1, enrollmentId);
            statement.setBigDecimal(2, row.getCaMark());
            statement.setBigDecimal(3, row.getExamMark());
            statement.executeUpdate();
        } catch (SQLIntegrityConstraintViolationException ex) {
            throw new DuplicateEntryException(
                    "This student already has a result for that module.", ex);
        }
    }

    private void updateResult(Connection connection, int resultId, MarkUpdate row) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(UPDATE_SQL)) {
            statement.setBigDecimal(1, row.getCaMark());
            statement.setBigDecimal(2, row.getExamMark());
            statement.setInt(3, resultId);
            statement.setBigDecimal(4, row.getCaMark());
            statement.setBigDecimal(5, row.getExamMark());
            statement.executeUpdate();
        }
    }

    private void validateRange(MarkUpdate row) throws MarksSaveException, ExamHubException {
        BigDecimal zero = BigDecimal.ZERO;
        BigDecimal caMark = row.getCaMark();
        BigDecimal examMark = row.getExamMark();

        if (caMark == null || examMark == null) {
            throw new MarksSaveException("VALIDATION_FAILED", "Marks must not be empty.");
        }

        String caLabel = "Row " + row.getRowIndex() + " CA mark";
        if (caMark.compareTo(zero) < 0) {
            throw new NegativeValueException(caLabel);
        }
        if (caMark.compareTo(GradingConfig.getCaMax()) > 0) {
            throw new ValueOutOfRangeException(caLabel, "0", GradingConfig.getCaMax().toPlainString());
        }

        String examLabel = "Row " + row.getRowIndex() + " exam mark";
        if (examMark.compareTo(zero) < 0) {
            throw new NegativeValueException(examLabel);
        }
        if (examMark.compareTo(GradingConfig.getExamMax()) > 0) {
            throw new ValueOutOfRangeException(examLabel, "0", GradingConfig.getExamMax().toPlainString());
        }
    }
}
