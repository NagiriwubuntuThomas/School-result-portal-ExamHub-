package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.UserDao;
import com.examhub.model.AuthUser;
import com.examhub.util.AuthSupport;
import com.examhub.util.DatabaseUtil;
import com.examhub.util.PasswordUtil;

/** Authenticates a user against the MySQL users table and creates a role-based session. */
public class LoginServlet extends HttpServlet {

    private static final long serialVersionUID = 1L;

    private UserDao userDao;

    @Override
    public void init() throws ServletException {
        try {
            DatabaseUtil.initialize(getServletContext());
        } catch (IllegalStateException ex) {
            log("ExamHub login cannot use the database yet: " + ex.getMessage());
        }
        userDao = new UserDao();
    }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        response.sendRedirect(request.getContextPath() + "/login.html");
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");

        String username = trimToNull(request.getParameter("username"));
        String password = request.getParameter("password");

        if (username == null || password == null || password.isEmpty()) {
            redirectWithError(request, response, "missing");
            return;
        }
        if (username.length() > 100 || password.length() > 200) {
            redirectWithError(request, response, "invalid");
            return;
        }

        AuthUser user;
        try {
            user = userDao.findByUsername(username);
        } catch (SQLException ex) {
            log("Database error during sign-in", ex);
            redirectWithError(request, response, "unavailable");
            return;
        }

        if (user == null || !PasswordUtil.verify(password, user.getPasswordHash())) {
            redirectWithError(request, response, "invalid");
            return;
        }

        String role = user.getRole();
        if (AuthSupport.dashboardFor(role) == null) {
            log("Account " + user.getUsername() + " has an unsupported role: " + role);
            redirectWithError(request, response, "invalid");
            return;
        }

        if (AuthSupport.ROLE_STUDENT.equals(role) && user.getStudentId() == null) {
            log("Student account " + user.getUsername() + " has no linked student record.");
            redirectWithError(request, response, "account");
            return;
        }

        createSession(request, user);
        response.sendRedirect(request.getContextPath() + AuthSupport.dashboardFor(role));
    }

    private void createSession(HttpServletRequest request, AuthUser user) {
        HttpSession existing = request.getSession(false);
        if (existing != null) {
            request.changeSessionId();
        }

        HttpSession session = request.getSession(true);
        session.setAttribute(AuthSupport.ATTR_AUTHENTICATED, Boolean.TRUE);
        session.setAttribute(AuthSupport.ATTR_USER_ID, user.getUserId());
        session.setAttribute(AuthSupport.ATTR_USERNAME, user.getUsername());
        session.setAttribute(AuthSupport.ATTR_ROLE, user.getRole());
        session.setAttribute(AuthSupport.ATTR_DISPLAY_NAME, user.getDisplayName());

        if (user.getStudentId() != null) {
            session.setAttribute(AuthSupport.ATTR_STUDENT_ID, user.getStudentId());
        } else {
            session.removeAttribute(AuthSupport.ATTR_STUDENT_ID);
        }
    }

    private void redirectWithError(HttpServletRequest request, HttpServletResponse response, String code)
            throws IOException {
        response.sendRedirect(request.getContextPath() + "/login.html?error=" + code);
    }

    private String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
