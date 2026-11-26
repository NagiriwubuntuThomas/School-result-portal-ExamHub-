package com.examhub.dao;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.SQLIntegrityConstraintViolationException;
import java.util.ArrayList;
import java.util.List;

import com.examhub.config.GradingConfig;
import com.examhub.model.LecturerOptionInfo;
import com.examhub.model.LecturerSummary;
import com.examhub.model.ManagedModuleInfo;
import com.examhub.model.MissingMarkInfo;
import com.examhub.model.ModuleInfo;
import com.examhub.model.ResultInfo;
import com.examhub.model.StudentInfo;
import com.examhub.util.DatabaseUtil;
import com.examhub.util.GradeCalculator;

/** Academic queries and registrar-managed module writes used by the JSON servlets. */
public class AcademicDataDao {

    public static final String MODULE_SAVED = "MODULE_SAVED";
    public static final String MODULE_DELETED = "MODULE_DELETED";
    public static final String MODULE_NOT_FOUND = "MODULE_NOT_FOUND";
    public static final String MODULE_CODE_TAKEN = "MODULE_CODE_TAKEN";
    public static final String MODULE_CONFLICT = "MODULE_CONFLICT";
    public static final String MODULE_HAS_ENROLLMENTS = "MODULE_HAS_ENROLLMENTS";
    public static final String LECTURER_NOT_FOUND = "LECTURER_NOT_FOUND";

    private static final String SELECT_MODULES =
            "SELECT module_id, module_code, module_name, credits, lecturer_id "
            + "FROM modules ";

    private static final String SELECT_STUDENTS =
            "SELECT student_id, reg_number, full_name, programme "
            + "FROM students ";

    private static final String SELECT_RESULTS =
            "SELECT r.result_id, s.student_id, s.reg_number, s.full_name, s.programme, "
            + "m.module_id, m.module_code, m.module_name, m.credits, "
            + "r.ca_mark, r.exam_mark, "
            + "r.workflow_status, r.submitted_at, r.submitted_by, "
            + "submitter.username AS submitted_by_username, "
            + "r.reviewed_at, r.reviewed_by, "
            + "reviewer.username AS reviewed_by_username, r.review_note "
            + "FROM results r "
            + "JOIN enrollments e ON e.enrollment_id = r.enrollment_id "
            + "JOIN students s ON s.student_id = e.student_id "
            + "JOIN modules m ON m.module_id = e.module_id "
            + "LEFT JOIN users submitter ON submitter.user_id = r.submitted_by "
            + "LEFT JOIN users reviewer ON reviewer.user_id = r.reviewed_by ";

