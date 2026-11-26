/*
 * ExamHub additional lecturer portal pages.
 *
 * All data comes from the lecturer results API and the session-only profile
 * API. No marks, grades, students or modules are invented in the browser.
 */
window.ExamHubLecturerPortal = window.ExamHubLecturerPortal || {};

(function (namespace) {
    "use strict";

    var STATUS_BADGE = {
        DRAFT: "badge-info",
        SUBMITTED: "badge-warning",
        APPROVED: "badge-success",
        REJECTED: "badge-danger"
    };

    var STATUS_LABEL = {
        DRAFT: "Draft",
        SUBMITTED: "Submitted",
        APPROVED: "Approved",
        REJECTED: "Rejected"
    };

    var GRADE_BADGE = {
        FIRST_CLASS: "badge-success",
        MIDDLE_CLASS: "badge-info",
        LOWER_CLASS: "badge-warning",
        FAILED: "badge-danger"
    };

    var GRADE_COLOUR = {
        FIRST_CLASS: "#16A34A",
        MIDDLE_CLASS: "#2563EB",
        LOWER_CLASS: "#F59E0B",
        FAILED: "#DC2626"
    };

    function byId(id) {
        return document.getElementById(id);
    }

    function setText(id, value) {
        var element = byId(id);
        if (element) {
            element.textContent = value === null || value === undefined || value === "" ? "—" : String(value);
        }
    }

    function numberOr(value, fallback) {
        var number = Number(value);
        return isFinite(number) ? number : fallback;
    }

    function formatNumber(value) {
        var number = numberOr(value, null);
        return number === null ? "—" : number.toFixed(2);
    }

    function formatPercent(value) {
        var number = numberOr(value, null);
        return number === null ? "—" : number.toFixed(1) + "%";
    }

    function formatTimestamp(value) {
        if (!value) {
            return "—";
        }
        return String(value).replace("T", " ").replace(/\.\d+Z$/, "Z");
    }

    function statusLabel(status) {
        return STATUS_LABEL[status] || status || "—";
    }

    function showFeedback(type, message) {
        var element = byId("portalFeedback");
        if (!element) {
            return;
        }
        element.className = "feedback visible feedback-" + type;
        element.textContent = message;
    }

    function readConfig(body) {
        return {
            page: body.getAttribute("data-page") || "",
            apiUrl: body.getAttribute("data-api-url") || "/ExamHub/api/lecturer/results",
            submitUrl: body.getAttribute("data-submit-url") || "/ExamHub/api/lecturer/submit"
        };
    }

    function fetchJson(url, options) {
        return fetch(url, options).then(function (response) {
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            return response.json();
        });
    }

    function normalise(data) {
        var students = data && Array.isArray(data.students) ? data.students : [];
        var modules = data && Array.isArray(data.modules) ? data.modules : [];
        var rows = data && Array.isArray(data.rows) ? data.rows : [];

        return {
            students: students.map(function (student) {
                return {
                    studentId: Number(student.studentId),
                    regNumber: student.regNumber || "",
                    fullName: student.fullName || "",
                    programme: student.programme || ""
                };
            }),
            modules: modules.map(function (module) {
                return {
                    id: Number(module.id),
                    code: module.code || "",
                    name: module.name || "",
                    credits: numberOr(module.credits, 0)
                };
            }),
            rows: rows.map(function (row) {
                return {
                    resultId: Number(row.resultId),
                    studentId: Number(row.studentId),
                    regNumber: row.regNumber || "",
                    studentName: row.studentName || "",
                    moduleId: Number(row.moduleId),
                    moduleCode: row.moduleCode || "",
                    moduleName: row.moduleName || "",
                    credits: numberOr(row.credits, 0),
                    total: numberOr(row.total, null),
                    grade: row.grade || "",
                    passed: row.passed === true || row.passed === "true",
                    workflowStatus: row.workflowStatus || "DRAFT",
                    submittedAt: row.submittedAt || null,
                    submittedByUsername: row.submittedByUsername || null,
                    reviewedAt: row.reviewedAt || null,
                    reviewedByUsername: row.reviewedByUsername || null,
                    reviewNote: row.reviewNote || null
                };
            }),
            summary: (data && data.summary) || {}
        };
    }

    function createCell(doc, value, className) {
        var cell = doc.createElement("td");
        if (className) {
            cell.className = className;
        }
        cell.textContent = value === null || value === undefined || value === "" ? "—" : String(value);
        return cell;
    }

    function createBadge(doc, label, className) {
        var badge = doc.createElement("span");
        badge.className = "badge " + className;
        badge.textContent = label || "—";
        return badge;
    }

    function countBy(rows, field) {
        var counts = {};
        rows.forEach(function (row) {
            var key = row[field] || "—";
            counts[key] = (counts[key] || 0) + 1;
        });
        return counts;
    }

    function replaceOptions(select, options, allLabel) {
        if (!select) {
            return;
        }
        var previous = select.value;
        select.innerHTML = "";
        var first = document.createElement("option");
        first.value = "";
        first.textContent = allLabel;
        select.appendChild(first);
        options.forEach(function (option) {
            var element = document.createElement("option");
            element.value = option.value;
            element.textContent = option.label;
            select.appendChild(element);
        });
        for (var index = 0; index < select.options.length; index++) {
            if (select.options[index].value === previous) {
                select.value = previous;
                return;
            }
        }
        select.value = "";
    }

    function PortalPage(documentRef) {
        this.doc = documentRef || document;
        this.config = null;
        this.data = null;
        this.charts = {};
        this.busy = false;
    }

    PortalPage.prototype.init = function () {
        this.config = readConfig(this.doc.body);
        var self = this;

        var refresh = byId("refreshButton");
        if (refresh) {
            refresh.addEventListener("click", function () {
                self.load();
            });
        }

        if (this.config.page === "submit" && byId("submitTableBody")) {
            byId("submitTableBody").addEventListener("click", function (event) {
                var target = event.target;
                if (!target || !target.hasAttribute("data-submit-module")) {
                    return;
                }
                self.submitModule(Number(target.getAttribute("data-submit-module")));
            });
        }

        ["studentSearch", "studentProgrammeFilter", "historyStatusFilter", "historyModuleFilter"].forEach(function (id) {
            var element = byId(id);
            if (element) {
                element.addEventListener("input", function () {
                    self.render();
                });
                element.addEventListener("change", function () {
                    self.render();
                });
            }
        });

        this.load();
    };

    PortalPage.prototype.load = function (quiet) {
        var self = this;
        if (!quiet) {
            showFeedback("info", "Loading live lecturer data...");
        }
        fetchJson(this.config.apiUrl, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (data) {
            self.data = normalise(data);
            self.render();
            if (!quiet) {
                showFeedback("success", "Live lecturer data loaded.");
            }
        }).catch(function (error) {
            showFeedback("error", "Could not load lecturer data: " + error.message);
        });
    };

    PortalPage.prototype.render = function () {
        if (!this.data) {
            return;
        }
        var page = this.config.page;
        if (page === "modules") {
            this.renderModules();
        } else if (page === "students") {
            this.renderStudents();
        } else if (page === "submit") {
            this.renderSubmit();
        } else if (page === "history") {
            this.renderHistory();
        } else if (page === "notifications") {
            this.renderNotifications();
        } else if (page === "reports") {
            this.renderReports();
        }
    };

    PortalPage.prototype.renderModules = function () {
        var self = this;
        var body = byId("modulesTableBody");
        var summary = this.data.summary;

        setText("moduleCardCount", summary.modules !== undefined ? summary.modules : this.data.modules.length);
        setText("moduleCardStudents", summary.students !== undefined ? summary.students : this.data.students.length);
        setText("moduleCardResults", summary.results !== undefined ? summary.results : this.data.rows.length);
        setText("moduleCardPending", summary.pending !== undefined ? summary.pending : this.data.rows.filter(function (row) {
            return row.workflowStatus === "DRAFT" || row.workflowStatus === "REJECTED";
        }).length);

        if (!body) {
            return;
        }
        body.innerHTML = "";

        this.data.modules.forEach(function (module) {
            var moduleRows = self.data.rows.filter(function (row) {
                return row.moduleId === module.id;
            });
            var studentIds = {};
            moduleRows.forEach(function (row) {
                studentIds[row.studentId] = true;
            });
            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, module.code, "code-cell"));
            tr.appendChild(createCell(self.doc, module.name));
            tr.appendChild(createCell(self.doc, module.credits));
            tr.appendChild(createCell(self.doc, Object.keys(studentIds).length));
            tr.appendChild(createCell(self.doc, moduleRows.length));
            tr.appendChild(createCell(self.doc, moduleRows.filter(function (row) {
                return row.workflowStatus === "APPROVED";
            }).length));
            var pending = moduleRows.filter(function (row) {
                return row.workflowStatus === "DRAFT" || row.workflowStatus === "REJECTED" || row.workflowStatus === "SUBMITTED";
            }).length;
            tr.appendChild(createCell(self.doc, pending));
            body.appendChild(tr);
        });

        if (this.data.modules.length === 0) {
            var empty = this.doc.createElement("tr");
            var cell = createCell(this.doc, "No modules are assigned to this lecturer.", "empty-state");
            cell.colSpan = 7;
            empty.appendChild(cell);
            body.appendChild(empty);
        }
    };

    PortalPage.prototype.renderStudents = function () {
        var self = this;
        var body = byId("studentsTableBody");
        var search = byId("studentSearch") ? byId("studentSearch").value.trim().toLowerCase() : "";
        var programme = byId("studentProgrammeFilter") ? byId("studentProgrammeFilter").value : "";

        replaceOptions(byId("studentProgrammeFilter"), this.data.students.map(function (student) {
            return { value: student.programme, label: student.programme };
        }).filter(function (option, index, options) {
            return option.value && options.findIndex(function (item) {
                return item.value === option.value;
            }) === index;
        }), "All programmes");
        if (byId("studentProgrammeFilter")) {
            byId("studentProgrammeFilter").value = programme;
        }

        var students = this.data.students.filter(function (student) {
            if (programme && student.programme !== programme) {
                return false;
            }
            if (!search) {
                return true;
            }
            return (student.regNumber + " " + student.fullName).toLowerCase().indexOf(search) >= 0;
        });

        setText("studentCardCount", students.length);
        setText("studentCardResults", students.reduce(function (total, student) {
            return total + self.data.rows.filter(function (row) {
                return row.studentId === student.studentId;
            }).length;
        }, 0));
        setText("studentCardModules", this.data.modules.length);

        if (!body) {
            return;
        }
        body.innerHTML = "";
        students.forEach(function (student) {
            var rows = self.data.rows.filter(function (row) {
                return row.studentId === student.studentId;
            });
            var moduleIds = {};
            rows.forEach(function (row) {
                moduleIds[row.moduleId] = true;
            });
            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, student.regNumber, "code-cell"));
            tr.appendChild(createCell(self.doc, student.fullName));
            tr.appendChild(createCell(self.doc, student.programme));
            tr.appendChild(createCell(self.doc, Object.keys(moduleIds).length));
            tr.appendChild(createCell(self.doc, rows.length));
            tr.appendChild(createCell(self.doc, rows.filter(function (row) {
                return row.workflowStatus === "APPROVED";
            }).length));
            tr.appendChild(createCell(self.doc, rows.filter(function (row) {
                return row.workflowStatus === "DRAFT" || row.workflowStatus === "REJECTED" || row.workflowStatus === "SUBMITTED";
            }).length));
            body.appendChild(tr);
        });

        if (students.length === 0) {
            var empty = self.doc.createElement("tr");
            var cell = createCell(self.doc, "No students match the current filters.", "empty-state");
            cell.colSpan = 7;
            empty.appendChild(cell);
            body.appendChild(empty);
        }
    };

    PortalPage.prototype.renderSubmit = function () {
        var self = this;
        var body = byId("submitTableBody");
        var modulesWithWork = 0;
        var rowsToSubmit = 0;

        var moduleStats = this.data.modules.map(function (module) {
            var rows = self.data.rows.filter(function (row) {
                return row.moduleId === module.id;
            });
            var ready = rows.filter(function (row) {
                return row.workflowStatus === "DRAFT" || row.workflowStatus === "REJECTED";
            }).length;
            if (ready > 0) {
                modulesWithWork += 1;
                rowsToSubmit += ready;
            }
            return {
                module: module,
                rows: rows,
                ready: ready,
                approved: rows.filter(function (row) {
                    return row.workflowStatus === "APPROVED";
                }).length,
                submitted: rows.filter(function (row) {
                    return row.workflowStatus === "SUBMITTED";
                }).length
            };
        });

        setText("submitCardModules", modulesWithWork);
        setText("submitCardRows", rowsToSubmit);
        setText("submitCardWaiting", this.data.rows.filter(function (row) {
            return row.workflowStatus === "SUBMITTED";
        }).length);
        setText("submitCardApproved", this.data.rows.filter(function (row) {
            return row.workflowStatus === "APPROVED";
        }).length);

        if (!body) {
            return;
        }
        body.innerHTML = "";
        moduleStats.forEach(function (stat) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, stat.module.code, "code-cell"));
            tr.appendChild(createCell(self.doc, stat.module.name));
            tr.appendChild(createCell(self.doc, stat.module.credits));
            tr.appendChild(createCell(self.doc, stat.ready));
            tr.appendChild(createCell(self.doc, stat.submitted));
            tr.appendChild(createCell(self.doc, stat.approved));
            var actionCell = self.doc.createElement("td");
            var button = self.doc.createElement("button");
            button.type = "button";
            button.className = "btn btn-submit btn-small";
            button.setAttribute("data-submit-module", String(stat.module.id));
            button.textContent = "Submit Module";
            button.disabled = self.busy || stat.ready === 0;
            button.title = stat.ready === 0
                ? "No draft or rejected results for this module."
                : "Submit all saved results for this module.";
            actionCell.appendChild(button);
            tr.appendChild(actionCell);
            body.appendChild(tr);
        });

        if (moduleStats.length === 0) {
            var empty = self.doc.createElement("tr");
            var cell = createCell(self.doc, "No modules are assigned to this lecturer.", "empty-state");
            cell.colSpan = 7;
            empty.appendChild(cell);
            body.appendChild(empty);
        }
    };

    PortalPage.prototype.submitModule = function (moduleId) {
        var self = this;
        if (!isFinite(moduleId) || moduleId <= 0 || this.busy) {
            return;
        }
        this.busy = true;
        this.renderSubmit();
        showFeedback("info", "Submitting module results...");

        fetch(this.config.submitUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ moduleId: moduleId })
        }).then(function (response) {
            return response.json().then(function (data) {
                if (!response.ok) {
                    throw new Error(data.message || ("HTTP " + response.status));
                }
                return data;
            });
        }).then(function (data) {
            showFeedback("success", data.message || "Results submitted for review.");
            return self.load(true);
        }).catch(function (error) {
            showFeedback("error", "Submit failed: " + error.message);
        }).finally(function () {
            self.busy = false;
            self.renderSubmit();
        });
    };

    PortalPage.prototype.renderHistory = function () {
        var self = this;
        var body = byId("historyTableBody");
        var status = byId("historyStatusFilter") ? byId("historyStatusFilter").value : "";
        var moduleId = byId("historyModuleFilter") ? byId("historyModuleFilter").value : "";

        replaceOptions(byId("historyModuleFilter"), this.data.modules.map(function (module) {
            return { value: String(module.id), label: module.code + " - " + module.name };
        }), "All modules");
        if (byId("historyModuleFilter")) {
            byId("historyModuleFilter").value = moduleId;
        }

        var history = this.data.rows.filter(function (row) {
            if (!row.submittedAt) {
                return false;
            }
            if (status && row.workflowStatus !== status) {
                return false;
            }
            if (moduleId && String(row.moduleId) !== String(moduleId)) {
                return false;
            }
            return true;
        });

        setText("historyCardCount", history.length);
        setText("historyCardApproved", history.filter(function (row) {
            return row.workflowStatus === "APPROVED";
        }).length);
        setText("historyCardRejected", history.filter(function (row) {
            return row.workflowStatus === "REJECTED";
        }).length);
        setText("historyCardWaiting", history.filter(function (row) {
            return row.workflowStatus === "SUBMITTED";
        }).length);

        if (!body) {
            return;
        }
        body.innerHTML = "";
        history.forEach(function (row) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, row.regNumber, "code-cell"));
            tr.appendChild(createCell(self.doc, row.studentName));
            tr.appendChild(createCell(self.doc, row.moduleCode));
            tr.appendChild(createCell(self.doc, formatNumber(row.total)));
            var gradeCell = self.doc.createElement("td");
            gradeCell.appendChild(createBadge(self.doc, row.grade, GRADE_BADGE[row.grade] || "badge-info"));
            tr.appendChild(gradeCell);
            var statusCell = self.doc.createElement("td");
            statusCell.appendChild(createBadge(self.doc,
                statusLabel(row.workflowStatus), STATUS_BADGE[row.workflowStatus] || "badge-info"));
            tr.appendChild(statusCell);
            tr.appendChild(createCell(self.doc, formatTimestamp(row.submittedAt)));
            tr.appendChild(createCell(self.doc, row.submittedByUsername));
            tr.appendChild(createCell(self.doc, formatTimestamp(row.reviewedAt)));
            tr.appendChild(createCell(self.doc, row.reviewedByUsername));
            tr.appendChild(createCell(self.doc, row.reviewNote));
            body.appendChild(tr);
        });

        if (history.length === 0) {
            var empty = self.doc.createElement("tr");
            var cell = createCell(self.doc, "No submitted results match the current filters.", "empty-state");
            cell.colSpan = 11;
            empty.appendChild(cell);
            body.appendChild(empty);
        }
    };

    PortalPage.prototype.renderNotifications = function () {
        var self = this;
        var body = byId("notificationsTableBody");
        var events = this.data.rows.filter(function (row) {
            return row.workflowStatus !== "DRAFT" || !!row.submittedAt || !!row.reviewedAt;
        }).map(function (row) {
            return {
                row: row,
                eventAt: row.reviewedAt || row.submittedAt || null
            };
        }).sort(function (left, right) {
            return String(right.eventAt || "").localeCompare(String(left.eventAt || ""));
        });

        setText("notificationCardCount", events.length);
        setText("notificationCardLatest", events.length === 0 ? "—" : formatTimestamp(events[0].eventAt));
        setText("notificationCardWaiting", this.data.rows.filter(function (row) {
            return row.workflowStatus === "SUBMITTED";
        }).length);
        setText("notificationCardMissing", numberOr(this.data.summary.pending, 0));

        if (!body) {
            return;
        }
        body.innerHTML = "";

        events.forEach(function (event) {
            var row = event.row;
            var notice = row.workflowStatus === "REJECTED" ? "Result rejected"
                    : row.workflowStatus === "APPROVED" ? "Result approved"
                    : "Submitted for review";
            if (row.workflowStatus === "REJECTED" && row.reviewNote) {
                notice += " · " + row.reviewNote;
            }

            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, notice));
            tr.appendChild(createCell(self.doc, row.regNumber + " / " + row.studentName));
            tr.appendChild(createCell(self.doc, row.moduleCode + " - " + row.moduleName));
            var statusCell = self.doc.createElement("td");
            statusCell.appendChild(createBadge(self.doc,
                statusLabel(row.workflowStatus), STATUS_BADGE[row.workflowStatus] || "badge-info"));
            tr.appendChild(statusCell);
            tr.appendChild(createCell(self.doc, formatTimestamp(event.eventAt)));
            tr.appendChild(createCell(self.doc, row.reviewedByUsername || row.submittedByUsername));

            var actionCell = self.doc.createElement("td");
            var link = self.doc.createElement("a");
            link.className = "btn btn-secondary btn-small";
            link.href = "submission-history.html";
            link.textContent = "View history";
            actionCell.appendChild(link);
            tr.appendChild(actionCell);
            body.appendChild(tr);
        });

        if (events.length === 0) {
            var empty = self.doc.createElement("tr");
            var cell = createCell(self.doc,
                "No submission or approval events are recorded for your modules yet.", "empty-state");
            cell.colSpan = 7;
            empty.appendChild(cell);
            body.appendChild(empty);
        }
    };

    PortalPage.prototype.renderReports = function () {
        var rows = this.data.rows;
        var moduleCodes = {};
        rows.forEach(function (row) {
            moduleCodes[row.moduleCode] = true;
        });
        var passed = rows.filter(function (row) {
            return row.passed === true;
        }).length;
        var totals = rows.map(function (row) {
            return row.total;
        }).filter(function (value) {
            return value !== null;
        });
        var average = totals.length === 0
            ? null
            : totals.reduce(function (sum, value) {
                return sum + value;
            }, 0) / totals.length;

        setText("reportCardResults", rows.length);
        setText("reportCardPassRate", rows.length === 0 ? "—" : formatPercent(passed * 100 / rows.length));
        setText("reportCardAverage", average === null ? "—" : formatNumber(average));
        setText("reportCardModules", Object.keys(moduleCodes).length);

        var grades = countBy(rows, "grade");
        var gradeLabels = Object.keys(grades).sort();
        this.drawChart("reportGradeChart", "reportGradeEmpty", {
            type: "bar",
            data: {
                labels: gradeLabels,
                datasets: [{
                    label: "Results",
                    data: gradeLabels.map(function (label) {
                        return grades[label];
                    }),
                    backgroundColor: gradeLabels.map(function (label) {
                        return GRADE_COLOUR[label] || "#2563EB";
                    })
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } } }
        }, gradeLabels.length > 0);

        var byModule = {};
        rows.forEach(function (row) {
            if (row.total === null) {
                return;
            }
            if (!byModule[row.moduleCode]) {
                byModule[row.moduleCode] = { sum: 0, count: 0 };
            }
            byModule[row.moduleCode].sum += row.total;
            byModule[row.moduleCode].count += 1;
        });
        var moduleLabels = Object.keys(byModule).sort();
        this.drawChart("reportModuleChart", "reportModuleEmpty", {
            type: "bar",
            data: {
                labels: moduleLabels,
                datasets: [{
                    label: "Average total",
                    data: moduleLabels.map(function (label) {
                        return byModule[label].sum / byModule[label].count;
                    }),
                    backgroundColor: "#2563EB"
                }]
            },
            options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } }
        }, moduleLabels.length > 0);

        var failed = rows.length - passed;
        this.drawChart("reportPassChart", "reportPassEmpty", {
            type: "doughnut",
            data: {
                labels: ["Pass", "Fail"],
                datasets: [{
                    data: [passed, failed],
                    backgroundColor: ["#16A34A", "#DC2626"]
                }]
            },
            options: { responsive: true, maintainAspectRatio: false }
        }, rows.length > 0);
    };

    PortalPage.prototype.drawChart = function (canvasId, emptyId, configuration, hasData) {
        var canvas = byId(canvasId);
        var empty = byId(emptyId);
        if (!canvas) {
            return;
        }
        if (this.charts[canvasId]) {
            this.charts[canvasId].destroy();
            delete this.charts[canvasId];
        }
        if (!hasData || !window.Chart) {
            canvas.hidden = true;
            if (empty) {
                empty.hidden = false;
                empty.textContent = window.Chart ? "No data to display." : "Chart.js did not load.";
            }
            return;
        }
        canvas.hidden = false;
        if (empty) {
            empty.hidden = true;
        }
        this.charts[canvasId] = new window.Chart(canvas.getContext("2d"), configuration);
    };

    var HANDLERS = {
        modules: true,
        students: true,
        submit: true,
        history: true,
        notifications: true,
        reports: true
    };

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || !HANDLERS[body.getAttribute("data-page")]) {
            return;
        }
        var page = new PortalPage(document);
        page.init();
    });
}(window.ExamHubLecturerPortal));
