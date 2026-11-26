package com.examhub.dao;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.SQLIntegrityConstraintViolationException;
import java.sql.Statement;

import com.examhub.model.AuthUser;
import com.examhub.model.LecturerRequestInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.DatabaseUtil;

/** JDBC lookup, student account creation and lecturer request approval. Only PreparedStatement is used. */
public class UserDao {

    public static final String SIGNUP_CREATED = "CREATED";
    public static final String SIGNUP_USERNAME_TAKEN = "USERNAME_TAKEN";
    public static final String SIGNUP_REGISTRATION_TAKEN = "REGISTRATION_TAKEN";
    public static final String SIGNUP_DUPLICATE = "DUPLICATE";

    public static final String REQUEST_CREATED = "CREATED";
    public static final String REQUEST_USERNAME_TAKEN = "USERNAME_TAKEN";
    public static final String REQUEST_STAFF_ID_TAKEN = "STAFF_ID_TAKEN";
    public static final String REQUEST_DUPLICATE = "DUPLICATE";
    public static final String REQUEST_NOT_FOUND = "REQUEST_NOT_FOUND";
    public static final String REQUEST_NOT_PENDING = "REQUEST_NOT_PENDING";
    public static final String REQUEST_NO_PASSWORD = "REQUEST_NO_PASSWORD";
    public static final String APPROVAL_USERNAME_TAKEN = "USERNAME_TAKEN";
    public static final String APPROVAL_STAFF_ID_TAKEN = "STAFF_ID_TAKEN";
    public static final String APPROVAL_DUPLICATE = "DUPLICATE";

    private static final String FIND_BY_USERNAME_SQL =
            "SELECT u.user_id, u.username, u.password_hash, u.role, " +
            "s.student_id, s.full_name, s.reg_number, s.programme " +
            "FROM users u " +
            "LEFT JOIN students s ON s.user_id = u.user_id " +
            "WHERE u.username = ?";

    private static final String LECTURER_NAME_SQL =
            "SELECT full_name FROM lecturers WHERE user_id = ?";

    private static final String USERNAME_EXISTS_SQL =
            "SELECT COUNT(*) FROM users WHERE username = ?";

    private static final String PENDING_USERNAME_EXISTS_SQL =
            "SELECT COUNT(*) FROM lecturer_requests WHERE username = ? AND status = 'PENDING'";

    private static final String REGISTRATION_EXISTS_SQL =
            "SELECT COUNT(*) FROM students WHERE reg_number = ?";

    private static final String STAFF_ID_EXISTS_SQL =
            "SELECT COUNT(*) FROM lecturers WHERE staff_id = ?";

    private static final String PENDING_STAFF_ID_EXISTS_SQL =
            "SELECT COUNT(*) FROM lecturer_requests WHERE staff_id = ? AND status = 'PENDING'";

    private static final String INSERT_USER_SQL =
            "INSERT INTO users (username, password_hash, role, created_at) " +
            "VALUES (?, ?, 'STUDENT', NOW())";

    private static final String INSERT_LECTURER_USER_SQL =
            "INSERT INTO users (username, password_hash, role, created_at) " +
            "VALUES (?, ?, 'LECTURER', NOW())";

    private static final String INSERT_STUDENT_SQL =
            "INSERT INTO students (user_id, reg_number, full_name, programme) " +
            "VALUES (?, ?, ?, ?)";

    private static final String INSERT_LECTURER_SQL =
            "INSERT INTO lecturers (user_id, staff_id, full_name, department) " +
            "VALUES (?, ?, ?, ?)";

    private static final String INSERT_LECTURER_REQUEST_SQL =
            "INSERT INTO lecturer_requests (username, password_hash, full_name, staff_id, department, status) " +
            "VALUES (?, ?, ?, ?, ?, 'PENDING')";

    private static final String LIST_LECTURER_REQUESTS_SQL =
            "SELECT r.request_id, r.username, r.full_name, r.staff_id, r.department, r.status, " +
            "r.created_at, r.reviewed_at, r.reviewed_by, u.username AS reviewed_by_username, r.review_note " +
            "FROM lecturer_requests r " +
            "LEFT JOIN users u ON u.user_id = r.reviewed_by " +
            "ORDER BY FIELD(r.status, 'PENDING', 'APPROVED', 'REJECTED'), r.created_at DESC, r.request_id DESC";

    private static final String FIND_REQUEST_FOR_UPDATE_SQL =
            "SELECT request_id, username, password_hash, full_name, staff_id, department, status " +
            "FROM lecturer_requests WHERE request_id = ? FOR UPDATE";

