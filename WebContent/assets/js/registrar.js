/*
 * ExamHub registrar pages.
 *
 * UI stage:
 * - If data-api-url is configured, all registrar data is loaded with Fetch GET.
 * - Otherwise, the pages build a preview from the marks model drafts.
 * The final servlet must enforce the REGISTRAR role and return only authorised data.
 */
window.ExamHubRegistrar = window.ExamHubRegistrar || {};

(function (namespace) {
    "use strict";

    var BADGE_CLASS = {
        FIRST_CLASS: "badge-success",
        MIDDLE_CLASS: "badge-info",
        LOWER_CLASS: "badge-warning",
        FAILED: "badge-danger"
    };

    var CHART_COLOURS = {
        first: "#16A34A",
        middle: "#2563EB",
        lower: "#F59E0B",
        failed: "#DC2626",
        blue: "#2563EB"
    };

    function readConfig(body) {
        return {
            apiUrl: body.getAttribute("data-api-url") || "",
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

    function formatNumber(value) {
        return value === null || value === undefined ? "—" : Number(value).toFixed(2);
    }

    function formatPercent(value) {
        return value === null ? "—" : Number(value).toFixed(1) + "%";
    }

    function readableGrade(label) {
        return String(label).replace(/_/g, " ");
    }

    function average(values) {
        var valid = values.filter(function (value) {
            return value !== null && isFinite(value);
        });
        if (valid.length === 0) {
            return null;
        }
        var sum = valid.reduce(function (total, value) {
            return total + value;
        }, 0);
        return sum / valid.length;
    }

    function weightedAverage(rows) {
        var weightedSum = 0;
        var creditSum = 0;
        rows.forEach(function (row) {
            if (row.total !== null && row.credits !== null) {
                weightedSum += row.total * row.credits;
                creditSum += row.credits;
            }
        });
        return creditSum === 0 ? null : weightedSum / creditSum;
    }

    function passRate(rows) {
        var completed = rows.filter(function (row) {
            return row.total !== null;
        });
        if (completed.length === 0) {
            return null;
        }
        var passed = completed.filter(function (row) {
            return row.passed === true;
        }).length;
        return (passed / completed.length) * 100;
    }

    function normaliseStudents(list) {
        return (list || []).map(function (student) {
            return {
                studentId: student.studentId,
                regNumber: student.regNumber || "",
                fullName: student.fullName || "",
                programme: student.programme || ""
            };
        });
    }

    function normaliseModules(list) {
        return (list || []).map(function (module) {
            return {
                id: String(module.id || module.moduleId),
                code: module.code || module.moduleCode || "",
                name: module.name || module.moduleName || "",
                credits: readNumber(module.credits)
            };
        });
    }

    function normaliseResults(list, students, modules) {
        var studentById = {};
        var moduleById = {};

        students.forEach(function (student) {
            studentById[student.studentId] = student;
        });
        modules.forEach(function (module) {
            moduleById[module.id] = module;
        });

        return (list || []).map(function (row) {
            var student = studentById[row.studentId] || {};
            var module = moduleById[row.moduleId] || {};
            return {
                studentId: row.studentId,
                regNumber: row.regNumber || student.regNumber || "",
                studentName: row.studentName || student.fullName || "",
                programme: row.programme || student.programme || "",
                moduleId: String(row.moduleId),
                moduleCode: row.moduleCode || module.code || "",
                moduleName: row.moduleName || module.name || "",
                credits: readNumber(row.credits === undefined ? module.credits : row.credits),
                caMark: readNumber(row.caMark),
                examMark: readNumber(row.examMark),
                total: readNumber(row.total),
                grade: row.grade || "",
                passed: row.passed === true || row.passed === "true"
            };
        });
    }

    function buildPreviewData(config) {
        var marksModel = new window.ExamHubMarks.MarksModel(config);
        var students = marksModel.getStudents();
        var modules = marksModel.getModules();
        var results = [];
        var studentById = {};

        students.forEach(function (student) {
            studentById[student.studentId] = student;
        });

        modules.forEach(function (module) {
            marksModel.loadModule(module.id);
            marksModel.getRows().forEach(function (row) {
                var student = studentById[row.studentId] || {};
                var evaluation = marksModel.evaluateRow(row);
                results.push({
                    studentId: row.studentId,
                    regNumber: row.regNumber,
                    studentName: student.fullName || row.studentName,
                    programme: student.programme || "",
                    moduleId: module.id,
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

        return { students: students, modules: modules, results: results };
    }

    function normaliseData(data) {
        if (Array.isArray(data)) {
            return normaliseData({ results: data });
        }
        var students = normaliseStudents(data && data.students);
        var modules = normaliseModules(data && data.modules);
        var results = normaliseResults(data && data.results, students, modules);
        return { students: students, modules: modules, results: results };
    }

    function fetchData(config) {
        if (!config.apiUrl) {
            return Promise.resolve(buildPreviewData(config));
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
            return normaliseData(data);
        });
    }

    function RegistrarPage(documentRef) {
        this.doc = documentRef || document;
        this.config = null;
        this.page = null;
        this.data = { students: [], modules: [], results: [] };
        this.filteredResults = [];
        this.charts = {};
        this.dom = {
            feedback: this.doc.getElementById("registrarFeedback"),
            refreshButton: this.doc.getElementById("refreshButton")
        };
    }

    RegistrarPage.prototype.init = function () {
        var self = this;

        try {
            this.config = readConfig(this.doc.body);
            new window.ExamHubMarks.MarksModel(this.config);
        } catch (error) {
            this.showFeedback("error", error.message);
            return;
        }

        this.page = this.doc.body.getAttribute("data-page");

        if (this.dom.refreshButton) {
            this.dom.refreshButton.addEventListener("click", function () {
                self.load();
            });
        }

        this.load();
    };

    RegistrarPage.prototype.load = function () {
        var self = this;
        this.showFeedback("info", "Loading academic records...");

        fetchData(this.config).then(function (data) {
            self.data = data;

            if (self.page === "registrar-dashboard") {
                self.renderDashboard();
            } else if (self.page === "registrar-students") {
                self.renderStudents();
            } else if (self.page === "registrar-results") {
                self.renderResults();
            } else if (self.page === "registrar-statistics") {
                self.renderStatistics();
            }

            if (self.config.apiUrl) {
                self.showFeedback("success", "Academic records loaded from the server.");
            } else {
                self.showFeedback("info", "UI preview: records are derived from the marks draft. The final servlet will supply JSON from MySQL.");
            }
        }).catch(function (error) {
            self.showFeedback("error", "Could not load academic records: " + error.message);
        });
    };

    RegistrarPage.prototype.createBadge = function (text, className) {
        var badge = this.doc.createElement("span");
        badge.className = "badge " + className;
        badge.textContent = text || "—";
        return badge;
    };

    RegistrarPage.prototype.createCell = function (text, className) {
        var cell = this.doc.createElement("td");
        if (className) {
            cell.className = className;
        }
        cell.textContent = text === null || text === undefined ? "—" : String(text);
        return cell;
    };

    RegistrarPage.prototype.toggleChart = function (canvas, empty, hasData) {
        canvas.hidden = !hasData;
        empty.hidden = hasData;
        if (!hasData && this.charts[canvas.id]) {
            this.charts[canvas.id].destroy();
            delete this.charts[canvas.id];
        }
    };

    RegistrarPage.prototype.renderChart = function (canvas, configuration) {
        if (this.charts[canvas.id]) {
            this.charts[canvas.id].destroy();
        }
        this.charts[canvas.id] = new window.Chart(canvas.getContext("2d"), configuration);
    };

    RegistrarPage.prototype.gradeCounts = function (rows) {
        var labels = [
            this.config.firstClassLabel,
            this.config.middleClassLabel,
            this.config.lowerClassLabel,
            this.config.failedLabel
        ];
        return labels.map(function (label) {
            return rows.filter(function (row) {
                return row.grade === label;
            }).length;
        });
    };

    /* ---------- Dashboard ---------- */

    RegistrarPage.prototype.renderDashboard = function () {
        this.doc.getElementById("totalStudents").textContent = String(this.data.students.length);
        this.doc.getElementById("totalModules").textContent = String(this.data.modules.length);
        this.doc.getElementById("totalResults").textContent = String(this.data.results.length);
        this.doc.getElementById("overallPassRate").textContent = formatPercent(passRate(this.data.results));

        this.renderDashboardTable();
        this.renderModuleOverview();
        this.renderDashboardChart();
    };

    RegistrarPage.prototype.renderDashboardTable = function () {
        var tbody = this.doc.getElementById("dashboardTableBody");
        tbody.innerHTML = "";

        this.data.results.slice(0, 6).forEach(function (row) {
            var tr = this.doc.createElement("tr");
            tr.appendChild(this.createCell(row.regNumber, "code-cell"));
            tr.appendChild(this.createCell(row.studentName));
            tr.appendChild(this.createCell(row.moduleCode));
            tr.appendChild(this.createCell(formatNumber(row.total)));

            var gradeCell = this.doc.createElement("td");
            gradeCell.appendChild(this.createBadge(row.grade, BADGE_CLASS[row.grade] || "badge-info"));
            tr.appendChild(gradeCell);

            var statusCell = this.doc.createElement("td");
            statusCell.appendChild(this.createBadge(
                row.passed ? "PASS" : "FAIL",
                row.passed ? "badge-success" : "badge-danger"
            ));
            tr.appendChild(statusCell);
            tbody.appendChild(tr);
        }, this);
    };

    RegistrarPage.prototype.renderModuleOverview = function () {
        var tbody = this.doc.getElementById("dashboardModuleBody");
        tbody.innerHTML = "";
        var self = this;

        this.data.modules.forEach(function (module) {
            var moduleRows = self.data.results.filter(function (row) {
                return String(row.moduleId) === String(module.id);
            });
            var tr = self.doc.createElement("tr");
            tr.appendChild(self.createCell(module.code, "code-cell"));
            tr.appendChild(self.createCell(module.name));
            tr.appendChild(self.createCell(module.credits === null ? "—" : String(module.credits)));
            tr.appendChild(self.createCell(String(moduleRows.length)));

            var totals = moduleRows.map(function (row) {
                return row.total;
            });
            tr.appendChild(self.createCell(formatNumber(average(totals))));
            tr.appendChild(self.createCell(formatPercent(passRate(moduleRows))));
            tbody.appendChild(tr);
        });
    };

    RegistrarPage.prototype.renderDashboardChart = function () {
        var canvas = this.doc.getElementById("dashboardGradeChart");
        var empty = this.doc.getElementById("dashboardGradeEmpty");
        var hasData = this.data.results.length > 0;

        this.toggleChart(canvas, empty, hasData);
        if (!hasData || !window.Chart) {
            return;
        }

        var labels = [
            this.config.firstClassLabel,
            this.config.middleClassLabel,
            this.config.lowerClassLabel,
            this.config.failedLabel
        ];
        var counts = this.gradeCounts(this.data.results);
        var colours = [CHART_COLOURS.first, CHART_COLOURS.middle, CHART_COLOURS.lower, CHART_COLOURS.failed];

        this.renderChart(canvas, {
            type: "bar",
            data: {
                labels: labels.map(readableGrade),
                datasets: [{ label: "Students", data: counts, backgroundColor: colours, borderRadius: 6 }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    };

    /* ---------- Student management ---------- */

    RegistrarPage.prototype.renderStudents = function () {
        this.populateProgrammeFilter();
        this.bindStudentFilters();
        this.applyStudentFilters();
    };

    RegistrarPage.prototype.populateProgrammeFilter = function () {
        var select = this.doc.getElementById("programmeFilter");
        select.innerHTML = "";

        var all = this.doc.createElement("option");
        all.value = "";
        all.textContent = "All programmes";
        select.appendChild(all);

        var programmes = [];
        this.data.students.forEach(function (student) {
            if (student.programme && programmes.indexOf(student.programme) === -1) {
                programmes.push(student.programme);
            }
        });
        programmes.forEach(function (programme) {
            var option = this.doc.createElement("option");
            option.value = programme;
            option.textContent = programme;
            select.appendChild(option);
        }, this);
    };

    RegistrarPage.prototype.bindStudentFilters = function () {
        var self = this;
        this.doc.getElementById("studentSearch").addEventListener("input", function () {
            self.applyStudentFilters();
        });
        this.doc.getElementById("programmeFilter").addEventListener("change", function () {
            self.applyStudentFilters();
        });
        this.doc.getElementById("studentTableBody").addEventListener("click", function (event) {
            var button = event.target.closest ? event.target.closest("button[data-student-id]") : null;
            if (button) {
                self.showStudentProfile(Number(button.getAttribute("data-student-id")));
            }
        });
    };

    RegistrarPage.prototype.applyStudentFilters = function () {
        var query = this.doc.getElementById("studentSearch").value.trim().toLowerCase();
        var programme = this.doc.getElementById("programmeFilter").value;
        var self = this;

        var filtered = this.data.students.filter(function (student) {
            var searchable = (student.regNumber + " " + student.fullName).toLowerCase();
            if (query && searchable.indexOf(query) === -1) {
                return false;
            }
            if (programme && student.programme !== programme) {
                return false;
            }
            return true;
        });

        this.renderStudentRows(filtered);
        if (filtered.length > 0) {
            this.showStudentProfile(filtered[0].studentId);
        } else {
            this.doc.getElementById("studentDetailTitle").textContent = "Student profile";
            this.doc.getElementById("studentDetail").innerHTML =
                '<p class="empty-state">No student matches the current filters.</p>';
        }
        this.doc.getElementById("studentCountLabel").textContent = String(filtered.length);
    };

    RegistrarPage.prototype.renderStudentRows = function (students) {
        var tbody = this.doc.getElementById("studentTableBody");
        tbody.innerHTML = "";
        var self = this;

        if (students.length === 0) {
            var emptyRow = this.doc.createElement("tr");
            var emptyCell = this.doc.createElement("td");
            emptyCell.colSpan = 6;
            emptyCell.className = "empty-state";
            emptyCell.textContent = "No student matches the current filters.";
            emptyRow.appendChild(emptyCell);
            tbody.appendChild(emptyRow);
            return;
        }

        students.forEach(function (student) {
            var studentResults = self.data.results.filter(function (row) {
                return Number(row.studentId) === Number(student.studentId);
            });
            var tr = self.doc.createElement("tr");
            tr.appendChild(self.createCell(student.regNumber, "code-cell"));
            tr.appendChild(self.createCell(student.fullName));
            tr.appendChild(self.createCell(student.programme));
            tr.appendChild(self.createCell(String(studentResults.length)));
            tr.appendChild(self.createCell(formatNumber(weightedAverage(studentResults))));

            var actionCell = self.doc.createElement("td");
            var button = self.doc.createElement("button");
            button.type = "button";
            button.className = "btn btn-secondary btn-small";
            button.setAttribute("data-student-id", student.studentId);
            button.textContent = "View profile";
            actionCell.appendChild(button);
            tr.appendChild(actionCell);
            tbody.appendChild(tr);
        });
    };

    RegistrarPage.prototype.showStudentProfile = function (studentId) {
        var student = null;
        this.data.students.forEach(function (item) {
            if (Number(item.studentId) === Number(studentId)) {
                student = item;
            }
        });
        if (!student) {
            return;
        }

        var results = this.data.results.filter(function (row) {
            return Number(row.studentId) === Number(studentId);
        });

        this.doc.getElementById("studentDetailTitle").textContent =
            student.fullName + " - " + student.regNumber;
        this.renderDetailPanel("studentDetail", results);
    };

    RegistrarPage.prototype.renderDetailPanel = function (panelId, rows) {
        var panel = this.doc.getElementById(panelId);
        panel.innerHTML = "";
        var self = this;

        if (rows.length === 0) {
            panel.innerHTML = '<p class="empty-state">No results are available.</p>';
            return;
        }

        var table = this.doc.createElement("table");
        table.className = "data-table detail-table";
        var thead = this.doc.createElement("thead");
        var headerRow = this.doc.createElement("tr");
        ["Module", "Name", "CA", "Exam", "Total", "Grade", "Status"].forEach(function (label) {
            var th = self.doc.createElement("th");
            th.scope = "col";
            th.textContent = label;
            headerRow.appendChild(th);
        });
        thead.appendChild(headerRow);
        table.appendChild(thead);

        var tbody = this.doc.createElement("tbody");
        rows.forEach(function (row) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(self.createCell(row.moduleCode, "code-cell"));
            tr.appendChild(self.createCell(row.moduleName));
            tr.appendChild(self.createCell(formatNumber(row.caMark)));
            tr.appendChild(self.createCell(formatNumber(row.examMark)));
            tr.appendChild(self.createCell(formatNumber(row.total)));

            var gradeCell = self.doc.createElement("td");
            gradeCell.appendChild(self.createBadge(row.grade, BADGE_CLASS[row.grade] || "badge-info"));
            tr.appendChild(gradeCell);

            var statusCell = self.doc.createElement("td");
            statusCell.appendChild(self.createBadge(
                row.passed ? "PASS" : "FAIL",
                row.passed ? "badge-success" : "badge-danger"
            ));
            tr.appendChild(statusCell);
            tbody.appendChild(tr);
        });
        table.appendChild(tbody);
        panel.appendChild(table);
    };

    /* ---------- Results management ---------- */

    RegistrarPage.prototype.renderResults = function () {
        this.populateResultFilters();
        this.bindResultFilters();
        this.applyResultFilters();
    };

    RegistrarPage.prototype.populateResultFilters = function () {
        var self = this;

        var moduleSelect = this.doc.getElementById("resultModuleFilter");
        moduleSelect.innerHTML = "";
        var allModules = this.doc.createElement("option");
        allModules.value = "";
        allModules.textContent = "All modules";
        moduleSelect.appendChild(allModules);
        this.data.modules.forEach(function (module) {
            var option = self.doc.createElement("option");
            option.value = module.id;
            option.textContent = module.code + " - " + module.name;
            moduleSelect.appendChild(option);
        });

        var studentSelect = this.doc.getElementById("resultStudentFilter");
        studentSelect.innerHTML = "";
        var allStudents = this.doc.createElement("option");
        allStudents.value = "";
        allStudents.textContent = "All students";
        studentSelect.appendChild(allStudents);
        this.data.students.forEach(function (student) {
            var option = self.doc.createElement("option");
            option.value = student.studentId;
            option.textContent = student.regNumber + " - " + student.fullName;
            studentSelect.appendChild(option);
        });

        var programmeSelect = this.doc.getElementById("resultProgrammeFilter");
        programmeSelect.innerHTML = "";
        var allProgrammes = this.doc.createElement("option");
        allProgrammes.value = "";
        allProgrammes.textContent = "All programmes";
        programmeSelect.appendChild(allProgrammes);
        var programmes = [];
        this.data.students.forEach(function (student) {
            if (student.programme && programmes.indexOf(student.programme) === -1) {
                programmes.push(student.programme);
            }
        });
        programmes.forEach(function (programme) {
            var option = self.doc.createElement("option");
            option.value = programme;
            option.textContent = programme;
            programmeSelect.appendChild(option);
        });

        var gradeSelect = this.doc.getElementById("resultGradeFilter");
        gradeSelect.innerHTML = "";
        var allGrades = this.doc.createElement("option");
        allGrades.value = "";
        allGrades.textContent = "All grades";
        gradeSelect.appendChild(allGrades);
        [
            this.config.firstClassLabel,
            this.config.middleClassLabel,
            this.config.lowerClassLabel,
            this.config.failedLabel
        ].forEach(function (label) {
            var option = self.doc.createElement("option");
            option.value = label;
            option.textContent = readableGrade(label);
            gradeSelect.appendChild(option);
        }, this);
    };

    RegistrarPage.prototype.bindResultFilters = function () {
        var self = this;
        ["resultModuleFilter", "resultStudentFilter", "resultProgrammeFilter", "resultGradeFilter"].forEach(function (id) {
            self.doc.getElementById(id).addEventListener("change", function () {
                self.applyResultFilters();
            });
        });
        this.doc.getElementById("resultsTableBody").addEventListener("click", function (event) {
            var button = event.target.closest ? event.target.closest("button[data-result-index]") : null;
            if (!button) {
                return;
            }
            var index = Number(button.getAttribute("data-result-index"));
            var row = self.filteredResults[index];
            if (row) {
                self.doc.getElementById("resultDetailTitle").textContent =
                    row.studentName + " - " + row.moduleCode;
                self.renderDetailPanel("resultDetail", [row]);
            }
        });
    };

    RegistrarPage.prototype.applyResultFilters = function () {
        var moduleId = this.doc.getElementById("resultModuleFilter").value;
        var studentId = this.doc.getElementById("resultStudentFilter").value;
        var programme = this.doc.getElementById("resultProgrammeFilter").value;
        var grade = this.doc.getElementById("resultGradeFilter").value;
        var self = this;

        this.filteredResults = this.data.results.filter(function (row) {
            if (moduleId && String(row.moduleId) !== String(moduleId)) {
                return false;
            }
            if (studentId && Number(row.studentId) !== Number(studentId)) {
                return false;
            }
            if (programme && row.programme !== programme) {
                return false;
            }
            if (grade && row.grade !== grade) {
                return false;
            }
            return true;
        });

        this.renderResultRows();
        this.doc.getElementById("resultCount").textContent = String(this.filteredResults.length);
        this.doc.getElementById("resultDetailTitle").textContent = "Result details";
        this.doc.getElementById("resultDetail").innerHTML =
            '<p class="empty-state">Select a row to view result details.</p>';
    };

    RegistrarPage.prototype.renderResultRows = function () {
        var tbody = this.doc.getElementById("resultsTableBody");
        tbody.innerHTML = "";
        var self = this;

        if (this.filteredResults.length === 0) {
            var emptyRow = this.doc.createElement("tr");
            var emptyCell = this.doc.createElement("td");
            emptyCell.colSpan = 10;
            emptyCell.className = "empty-state";
            emptyCell.textContent = "No results match the current filters.";
            emptyRow.appendChild(emptyCell);
            tbody.appendChild(emptyRow);
            return;
        }

        this.filteredResults.forEach(function (row, index) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(self.createCell(row.regNumber, "code-cell"));
            tr.appendChild(self.createCell(row.studentName));
            tr.appendChild(self.createCell(row.programme));
            tr.appendChild(self.createCell(row.moduleCode));
            tr.appendChild(self.createCell(formatNumber(row.caMark)));
            tr.appendChild(self.createCell(formatNumber(row.examMark)));
            tr.appendChild(self.createCell(formatNumber(row.total)));

            var gradeCell = self.doc.createElement("td");
            gradeCell.appendChild(self.createBadge(row.grade, BADGE_CLASS[row.grade] || "badge-info"));
            tr.appendChild(gradeCell);

            var statusCell = self.doc.createElement("td");
            statusCell.appendChild(self.createBadge(
                row.passed ? "PASS" : "FAIL",
                row.passed ? "badge-success" : "badge-danger"
            ));
            tr.appendChild(statusCell);

            var actionCell = self.doc.createElement("td");
            var button = self.doc.createElement("button");
            button.type = "button";
            button.className = "btn btn-secondary btn-small";
            button.setAttribute("data-result-index", index);
            button.textContent = "Details";
            actionCell.appendChild(button);
            tr.appendChild(actionCell);
            tbody.appendChild(tr);
        });
    };

    /* ---------- Statistics ---------- */

    RegistrarPage.prototype.renderStatistics = function () {
        this.doc.getElementById("statisticStudents").textContent = String(this.data.students.length);
        this.doc.getElementById("statisticModules").textContent = String(this.data.modules.length);
        this.doc.getElementById("statisticPassRate").textContent = formatPercent(passRate(this.data.results));
        this.doc.getElementById("statisticAverage").textContent = formatNumber(average(this.data.results.map(function (row) {
            return row.total;
        })));

        this.renderStatisticCharts();
    };

    RegistrarPage.prototype.renderStatisticCharts = function () {
        if (!window.Chart) {
            ["registrarGradeEmpty", "registrarModuleEmpty", "registrarPassEmpty"].forEach(function (id) {
                this.doc.getElementById(id).hidden = false;
                this.doc.getElementById(id).textContent = "Chart.js did not load.";
            }, this);
            return;
        }
        this.renderStatisticGradeChart();
        this.renderStatisticModuleChart();
        this.renderStatisticPassChart();
    };

    RegistrarPage.prototype.renderStatisticGradeChart = function () {
        var canvas = this.doc.getElementById("registrarGradeChart");
        var empty = this.doc.getElementById("registrarGradeEmpty");
        var hasData = this.data.results.length > 0;
        this.toggleChart(canvas, empty, hasData);
        if (!hasData) {
            return;
        }

        var labels = [
            this.config.firstClassLabel,
            this.config.middleClassLabel,
            this.config.lowerClassLabel,
            this.config.failedLabel
        ];
        var colours = [CHART_COLOURS.first, CHART_COLOURS.middle, CHART_COLOURS.lower, CHART_COLOURS.failed];
        this.renderChart(canvas, {
            type: "bar",
            data: {
                labels: labels.map(readableGrade),
                datasets: [{
                    label: "Students",
                    data: this.gradeCounts(this.data.results),
                    backgroundColor: colours,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    };

    RegistrarPage.prototype.renderStatisticModuleChart = function () {
        var self = this;
        var canvas = this.doc.getElementById("registrarModuleChart");
        var empty = this.doc.getElementById("registrarModuleEmpty");
        var averages = this.data.modules.map(function (module) {
            var totals = self.data.results.filter(function (row) {
                return String(row.moduleId) === String(module.id);
            }).map(function (row) {
                return row.total;
            });
            return average(totals);
        });
        var hasData = averages.some(function (value) {
            return value !== null;
        });
        this.toggleChart(canvas, empty, hasData);
        if (!hasData) {
            return;
        }

        this.renderChart(canvas, {
            type: "line",
            data: {
                labels: this.data.modules.map(function (module) {
                    return module.code;
                }),
                datasets: [{
                    label: "Average total",
                    data: averages,
                    borderColor: CHART_COLOURS.blue,
                    backgroundColor: CHART_COLOURS.blue,
                    tension: 0.25
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: true } },
                scales: { y: { beginAtZero: true, min: 0, max: 100 } }
            }
        });
    };

    RegistrarPage.prototype.renderStatisticPassChart = function () {
        var canvas = this.doc.getElementById("registrarPassChart");
        var empty = this.doc.getElementById("registrarPassEmpty");
        var passed = this.data.results.filter(function (row) {
            return row.passed === true;
        }).length;
        var failed = this.data.results.filter(function (row) {
            return row.passed === false;
        }).length;
        var hasData = passed + failed > 0;
        this.toggleChart(canvas, empty, hasData);
        if (!hasData) {
            return;
        }

        this.renderChart(canvas, {
            type: "pie",
            data: {
                labels: ["Pass", "Fail"],
                datasets: [{
                    data: [passed, failed],
                    backgroundColor: [CHART_COLOURS.first, CHART_COLOURS.failed]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: "bottom" } }
            }
        });
    };

    RegistrarPage.prototype.showFeedback = function (type, message) {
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

    namespace.RegistrarPage = RegistrarPage;
    namespace.readRegistrarConfig = readConfig;
    namespace.buildRegistrarPreviewData = buildPreviewData;

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "registrar-dashboard" &&
            body.getAttribute("data-page") !== "registrar-students" &&
            body.getAttribute("data-page") !== "registrar-results" &&
            body.getAttribute("data-page") !== "registrar-statistics") {
            return;
        }
        var page = new namespace.RegistrarPage(document);
        page.init();
    });
}(window.ExamHubRegistrar));
