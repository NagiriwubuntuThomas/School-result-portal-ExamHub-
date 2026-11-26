package com.examhub.web;

import java.io.IOException;
import java.sql.SQLException;
import java.util.List;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.UserDao;
import com.examhub.model.LecturerRequestInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.JsonArray;
import com.examhub.util.JsonWriter;

/** Returns lecturer account requests to the registrar. Password hashes are never exposed. */
public class LecturerRequestsServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_REGISTRAR;
    }

    @Override
    protected void handleGet(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        try {
            List<LecturerRequestInfo> requests = new UserDao().listLecturerRequests();
            JsonArray array = new JsonArray();
            int pending = 0;
            int approved = 0;
            int rejected = 0;

            for (LecturerRequestInfo item : requests) {
                array.add(JsonModels.lecturerRequest(item));
                if (LecturerRequestInfo.STATUS_PENDING.equals(item.getStatus())) {
                    pending++;
                } else if (LecturerRequestInfo.STATUS_APPROVED.equals(item.getStatus())) {
                    approved++;
                } else if (LecturerRequestInfo.STATUS_REJECTED.equals(item.getStatus())) {
                    rejected++;
                }
            }

            JsonWriter summary = new JsonWriter()
                    .number("pending", Integer.valueOf(pending))
                    .number("approved", Integer.valueOf(approved))
                    .number("rejected", Integer.valueOf(rejected))
                    .number("total", Integer.valueOf(requests.size()));

            JsonWriter json = new JsonWriter()
                    .raw("requests", array.build())
                    .raw("summary", summary.build());
            sendJson(response, HttpServletResponse.SC_OK, json.build());
        } catch (SQLException ex) {
            sendDataError(response, ex);
        }
    }
}
