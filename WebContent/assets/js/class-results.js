/*
 * ExamHub lecturer class results page.
 *
 * UI stage:
 * - If data-api-url is configured, rows are loaded with Fetch GET from a servlet.
 * - Otherwise, the page uses the marks model draft as a preview source.
 * The final application must use the servlet source, never a static JavaScript array.
 */
window.ExamHubClassResults = window.ExamHubClassResults || {};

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
        navy: "#101B3F",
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

    function normaliseRows(data) {
        var rows = Array.isArray(data) ? data : (data && Array.isArray(data.rows) ? data.rows : []);
        return rows.map(function (row) {
            return {
                moduleId: String(row.moduleId),
                moduleCode: row.moduleCode || "",
                moduleName: row.moduleName || "",
                credits: readNumber(row.credits),
                studentId: row.studentId,
                regNumber: row.regNumber || "",
                studentName: row.studentName || "",
                caMark: readNumber(row.caMark),
                examMark: readNumber(row.examMark),
                total: readNumber(row.total),
                grade: row.grade || "",
                passed: row.passed === true || row.passed === "true"
            };
        });
    }

    function normaliseModules(modules) {
        return (Array.isArray(modules) ? modules : []).map(function (module) {
            return {
                id: String(module.id),
                code: module.code || "",
                name: module.name || "",
                credits: readNumber(module.credits)
            };
        });
    }

    function buildPreviewRows(config) {
        var marksModel = new window.ExamHubMarks.MarksModel(config);
        var modules = marksModel.getModules();
        var preview = [];

        modules.forEach(function (module) {
            marksModel.loadModule(module.id);
            marksModel.getRows().forEach(function (row) {
                var evaluation = marksModel.evaluateRow(row);
                preview.push({
                    moduleId: module.id,
                    moduleCode: module.code,
                    moduleName: module.name,
                    credits: module.credits,
                    studentId: row.studentId,
                    regNumber: row.regNumber,
                    studentName: row.studentName,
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

    function fetchPageData(config) {
        if (!config.apiUrl) {
            var marksModel = new window.ExamHubMarks.MarksModel(config);
            return Promise.resolve({
                rows: buildPreviewRows(config),
                modules: marksModel.getModules()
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
            return {
                rows: normaliseRows(data),
                modules: normaliseModules(data && data.modules)
            };
        });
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

    function formatNumber(value) {
        return value === null || value === undefined ? "—" : Number(value).toFixed(2);
    }

    function readableGrade(label) {
        return String(label).replace(/_/g, " ");
    }

    function ClassResultsPage(documentRef) {
        this.doc = documentRef || document;
        this.config = null;
        this.modules = [];
        this.state = {
            moduleId: null,
            allRows: [],
            filteredAllRows: [],
            rows: [],
            charts: {}
        };
        this.dom = {
            feedback: this.doc.getElementById("resultsFeedback"),
            moduleSelect: this.doc.getElementById("moduleSelect"),
            refreshButton: this.doc.getElementById("refreshButton"),
            searchInput: this.doc.getElementById("searchInput"),
            gradeFilter: this.doc.getElementById("gradeFilter"),
            statusFilter: this.doc.getElementById("statusFilter"),
            studentCount: this.doc.getElementById("studentCount"),
            classAverage: this.doc.getElementById("classAverage"),
            highestMark: this.doc.getElementById("highestMark"),
            lowestMark: this.doc.getElementById("lowestMark"),
            tableBody: this.doc.getElementById("resultsTableBody"),
            gradeChart: this.doc.getElementById("gradeChart"),
            gradeEmpty: this.doc.getElementById("gradeEmpty"),
            moduleChart: this.doc.getElementById("moduleChart"),
            moduleEmpty: this.doc.getElementById("moduleEmpty"),
            passChart: this.doc.getElementById("passChart"),
            passEmpty: this.doc.getElementById("passEmpty")
        };
    }

    ClassResultsPage.prototype.init = function () {
        try {
            this.config = readConfig(this.doc.body);
        } catch (error) {
            this.showFeedback("error", error.message);
            return;
        }

        this.populateGradeFilter();
        this.bindEvents();
        this.load(null);
    };

    ClassResultsPage.prototype.populateModules = function (selectedId) {
        var doc = this.doc;
        var select = this.dom.moduleSelect;
        select.innerHTML = "";

        this.modules.forEach(function (module) {
            var option = doc.createElement("option");
            option.value = module.id;
            option.textContent = module.code + " - " + module.name;
            if (String(module.id) === String(selectedId)) {
                option.selected = true;
            }
            select.appendChild(option);
        });
    };

    ClassResultsPage.prototype.populateGradeFilter = function () {
        var labels = [
            this.config.firstClassLabel,
            this.config.middleClassLabel,
            this.config.lowerClassLabel,
            this.config.failedLabel
        ];
        var select = this.dom.gradeFilter;

        labels.forEach(function (label) {
            var option = this.doc.createElement("option");
            option.value = label;
            option.textContent = readableGrade(label);
            select.appendChild(option);
        }, this);
    };

    ClassResultsPage.prototype.bindEvents = function () {
        var self = this;

        this.dom.moduleSelect.addEventListener("change", function () {
            self.state.moduleId = this.value;
            self.applyFilters();
            self.showFeedback("info", "Module view updated.");
        });

        this.dom.refreshButton.addEventListener("click", function () {
            self.load(self.state.moduleId);
        });

        this.dom.searchInput.addEventListener("input", function () {
            self.applyFilters();
        });

        this.dom.gradeFilter.addEventListener("change", function () {
            self.applyFilters();
        });

        this.dom.statusFilter.addEventListener("change", function () {
            self.applyFilters();
        });
    };

    ClassResultsPage.prototype.load = function (moduleId) {
        var self = this;
        this.state.moduleId = moduleId === null || moduleId === undefined ? "" : String(moduleId);
        this.showFeedback("info", "Loading class results...");

        fetchPageData(this.config).then(function (data) {
            self.modules = data.modules;
            if (!self.modules.some(function (module) {
                return String(module.id) === self.state.moduleId;
            })) {
                self.state.moduleId = self.modules.length ? String(self.modules[0].id) : "";
            }
            self.populateModules(self.state.moduleId);
            self.state.allRows = data.rows;
            self.applyFilters();
            if (self.config.apiUrl) {
                self.showFeedback("success", "Class results loaded from the server.");
            } else {
                self.showFeedback(
                    "info",
                    "UI preview: results come from the marks draft. The configured servlet supplies JSON from MySQL."
                );
            }
        }).catch(function (error) {
            self.showFeedback("error", "Could not load class results: " + error.message);
        });
    };

    ClassResultsPage.prototype.applyFilters = function () {
        var query = this.dom.searchInput.value.trim().toLowerCase();
        var grade = this.dom.gradeFilter.value;
        var status = this.dom.statusFilter.value;
        var moduleId = this.state.moduleId;
        var self = this;

        function matchesCommon(row) {
            var searchable = (row.regNumber + " " + row.studentName).toLowerCase();
            if (query && searchable.indexOf(query) === -1) {
                return false;
            }
            if (grade && row.grade !== grade) {
                return false;
            }
            if (status === "PASS" && row.passed !== true) {
                return false;
            }
            if (status === "FAIL" && row.passed !== false) {
                return false;
            }
            return true;
        }

        this.state.filteredAllRows = this.state.allRows.filter(function (row) {
            return matchesCommon(row);
        });

        this.state.rows = this.state.filteredAllRows.filter(function (row) {
            return String(row.moduleId) === String(moduleId);
        });

        this.renderSummary();
        this.renderTable();
        this.renderCharts();
    };

    ClassResultsPage.prototype.renderSummary = function () {
        var totals = this.state.rows.map(function (row) {
            return row.total;
        });
        var validTotals = totals.filter(function (value) {
            return value !== null && isFinite(value);
        });
        var highest = validTotals.length ? Math.max.apply(null, validTotals) : null;
        var lowest = validTotals.length ? Math.min.apply(null, validTotals) : null;

        this.dom.studentCount.textContent = String(this.state.rows.length);
        this.dom.classAverage.textContent = formatNumber(average(validTotals));
        this.dom.highestMark.textContent = formatNumber(highest);
        this.dom.lowestMark.textContent = formatNumber(lowest);
    };

    ClassResultsPage.prototype.createBadge = function (text, className) {
        var badge = this.doc.createElement("span");
        badge.className = "badge " + className;
        badge.textContent = text || "—";
        return badge;
    };

    ClassResultsPage.prototype.renderTable = function () {
        var tbody = this.dom.tableBody;
        tbody.innerHTML = "";

        if (this.state.rows.length === 0) {
            var emptyRow = this.doc.createElement("tr");
            var emptyCell = this.doc.createElement("td");
            emptyCell.colSpan = 9;
            emptyCell.className = "empty-state";
            emptyCell.textContent = "No results match the selected filters.";
            emptyRow.appendChild(emptyCell);
            tbody.appendChild(emptyRow);
            return;
        }

        var self = this;

        this.state.rows.forEach(function (row, index) {
            var tr = self.doc.createElement("tr");

            var cells = [
                String(index + 1),
                row.regNumber,
                row.studentName,
                row.moduleCode,
                formatNumber(row.caMark),
                formatNumber(row.examMark),
                formatNumber(row.total),
                null,
                null
            ];

            cells.forEach(function (value, cellIndex) {
                var td = self.doc.createElement("td");
                if (cellIndex === 0) {
                    td.textContent = value;
                } else if (cellIndex === 1) {
                    td.className = "code-cell";
                    td.textContent = value;
                } else if (cellIndex >= 4 && cellIndex <= 6) {
                    td.textContent = value;
                } else {
                    td.textContent = value;
                }
                tr.appendChild(td);
            });

            tr.children[7].appendChild(self.createBadge(row.grade, BADGE_CLASS[row.grade] || "badge-info"));
            tr.children[8].appendChild(self.createBadge(
                row.passed === null ? "—" : (row.passed ? "PASS" : "FAIL"),
                row.passed ? "badge-success" : "badge-danger"
            ));

            tbody.appendChild(tr);
        });
    };

    ClassResultsPage.prototype.toggleChart = function (canvas, empty, hasData) {
        canvas.hidden = !hasData;
        empty.hidden = hasData;
        if (!hasData && this.state.charts[canvas.id]) {
            this.state.charts[canvas.id].destroy();
            delete this.state.charts[canvas.id];
        }
    };

    ClassResultsPage.prototype.renderChart = function (canvas, configuration) {
        if (this.state.charts[canvas.id]) {
            this.state.charts[canvas.id].destroy();
        }
        this.state.charts[canvas.id] = new window.Chart(canvas.getContext("2d"), configuration);
    };

    ClassResultsPage.prototype.renderCharts = function () {
        if (!window.Chart) {
            [this.dom.gradeEmpty, this.dom.moduleEmpty, this.dom.passEmpty].forEach(function (node) {
                node.hidden = false;
                node.textContent = "Chart.js did not load.";
            });
            return;
        }

        this.renderGradeChart();
        this.renderModuleChart();
        this.renderPassChart();
    };

    ClassResultsPage.prototype.renderGradeChart = function () {
        var labels = [
            this.config.firstClassLabel,
            this.config.middleClassLabel,
            this.config.lowerClassLabel,
            this.config.failedLabel
        ];
        var counts = labels.map(function (label) {
            return this.state.rows.filter(function (row) {
                return row.grade === label;
            }).length;
        }, this);
        var colours = [CHART_COLOURS.first, CHART_COLOURS.middle, CHART_COLOURS.lower, CHART_COLOURS.failed];
        var hasData = this.state.rows.length > 0;

        this.toggleChart(this.dom.gradeChart, this.dom.gradeEmpty, hasData);
        if (!hasData) {
            return;
        }

        this.renderChart(this.dom.gradeChart, {
            type: "bar",
            data: {
                labels: labels.map(readableGrade),
                datasets: [{
                    label: "Students",
                    data: counts,
                    backgroundColor: colours,
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 } }
                }
            }
        });
    };

    ClassResultsPage.prototype.renderModuleChart = function () {
        var self = this;
        var averages = this.modules.map(function (module) {
            var totals = self.state.filteredAllRows.filter(function (row) {
                return String(row.moduleId) === String(module.id);
            }).map(function (row) {
                return row.total;
            });
            return average(totals);
        });
        var hasData = averages.some(function (value) {
            return value !== null;
        });

        this.toggleChart(this.dom.moduleChart, this.dom.moduleEmpty, hasData);
        if (!hasData) {
            return;
        }

        var pointRadius = this.modules.map(function (module) {
            return String(module.id) === String(self.state.moduleId) ? 6 : 3;
        });

        this.renderChart(this.dom.moduleChart, {
            type: "line",
            data: {
                labels: this.modules.map(function (module) {
                    return module.code;
                }),
                datasets: [{
                    label: "Average total",
                    data: averages,
                    borderColor: CHART_COLOURS.blue,
                    backgroundColor: CHART_COLOURS.blue,
                    pointRadius: pointRadius,
                    tension: 0.25,
                    spanGaps: false
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: true } },
                scales: {
                    y: { beginAtZero: true, min: 0, max: 100 }
                }
            }
        });
    };

    ClassResultsPage.prototype.renderPassChart = function () {
        var passed = this.state.rows.filter(function (row) {
            return row.passed === true;
        }).length;
        var failed = this.state.rows.filter(function (row) {
            return row.passed === false;
        }).length;
        var hasData = passed + failed > 0;

        this.toggleChart(this.dom.passChart, this.dom.passEmpty, hasData);
        if (!hasData) {
            return;
        }

        this.renderChart(this.dom.passChart, {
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

    ClassResultsPage.prototype.showFeedback = function (type, message) {
        var node = this.dom.feedback;
        if (!message) {
            node.className = "feedback";
            node.textContent = "";
            return;
        }
        node.className = "feedback visible feedback-" + type;
        node.textContent = message;
    };

    namespace.ClassResultsPage = ClassResultsPage;
    namespace.readClassResultsConfig = readConfig;
    namespace.buildPreviewRows = buildPreviewRows;

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "class-results") {
            return;
        }
        var page = new namespace.ClassResultsPage(document);
        page.init();
    });
}(window.ExamHubClassResults));
