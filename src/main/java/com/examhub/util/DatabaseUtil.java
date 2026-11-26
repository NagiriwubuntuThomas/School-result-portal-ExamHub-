package com.examhub.util;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

import javax.servlet.ServletContext;

/**
 * Central JDBC connection factory.
 *
 * All database settings are read from web.xml context parameters. The
 * application never embeds a database username or password in Java code.
 */
public final class DatabaseUtil {

    private static final String PARAM_DRIVER = "db.driver";
    private static final String PARAM_URL = "db.url";
    private static final String PARAM_USER = "db.user";
    private static final String PARAM_PASSWORD = "db.password";

    private static String driver;
    private static String url;
    private static String user;
    private static String password;
    private static boolean configured;

    private DatabaseUtil() {
        // Utility class.
    }

    /** Loads and validates the JDBC settings from the web application configuration. */
    public static synchronized void initialize(ServletContext context) {
        if (context == null) {
            throw new IllegalArgumentException("ServletContext must not be null.");
        }

        String nextDriver = required(context, PARAM_DRIVER);
        String nextUrl = required(context, PARAM_URL);
        String nextUser = required(context, PARAM_USER);
        String nextPassword = required(context, PARAM_PASSWORD);

        rejectPlaceholder(nextUser, PARAM_USER);
        rejectPlaceholder(nextPassword, PARAM_PASSWORD);

        try {
            Class.forName(nextDriver);
        } catch (ClassNotFoundException ex) {
            throw new IllegalStateException("JDBC driver was not found: " + nextDriver, ex);
        }

        driver = nextDriver;
        url = nextUrl;
        user = nextUser;
        password = nextPassword;
        configured = true;
    }

    /** Returns a new JDBC connection. Callers must close it. */
    public static Connection getConnection() throws SQLException {
        if (!configured) {
            throw new SQLException(
                    "Database configuration is not ready. Check db.driver, db.url, db.user and db.password in web.xml."
            );
        }
        return DriverManager.getConnection(url, user, password);
    }

    /** Reports whether initialize() completed successfully. */
    public static synchronized boolean isConfigured() {
        return configured;
    }

    private static String required(ServletContext context, String name) {
        String value = context.getInitParameter(name);
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalStateException("Missing required context parameter: " + name);
        }
        return value.trim();
    }

    private static void rejectPlaceholder(String value, String name) {
        if (value.startsWith("REPLACE_WITH_")) {
            throw new IllegalStateException("Context parameter " + name + " still contains a placeholder.");
        }
    }
}
