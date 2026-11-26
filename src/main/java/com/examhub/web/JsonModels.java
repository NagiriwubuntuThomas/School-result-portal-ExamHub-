package com.examhub.web;

import com.examhub.model.LecturerOptionInfo;
import com.examhub.model.LecturerRequestInfo;
import com.examhub.model.ManagedModuleInfo;
import com.examhub.model.MissingMarkInfo;
import com.examhub.model.ModuleInfo;
import com.examhub.model.ResultInfo;
import com.examhub.model.StudentInfo;
import com.examhub.util.JsonWriter;

/** Converts model objects into JSON objects with the field names used by the UI. */
final class JsonModels {

    private JsonModels() {
        // Utility class.
    }

    static JsonWriter result(ResultInfo result) {
        return new JsonWriter()
                .number("resultId", Integer.valueOf(result.getResultId()))
                .number("studentId", Integer.valueOf(result.getStudentId()))
                .string("regNumber", result.getRegNumber())
                .string("studentName", result.getStudentName())
                .string("programme", result.getProgramme())
                .number("moduleId", Integer.valueOf(result.getModuleId()))
                .string("moduleCode", result.getModuleCode())
                .string("moduleName", result.getModuleName())
                .number("credits", Integer.valueOf(result.getCredits()))
                .number("caMark", result.getCaMark())
                .number("examMark", result.getExamMark())
                .number("total", result.getTotal())
                .string("grade", result.getGrade())
                .bool("passed", result.isPassed())
                .string("workflowStatus", result.getWorkflowStatus())
                .string("submittedAt", result.getSubmittedAt())
                .number("submittedBy", result.getSubmittedBy())
                .string("submittedByUsername", result.getSubmittedByUsername())
                .string("reviewedAt", result.getReviewedAt())
                .number("reviewedBy", result.getReviewedBy())
                .string("reviewedByUsername", result.getReviewedByUsername())
                .string("reviewNote", result.getReviewNote());
    }

    static JsonWriter missingMark(MissingMarkInfo missing) {
        return new JsonWriter()
                .number("studentId", Integer.valueOf(missing.getStudentId()))
                .string("regNumber", missing.getRegNumber())
                .string("studentName", missing.getStudentName())
                .string("programme", missing.getProgramme())
                .number("moduleId", Integer.valueOf(missing.getModuleId()))
                .string("moduleCode", missing.getModuleCode())
                .string("moduleName", missing.getModuleName())
                .number("credits", Integer.valueOf(missing.getCredits()));
    }

    static JsonWriter student(StudentInfo student) {
        return new JsonWriter()
                .number("studentId", Integer.valueOf(student.getStudentId()))
                .string("regNumber", student.getRegNumber())
                .string("fullName", student.getFullName())
                .string("programme", student.getProgramme());
    }

    static JsonWriter module(ModuleInfo module) {
        return new JsonWriter()
                .number("id", Integer.valueOf(module.getId()))
                .string("code", module.getCode())
                .string("name", module.getName())
                .number("credits", Integer.valueOf(module.getCredits()))
                .number("lecturerId", Integer.valueOf(module.getLecturerId()));
    }

    static JsonWriter managedModule(ManagedModuleInfo module) {
        return new JsonWriter()
                .number("id", Integer.valueOf(module.getId()))
                .string("code", module.getCode())
                .string("name", module.getName())
                .number("credits", Integer.valueOf(module.getCredits()))
                .number("lecturerId", Integer.valueOf(module.getLecturerId()))
                .string("lecturerUsername", module.getLecturerUsername())
                .number("enrollmentCount", Integer.valueOf(module.getEnrollmentCount()));
    }

    static JsonWriter lecturerOption(LecturerOptionInfo lecturer) {
        return new JsonWriter()
                .number("id", Integer.valueOf(lecturer.getId()))
                .string("username", lecturer.getUsername());
    }

    static JsonWriter lecturerRequest(LecturerRequestInfo request) {
        return new JsonWriter()
                .number("requestId", Integer.valueOf(request.getRequestId()))
                .string("username", request.getUsername())
                .string("fullName", request.getFullName())
                .string("staffId", request.getStaffId())
                .string("department", request.getDepartment())
                .string("status", request.getStatus())
                .string("createdAt", request.getCreatedAt())
                .string("reviewedAt", request.getReviewedAt())
                .number("reviewedBy", request.getReviewedBy())
                .string("reviewedByUsername", request.getReviewedByUsername())
                .string("reviewNote", request.getReviewNote());
    }
}
