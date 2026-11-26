package com.examhub.web;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.config.GradingConfig;
import com.examhub.dao.MarksSaveDao;
import com.examhub.dao.MarksSaveException;
import com.examhub.exception.DuplicateEntryException;
import com.examhub.exception.ExamHubException;
import com.examhub.exception.NegativeValueException;
import com.examhub.exception.ValueOutOfRangeException;
import com.examhub.model.MarkUpdate;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonParser;
import com.examhub.util.JsonWriter;

/** Saves a lecturer's marks sheet into MySQL as one transaction. */
public class SaveMarksServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;
    private static final int MAX_BODY_BYTES = 262144;
    private static final int MAX_ROWS = 200;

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
            requireJson(request);
            String body = readBody(request);

            Object parsed;
            try {
                parsed = JsonParser.parse(body);
            } catch (IllegalArgumentException ex) {
                throw new MarksSaveException("INVALID_JSON", ex.getMessage());
            }

            Map<String, Object> payload = asObject(parsed, "payload");
            int moduleId = toPositiveInteger(payload.get("moduleId"), "moduleId");
            List<MarkUpdate> rows = parseRows(payload);

            int saved = new MarksSaveDao().saveMarks(userId.intValue(), moduleId, rows);
            JsonWriter json = new JsonWriter()
                    .bool("success", true)
                    .number("moduleId", Integer.valueOf(moduleId))
                    .number("savedRows", Integer.valueOf(saved))
                    .string("message", saved + " mark record(s) saved successfully.");
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (ExamHubException ex) {
            sendExamHubError(response, ex);
        } catch (MarksSaveException ex) {
            sendError(response, statusFor(ex), ex.getCode(), ex.getMessage());
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }

    private void requireJson(HttpServletRequest request) throws MarksSaveException {
        String contentType = request.getContentType();
        if (contentType == null || !contentType.toLowerCase(Locale.ROOT).startsWith("application/json")) {
            throw new MarksSaveException("JSON_REQUIRED", "Send the marks sheet as application/json.");
        }
    }

    private String readBody(HttpServletRequest request) throws IOException, MarksSaveException {
        int declaredLength = request.getContentLength();
        if (declaredLength > MAX_BODY_BYTES) {
            throw new MarksSaveException("PAYLOAD_TOO_LARGE", "The marks payload is too large.");
        }

        ByteArrayOutputStream body = new ByteArrayOutputStream();
        byte[] buffer = new byte[4096];
        int total = 0;
        InputStream input = request.getInputStream();

        try {
            int count;
            while ((count = input.read(buffer)) != -1) {
                total += count;
                if (total > MAX_BODY_BYTES) {
                    throw new MarksSaveException("PAYLOAD_TOO_LARGE", "The marks payload is too large.");
                }
                body.write(buffer, 0, count);
            }
        } finally {
            input.close();
        }

        return new String(body.toByteArray(), StandardCharsets.UTF_8);
    }

    private List<MarkUpdate> parseRows(Map<String, Object> payload)
            throws MarksSaveException, ExamHubException {
        Object rowsObject = payload.get("rows");
        if (!(rowsObject instanceof List)) {
            throw new MarksSaveException("VALIDATION_FAILED", "The rows list is missing.");
        }

        List<?> rows = (List<?>) rowsObject;
        if (rows.isEmpty()) {
            throw new MarksSaveException("VALIDATION_FAILED", "There are no marks to save.");
        }
        if (rows.size() > MAX_ROWS) {
            throw new MarksSaveException("VALIDATION_FAILED", "A marks sheet cannot contain more than " + MAX_ROWS + " rows.");
        }

        List<MarkUpdate> updates = new ArrayList<MarkUpdate>();
        Set<Integer> seenStudents = new HashSet<Integer>();

        for (int index = 0; index < rows.size(); index++) {
            String rowName = "row " + (index + 1);
            Map<String, Object> item = asObject(rows.get(index), rowName);

            int studentId = toPositiveInteger(item.get("studentId"), rowName + ".studentId");
            if (!seenStudents.add(Integer.valueOf(studentId))) {
                throw new DuplicateEntryException(rowName + " repeats student " + studentId + ".");
            }

            String regNumber = toOptionalString(item.get("regNumber"), rowName + ".regNumber");
            BigDecimal caMark = toMark(item.get("caMark"), rowName + ".caMark", "CA mark", GradingConfig.getCaMax());
            BigDecimal examMark = toMark(item.get("examMark"), rowName + ".examMark", "exam mark", GradingConfig.getExamMax());

            updates.add(new MarkUpdate(index + 1, studentId, regNumber, caMark, examMark));
        }

        return updates;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> asObject(Object value, String name) throws MarksSaveException {
        if (!(value instanceof Map)) {
            throw new MarksSaveException("VALIDATION_FAILED", name + " must be a JSON object.");
        }
        return (Map<String, Object>) value;
    }

    private int toPositiveInteger(Object value, String name) throws MarksSaveException {
        if (!(value instanceof BigDecimal)) {
            throw new MarksSaveException("VALIDATION_FAILED", name + " must be a number.");
        }

        try {
            int number = ((BigDecimal) value).intValueExact();
            if (number <= 0) {
                throw new ArithmeticException();
            }
            return number;
        } catch (ArithmeticException ex) {
            throw new MarksSaveException("VALIDATION_FAILED", name + " must be a positive whole number.");
        }
    }

    private BigDecimal toMark(Object value, String name, String label, BigDecimal maximum)
            throws MarksSaveException, ExamHubException {
        if (!(value instanceof BigDecimal)) {
            throw new MarksSaveException("VALIDATION_FAILED", name + " must be a number.");
        }

        BigDecimal mark = (BigDecimal) value;
        if (mark.stripTrailingZeros().scale() > 2) {
            throw new MarksSaveException("VALIDATION_FAILED", label + " may have at most two decimal places.");
        }
        if (mark.compareTo(BigDecimal.ZERO) < 0) {
            throw new NegativeValueException(label);
        }
        if (mark.compareTo(maximum) > 0) {
            throw new ValueOutOfRangeException(label, "0", maximum.toPlainString());
        }
        return mark;
    }

    private String toOptionalString(Object value, String name) throws MarksSaveException {
        if (value == null) {
            return "";
        }
        if (!(value instanceof String)) {
            throw new MarksSaveException("VALIDATION_FAILED", name + " must be text.");
        }
        String text = ((String) value).trim();
        return text.length() > 100 ? text.substring(0, 100) : text;
    }

    private int statusFor(MarksSaveException ex) {
        String code = ex.getCode();
        if ("PAYLOAD_TOO_LARGE".equals(code)) {
            return HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE;
        }
        if ("JSON_REQUIRED".equals(code)) {
            return HttpServletResponse.SC_UNSUPPORTED_MEDIA_TYPE;
        }
        if ("MODULE_NOT_ALLOWED".equals(code) || "ENROLLMENT_NOT_FOUND".equals(code)) {
            return HttpServletResponse.SC_FORBIDDEN;
        }
        return HttpServletResponse.SC_BAD_REQUEST;
    }
}
