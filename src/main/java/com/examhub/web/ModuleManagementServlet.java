package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.AcademicDataDao;
import com.examhub.exception.WorkflowException;
import com.examhub.model.LecturerOptionInfo;
import com.examhub.model.ManagedModuleInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonArray;
import com.examhub.util.JsonWriter;

/** Registrar-only module list, create, update and safe delete API. */
public class ModuleManagementServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Za-z0-9_-]{2,20}$");
    private static final int MAX_CREDITS = 12;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_REGISTRAR;
    }

    @Override
    protected void handleGet(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        try {
            AcademicDataDao dao = new AcademicDataDao();
            List<ManagedModuleInfo> modules = dao.findManagedModules();
            List<LecturerOptionInfo> lecturers = dao.findLecturerOptions();

            JsonArray moduleArray = new JsonArray();
            for (ManagedModuleInfo module : modules) {
                moduleArray.add(JsonModels.managedModule(module));
            }

            JsonArray lecturerArray = new JsonArray();
            for (LecturerOptionInfo lecturer : lecturers) {
                lecturerArray.add(JsonModels.lecturerOption(lecturer));
            }

            int withEnrollments = 0;
            int totalCredits = 0;
            for (ManagedModuleInfo module : modules) {
                if (module.getEnrollmentCount() > 0) {
                    withEnrollments++;
                }
                totalCredits += module.getCredits();
            }

            JsonWriter json = new JsonWriter()
                    .raw("modules", moduleArray.build())
                    .raw("lecturers", lecturerArray.build())
                    .number("totalModules", Integer.valueOf(modules.size()))
                    .number("withEnrollments", Integer.valueOf(withEnrollments))
                    .number("totalCredits", Integer.valueOf(totalCredits));
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }

    @Override
    protected void handlePost(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        try {
            Map<String, Object> payload = JsonRequestBody.readObject(request);
            String action = JsonRequestBody.requiredText(payload, "action", 20).toUpperCase(Locale.ROOT);
            AcademicDataDao dao = new AcademicDataDao();

            if ("CREATE".equals(action)) {
                String code = normaliseCode(JsonRequestBody.requiredText(payload, "code", 20));
                String name = JsonRequestBody.requiredText(payload, "name", 100);
                int credits = credits(payload);
                int lecturerId = JsonRequestBody.positiveInteger(payload, "lecturerId");
                sendWriteResult(response, action, dao.createModule(code, name, credits, lecturerId));
                return;
            }

            if ("UPDATE".equals(action)) {
                int moduleId = JsonRequestBody.positiveInteger(payload, "moduleId");
                String code = normaliseCode(JsonRequestBody.requiredText(payload, "code", 20));
                String name = JsonRequestBody.requiredText(payload, "name", 100);
                int credits = credits(payload);
                int lecturerId = JsonRequestBody.positiveInteger(payload, "lecturerId");
                sendWriteResult(response, action,
                        dao.updateModule(moduleId, code, name, credits, lecturerId));
                return;
            }

            if ("DELETE".equals(action)) {
                int moduleId = JsonRequestBody.positiveInteger(payload, "moduleId");
                sendWriteResult(response, action, dao.deleteModule(moduleId));
                return;
            }

            throw new WorkflowException("INVALID_ACTION", 400,
                    "The action must be CREATE, UPDATE or DELETE.");
        } catch (WorkflowException ex) {
            sendExamHubError(response, ex);
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }

    private static String normaliseCode(String value) throws WorkflowException {
        String code = value.trim().toUpperCase(Locale.ROOT);
        if (!CODE_PATTERN.matcher(code).matches()) {
            throw new WorkflowException("INVALID_MODULE_CODE", 400,
                    "Use 2 to 20 letters, numbers, hyphens or underscores for the module code.");
        }
        return code;
    }

    private static int credits(Map<String, Object> payload) throws WorkflowException {
        int credits = JsonRequestBody.positiveInteger(payload, "credits");
        if (credits > MAX_CREDITS) {
            throw new WorkflowException("INVALID_CREDITS", 400,
                    "Credits must be between 1 and " + MAX_CREDITS + ".");
        }
        return credits;
    }

    private void sendWriteResult(HttpServletResponse response, String action, String result)
            throws IOException {

        if (AcademicDataDao.MODULE_SAVED.equals(result)) {
            String message = "CREATE".equals(action) ? "Module created." : "Module updated.";
            sendSuccess(response, message);
            return;
        }
        if (AcademicDataDao.MODULE_DELETED.equals(result)) {
            sendSuccess(response, "Module deleted.");
            return;
        }
        if (AcademicDataDao.MODULE_NOT_FOUND.equals(result)) {
            sendError(response, HttpServletResponse.SC_NOT_FOUND, "MODULE_NOT_FOUND",
                    "That module no longer exists. Refresh the page.");
            return;
        }
        if (AcademicDataDao.MODULE_CODE_TAKEN.equals(result)) {
            sendError(response, HttpServletResponse.SC_CONFLICT, "MODULE_CODE_TAKEN",
                    "That module code is already used by another module.");
            return;
        }
        if (AcademicDataDao.MODULE_HAS_ENROLLMENTS.equals(result)) {
            sendError(response, HttpServletResponse.SC_CONFLICT, "MODULE_HAS_ENROLLMENTS",
                    "This module has enrolled students. It cannot be deleted.");
            return;
        }
        if (AcademicDataDao.LECTURER_NOT_FOUND.equals(result)) {
            sendError(response, HttpServletResponse.SC_BAD_REQUEST, "LECTURER_NOT_FOUND",
                    "Choose a lecturer account that exists.");
            return;
        }
        sendError(response, HttpServletResponse.SC_CONFLICT, "MODULE_CONFLICT",
                "The module conflicts with an existing record. Refresh and try again.");
    }

    private void sendSuccess(HttpServletResponse response, String message) throws IOException {
        JsonWriter json = new JsonWriter()
                .bool("success", Boolean.TRUE)
                .string("message", message);
        sendJson(response, HttpServletResponse.SC_OK, json.build());
    }
}
