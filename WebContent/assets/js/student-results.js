/*
 * ExamHub student dashboard and results page.
 *
 * UI stage:
 * - If data-api-url is configured, rows are loaded with Fetch GET.
 * - Otherwise, the page shows a preview for the demo student from the marks model.
 * The final servlet must identify the student from the authenticated session.
 * It must not trust a student id in the URL, a hidden field or frontend filtering.
 */
window.ExamHubStudent = window.ExamHubStudent || {};

(function (namespace) {
    "use strict";

    var BADGE_CLASS = {
        FIRST_CLASS: "badge-success",
        MIDDLE_CLASS: "badge-info",
        LOWER_CLASS: "badge-warning",
        FAILED: "badge-danger"
    };

    function readConfig(body) {
        return {
            apiUrl: body.getAttribute("data-api-url") || "",
            studentId: body.getAttribute("data-student-id"),
            passMark: body.getAttribute("data-pass-mark"),
            caMax: body.getAttribute("data-ca-max"),
            examMax: body.getAttribute("data-exam-max"),
            firstClassMin: body.getAttribute("data-grade-first-min"),
            middleClassMin: body.getAttribute("data-grade-middle-min"),
            lowerClassMin: body.getAttribute("data-grade-lower-min"),
            firstClassLabel: body.getAttribute("data-grade-first-label"),
            middleClassLabel: body.getAttribute("data-grade-middle-label"),
            lowerClassLabel: body.getAttribute("data-grade-lower-label"),
            failedLabel: body.getAttribute("data-grade-failed-label")
        };
    }

    function readNumber(value) {
        var number = Number(value);
        return isFinite(number) ? number : null;
    }

    function normaliseRows(data) {
        var rows = Array.isArray(data) ? data : (data && Array.isArray(data.rows) ? data.rows : []);
        return rows.map(function (row) {
            return {
                moduleCode: row.moduleCode || "",
                moduleName: row.moduleName || "",
                credits: readNumber(row.credits),
                caMark: readNumber(row.caMark),
                examMark: readNumber(row.examMark),
                total: readNumber(row.total),
                grade: row.grade || "",
                passed: row.passed === true || row.passed === "true"
            };
        });
    }

    function buildPreviewRows(config) {
        var marksModel = new window.ExamHubMarks.MarksModel(config);
        var studentId = Number(config.studentId);
        var preview = [];

        marksModel.getModules().forEach(function (module) {
            marksModel.loadModule(module.id);
            marksModel.getRows().forEach(function (row) {
                if (Number(row.studentId) !== studentId) {
                    return;
                }
                var evaluation = marksModel.evaluateRow(row);
                preview.push({
                    moduleCode: module.code,
                    moduleName: module.name,
                    credits: module.credits,
                    caMark: evaluation.caValid ? readNumber(row.caMark) : null,
                    examMark: evaluation.examValid ? readNumber(row.examMark) : null,
                    total: evaluation.total,
                    grade: evaluation.grade,
                    passed: evaluation.passed
                });
            });
        });

        return preview;
    }

    function fetchRows(config) {
        if (!config.apiUrl) {
            return Promise.resolve(buildPreviewRows(config));
        }

        return fetch(config.apiUrl, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            return response.json();
        }).then(function (data) {
            return normaliseRows(data);
        });
    }

    /*
     * Calculates the credit-weighted average from completed rows.
     * This is kept free of DOM code so it can be tested with QUnit.
     */
    function calculateWeightedAverage(rows) {
        var weightedSum = 0;
        var creditSum = 0;

        (Array.isArray(rows) ? rows : []).forEach(function (row) {
            if (!row || row.total === null || row.total === undefined ||
                    row.credits === null || row.credits === undefined) {
                return;
            }

            var total = Number(row.total);
            var credits = Number(row.credits);
            if (isFinite(total) && isFinite(credits) && credits > 0) {
                weightedSum += total * credits;
                creditSum += credits;
            }
        });

        return creditSum === 0 ? null : weightedSum / creditSum;
    }

    function formatNumber(value) {
        return value === null || value === undefined ? "—" : Number(value).toFixed(2);
    }

    function StudentPage(documentRef) {
        this.doc = documentRef || document;
        this.config = null;
        this.rows = [];
        this.dom = {
            feedback: this.doc.getElementById("studentFeedback"),
            refreshButton: this.doc.getElementById("refreshButton"),
            enrolledModules: this.doc.getElementById("enrolledModules"),
            completedResults: this.doc.getElementById("completedResults"),
            passedModules: this.doc.getElementById("passedModules"),
            weightedAverage: this.doc.getElementById("weightedAverage"),
            tableBody: this.doc.getElementById("studentResultsBody")
        };
    }

    StudentPage.prototype.init = function () {
        var self = this;

        try {
            this.config = readConfig(this.doc.body);
            new window.ExamHubMarks.MarksModel(this.config);
        } catch (error) {
            this.showFeedback("error", error.message);
            return;
        }

        if (this.dom.refreshButton) {
            this.dom.refreshButton.addEventListener("click", function () {
                self.load();
            });
        }

        this.load();
    };

    StudentPage.prototype.load = function () {
        var self = this;
        this.showFeedback("info", "Loading your results...");

        fetchRows(this.config).then(function (rows) {
            self.rows = rows;
            self.renderSummary();
            self.renderTable();
            if (self.config.apiUrl) {
                self.showFeedback("success", "Your results loaded successfully.");
            } else {
                self.showFeedback(
                    "info",
                    "UI preview: only the demo student's records are shown. The final servlet will use the session, not a URL value."
                );
            }
        }).catch(function (error) {
            self.showFeedback("error", "Could not load your results: " + error.message);
        });
    };

    StudentPage.prototype.renderSummary = function () {
        var completed = this.rows.filter(function (row) {
            return row.total !== null;
        });
        var passed = this.rows.filter(function (row) {
            return row.passed === true;
        });
        var weightedAverage = calculateWeightedAverage(this.rows);

        this.dom.enrolledModules.textContent = String(this.rows.length);
        this.dom.completedResults.textContent = String(completed.length);
        this.dom.passedModules.textContent = String(passed.length);
        this.dom.weightedAverage.textContent = weightedAverage === null ? "—" : formatNumber(weightedAverage);
    };

    StudentPage.prototype.createBadge = function (text, className) {
        var badge = this.doc.createElement("span");
        badge.className = "badge " + className;
        badge.textContent = text || "—";
        return badge;
    };

    StudentPage.prototype.renderTable = function () {
        var tbody = this.dom.tableBody;
        tbody.innerHTML = "";

        if (this.rows.length === 0) {
            var emptyRow = this.doc.createElement("tr");
            var emptyCell = this.doc.createElement("td");
            emptyCell.colSpan = 8;
            emptyCell.className = "empty-state";
            emptyCell.textContent = "No results are available yet.";
            emptyRow.appendChild(emptyCell);
            tbody.appendChild(emptyRow);
            return;
        }

        var self = this;

        this.rows.forEach(function (row) {
            var tr = self.doc.createElement("tr");

            var textCells = [
                row.moduleCode,
                row.moduleName,
                row.credits === null ? "—" : String(row.credits),
                formatNumber(row.caMark),
                formatNumber(row.examMark),
                formatNumber(row.total)
            ];

            textCells.forEach(function (value, index) {
                var td = self.doc.createElement("td");
                if (index === 0) {
                    td.className = "code-cell";
                }
                td.textContent = value;
                tr.appendChild(td);
            });

            var gradeCell = self.doc.createElement("td");
            gradeCell.appendChild(self.createBadge(row.grade, BADGE_CLASS[row.grade] || "badge-info"));
            tr.appendChild(gradeCell);

            var statusCell = self.doc.createElement("td");
            statusCell.appendChild(self.createBadge(
                row.passed === false ? "FAIL" : "PASS",
                row.passed === false ? "badge-danger" : "badge-success"
            ));
            tr.appendChild(statusCell);

            tbody.appendChild(tr);
        });
    };

    StudentPage.prototype.showFeedback = function (type, message) {
        var node = this.dom.feedback;
        if (!node) {
            return;
        }
        if (!message) {
            node.className = "feedback";
            node.textContent = "";
            return;
        }
        node.className = "feedback visible feedback-" + type;
        node.textContent = message;
    };

    namespace.StudentPage = StudentPage;
    namespace.calculateWeightedAverage = calculateWeightedAverage;
    namespace.readStudentConfig = readConfig;
    namespace.buildStudentPreviewRows = buildPreviewRows;
    namespace.normaliseStudentRows = normaliseRows;
    namespace.fetchStudentRows = fetchRows;
    namespace.formatStudentNumber = formatNumber;

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || (body.getAttribute("data-page") !== "student-dashboard" &&
                      body.getAttribute("data-page") !== "student-results")) {
            return;
        }
        var page = new namespace.StudentPage(document);
        page.init();
    });
}(window.ExamHubStudent));
