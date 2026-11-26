package com.examhub.web;

import java.io.IOException;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

import javax.servlet.Filter;
import javax.servlet.FilterChain;
import javax.servlet.FilterConfig;
import javax.servlet.ServletException;
import javax.servlet.ServletRequest;
import javax.servlet.ServletResponse;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.util.AuthSupport;

/** Enforces session authentication and role restrictions on mapped URLs. */
public class AuthFilter implements Filter {

    private Set<String> allowedRoles = Collections.emptySet();
    private String loginPath = "/login.html";

    @Override
    public void init(FilterConfig config) throws ServletException {
        String configuredLoginPath = config.getInitParameter("login.path");
        if (configuredLoginPath != null && !configuredLoginPath.trim().isEmpty()) {
            loginPath = configuredLoginPath.trim();
        }

        String roles = config.getInitParameter("allowed.roles");
        if (roles == null || roles.trim().isEmpty()) {
            throw new ServletException("AuthFilter requires the allowed.roles init parameter.");
        }

        Set<String> parsed = new HashSet<String>();
        String[] values = roles.split(",");
        for (String value : values) {
            String role = value.trim().toUpperCase();
            if (!role.isEmpty()) {
                parsed.add(role);
            }
        }
        allowedRoles = Collections.unmodifiableSet(parsed);
    }

    @Override
    public void doFilter(ServletRequest request, ServletResponse response, FilterChain chain)
            throws IOException, ServletException {
        HttpServletRequest httpRequest = (HttpServletRequest) request;
        HttpServletResponse httpResponse = (HttpServletResponse) response;

        httpResponse.setHeader("Cache-Control", "no-store");

        HttpSession session = httpRequest.getSession(false);
        String role = AuthSupport.authenticatedRole(session);

        if (role == null) {
            rejectAuthentication(httpRequest, httpResponse);
            return;
        }

        if (containsStudentIdParameter(httpRequest)) {
            rejectAuthorization(httpRequest, httpResponse,
                    "Student records must come from the authenticated session.");
            return;
        }

        if (!allowedRoles.contains(role)) {
            rejectAuthorization(httpRequest, httpResponse, "Your role cannot access this resource.");
            return;
        }

        chain.doFilter(request, response);
    }

    @Override
    public void destroy() {
        // No resources to release.
    }

    private void rejectAuthentication(HttpServletRequest request, HttpServletResponse response)
            throws IOException {
        if (isApiRequest(request)) {
            writeJsonError(response, HttpServletResponse.SC_UNAUTHORIZED, "AUTHENTICATION_REQUIRED");
            return;
        }
        response.sendRedirect(request.getContextPath() + loginPath);
    }

    private void rejectAuthorization(HttpServletRequest request, HttpServletResponse response, String message)
            throws IOException {
        if (isApiRequest(request)) {
            writeJsonError(response, HttpServletResponse.SC_FORBIDDEN, "FORBIDDEN");
            return;
        }
        response.sendError(HttpServletResponse.SC_FORBIDDEN, message);
    }

    private void writeJsonError(HttpServletResponse response, int status, String code) throws IOException {
        response.setStatus(status);
        response.setContentType("application/json;charset=UTF-8");
        response.getWriter().print("{\"error\":\"" + code + "\"}");
    }

    private boolean isApiRequest(HttpServletRequest request) {
        String uri = request.getRequestURI();
        return uri.contains("/api/") || uri.contains("/export/");
    }

    private boolean containsStudentIdParameter(HttpServletRequest request) {
        String uri = request.getRequestURI();
        if (!uri.contains("/student/")) {
            return false;
        }
        return request.getParameter("studentId") != null || request.getParameter("student_id") != null;
    }
}
