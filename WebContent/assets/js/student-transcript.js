/*
 * ExamHub printable student transcript.
 *
 * UI stage:
 * - If data-api-url is configured, transcript data is loaded with Fetch GET.
 * - Otherwise, the page shows the demo student from the marks-model preview.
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

    function readTranscriptConfig(body) {
        var config = namespace.readStudentConfig(body) || {};
        config.universityName = body.getAttribute("data-university-name") || "";
        config.studentName = body.getAttribute("data-student-name") || "";
        config.regNumber = body.getAttribute("data-student-reg-number") || "";
        config.programme = body.getAttribute("data-programme") || "";
        config.academicYear = body.getAttribute("data-academic-year") || "";
        return config;
    }

    function identityFromConfig(config) {
        return {
            universityName: config.universityName,
            fullName: config.studentName,
            regNumber: config.regNumber,
            programme: config.programme,
            academicYear: config.academicYear
        };
    }

    function fetchTranscript(config) {
        if (!config.apiUrl) {
            return Promise.resolve({
                student: identityFromConfig(config),
                rows: namespace.buildStudentPreviewRows(config)
            });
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
            var source = data && data.student ? data.student : {};
            var student = {
                universityName: source.universityName || config.universityName,
                fullName: source.fullName || config.studentName,
                regNumber: source.regNumber || config.regNumber,
                programme: source.programme || config.programme,
                academicYear: source.academicYear || config.academicYear
            };
            var rows = namespace.normaliseStudentRows(data && data.rows ? data.rows : data);
            return { student: student, rows: rows };
        });
    }

    function calculateSummary(rows) {
        var totalCredits = 0;
        var gradedCredits = 0;
        var earnedCredits = 0;
        var weightedSum = 0;

        rows.forEach(function (row) {
            if (row.credits === null) {
                return;
            }
            totalCredits += row.credits;

            if (row.total !== null) {
                gradedCredits += row.credits;
                weightedSum += row.total * row.credits;
            }
            if (row.passed === true) {
                earnedCredits += row.credits;
            }
        });

        return {
            totalCredits: totalCredits,
            gradedCredits: gradedCredits,
            earnedCredits: earnedCredits,
            weightedAverage: gradedCredits === 0 ? null : weightedSum / gradedCredits
        };
    }

    function TranscriptPage(documentRef) {
        this.doc = documentRef || document;
        this.config = null;
        this.rows = [];
        this.dom = {
            feedback: this.doc.getElementById("transcriptFeedback"),
            printButton: this.doc.getElementById("printButton"),
            universityName: this.doc.getElementById("transcriptUniversityName"),
            documentTitle: this.doc.getElementById("transcriptDocumentTitle"),
            studentName: this.doc.getElementById("transcriptStudentName"),
            regNumber: this.doc.getElementById("transcriptRegNumber"),
            programme: this.doc.getElementById("transcriptProgramme"),
            academicYear: this.doc.getElementById("transcriptAcademicYear"),
            issuedOn: this.doc.getElementById("transcriptIssuedOn"),
            tableBody: this.doc.getElementById("transcriptTableBody"),
            totalCredits: this.doc.getElementById("transcriptTotalCredits"),
            earnedCredits: this.doc.getElementById("transcriptEarnedCredits"),
            weightedAverage: this.doc.getElementById("transcriptWeightedAverage"),
            resultCount: this.doc.getElementById("transcriptResultCount")
        };
    }

    TranscriptPage.prototype.init = function () {
        var self = this;

        try {
            this.config = readTranscriptConfig(this.doc.body);
            new window.ExamHubMarks.MarksModel(this.config);
        } catch (error) {
            this.showFeedback("error", error.message);
            return;
        }

        if (this.dom.printButton) {
            this.dom.printButton.addEventListener("click", function () {
                self.doc.defaultView.print();
            });
        }

        this.load();
    };

    TranscriptPage.prototype.load = function () {
        var self = this;
        this.showFeedback("info", "Loading transcript...");

        fetchTranscript(this.config).then(function (transcript) {
            self.rows = transcript.rows;
            self.renderIdentity(transcript.student);
            self.renderTable();
            self.renderSummary();
            if (self.config.apiUrl) {
                self.showFeedback("success", "Transcript loaded from the server.");
            } else {
                self.showFeedback(
                    "info",
                    "UI preview: this transcript belongs to the demo student. The final servlet will use the session, not a URL value."
                );
            }
        }).catch(function (error) {
            self.showFeedback("error", "Could not load the transcript: " + error.message);
        });
    };

    TranscriptPage.prototype.renderIdentity = function (student) {
        this.dom.universityName.textContent = student.universityName || "University";
        this.dom.documentTitle.textContent = "Academic Transcript";
        this.dom.studentName.textContent = student.fullName || "—";
        this.dom.regNumber.textContent = student.regNumber || "—";
        this.dom.programme.textContent = student.programme || "—";
        this.dom.academicYear.textContent = student.academicYear || "—";
        this.dom.issuedOn.textContent = new Date().toLocaleDateString("en-GB");
    };

    TranscriptPage.prototype.createBadge = function (text, className) {
        var badge = this.doc.createElement("span");
        badge.className = "badge " + className;
        badge.textContent = text || "—";
        return badge;
    };

    TranscriptPage.prototype.createCell = function (text, className) {
        var cell = this.doc.createElement("td");
        if (className) {
            cell.className = className;
        }
        cell.textContent = text === null || text === undefined ? "—" : String(text);
        return cell;
    };

    TranscriptPage.prototype.renderTable = function () {
        var tbody = this.dom.tableBody;
        tbody.innerHTML = "";
        var self = this;

        if (this.rows.length === 0) {
            var emptyRow = this.doc.createElement("tr");
            var emptyCell = this.doc.createElement("td");
            emptyCell.colSpan = 8;
            emptyCell.className = "empty-state";
            emptyCell.textContent = "No completed results are available for this transcript.";
            emptyRow.appendChild(emptyCell);
            tbody.appendChild(emptyRow);
            return;
        }

        this.rows.forEach(function (row) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(self.createCell(row.moduleCode, "code-cell"));
            tr.appendChild(self.createCell(row.moduleName));
            tr.appendChild(self.createCell(row.credits === null ? "—" : String(row.credits)));
            tr.appendChild(self.createCell(namespace.formatStudentNumber(row.caMark)));
            tr.appendChild(self.createCell(namespace.formatStudentNumber(row.examMark)));
            tr.appendChild(self.createCell(namespace.formatStudentNumber(row.total)));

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

    TranscriptPage.prototype.renderSummary = function () {
        var summary = calculateSummary(this.rows);
        this.dom.totalCredits.textContent = String(summary.totalCredits);
        this.dom.earnedCredits.textContent = String(summary.earnedCredits);
        this.dom.weightedAverage.textContent = namespace.formatStudentNumber(summary.weightedAverage);
        this.dom.resultCount.textContent = String(this.rows.length);
    };

    TranscriptPage.prototype.showFeedback = function (type, message) {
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

    namespace.TranscriptPage = TranscriptPage;
    namespace.readTranscriptConfig = readTranscriptConfig;
    namespace.calculateTranscriptSummary = calculateSummary;

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "student-transcript") {
            return;
        }
        var page = new namespace.TranscriptPage(document);
        page.init();
    });
}(window.ExamHubStudent));
