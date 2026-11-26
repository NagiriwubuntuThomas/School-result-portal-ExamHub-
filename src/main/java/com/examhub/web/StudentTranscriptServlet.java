package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.List;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.config.GradingConfig;
import com.examhub.dao.AcademicDataDao;
import com.examhub.exception.ExamHubException;
import com.examhub.exception.StudentNotFoundException;
import com.examhub.model.ResultInfo;
import com.examhub.model.StudentInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonArray;
import com.examhub.util.JsonWriter;

/** Returns the authenticated student's identity and approved transcript rows. */
public class StudentTranscriptServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_STUDENT;
    }

    @Override
    protected void handleGet(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        Integer studentId = sessionStudentId(session);
        if (studentId == null) {
            sendError(response, HttpServletResponse.SC_FORBIDDEN, "STUDENT_PROFILE_MISSING");
            return;
        }

        try {
            AcademicDataDao dao = new AcademicDataDao();
            StudentInfo student = dao.findStudentById(studentId.intValue());
            if (student == null) {
                throw new StudentNotFoundException(studentId.intValue());
            }

            List<ResultInfo> results = dao.findApprovedResultsByStudent(studentId.intValue());
            JsonArray resultArray = new JsonArray();
            for (ResultInfo result : results) {
                resultArray.add(JsonModels.result(result));
            }

            JsonWriter identity = new JsonWriter()
                    .string("universityName", GradingConfig.getUniversityName())
                    .string("fullName", student.getFullName())
                    .string("regNumber", student.getRegNumber())
                    .string("programme", student.getProgramme())
                    .string("academicYear", GradingConfig.getAcademicYear());

            JsonWriter json = new JsonWriter()
                    .raw("student", identity.build())
                    .raw("rows", resultArray.build());
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (ExamHubException ex) {
            sendExamHubError(response, ex);
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }
}
