package com.examhub.web;

import java.io.IOException;
import java.math.BigDecimal;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.ResultsWorkflowDao;
import com.examhub.exception.WorkflowException;
import com.examhub.model.ResultInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonWriter;

/** Approves or rejects submitted results using the authenticated registrar id. */
public class RegistrarDecisionServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;
    private static final int MAX_RESULTS_PER_DECISION = 200;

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
            String decisionValue = JsonRequestBody.optionalText(payload, "decision", 20);
            if (decisionValue == null) {
                throw new WorkflowException("INVALID_DECISION", 400,
                        "Choose APPROVE or REJECT.");
            }

            String decision = decisionValue.toUpperCase(Locale.ROOT);
            if ("APPROVE".equals(decision)) {
                decision = ResultInfo.STATUS_APPROVED;
            } else if ("REJECT".equals(decision)) {
                decision = ResultInfo.STATUS_REJECTED;
            }
            if (!ResultInfo.STATUS_APPROVED.equals(decision)
                    && !ResultInfo.STATUS_REJECTED.equals(decision)) {
                throw new WorkflowException("INVALID_DECISION", 400,
                        "The review decision must be APPROVE or REJECT.");
            }

            String reviewNote = JsonRequestBody.optionalText(payload, "reviewNote", 500);
            if (ResultInfo.STATUS_REJECTED.equals(decision) && reviewNote == null) {
                throw new WorkflowException("REVIEW_NOTE_REQUIRED", 400,
                        "Give a reason when rejecting results.");
            }

            List<Integer> resultIds = parseResultIds(payload);
            int reviewed = new ResultsWorkflowDao().reviewResults(
                    userId.intValue(), resultIds, decision, reviewNote);

            JsonWriter json = new JsonWriter()
                    .bool("success", Boolean.TRUE)
                    .string("decision", decision)
                    .number("reviewedRows", Integer.valueOf(reviewed))
                    .string("message", reviewed + " result record(s) " + decision.toLowerCase(Locale.ROOT) + ".");
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (WorkflowException ex) {
            sendExamHubError(response, ex);
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }

    private List<Integer> parseResultIds(Map<String, Object> payload) throws WorkflowException {
        Object idsObject = payload.get("resultIds");
        List<Integer> ids = new ArrayList<Integer>();

        if (idsObject instanceof List) {
            List<?> values = (List<?>) idsObject;
            if (values.isEmpty()) {
                throw new WorkflowException("NO_RESULTS_SELECTED", 400,
                        "Select at least one result to review.");
            }
            if (values.size() > MAX_RESULTS_PER_DECISION) {
                throw new WorkflowException("PAYLOAD_TOO_LARGE", 413,
                        "A review cannot contain more than " + MAX_RESULTS_PER_DECISION + " results.");
            }
            for (int index = 0; index < values.size(); index++) {
                Object value = values.get(index);
                if (!(value instanceof BigDecimal)) {
                    throw new WorkflowException("INVALID_REQUEST", 400,
                            "resultIds must contain whole numbers.");
                }
                try {
                    int id = ((BigDecimal) value).intValueExact();
                    if (id <= 0) {
                        throw new ArithmeticException();
                    }
                    ids.add(Integer.valueOf(id));
                } catch (ArithmeticException ex) {
                    throw new WorkflowException("INVALID_REQUEST", 400,
                            "resultIds must contain positive whole numbers.");
                }
            }
            return ids;
        }

        if (idsObject == null && payload.containsKey("resultId")) {
            ids.add(Integer.valueOf(JsonRequestBody.positiveInteger(payload, "resultId")));
            return ids;
        }

        throw new WorkflowException("NO_RESULTS_SELECTED", 400,
                "Select at least one result to review.");
    }
}
