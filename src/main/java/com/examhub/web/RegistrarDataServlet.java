package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.List;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.AcademicDataDao;
import com.examhub.model.ModuleInfo;
import com.examhub.model.ResultInfo;
import com.examhub.model.StudentInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonArray;
import com.examhub.util.JsonWriter;

/** Returns all students, modules and results for registrar pages. */
public class RegistrarDataServlet extends ApiServlet {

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

            JsonArray studentArray = new JsonArray();
            for (StudentInfo student : students) {
                studentArray.add(JsonModels.student(student));
            }

            JsonArray moduleArray = new JsonArray();
            for (ModuleInfo module : modules) {
                moduleArray.add(JsonModels.module(module));
            }

            JsonArray resultArray = new JsonArray();
            for (ResultInfo result : results) {
                resultArray.add(JsonModels.result(result));
            }

            JsonWriter json = new JsonWriter()
                    .raw("students", studentArray.build())
                    .raw("modules", moduleArray.build())
                    .raw("results", resultArray.build());
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }
}
