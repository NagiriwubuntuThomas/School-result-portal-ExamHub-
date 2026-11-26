package com.examhub.util;

import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;

import javax.servlet.http.HttpSession;

/** Shared session keys, role checks and role-based dashboard paths. */
public final class AuthSupport {

    public static final String ROLE_LECTURER = "LECTURER";
    public static final String ROLE_REGISTRAR = "REGISTRAR";
    public static final String ROLE_STUDENT = "STUDENT";

    public static final String ATTR_AUTHENTICATED = "examhub.authenticated";
    public static final String ATTR_USER_ID = "examhub.userId";
    public static final String ATTR_USERNAME = "examhub.username";
    public static final String ATTR_ROLE = "examhub.role";
    public static final String ATTR_DISPLAY_NAME = "examhub.displayName";
    public static final String ATTR_STUDENT_ID = "examhub.studentId";

    private static final Set<String> VALID_ROLES = Collections.unmodifiableSet(
            new HashSet<String>(Arrays.asList(ROLE_LECTURER, ROLE_REGISTRAR, ROLE_STUDENT))
    );

    private AuthSupport() {
        // Utility class.
    }

    /** Returns the dashboard path for a database role, or null when the role is unknown. */
    public static String dashboardFor(String role) {
        if (ROLE_LECTURER.equals(role)) {
            return "/lecturer/dashboard.html";
        }
        if (ROLE_REGISTRAR.equals(role)) {
            return "/registrar/dashboard.html";
        }
        if (ROLE_STUDENT.equals(role)) {
            return "/student/dashboard.html";
        }
        return null;
    }

    /** Returns the session role when the session represents an authenticated user. */
    public static String authenticatedRole(HttpSession session) {
        if (session == null || !Boolean.TRUE.equals(session.getAttribute(ATTR_AUTHENTICATED))) {
            return null;
        }
        String role = (String) session.getAttribute(ATTR_ROLE);
        return VALID_ROLES.contains(role) ? role : null;
    }

    /** Checks one or more expected roles. */
    public static boolean hasAnyRole(HttpSession session, String... roles) {
        String actualRole = authenticatedRole(session);
        if (actualRole == null || roles == null) {
            return false;
        }
        for (String role : roles) {
            if (actualRole.equals(role)) {
                return true;
            }
        }
        return false;
    }
}
