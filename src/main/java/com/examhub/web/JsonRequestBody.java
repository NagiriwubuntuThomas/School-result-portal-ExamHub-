package com.examhub.web;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.Map;

import javax.servlet.http.HttpServletRequest;

import com.examhub.exception.WorkflowException;
import com.examhub.util.JsonParser;

/** Small JSON body reader used by the workflow write endpoints. */
final class JsonRequestBody {

    private static final int MAX_BODY_BYTES = 16384;

    private JsonRequestBody() {
        // Utility class.
    }

    static Map<String, Object> readObject(HttpServletRequest request) throws IOException, WorkflowException {
        String contentType = request.getContentType();
        if (contentType == null || !contentType.toLowerCase(Locale.ROOT).startsWith("application/json")) {
            throw new WorkflowException("JSON_REQUIRED", 415,
                    "Send the request body as application/json.");
        }
        if (request.getContentLength() > MAX_BODY_BYTES) {
            throw new WorkflowException("PAYLOAD_TOO_LARGE", 413,
                    "The request body is too large.");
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
                    throw new WorkflowException("PAYLOAD_TOO_LARGE", 413,
                            "The request body is too large.");
                }
                body.write(buffer, 0, count);
            }
        } finally {
            input.close();
        }

        Object parsed;
        try {
            parsed = JsonParser.parse(new String(body.toByteArray(), StandardCharsets.UTF_8));
        } catch (IllegalArgumentException ex) {
            throw new WorkflowException("INVALID_JSON", 400,
                    "The request body is not valid JSON.", ex);
        }

        if (!(parsed instanceof Map)) {
            throw new WorkflowException("INVALID_JSON", 400,
                    "The request body must be a JSON object.");
        }
        @SuppressWarnings("unchecked")
        Map<String, Object> object = (Map<String, Object>) parsed;
        return object;
    }

    static int positiveInteger(Map<String, Object> payload, String name) throws WorkflowException {
        Object value = payload.get(name);
        if (!(value instanceof BigDecimal)) {
            throw new WorkflowException("INVALID_REQUEST", 400,
                    name + " must be a positive whole number.");
        }
        try {
            int number = ((BigDecimal) value).intValueExact();
            if (number <= 0) {
                throw new ArithmeticException();
            }
            return number;
        } catch (ArithmeticException ex) {
            throw new WorkflowException("INVALID_REQUEST", 400,
                    name + " must be a positive whole number.");
        }
    }

    static String requiredText(Map<String, Object> payload, String name, int maxLength)
            throws WorkflowException {
        String text = optionalText(payload, name, maxLength);
        if (text == null) {
            throw new WorkflowException("INVALID_REQUEST", 400, name + " is required.");
        }
        return text;
    }

    static String optionalText(Map<String, Object> payload, String name, int maxLength)
            throws WorkflowException {
        Object value = payload.get(name);
        if (value == null) {
            return null;
        }
        if (!(value instanceof String)) {
            throw new WorkflowException("INVALID_REQUEST", 400,
                    name + " must be text.");
        }
        String text = ((String) value).trim();
        if (text.isEmpty()) {
            return null;
        }
        return text.length() > maxLength ? text.substring(0, maxLength) : text;
    }
}
