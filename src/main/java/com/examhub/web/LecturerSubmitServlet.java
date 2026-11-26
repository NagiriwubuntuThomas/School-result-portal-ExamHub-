package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.Map;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.ResultsWorkflowDao;
import com.examhub.exception.WorkflowException;
import com.examhub.model.SubmitSummary;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonWriter;

/** Submits all draft or rejected results for one owned module for registrar review. */
public class LecturerSubmitServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_LECTURER;
    }

    @Override
    protected void handlePost(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        Integer userId = sessionUserId(session);
        if (userId == null) {
            sendError(response, HttpServletResponse.SC_FORBIDDEN, "LECTURER_PROFILE_MISSING");
            return;
        }

        try {
            Map<String, Object> payload = JsonRequestBody.readObject(request);
            int moduleId = JsonRequestBody.positiveInteger(payload, "moduleId");

            SubmitSummary summary = new ResultsWorkflowDao().submitModule(userId.intValue(), moduleId);

            StringBuilder message = new StringBuilder();
            message.append(summary.getSubmittedRows())
                    .append(" result record(s) submitted for registrar review.");
            if (summary.getMissingRows() > 0) {
                message.append(' ')
                        .append(summary.getMissingRows())
                        .append(" enrolled student(s) still have no saved marks.");
            }

            JsonWriter json = new JsonWriter()
                    .bool("success", Boolean.TRUE)
                    .number("moduleId", Integer.valueOf(summary.getModuleId()))
                    .number("submittedRows", Integer.valueOf(summary.getSubmittedRows()))
                    .number("missingRows", Integer.valueOf(summary.getMissingRows()))
                    .string("message", message.toString());
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (WorkflowException ex) {
            sendExamHubError(response, ex);
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }
}
