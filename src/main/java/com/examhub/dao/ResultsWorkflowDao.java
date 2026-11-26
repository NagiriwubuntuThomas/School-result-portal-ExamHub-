package com.examhub.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

import com.examhub.exception.WorkflowException;
import com.examhub.model.ResultInfo;
import com.examhub.model.SubmitSummary;
import com.examhub.util.DatabaseUtil;

/** Writes the lecturer submit and registrar review decisions as transactions. */
public class ResultsWorkflowDao {

    private static final String OWNED_MODULE_SQL =
            "SELECT COUNT(*) FROM modules WHERE module_id = ? AND lecturer_id = ?";

    private static final String REGISTRAR_SQL =
            "SELECT COUNT(*) FROM users WHERE user_id = ? AND role = 'REGISTRAR'";

    private static final String COUNT_SUBMITTABLE_SQL =
            "SELECT COUNT(*) FROM results r "
            + "JOIN enrollments e ON e.enrollment_id = r.enrollment_id "
            + "JOIN modules m ON m.module_id = e.module_id "
            + "WHERE m.module_id = ? AND m.lecturer_id = ? "
            + "AND r.workflow_status IN ('DRAFT', 'REJECTED')";

    private static final String COUNT_MISSING_SQL =
            "SELECT COUNT(*) FROM enrollments e "
            + "JOIN modules m ON m.module_id = e.module_id "
            + "LEFT JOIN results r ON r.enrollment_id = e.enrollment_id "
            + "WHERE m.module_id = ? AND m.lecturer_id = ? AND r.result_id IS NULL";

    private static final String SUBMIT_SQL =
            "UPDATE results r "
            + "JOIN enrollments e ON e.enrollment_id = r.enrollment_id "
            + "JOIN modules m ON m.module_id = e.module_id "
            + "SET r.workflow_status = 'SUBMITTED', r.submitted_at = CURRENT_TIMESTAMP, "
            + "r.submitted_by = ?, r.reviewed_at = NULL, r.reviewed_by = NULL, r.review_note = NULL "
            + "WHERE m.module_id = ? AND m.lecturer_id = ? "
            + "AND r.workflow_status IN ('DRAFT', 'REJECTED')";

    private static final String STATUS_SQL =
            "SELECT workflow_status FROM results WHERE result_id = ? FOR UPDATE";

    private static final String DECISION_SQL =
            "UPDATE results "
            + "SET workflow_status = ?, reviewed_at = CURRENT_TIMESTAMP, "
            + "reviewed_by = ?, review_note = ? "
            + "WHERE result_id = ?";

    /** Submits all draft or rejected results for one owned module. */
    public SubmitSummary submitModule(int lecturerId, int moduleId)
            throws SQLException, WorkflowException {

        boolean previousAutoCommit;
        try (Connection connection = DatabaseUtil.getConnection()) {
            previousAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);

            try {
                if (!hasCount(connection, OWNED_MODULE_SQL, moduleId, lecturerId)) {
                    connection.rollback();
                    throw new WorkflowException("MODULE_NOT_ALLOWED", 403,
                            "You are not assigned to that module.");
                }

                int submittedRows = count(connection, COUNT_SUBMITTABLE_SQL, moduleId, lecturerId);
                int missingRows = count(connection, COUNT_MISSING_SQL, moduleId, lecturerId);

                if (submittedRows == 0) {
                    connection.rollback();
                    throw new WorkflowException("NO_RESULTS_TO_SUBMIT", 400,
                            "There are no draft or rejected results to submit for this module.");
                }

                int updated;
                try (PreparedStatement statement = connection.prepareStatement(SUBMIT_SQL)) {
                    statement.setInt(1, lecturerId);
                    statement.setInt(2, moduleId);
                    statement.setInt(3, lecturerId);
                    updated = statement.executeUpdate();
                }

                if (updated != submittedRows) {
                    connection.rollback();
                    throw new WorkflowException("SUBMIT_CONFLICT", 409,
                            "The results changed while submitting. Please try again.");
                }

                connection.commit();
                return new SubmitSummary(moduleId, submittedRows, missingRows);
            } catch (SQLException | WorkflowException ex) {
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

    /** Approves or rejects submitted results using the authenticated registrar id. */
    public int reviewResults(int registrarId, List<Integer> resultIds, String decision, String note)
            throws SQLException, WorkflowException {

        if (resultIds == null || resultIds.isEmpty()) {
            throw new WorkflowException("NO_RESULTS_SELECTED", 400,
                    "Select at least one result to review.");
        }
        if (!ResultInfo.STATUS_APPROVED.equals(decision)
                && !ResultInfo.STATUS_REJECTED.equals(decision)) {
            throw new WorkflowException("INVALID_DECISION", 400,
                    "The review decision must be APPROVE or REJECT.");
        }

        Set<Integer> uniqueIds = new LinkedHashSet<Integer>(resultIds);
        String targetStatus = ResultInfo.STATUS_APPROVED.equals(decision)
                ? ResultInfo.STATUS_APPROVED
                : ResultInfo.STATUS_REJECTED;
        String reviewNote = note == null || note.length() <= 500 ? note : note.substring(0, 500);

        boolean previousAutoCommit;
        try (Connection connection = DatabaseUtil.getConnection()) {
            previousAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);

            try {
                if (!hasCount(connection, REGISTRAR_SQL, registrarId)) {
                    connection.rollback();
                    throw new WorkflowException("REGISTRAR_PROFILE_MISSING", 403,
                            "The registrar account could not be verified.");
                }

                for (Integer resultId : uniqueIds) {
                    String currentStatus = findStatus(connection, resultId.intValue());
                    if (currentStatus == null) {
                        connection.rollback();
                        throw new WorkflowException("RESULT_NOT_FOUND", 404,
                                "One selected result no longer exists.");
                    }
                    if (!ResultInfo.STATUS_SUBMITTED.equals(currentStatus)) {
                        connection.rollback();
                        throw new WorkflowException("INVALID_WORKFLOW_STATE", 409,
                                "Only submitted results can be reviewed.");
                    }
                }

                int reviewed = 0;
                try (PreparedStatement statement = connection.prepareStatement(DECISION_SQL)) {
                    for (Integer resultId : uniqueIds) {
                        statement.setString(1, targetStatus);
                        statement.setInt(2, registrarId);
                        statement.setString(3, reviewNote);
                        statement.setInt(4, resultId.intValue());
                        reviewed += statement.executeUpdate();
                    }
                }

                if (reviewed != uniqueIds.size()) {
                    connection.rollback();
                    throw new WorkflowException("REVIEW_CONFLICT", 409,
                            "The results changed while reviewing. Please try again.");
                }

                connection.commit();
                return reviewed;
            } catch (SQLException | WorkflowException ex) {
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

    private static boolean hasCount(Connection connection, String sql, int... parameters)
            throws SQLException {
        return count(connection, sql, parameters) > 0;
    }

    private static int count(Connection connection, String sql, int... parameters) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            for (int index = 0; index < parameters.length; index++) {
                statement.setInt(index + 1, parameters[index]);
            }
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? result.getInt(1) : 0;
            }
        }
    }

    private static String findStatus(Connection connection, int resultId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(STATUS_SQL)) {
            statement.setInt(1, resultId);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? result.getString(1) : null;
            }
        }
    }
}
