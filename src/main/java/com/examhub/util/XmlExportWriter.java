package com.examhub.util;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;
import javax.xml.transform.OutputKeys;
import javax.xml.transform.Transformer;
import javax.xml.transform.TransformerFactory;
import javax.xml.transform.dom.DOMSource;
import javax.xml.transform.stream.StreamResult;

import org.w3c.dom.Document;
import org.w3c.dom.Element;

import com.examhub.config.GradingConfig;
import com.examhub.model.ResultInfo;

/** Builds the registrar XML export document from MySQL result records. */
public final class XmlExportWriter {

    private XmlExportWriter() {
        // Utility class.
    }

    /** Returns a UTF-8 XML document with one student element per student. */
    public static byte[] build(List<ResultInfo> results) throws Exception {
        DocumentBuilderFactory builderFactory = DocumentBuilderFactory.newInstance();
        builderFactory.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
        builderFactory.setFeature("http://xml.org/sax/features/external-general-entities", false);
        builderFactory.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        builderFactory.setXIncludeAware(false);
        builderFactory.setExpandEntityReferences(false);

        DocumentBuilder builder = builderFactory.newDocumentBuilder();
        Document document = builder.newDocument();

        document.appendChild(document.createComment(
                " ExamHub academic results export generated from MySQL. "));

        Element root = document.createElement("resultsExport");
        root.setAttribute("university", GradingConfig.getUniversityName());
        root.setAttribute("academicYear", GradingConfig.getAcademicYear());
        root.setAttribute("generatedBy", "ExamHub Registrar Export Servlet");
        root.setAttribute("generatedAt", Instant.now().toString());
        root.setAttribute("passMark", money(GradingConfig.getPassMark()));
        document.appendChild(root);

        root.appendChild(document.createComment(
                " Totals and grades are calculated by the servlet using web.xml grading rules. "));
        root.appendChild(document.createComment(
                " Only registrar-approved results are included in this export. "));

        appendGrading(document, root);
        appendStudents(document, root, results);

        TransformerFactory transformerFactory = TransformerFactory.newInstance();
        transformerFactory.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        Transformer transformer = transformerFactory.newTransformer();
        transformer.setOutputProperty(OutputKeys.ENCODING, "UTF-8");
        transformer.setOutputProperty(OutputKeys.OMIT_XML_DECLARATION, "no");
        transformer.setOutputProperty(OutputKeys.INDENT, "yes");
        transformer.setOutputProperty("{http://xml.apache.org/xslt}indent-amount", "2");

        ByteArrayOutputStream output = new ByteArrayOutputStream();
        transformer.transform(new DOMSource(document), new StreamResult(output));
        return output.toByteArray();
    }

    private static void appendGrading(Document document, Element root) {
        Element grading = document.createElement("grading");

        appendElement(document, grading, "passMark", money(GradingConfig.getPassMark()));
        appendElement(document, grading, "caMax", money(GradingConfig.getCaMax()));
        appendElement(document, grading, "examMax", money(GradingConfig.getExamMax()));
        appendElement(document, grading, "firstClassMin", money(GradingConfig.getFirstClassMin()));
        appendElement(document, grading, "middleClassMin", money(GradingConfig.getMiddleClassMin()));
        appendElement(document, grading, "lowerClassMin", money(GradingConfig.getLowerClassMin()));
        appendElement(document, grading, "firstClassLabel", GradingConfig.getFirstClassLabel());
        appendElement(document, grading, "middleClassLabel", GradingConfig.getMiddleClassLabel());
        appendElement(document, grading, "lowerClassLabel", GradingConfig.getLowerClassLabel());
        appendElement(document, grading, "failedLabel", GradingConfig.getFailedLabel());

        root.appendChild(grading);
    }

    private static void appendStudents(Document document, Element root, List<ResultInfo> results) {
        Map<String, List<ResultInfo>> byStudent = new LinkedHashMap<String, List<ResultInfo>>();
        for (ResultInfo result : results) {
            if (!ResultInfo.STATUS_APPROVED.equals(result.getWorkflowStatus())) {
                continue;
            }
            List<ResultInfo> group = byStudent.get(result.getRegNumber());
            if (group == null) {
                group = new java.util.ArrayList<ResultInfo>();
                byStudent.put(result.getRegNumber(), group);
            }
            group.add(result);
        }

        Element students = document.createElement("students");
        root.appendChild(students);

        for (Map.Entry<String, List<ResultInfo>> entry : byStudent.entrySet()) {
            List<ResultInfo> group = entry.getValue();
            ResultInfo first = group.get(0);

            Element student = document.createElement("student");
            student.setAttribute("regNumber", first.getRegNumber());
            student.setAttribute("programme", first.getProgramme());
            student.setAttribute("creditWeightedAverage", money(weightedAverage(group)));
            students.appendChild(student);

            appendElement(document, student, "name", first.getStudentName());

            Element modules = document.createElement("modules");
            student.appendChild(modules);

            for (ResultInfo result : group) {
                Element module = document.createElement("module");
                module.setAttribute("code", result.getModuleCode());
                module.setAttribute("credits", String.valueOf(result.getCredits()));
                modules.appendChild(module);

                appendElement(document, module, "moduleName", result.getModuleName());

                Element caMark = appendElement(document, module, "caMark", money(result.getCaMark()));
                caMark.setAttribute("maximum", money(GradingConfig.getCaMax()));

                Element examMark = appendElement(document, module, "examMark", money(result.getExamMark()));
                examMark.setAttribute("maximum", money(GradingConfig.getExamMax()));

                Element total = appendElement(document, module, "total", money(result.getTotal()));
                total.setAttribute("maximum", "100.00");

                appendElement(document, module, "grade", result.getGrade());
                appendElement(document, module, "status", result.isPassed() ? "PASS" : "FAIL");
            }
        }
    }

    private static BigDecimal weightedAverage(List<ResultInfo> results) {
        BigDecimal weightedSum = BigDecimal.ZERO;
        BigDecimal creditSum = BigDecimal.ZERO;

        for (ResultInfo result : results) {
            BigDecimal credits = BigDecimal.valueOf(result.getCredits());
            weightedSum = weightedSum.add(result.getTotal().multiply(credits));
            creditSum = creditSum.add(credits);
        }

        if (creditSum.signum() == 0) {
            return BigDecimal.ZERO;
        }
        return weightedSum.divide(creditSum, 2, RoundingMode.HALF_UP);
    }

    private static Element appendElement(Document document, Element parent, String name, String text) {
        Element element = document.createElement(name);
        element.setTextContent(text == null ? "" : text);
        parent.appendChild(element);
        return element;
    }

    private static String money(BigDecimal value) {
        if (value == null) {
            return "0.00";
        }
        return value.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }
}