    /** Returns every module, ordered by module code. */
    public List<ModuleInfo> findAllModules() throws SQLException {
        String sql = SELECT_MODULES + "ORDER BY module_code";
        List<ModuleInfo> modules = new ArrayList<ModuleInfo>();

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet result = statement.executeQuery()) {

            while (result.next()) {
                modules.add(mapModule(result));
            }
        }
        return modules;
    }

    /** Returns manager-level module rows with lecturer and enrolment counts. */
    public List<ManagedModuleInfo> findManagedModules() throws SQLException {
        String sql =
                "SELECT m.module_id, m.module_code, m.module_name, m.credits, m.lecturer_id, "
                + "u.username AS lecturer_username, "
                + "(SELECT COUNT(*) FROM enrollments e WHERE e.module_id = m.module_id) AS enrollment_count "
                + "FROM modules m JOIN users u ON u.user_id = m.lecturer_id "
                + "ORDER BY m.module_code";
        List<ManagedModuleInfo> modules = new ArrayList<ManagedModuleInfo>();

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet result = statement.executeQuery()) {

            while (result.next()) {
                modules.add(new ManagedModuleInfo(
                        result.getInt("module_id"),
                        result.getString("module_code"),
                        result.getString("module_name"),
                        result.getInt("credits"),
                        result.getInt("lecturer_id"),
                        result.getString("lecturer_username"),
                        result.getInt("enrollment_count")
                ));
            }
        }
        return modules;
    }

    /** Returns lecturer accounts that can own a module. */
    public List<LecturerOptionInfo> findLecturerOptions() throws SQLException {
        String sql = "SELECT user_id, username FROM users WHERE role = 'LECTURER' ORDER BY username";
        List<LecturerOptionInfo> lecturers = new ArrayList<LecturerOptionInfo>();

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet result = statement.executeQuery()) {

            while (result.next()) {
                lecturers.add(new LecturerOptionInfo(result.getInt("user_id"), result.getString("username")));
            }
        }
        return lecturers;
    }

    /** Creates a module after checking the unique code and lecturer account. */
    public String createModule(String code, String name, int credits, int lecturerId) throws SQLException {
        try (Connection connection = DatabaseUtil.getConnection()) {
            connection.setAutoCommit(false);
            try {
                if (!lecturerExists(connection, lecturerId)) {
                    connection.rollback();
                    return LECTURER_NOT_FOUND;
                }
                if (moduleCodeExists(connection, code, null)) {
                    connection.rollback();
                    return MODULE_CODE_TAKEN;
                }

                try (PreparedStatement statement = connection.prepareStatement(
                        "INSERT INTO modules (module_code, module_name, credits, lecturer_id) "
                        + "VALUES (?, ?, ?, ?)")) {
                    statement.setString(1, code);
                    statement.setString(2, name);
                    statement.setInt(3, credits);
                    statement.setInt(4, lecturerId);
                    statement.executeUpdate();
                }

                connection.commit();
                return MODULE_SAVED;
            } catch (SQLIntegrityConstraintViolationException ex) {
                connection.rollback();
                return MODULE_CONFLICT;
            } catch (SQLException ex) {
                connection.rollback();
                throw ex;
            } finally {
                connection.setAutoCommit(true);
            }
        }
    }

    /** Updates a module after checking the unique code, the id and the lecturer account. */
    public String updateModule(int moduleId, String code, String name, int credits, int lecturerId)
            throws SQLException {
        try (Connection connection = DatabaseUtil.getConnection()) {
            connection.setAutoCommit(false);
            try {
                if (!moduleExists(connection, moduleId)) {
                    connection.rollback();
                    return MODULE_NOT_FOUND;
                }
                if (!lecturerExists(connection, lecturerId)) {
                    connection.rollback();
                    return LECTURER_NOT_FOUND;
                }
                if (moduleCodeExists(connection, code, Integer.valueOf(moduleId))) {
                    connection.rollback();
                    return MODULE_CODE_TAKEN;
                }

                try (PreparedStatement statement = connection.prepareStatement(
                        "UPDATE modules SET module_code = ?, module_name = ?, credits = ?, lecturer_id = ? "
                        + "WHERE module_id = ?")) {
                    statement.setString(1, code);
                    statement.setString(2, name);
                    statement.setInt(3, credits);
                    statement.setInt(4, lecturerId);
                    statement.setInt(5, moduleId);
                    statement.executeUpdate();
                }

                connection.commit();
                return MODULE_SAVED;
            } catch (SQLIntegrityConstraintViolationException ex) {
                connection.rollback();
                return MODULE_CONFLICT;
            } catch (SQLException ex) {
                connection.rollback();
                throw ex;
            } finally {
                connection.setAutoCommit(true);
            }
        }
    }

    /** Deletes a module only when no student is enrolled in it. */
    public String deleteModule(int moduleId) throws SQLException {
        try (Connection connection = DatabaseUtil.getConnection()) {
            connection.setAutoCommit(false);
            try {
                if (!moduleExists(connection, moduleId)) {
                    connection.rollback();
                    return MODULE_NOT_FOUND;
                }
                if (enrollmentCount(connection, moduleId) > 0) {
                    connection.rollback();
                    return MODULE_HAS_ENROLLMENTS;
                }

                try (PreparedStatement statement = connection.prepareStatement(
                        "DELETE FROM modules WHERE module_id = ?")) {
                    statement.setInt(1, moduleId);
                    statement.executeUpdate();
                }

                connection.commit();
                return MODULE_DELETED;
            } catch (SQLException ex) {
                connection.rollback();
                throw ex;
            } finally {
                connection.setAutoCommit(true);
            }
        }
    }

    private static boolean moduleExists(Connection connection, int moduleId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT 1 FROM modules WHERE module_id = ?")) {
            statement.setInt(1, moduleId);
            try (ResultSet result = statement.executeQuery()) {
                return result.next();
            }
        }
    }

    private static boolean lecturerExists(Connection connection, int lecturerId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT 1 FROM users WHERE user_id = ? AND role = 'LECTURER'")) {
            statement.setInt(1, lecturerId);
            try (ResultSet result = statement.executeQuery()) {
                return result.next();
            }
        }
    }

    private static boolean moduleCodeExists(Connection connection, String code, Integer excludeModuleId)
            throws SQLException {
        String sql = "SELECT 1 FROM modules WHERE module_code = ?";
        if (excludeModuleId != null) {
            sql += " AND module_id <> ?";
        }
        try (PreparedStatement statement = connection.prepareStatement(sql)) {
            statement.setString(1, code);
            if (excludeModuleId != null) {
                statement.setInt(2, excludeModuleId.intValue());
            }
            try (ResultSet result = statement.executeQuery()) {
                return result.next();
            }
        }
    }

    private static int enrollmentCount(Connection connection, int moduleId) throws SQLException {
        try (PreparedStatement statement = connection.prepareStatement(
                "SELECT COUNT(*) FROM enrollments WHERE module_id = ?")) {
            statement.setInt(1, moduleId);
            try (ResultSet result = statement.executeQuery()) {
                return result.next() ? result.getInt(1) : 0;
            }
        }
    }

    /** Returns modules assigned to one lecturer user. */
    public List<ModuleInfo> findModulesByLecturer(int lecturerId) throws SQLException {
        String sql = SELECT_MODULES + "WHERE lecturer_id = ? ORDER BY module_code";
        List<ModuleInfo> modules = new ArrayList<ModuleInfo>();

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            statement.setInt(1, lecturerId);
            try (ResultSet result = statement.executeQuery()) {
                while (result.next()) {
                    modules.add(mapModule(result));
                }
            }
        }
        return modules;
    }

    /** Returns students enrolled in modules assigned to one lecturer user. */
    public List<StudentInfo> findStudentsByLecturer(int lecturerId) throws SQLException {
        String sql =
                "SELECT DISTINCT s.student_id, s.reg_number, s.full_name, s.programme "
                + "FROM students s "
                + "JOIN enrollments e ON e.student_id = s.student_id "
                + "JOIN modules m ON m.module_id = e.module_id "
                + "WHERE m.lecturer_id = ? "
                + "ORDER BY s.reg_number";
        List<StudentInfo> students = new ArrayList<StudentInfo>();

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            statement.setInt(1, lecturerId);
            try (ResultSet result = statement.executeQuery()) {
                while (result.next()) {
                    students.add(mapStudent(result));
                }
            }
        }
        return students;
    }

    /** Returns every student, ordered by registration number. */
    public List<StudentInfo> findAllStudents() throws SQLException {
        String sql = SELECT_STUDENTS + "ORDER BY reg_number";
        List<StudentInfo> students = new ArrayList<StudentInfo>();

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet result = statement.executeQuery()) {

            while (result.next()) {
                students.add(mapStudent(result));
            }
        }
        return students;
    }

    /** Returns one student, or null when the id does not exist. */
    public StudentInfo findStudentById(int studentId) throws SQLException {
        String sql = SELECT_STUDENTS + "WHERE student_id = ?";

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            statement.setInt(1, studentId);
            try (ResultSet result = statement.executeQuery()) {
                if (result.next()) {
                    return mapStudent(result);
                }
            }
        }
        return null;
    }

    /** Returns all recorded results with server-calculated totals and grades. */
    public List<ResultInfo> findAllResults() throws SQLException {
        String sql = SELECT_RESULTS + "ORDER BY s.reg_number, m.module_code";
        return queryResults(sql, null);
    }

    /** Returns results for modules assigned to one lecturer user. */
    public List<ResultInfo> findResultsByLecturer(int lecturerId) throws SQLException {
        String sql = SELECT_RESULTS
                + "WHERE m.lecturer_id = ? "
                + "ORDER BY m.module_code, s.reg_number";
        return queryResults(sql, Integer.valueOf(lecturerId));
    }

    /**
     * Returns SQL aggregate counts for a lecturer dashboard.
     * Pending marks are enrolments without a saved results record.
     */
    public LecturerSummary findSummaryByLecturer(int lecturerId) throws SQLException {
        String sql =
                "SELECT "
                + "(SELECT COUNT(*) FROM modules WHERE lecturer_id = ?) AS modules, "
                + "(SELECT COUNT(DISTINCT s.student_id) FROM students s "
                + " JOIN enrollments e ON e.student_id = s.student_id "
                + " JOIN modules m ON m.module_id = e.module_id "
                + " WHERE m.lecturer_id = ?) AS students, "
                + "(SELECT COUNT(*) FROM enrollments e "
                + " JOIN modules m ON m.module_id = e.module_id "
                + " WHERE m.lecturer_id = ?) AS enrollments, "
                + "(SELECT COUNT(*) FROM results r "
                + " JOIN enrollments e ON e.enrollment_id = r.enrollment_id "
                + " JOIN modules m ON m.module_id = e.module_id "
                + " WHERE m.lecturer_id = ?) AS results";

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            statement.setInt(1, lecturerId);
            statement.setInt(2, lecturerId);
            statement.setInt(3, lecturerId);
            statement.setInt(4, lecturerId);

            try (ResultSet result = statement.executeQuery()) {
                if (!result.next()) {
                    throw new SQLException("Lecturer summary query returned no row.");
                }
                return new LecturerSummary(
                        result.getInt("modules"),
                        result.getInt("students"),
                        result.getInt("enrollments"),
                        result.getInt("results")
                );
            }
        }
    }

    /** Returns results owned by one student id. */
    public List<ResultInfo> findResultsByStudent(int studentId) throws SQLException {
        String sql = SELECT_RESULTS
                + "WHERE s.student_id = ? "
                + "ORDER BY m.module_code";
        return queryResults(sql, Integer.valueOf(studentId));
    }

    /** Returns only approved results for one student. */
    public List<ResultInfo> findApprovedResultsByStudent(int studentId) throws SQLException {
        String sql = SELECT_RESULTS
                + "WHERE s.student_id = ? AND r.workflow_status = 'APPROVED' "
                + "ORDER BY m.module_code";
        return queryResults(sql, Integer.valueOf(studentId));
    }

    /** Returns only approved results for registrar reporting and XML export. */
    public List<ResultInfo> findApprovedResults() throws SQLException {
        String sql = SELECT_RESULTS
                + "WHERE r.workflow_status = 'APPROVED' "
                + "ORDER BY s.reg_number, m.module_code";
        return queryResults(sql, null);
    }

    /** Returns enrolments that have no saved result record. */
    public List<MissingMarkInfo> findMissingMarks() throws SQLException {
        String sql =
                "SELECT s.student_id, s.reg_number, s.full_name, s.programme, "
                + "m.module_id, m.module_code, m.module_name, m.credits "
                + "FROM enrollments e "
                + "JOIN students s ON s.student_id = e.student_id "
                + "JOIN modules m ON m.module_id = e.module_id "
                + "LEFT JOIN results r ON r.enrollment_id = e.enrollment_id "
                + "WHERE r.result_id IS NULL "
                + "ORDER BY m.module_code, s.reg_number";
        List<MissingMarkInfo> missing = new ArrayList<MissingMarkInfo>();

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql);
             ResultSet result = statement.executeQuery()) {

            while (result.next()) {
                missing.add(new MissingMarkInfo(
                        result.getInt("student_id"),
                        result.getString("reg_number"),
                        result.getString("full_name"),
                        result.getString("programme"),
                        result.getInt("module_id"),
                        result.getString("module_code"),
                        result.getString("module_name"),
                        result.getInt("credits")
                ));
            }
        }
        return missing;
    }

    private List<ResultInfo> queryResults(String sql, Integer parameter) throws SQLException {
        List<ResultInfo> results = new ArrayList<ResultInfo>();

        try (Connection connection = DatabaseUtil.getConnection();
             PreparedStatement statement = connection.prepareStatement(sql)) {

            if (parameter != null) {
                statement.setInt(1, parameter.intValue());
            }

            try (ResultSet result = statement.executeQuery()) {
                while (result.next()) {
                    results.add(mapResult(result));
                }
            }
        }
        return results;
    }

    private ModuleInfo mapModule(ResultSet result) throws SQLException {
        return new ModuleInfo(
                result.getInt("module_id"),
                result.getString("module_code"),
                result.getString("module_name"),
                result.getInt("credits"),
                result.getInt("lecturer_id")
        );
    }

    private StudentInfo mapStudent(ResultSet result) throws SQLException {
        return new StudentInfo(
                result.getInt("student_id"),
                result.getString("reg_number"),
                result.getString("full_name"),
                result.getString("programme")
        );
    }

    private ResultInfo mapResult(ResultSet result) throws SQLException {
        if (!GradingConfig.isConfigured()) {
            throw new SQLException("Grading configuration is not ready.");
        }

        BigDecimal caMark = result.getBigDecimal("ca_mark");
        BigDecimal examMark = result.getBigDecimal("exam_mark");
        GradeCalculator.Evaluation evaluation = GradeCalculator.evaluate(caMark, examMark);

        return new ResultInfo(
                result.getInt("result_id"),
                result.getInt("student_id"),
                result.getString("reg_number"),
                result.getString("full_name"),
                result.getString("programme"),
                result.getInt("module_id"),
                result.getString("module_code"),
                result.getString("module_name"),
                result.getInt("credits"),
                caMark,
                examMark,
                evaluation.getTotal(),
                evaluation.getGrade(),
                evaluation.isPassed(),
                result.getString("workflow_status"),
                formatTimestamp(result.getTimestamp("submitted_at")),
                nullableInteger(result.getObject("submitted_by")),
                result.getString("submitted_by_username"),
                formatTimestamp(result.getTimestamp("reviewed_at")),
                nullableInteger(result.getObject("reviewed_by")),
                result.getString("reviewed_by_username"),
                result.getString("review_note")
        );
    }

    private static String formatTimestamp(java.sql.Timestamp value) {
        return value == null ? null : value.toInstant().toString();
    }

    private static Integer nullableInteger(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number) {
            return Integer.valueOf(((Number) value).intValue());
        }
        try {
            return Integer.valueOf(value.toString().trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
