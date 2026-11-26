package com.examhub.config;

import javax.servlet.ServletContextEvent;
import javax.servlet.ServletContextListener;

import com.examhub.util.DatabaseUtil;

/**
 * Loads JDBC settings when the web application starts.
 *
 * A configuration problem is logged but does not stop deployment, so the
 * application can still show a controlled sign-in error instead of failing
 * at Tomcat startup.
 */
public class AppInitializer implements ServletContextListener {

    @Override
    public void contextInitialized(ServletContextEvent event) {
        try {
            DatabaseUtil.initialize(event.getServletContext());
            event.getServletContext().log("ExamHub database configuration loaded.");
        } catch (IllegalStateException ex) {
            event.getServletContext().log("ExamHub database configuration is incomplete: " + ex.getMessage());
        }

        try {
            GradingConfig.initialize(event.getServletContext());
            event.getServletContext().log("ExamHub grading configuration loaded.");
        } catch (IllegalStateException ex) {
            event.getServletContext().log("ExamHub grading configuration is incomplete: " + ex.getMessage());
        }
    }

    @Override
    public void contextDestroyed(ServletContextEvent event) {
        // No connection pool is held by this application.
    }
}
