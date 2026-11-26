package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.config.GradingConfig;
import com.examhub.dao.AcademicDataDao;
import com.examhub.model.StudentInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonWriter;

/**
 * Returns safe profile details for the authenticated session.
 *
 * This endpoint is shared by all roles. Student identity is read only from the
 * session, never from a request parameter.
 */
public class ProfileServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_STUDENT;
    }

    @Override
    protected boolean allowsRole(String role) {
        return true;
    }

    @Override
    protected void handleGet(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        String role = AuthSupport.authenticatedRole(session);
        String username = textAttribute(session, AuthSupport.ATTR_USERNAME, "");
        String displayName = textAttribute(session, AuthSupport.ATTR_DISPLAY_NAME, username);

        StudentInfo student = null;
        Integer studentId = sessionStudentId(session);
        if (AuthSupport.ROLE_STUDENT.equals(role) && studentId != null) {
            try {
                student = new AcademicDataDao().findStudentById(studentId.intValue());
            } catch (SQLException ex) {
                sendDataError(response, ex);
                return;
            }
        }

        JsonWriter json = new JsonWriter()
                .string("username", username)
                .string("displayName", displayName)
                .string("role", role)
                .string("roleLabel", roleLabel(role))
                .string("initials", initials(displayName))
                .number("studentId", studentId)
                .string("regNumber", student == null ? "" : student.getRegNumber())
                .string("programme", student == null ? "" : student.getProgramme())
                .string("universityName", GradingConfig.getUniversityName())
                .string("academicYear", GradingConfig.getAcademicYear());

        sendJson(response, HttpServletResponse.SC_OK, json.build());
    }

    private String textAttribute(HttpSession session, String name, String fallback) {
        Object value = session == null ? null : session.getAttribute(name);
        if (value == null) {
            return fallback;
        }
        String text = String.valueOf(value).trim();
        return text.isEmpty() ? fallback : text;
    }

    private String roleLabel(String role) {
        if (AuthSupport.ROLE_LECTURER.equals(role)) {
            return "Lecturer";
        }
        if (AuthSupport.ROLE_REGISTRAR.equals(role)) {
            return "Registrar";
        }
        if (AuthSupport.ROLE_STUDENT.equals(role)) {
            return "Student";
        }
        return "Member";
    }

    private String initials(String name) {
        if (name == null || name.trim().isEmpty()) {
            return "?";
        }
        String[] parts = name.trim().split("\\s+");
        StringBuilder result = new StringBuilder();
        for (int i = 0; i < parts.length && result.length() < 2; i++) {
            char ch = parts[i].charAt(0);
            if (Character.isLetterOrDigit(ch)) {
                result.append(Character.toUpperCase(ch));
            }
        }
        return result.length() == 0 ? "?" : result.toString();
    }
}
