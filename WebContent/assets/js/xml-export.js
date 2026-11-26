/*
 * ExamHub registrar XML reports.
 * Uses XMLHttpRequest to load the registrar XML export and the three XSLT
 * stylesheets, then transforms the XML in the browser.
 */
window.ExamHubXmlReports = window.ExamHubXmlReports || {};

(function (namespace) {
    "use strict";

    var XML_URL = "/ExamHub/export/results";
    var XSLT_BASE = "/ExamHub/xml/xslt/";
    var STYLESHEETS = [
        "student-transcript.xsl",
        "class-list-by-module.xsl",
        "plain-text-results.xsl"
    ];

    function byId(id) {
        return document.getElementById(id);
    }

    function showFeedback(type, message) {
        var element = byId("xmlFeedback");
        if (!element) {
            return;
        }
        element.className = "feedback visible feedback-" + type;
        element.textContent = message;
    }

    function requestText(url, onSuccess, onError) {
        var request = new XMLHttpRequest();
        request.open("GET", url, true);
        request.setRequestHeader("Accept", "application/xml,text/xml");
        request.onreadystatechange = function () {
            if (request.readyState !== 4) {
                return;
            }
            if (request.status >= 200 && request.status < 300) {
                onSuccess(request.responseText);
            } else {
                onError(new Error("HTTP " + request.status + " for " + url));
            }
        };
        request.send(null);
    }

    function parseXml(text, label) {
        var parsed = new DOMParser().parseFromString(text, "application/xml");
        if (parsed.getElementsByTagName("parsererror").length > 0) {
            throw new Error("Invalid XML in " + label + ".");
        }
        return parsed;
    }

    function makeProcessor(stylesheetText, parameters) {
        var processor = new XSLTProcessor();
        processor.importStylesheet(parseXml(stylesheetText, "XSLT stylesheet"));

        if (parameters) {
            Object.keys(parameters).forEach(function (name) {
                processor.setParameter(null, name, parameters[name]);
            });
        }
        return processor;
    }

    function renderTransform(targetId, xmlDocument, stylesheetText, parameters) {
        var target = byId(targetId);
        if (!target) {
            return;
        }
        var processor = makeProcessor(stylesheetText, parameters);
        var result = processor.transformToFragment(xmlDocument, document);
        target.innerHTML = "";
        target.appendChild(result);
    }

    function fillStudentSelect(xmlDocument) {
        var select = byId("studentSelect");
        if (!select) {
            return;
        }

        var students = xmlDocument.getElementsByTagName("student");
        select.innerHTML = "";

        for (var index = 0; index < students.length; index++) {
            var student = students[index];
            var option = document.createElement("option");
            option.value = student.getAttribute("regNumber");
            option.textContent = student.getAttribute("regNumber") + " - "
                    + (student.getElementsByTagName("name")[0] || { textContent: "" }).textContent;
            select.appendChild(option);
        }

        if (students.length === 0) {
            var empty = document.createElement("option");
            empty.value = "";
            empty.textContent = "No students available";
            select.appendChild(empty);
        }
    }

    function renderAll(xmlDocument, stylesheets) {
        var selectedStudent = byId("studentSelect") ? byId("studentSelect").value : "";

        renderTransform("transcriptOutput", xmlDocument,
                stylesheets["student-transcript.xsl"], { regNumber: selectedStudent });
        renderTransform("classListOutput", xmlDocument,
                stylesheets["class-list-by-module.xsl"], null);
        renderTransform("plainTextOutput", xmlDocument,
                stylesheets["plain-text-results.xsl"], null);
    }

    function ready(xmlText, stylesheets) {
        var xmlDocument = parseXml(xmlText, "XML export");
        var raw = byId("rawXmlOutput");
        if (raw) {
            raw.textContent = xmlText;
        }
        fillStudentSelect(xmlDocument);
        namespace.xmlDocument = xmlDocument;
        namespace.stylesheets = stylesheets;
        renderAll(xmlDocument, stylesheets);
        showFeedback("success", "XML and XSLT loaded with XMLHttpRequest.");
    }

    function loadStylesheets(xmlText) {
        var stylesheets = {};
        var remaining = STYLESHEETS.length;

        STYLESHEETS.forEach(function (name) {
            requestText(XSLT_BASE + name, function (text) {
                stylesheets[name] = text;
                remaining -= 1;
                if (remaining === 0) {
                    ready(xmlText, stylesheets);
                }
            }, function (error) {
                showFeedback("error", "Could not load XSLT: " + error.message + ".");
            });
        });
    }

    namespace.load = function () {
        showFeedback("info", "Loading XML export and XSLT transforms...");
        requestText(XML_URL, loadStylesheets, function (error) {
            showFeedback("error", "Could not load XML export: " + error.message + ".");
        });
    };

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "registrar-xml") {
            return;
        }

        var refresh = byId("refreshButton");
        if (refresh) {
            refresh.addEventListener("click", namespace.load);
        }

        var select = byId("studentSelect");
        if (select) {
            select.addEventListener("change", function () {
                if (namespace.xmlDocument && namespace.stylesheets) {
                    renderAll(namespace.xmlDocument, namespace.stylesheets);
                }
            });
        }

        namespace.load();
    });
}(window.ExamHubXmlReports));
