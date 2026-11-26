package com.examhub.web;

import java.io.IOException;
import java.util.List;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

import com.examhub.dao.AcademicDataDao;
import com.examhub.model.ResultInfo;
import com.examhub.util.AuthSupport;
import com.examhub.util.XmlExportWriter;

/** Registrar-only XML export of approved results stored in MySQL. */
public class XmlExportServlet extends ApiServlet {

    private static final long serialVersionUID = 1L;

    @Override
    protected String requiredRole() {
        return AuthSupport.ROLE_REGISTRAR;
    }

    @Override
    protected void handleGet(HttpServletRequest request, HttpServletResponse response, HttpSession session)
            throws ServletException, IOException {

        try {
            List<ResultInfo> results = new AcademicDataDao().findApprovedResults();
            byte[] xml = XmlExportWriter.build(results);
            sendXml(response, xml);
        } catch (Exception ex) {
            log("ExamHub XML export failed", ex);
            sendDataError(response, ex);
        }
    }

    private void sendXml(HttpServletResponse response, byte[] xml) throws IOException {
        response.setStatus(HttpServletResponse.SC_OK);
        response.setContentType("application/xml;charset=UTF-8");
        response.setCharacterEncoding("UTF-8");
        response.setContentLength(xml.length);
        response.getOutputStream().write(xml);
    }
}
