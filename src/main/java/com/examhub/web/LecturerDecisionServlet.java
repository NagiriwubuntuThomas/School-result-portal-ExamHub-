package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.Locale;
import java.util.Map;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.UserDao;
import com.examhub.exception.WorkflowException;
import com.examhub.model.LecturerRequestInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonWriter;

/** Approves or rejects a lecturer account request using the authenticated registrar id. */
public class LecturerDecisionServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_REGISTRAR;
    }

    @Override
    protected void handlePost(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        Integer userId = sessionUserId(session);
        if (userId == null) {
            sendError(response, HttpServletResponse.SC_FORBIDDEN, "REGISTRAR_PROFILE_MISSING");
            return;
        }

        try {
            Map<String, Object> payload = JsonRequestBody.readObject(request);
            int requestId = JsonRequestBody.positiveInteger(payload, "requestId");
            String decisionValue = JsonRequestBody.optionalText(payload, "decision", 20);
            if (decisionValue == null) {
                throw new WorkflowException("INVALID_DECISION", 400,
                        "Choose APPROVE or REJECT.");
            }

            String decision = decisionValue.toUpperCase(Locale.ROOT);
            if ("APPROVE".equals(decision)) {
                decision = LecturerRequestInfo.STATUS_APPROVED;
            } else if ("REJECT".equals(decision)) {
                decision = LecturerRequestInfo.STATUS_REJECTED;
            }
            if (!LecturerRequestInfo.STATUS_APPROVED.equals(decision)
                    && !LecturerRequestInfo.STATUS_REJECTED.equals(decision)) {
                throw new WorkflowException("INVALID_DECISION", 400,
                        "The decision must be APPROVE or REJECT.");
            }

            String reviewNote = JsonRequestBody.optionalText(payload, "reviewNote", 500);
            if (LecturerRequestInfo.STATUS_REJECTED.equals(decision) && reviewNote == null) {
                throw new WorkflowException("REVIEW_NOTE_REQUIRED", 400,
                        "Give a reason when rejecting a lecturer request.");
            }

            String result = new UserDao().reviewLecturerRequest(
                    requestId, decision, userId.intValue(), reviewNote);

            if (UserDao.REQUEST_NOT_FOUND.equals(result)) {
                throw new WorkflowException("REQUEST_NOT_FOUND", 404,
                        "That lecturer request no longer exists.");
            }
            if (UserDao.REQUEST_NOT_PENDING.equals(result)) {
                throw new WorkflowException("REQUEST_ALREADY_REVIEWED", 409,
                        "That lecturer request has already been reviewed.");
            }
            if (UserDao.REQUEST_NO_PASSWORD.equals(result)) {
                throw new WorkflowException("REQUEST_DATA_MISSING", 422,
                        "The request has no stored password hash to approve.");
            }
            if (UserDao.APPROVAL_USERNAME_TAKEN.equals(result)) {
                throw new WorkflowException("USERNAME_TAKEN", 409,
                        "That username is already in use.");
            }
            if (UserDao.APPROVAL_STAFF_ID_TAKEN.equals(result)) {
                throw new WorkflowException("STAFF_ID_TAKEN", 409,
                        "That staff ID already has a lecturer account.");
            }
            if (UserDao.APPROVAL_DUPLICATE.equals(result)) {
                throw new WorkflowException("DUPLICATE_ACCOUNT", 409,
                        "An account with those details already exists.");
            }

            String message = LecturerRequestInfo.STATUS_APPROVED.equals(decision)
                    ? "Lecturer request approved. The account can now sign in."
                    : "Lecturer request rejected. No account was created.";
            JsonWriter json = new JsonWriter()
                    .bool("success", Boolean.TRUE)
                    .string("decision", decision)
                    .number("requestId", Integer.valueOf(requestId))
                    .string("message", message);
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (WorkflowException ex) {
            sendExamHubError(response, ex);
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }
}
