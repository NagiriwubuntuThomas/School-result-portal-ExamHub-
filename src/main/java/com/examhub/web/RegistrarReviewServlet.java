package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.List;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.AcademicDataDao;
import com.examhub.model.MissingMarkInfo;
import com.examhub.model.ModuleInfo;
import com.examhub.model.ResultInfo;
import com.examhub.model.StudentInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonArray;
import com.examhub.util.JsonWriter;

/** Returns the registrar review queue with workflow state and missing marks. */
public class RegistrarReviewServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_REGISTRAR;
    }

    @Override
    protected void handleGet(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        try {
            AcademicDataDao dao = new AcademicDataDao();
            List<StudentInfo> students = dao.findAllStudents();
            List<ModuleInfo> modules = dao.findAllModules();
            List<ResultInfo> results = dao.findAllResults();
            List<MissingMarkInfo> missingRows = dao.findMissingMarks();

            JsonArray studentArray = new JsonArray();
            for (StudentInfo student : students) {
                studentArray.add(JsonModels.student(student));
            }

            JsonArray moduleArray = new JsonArray();
            for (ModuleInfo module : modules) {
                moduleArray.add(JsonModels.module(module));
            }

            JsonArray resultArray = new JsonArray();
            int draft = 0;
            int submitted = 0;
            int approved = 0;
            int rejected = 0;
            for (ResultInfo result : results) {
                resultArray.add(JsonModels.result(result));
                if (ResultInfo.STATUS_DRAFT.equals(result.getWorkflowStatus())) {
                    draft++;
                } else if (ResultInfo.STATUS_SUBMITTED.equals(result.getWorkflowStatus())) {
                    submitted++;
                } else if (ResultInfo.STATUS_APPROVED.equals(result.getWorkflowStatus())) {
                    approved++;
                } else if (ResultInfo.STATUS_REJECTED.equals(result.getWorkflowStatus())) {
                    rejected++;
                }
            }

            JsonArray missingArray = new JsonArray();
            for (MissingMarkInfo missing : missingRows) {
                missingArray.add(JsonModels.missingMark(missing));
            }

            JsonWriter summary = new JsonWriter()
                    .number("draft", Integer.valueOf(draft))
                    .number("submitted", Integer.valueOf(submitted))
                    .number("approved", Integer.valueOf(approved))
                    .number("rejected", Integer.valueOf(rejected))
                    .number("missingMarks", Integer.valueOf(missingRows.size()))
                    .number("totalResults", Integer.valueOf(results.size()));

            JsonWriter json = new JsonWriter()
                    .raw("students", studentArray.build())
                    .raw("modules", moduleArray.build())
                    .raw("results", resultArray.build())
                    .raw("missingRows", missingArray.build())
                    .raw("summary", summary.build());
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }
}