    /** Returns the account row for a username, or null when no account exists. */
    public AuthUser findByUsername(String username) throws SQLException {
        if (username == null || username.trim().isEmpty()) {
            return null;
        }

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(FIND_BY_USERNAME_SQL)) {

            statement.setString(1, username);

            try (ResultSet result = statement.executeQuery()) {
                if (!result.next()) {
                    return null;
                }

                int userId = result.getInt("user_id");
                String dbUsername = result.getString("username");
                String passwordHash = result.getString("password_hash");
                String role = result.getString("role");

                int rawStudentId = result.getInt("student_id");
                Integer studentId = result.wasNull() ? null : rawStudentId;

                String fullName = result.getString("full_name");
                if ((fullName == null || fullName.trim().isEmpty())
                        && AuthSupport.ROLE_LECTURER.equals(role)) {
                    fullName = findLecturerFullName(userId);
                }
                String regNumber = result.getString("reg_number");
                String programme = result.getString("programme");

                return new AuthUser(
                        userId, dbUsername, passwordHash, role,
                        studentId, fullName, regNumber, programme
                );
            }
        }
    }

    /**
     * Creates a student account and its linked student record in one transaction.
     * The role is forced to STUDENT here; callers cannot choose a privileged role.
     */
    public String createStudentAccount(String username, String passwordHash,
                                       String fullName, String regNumber, String programme)
            throws SQLException {

        boolean previousAutoCommit;
        try (Connection connection = DatabaseUtil.getConnection()) {
            previousAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);

            try {
                if (hasRows(connection, USERNAME_EXISTS_SQL, username)) {
                    connection.rollback();
                    return SIGNUP_USERNAME_TAKEN;
                }

                if (hasRows(connection, REGISTRATION_EXISTS_SQL, regNumber)) {
                    connection.rollback();
                    return SIGNUP_REGISTRATION_TAKEN;
                }

                int userId;
                try (PreparedStatement statement = connection.prepareStatement(
                        INSERT_USER_SQL, Statement.RETURN_GENERATED_KEYS)) {
                    statement.setString(1, username);
                    statement.setString(2, passwordHash);
                    statement.executeUpdate();

                    try (ResultSet keys = statement.getGeneratedKeys()) {
                        if (!keys.next()) {
                            throw new SQLException("The new user id was not returned.");
                        }
                        userId = keys.getInt(1);
                    }
                }

                try (PreparedStatement statement = connection.prepareStatement(INSERT_STUDENT_SQL)) {
                    statement.setInt(1, userId);
                    statement.setString(2, regNumber);
                    statement.setString(3, fullName);
                    statement.setString(4, programme);
                    statement.executeUpdate();
                }

                connection.commit();
                return SIGNUP_CREATED;
            } catch (SQLIntegrityConstraintViolationException ex) {
                rollbackQuietly(connection);
                return SIGNUP_DUPLICATE;
            } catch (SQLException ex) {
                rollbackQuietly(connection);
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

    /**
     * Stores a lecturer account request. The role is not taken from the request;
     * a user row with the LECTURER role is created only after registrar approval.
     */
    public String createLecturerRequest(String username, String passwordHash,
                                        String fullName, String staffId, String department)
            throws SQLException {

        boolean previousAutoCommit;
        try (Connection connection = DatabaseUtil.getConnection()) {
            previousAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);

            try {
                if (hasRows(connection, USERNAME_EXISTS_SQL, username)
                        || hasRows(connection, PENDING_USERNAME_EXISTS_SQL, username)) {
                    connection.rollback();
                    return REQUEST_USERNAME_TAKEN;
                }

                if (hasRows(connection, STAFF_ID_EXISTS_SQL, staffId)
                        || hasRows(connection, PENDING_STAFF_ID_EXISTS_SQL, staffId)) {
                    connection.rollback();
                    return REQUEST_STAFF_ID_TAKEN;
                }

                try (PreparedStatement statement = connection.prepareStatement(INSERT_LECTURER_REQUEST_SQL)) {
                    statement.setString(1, username);
                    statement.setString(2, passwordHash);
                    statement.setString(3, fullName);
                    statement.setString(4, staffId);
                    statement.setString(5, department);
                    statement.executeUpdate();
                }

                connection.commit();
                return REQUEST_CREATED;
            } catch (SQLIntegrityConstraintViolationException ex) {
                rollbackQuietly(connection);
                return REQUEST_DUPLICATE;
            } catch (SQLException ex) {
                rollbackQuietly(connection);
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

    /** Returns lecturer requests. Password hashes are never selected here. */
    public java.util.List<LecturerRequestInfo> listLecturerRequests() throws SQLException {
        java.util.List<LecturerRequestInfo> requests = new java.util.ArrayList<LecturerRequestInfo>();
        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(LIST_LECTURER_REQUESTS_SQL);
             ResultSet result = statement.executeQuery()) {

            while (result.next()) {
                LecturerRequestInfo request = new LecturerRequestInfo();
                request.setRequestId(result.getInt("request_id"));
                request.setUsername(result.getString("username"));
                request.setFullName(result.getString("full_name"));
                request.setStaffId(result.getString("staff_id"));
                request.setDepartment(result.getString("department"));
                request.setStatus(result.getString("status"));
                request.setCreatedAt(formatTimestamp(result.getTimestamp("created_at")));
                request.setReviewedAt(formatTimestamp(result.getTimestamp("reviewed_at")));
                int reviewedBy = result.getInt("reviewed_by");
                request.setReviewedBy(result.wasNull() ? null : Integer.valueOf(reviewedBy));
                request.setReviewedByUsername(result.getString("reviewed_by_username"));
                request.setReviewNote(result.getString("review_note"));
                requests.add(request);
            }
            return requests;
        }
    }

    /**
     * Approves or rejects one pending request in a transaction. On approval the
     * active LECTURER account and lecturer record are created from the request.
     */
    public String reviewLecturerRequest(int requestId, String decision, int reviewedBy, String reviewNote)
            throws SQLException {

        boolean previousAutoCommit;
        try (Connection connection = DatabaseUtil.getConnection()) {
            previousAutoCommit = connection.getAutoCommit();
            connection.setAutoCommit(false);

            try {
                String username = null;
                String passwordHash = null;
                String fullName = null;
                String staffId = null;
                String department = null;

                try (PreparedStatement statement = connection.prepareStatement(FIND_REQUEST_FOR_UPDATE_SQL)) {
                    statement.setInt(1, requestId);
                    try (ResultSet result = statement.executeQuery()) {
                        if (!result.next()) {
                            connection.rollback();
                            return REQUEST_NOT_FOUND;
                        }
                        username = result.getString("username");
                        passwordHash = result.getString("password_hash");
                        fullName = result.getString("full_name");
                        staffId = result.getString("staff_id");
                        department = result.getString("department");
                        if (!LecturerRequestInfo.STATUS_PENDING.equals(result.getString("status"))) {
                            connection.rollback();
                            return REQUEST_NOT_PENDING;
                        }
                    }
                }

                if (LecturerRequestInfo.STATUS_APPROVED.equals(decision)) {
                    if (hasRows(connection, USERNAME_EXISTS_SQL, username)) {
                        connection.rollback();
                        return APPROVAL_USERNAME_TAKEN;
                    }
                    if (hasRows(connection, STAFF_ID_EXISTS_SQL, staffId)) {
                        connection.rollback();
                        return APPROVAL_STAFF_ID_TAKEN;
                    }
                    if (passwordHash == null || passwordHash.trim().isEmpty()) {
                        connection.rollback();
                        return REQUEST_NO_PASSWORD;
                    }

                    int userId;
                    try (PreparedStatement statement = connection.prepareStatement(
                            INSERT_LECTURER_USER_SQL, Statement.RETURN_GENERATED_KEYS)) {
                        statement.setString(1, username);
                        statement.setString(2, passwordHash);
                        statement.executeUpdate();
                        try (ResultSet keys = statement.getGeneratedKeys()) {
                            if (!keys.next()) {
                                throw new SQLException("The new lecturer user id was not returned.");
                            }
                            userId = keys.getInt(1);
                        }
                    }

                    try (PreparedStatement statement = connection.prepareStatement(INSERT_LECTURER_SQL)) {
                        statement.setInt(1, userId);
                        statement.setString(2, staffId);
                        statement.setString(3, fullName);
                        statement.setString(4, department);
                        statement.executeUpdate();
                    }
                }

                try (PreparedStatement statement = connection.prepareStatement(
                        "UPDATE lecturer_requests SET status = ?, password_hash = NULL, reviewed_at = NOW(), " +
                        "reviewed_by = ?, review_note = ? WHERE request_id = ?")) {
                    statement.setString(1, decision);
                    statement.setInt(2, reviewedBy);
                    statement.setString(3, reviewNote);
                    statement.setInt(4, requestId);
                    statement.executeUpdate();
                }

                connection.commit();
                return decision;
            } catch (SQLIntegrityConstraintViolationException ex) {
                rollbackQuietly(connection);
                return APPROVAL_DUPLICATE;
            } catch (SQLException ex) {
                rollbackQuietly(connection);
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

    /** Lecturer names remain optional until the lecturer approval tables are installed. */
    private static String findLecturerFullName(int userId) {
        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(LECTURER_NAME_SQL)) {
            statement.setInt(1, userId);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? result.getString(1) : null;
            }
        } catch (SQLException ex) {
            return null;
        }
    }

    private static String formatTimestamp(java.sql.Timestamp value) {
        return value == null ? null : value.toString();
    }

    private static boolean hasRows(Connection connection, String sql, String value)
            throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, value);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() && result.getInt(1) > 0;
            }
        }
    }

    private static void rollbackQuietly(Connection connection) {
        try {
            connection.rollback();
        } catch (SQLException rollbackError) {
            // The original error is more useful to the caller.
        }
    }
}
