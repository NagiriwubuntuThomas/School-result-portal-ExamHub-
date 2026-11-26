package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.regex.Pattern;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

import com.examhub.dao.UserDao;
import com.examhub.util.DatabaseUtil;
import com.examhub.util.PasswordUtil;

/** Creates student accounts from the public sign-up form. No role is accepted from the request. */
public class SignupServlet extends HttpServlet {

    private static final long serialVersionUID = 1L;

    private static final Pattern USERNAME_PATTERN = Pattern.compile("^[A-Za-z0-9._-]{3,50}$");
    private static final Pattern REGISTRATION_PATTERN = Pattern.compile("^[A-Za-z0-9/_-]{3,30}$");
    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final int MAX_PASSWORD_LENGTH = 200;
    private static final int MAX_NAME_LENGTH = 100;

    private UserDao userDao;

    @Override
    public void init() throws ServletException {
        try {
            DatabaseUtil.initialize(getServletContext());
        } catch (IllegalStateException ex) {
            log("ExamHub signup cannot use the database yet: " + ex.getMessage());
        }
        userDao = new UserDao();
    }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        response.sendRedirect(request.getContextPath() + "/signup.html");
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        response.setHeader("Cache-Control", "no-store");

        String username = trimToNull(request.getParameter("username"));
        String fullName = trimToNull(request.getParameter("fullName"));
        String regNumber = trimToNull(request.getParameter("regNumber"));
        String programme = trimToNull(request.getParameter("programme"));
        String password = request.getParameter("password");
        String confirmPassword = request.getParameter("confirmPassword");

        if (!isValid(username, USERNAME_PATTERN)
                || !isValid(fullName, null)
                || fullName.length() > MAX_NAME_LENGTH
                || !isValid(regNumber, REGISTRATION_PATTERN)
                || !isValid(programme, null)
                || programme.length() > MAX_NAME_LENGTH
                || password == null
                || password.length() < MIN_PASSWORD_LENGTH
                || password.length() > MAX_PASSWORD_LENGTH
                || !password.equals(confirmPassword)) {
            redirectWithCode(request, response, "/signup.html", "invalid");
            return;
        }

        char[] passwordChars = password.toCharArray();
        String passwordHash;
        try {
            passwordHash = PasswordUtil.hash(passwordChars);
        } finally {
            Arrays.fill(passwordChars, '\0');
        }

        String result;
        try {
            result = userDao.createStudentAccount(
                    username, passwordHash, fullName, regNumber, programme);
        } catch (SQLException ex) {
            log("Database error during student signup", ex);
            redirectWithCode(request, response, "/signup.html", "unavailable");
            return;
        }

        if (UserDao.SIGNUP_CREATED.equals(result)) {
            response.sendRedirect(request.getContextPath() + "/login.html?created=1");
        } else if (UserDao.SIGNUP_USERNAME_TAKEN.equals(result)) {
            redirectWithCode(request, response, "/signup.html", "username_taken");
        } else if (UserDao.SIGNUP_REGISTRATION_TAKEN.equals(result)) {
            redirectWithCode(request, response, "/signup.html", "registration_taken");
        } else {
            redirectWithCode(request, response, "/signup.html", "duplicate");
        }
    }

    private static boolean isValid(String value, Pattern pattern) {
        if (value == null || value.isEmpty()) {
            return false;
        }
        return pattern == null || pattern.matcher(value).matches();
    }

    private static String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private static void redirectWithCode(HttpServletRequest request, HttpServletResponse response,
                                         String path, String code) throws IOException {
        response.sendRedirect(request.getContextPath() + path + "?code=" + code);
    }
}
