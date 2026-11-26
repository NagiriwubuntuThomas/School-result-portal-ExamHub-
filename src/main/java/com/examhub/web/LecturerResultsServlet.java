package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.List;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.AcademicDataDao;
import com.examhub.model.LecturerSummary;
import com.examhub.model.ModuleInfo;
import com.examhub.model.ResultInfo;
import com.examhub.model.StudentInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonArray;
import com.examhub.util.JsonWriter;

/** Returns modules and results owned by the authenticated lecturer. */
public class LecturerResultsServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_LECTURER;
    }

    @Override
    protected void handleGet(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        Integer userId = sessionUserId(session);
        if (userId == null) {
            sendError(response, HttpServletResponse.SC_FORBIDDEN, "LECTURER_PROFILE_MISSING");
            return;
        }

        try {
            AcademicDataDao dao = new AcademicDataDao();
            List<ModuleInfo> modules = dao.findModulesByLecturer(userId.intValue());
            List<StudentInfo> students = dao.findStudentsByLecturer(userId.intValue());
            List<ResultInfo> results = dao.findResultsByLecturer(userId.intValue());
            LecturerSummary summary = dao.findSummaryByLecturer(userId.intValue());

            JsonArray moduleArray = new JsonArray();
            for (ModuleInfo module : modules) {
                moduleArray.add(JsonModels.module(module));
            }

            JsonArray studentArray = new JsonArray();
            for (StudentInfo student : students) {
                studentArray.add(JsonModels.student(student));
            }

            JsonArray resultArray = new JsonArray();
            for (ResultInfo result : results) {
                resultArray.add(JsonModels.result(result));
            }

            JsonWriter summaryJson = new JsonWriter()
                    .number("modules", Integer.valueOf(summary.getModules()))
                    .number("students", Integer.valueOf(summary.getStudents()))
                    .number("enrollments", Integer.valueOf(summary.getEnrollments()))
                    .number("results", Integer.valueOf(summary.getResults()))
                    .number("pending", Integer.valueOf(summary.getPending()));

            JsonWriter json = new JsonWriter()
                    .raw("modules", moduleArray.build())
                    .raw("students", studentArray.build())
                    .raw("summary", summaryJson.build())
                    .raw("rows", resultArray.build());
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }
}
