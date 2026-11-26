package com.examhub.web;

import java.io.IOException;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.config.GradingConfig;
import com.examhub.exception.ExamHubException;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonWriter;

/**
 * Shared security and JSON response handling for all ExamHub API servlets.
 *
 * Each endpoint still checks its role in the servlet. AuthFilter also protects
 * the URL pattern, but this check keeps the servlet safe if it is remapped.
 */
public abstract class ApiServlet extends HttpServlet {

    private static final long serialVersionUID = 1L;

    /** Primary role that may call this endpoint. */
    protected abstract String requiredRole();

    /** Allows an endpoint to accept more than one role when needed. */
    protected boolean allowsRole(String role) {
        return requiredRole().equals(role);
    }

    /** Produces the JSON body for a GET request. Most write endpoints reject GET. */
    protected void handleGet(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {
        sendError(response, HttpServletResponse.SC_METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED");
    }

    /** Produces the JSON body for a POST request. Read-only endpoints reject POST. */
    protected void handlePost(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {
        sendError(response, HttpServletResponse.SC_METHOD_NOT_ALLOWED, "METHOD_NOT_ALLOWED");
    }

    @Override
    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        HttpSession session = openSession(request, response);
        if (session != null) {
            handleGet(request, response, session);
        }
    }

    @Override
    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        HttpSession session = openSession(request, response);
        if (session != null) {
            handlePost(request, response, session);
        }
    }

    private HttpSession openSession(HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        response.setHeader("Cache-Control", "no-store");

        if (!GradingConfig.isConfigured()) {
            sendError(response, HttpServletResponse.SC_SERVICE_UNAVAILABLE, "SERVER_CONFIGURATION_ERROR");
            return null;
        }

        HttpSession session = request.getSession(false);
        String role = AuthSupport.authenticatedRole(session);

        if (role == null) {
            sendError(response, HttpServletResponse.SC_UNAUTHORIZED, "AUTHENTICATION_REQUIRED");
            return null;
        }
        if (!allowsRole(role)) {
            sendError(response, HttpServletResponse.SC_FORBIDDEN, "FORBIDDEN");
            return null;
        }
        if (request.getParameter("studentId") != null || request.getParameter("student_id") != null) {
            sendError(response, HttpServletResponse.SC_FORBIDDEN, "STUDENT_ID_NOT_ACCEPTED");
            return null;
        }
        return session;
    }

    /** Returns the student id stored at login, or null when the session has none. */
    protected Integer sessionStudentId(HttpSession session) {
        Object value = session == null ? null : session.getAttribute(AuthSupport.ATTR_STUDENT_ID);
        if (value instanceof Integer) {
            return (Integer) value;
        }
        if (value instanceof String) {
            try {
                return Integer.valueOf(((String) value).trim());
            } catch (NumberFormatException ex) {
                return null;
            }
        }
        return null;
    }

    /** Returns the user id stored at login, or null when the session has none. */
    protected Integer sessionUserId(HttpSession session) {
        Object value = session == null ? null : session.getAttribute(AuthSupport.ATTR_USER_ID);
        if (value instanceof Integer) {
            return (Integer) value;
        }
        if (value instanceof String) {
            try {
                return Integer.valueOf(((String) value).trim());
            } catch (NumberFormatException ex) {
                return null;
            }
        }
        return null;
    }

    /** Sends a successful JSON response with UTF-8 encoding. */
    protected void sendJson(HttpServletResponse response, int status, String json) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.setCharacterEncoding("UTF-8");
        response.getWriter().print(json);
    }

    /** Sends a JSON error response. */
    protected void sendError(HttpServletResponse response, int status, String code) throws IOException {
        sendJson(response, status, "{\"error\":\"" + code + "\"}");
    }

    /** Sends a JSON error response with a message for the browser. */
    protected void sendError(HttpServletResponse response, int status, String code, String message)
            throws IOException {
        JsonWriter json = new JsonWriter()
                .string("error", code)
                .string("message", message == null ? "" : message);
        sendJson(response, status, json.build());
    }

    /** Sends a friendly JSON error for one of the custom ExamHub exceptions. */
    protected void sendExamHubError(HttpServletResponse response, ExamHubException ex) throws IOException {
        sendError(response, ex.getHttpStatus(), ex.getCode(), ex.getFriendlyMessage());
    }

    /** Sends a JSON error and logs the technical exception. */
    protected void sendDataError(HttpServletResponse response, Exception ex) throws IOException {
        log("ExamHub API data error", ex);
        sendError(response, HttpServletResponse.SC_INTERNAL_SERVER_ERROR, "DATA_UNAVAILABLE");
    }
}
