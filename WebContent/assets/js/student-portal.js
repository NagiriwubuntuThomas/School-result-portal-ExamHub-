/*
 * ExamHub additional student portal pages.
 *
 * All data comes from the session-only student results API. No results,
 * modules or notifications are invented in the browser.
 */
window.ExamHubStudentPortal = window.ExamHubStudentPortal || {};

(function (namespace) {
    "use strict";

    var GRADE_BADGE = {
        FIRST_CLASS: "badge-success",
        MIDDLE_CLASS: "badge-info",
        LOWER_CLASS: "badge-warning",
        FAILED: "badge-danger"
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

    function formatTimestamp(value) {
        if (!value) {
            return "—";
        }
        return String(value).replace("T", " ").replace(/\.\d+Z$/, "Z");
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
            apiUrl: body.getAttribute("data-api-url") || "/ExamHub/api/student/results"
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
        var rows = data && Array.isArray(data.rows) ? data.rows : [];
        return {
            studentId: data && data.studentId ? Number(data.studentId) : null,
            rows: rows.map(function (row) {
                return {
                    resultId: Number(row.resultId),
                    moduleId: Number(row.moduleId),
                    moduleCode: row.moduleCode || "",
                    moduleName: row.moduleName || "",
                    credits: numberOr(row.credits, 0),
                    total: numberOr(row.total, null),
                    grade: row.grade || "",
                    passed: row.passed === true || row.passed === "true",
                    workflowStatus: row.workflowStatus || "",
                    reviewedAt: row.reviewedAt || null,
                    reviewedByUsername: row.reviewedByUsername || null
                };
            })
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

    function emptyRow(doc, colSpan, message) {
        var tr = doc.createElement("tr");
        var cell = createCell(doc, message, "empty-state");
        cell.colSpan = colSpan;
        tr.appendChild(cell);
        return tr;
    }

    function PortalPage(documentRef) {
        this.doc = documentRef || document;
        this.config = null;
        this.data = null;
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
        this.load();
    };

    PortalPage.prototype.load = function () {
        var self = this;
        showFeedback("info", "Loading your live student data...");
        fetchJson(this.config.apiUrl, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (data) {
            self.data = normalise(data);
            self.render();
            showFeedback("success", "Your live student data loaded.");
        }).catch(function (error) {
            showFeedback("error", "Could not load your student data: " + error.message);
        });
    };

    PortalPage.prototype.render = function () {
        if (!this.data) {
            return;
        }
        if (this.config.page === "student-modules") {
            this.renderModules();
        } else if (this.config.page === "student-notifications") {
            this.renderNotifications();
        }
    };

    PortalPage.prototype.renderModules = function () {
        var self = this;
        var body = byId("modulesTableBody");
        var rows = this.data.rows;
        var moduleIds = {};
        var passed = 0;
        var totals = [];

        rows.forEach(function (row) {
            moduleIds[row.moduleId] = true;
            if (row.passed) {
                passed += 1;
            }
            if (row.total !== null) {
                totals.push(row.total);
            }
        });

        var average = totals.length === 0
            ? null
            : totals.reduce(function (sum, value) {
                return sum + value;
            }, 0) / totals.length;

        setText("moduleCardCount", Object.keys(moduleIds).length);
        setText("moduleCardResults", rows.length);
        setText("moduleCardPassed", passed);
        setText("moduleCardAverage", average === null ? "—" : formatNumber(average));

        if (!body) {
            return;
        }
        body.innerHTML = "";

        rows.forEach(function (row) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, row.moduleCode, "code-cell"));
            tr.appendChild(createCell(self.doc, row.moduleName));
            tr.appendChild(createCell(self.doc, row.credits));
            tr.appendChild(createCell(self.doc, formatNumber(row.total)));
            var gradeCell = self.doc.createElement("td");
            gradeCell.appendChild(createBadge(self.doc, row.grade, GRADE_BADGE[row.grade] || "badge-info"));
            tr.appendChild(gradeCell);
            var statusCell = self.doc.createElement("td");
            statusCell.appendChild(createBadge(self.doc, row.passed ? "Pass" : "Fail",
                row.passed ? "badge-success" : "badge-danger"));
            tr.appendChild(statusCell);
            tr.appendChild(createCell(self.doc, formatTimestamp(row.reviewedAt)));
            body.appendChild(tr);
        });

        if (rows.length === 0) {
            body.appendChild(emptyRow(this.doc, 7, "No released modules are available yet."));
        }
    };

    PortalPage.prototype.renderNotifications = function () {
        var self = this;
        var body = byId("notificationsTableBody");
        var notifications = this.data.rows.filter(function (row) {
            return !!row.reviewedAt;
        }).sort(function (left, right) {
            return String(right.reviewedAt).localeCompare(String(left.reviewedAt));
        });

        setText("notificationCardCount", notifications.length);
        setText("notificationCardLatest", notifications.length === 0
            ? "—"
            : formatTimestamp(notifications[0].reviewedAt));
        setText("notificationCardPassed", notifications.filter(function (row) {
            return row.passed;
        }).length);
        setText("notificationCardFailed", notifications.filter(function (row) {
            return !row.passed;
        }).length);

        if (!body) {
            return;
        }
        body.innerHTML = "";

        notifications.forEach(function (row) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, "Result released"));
            tr.appendChild(createCell(self.doc, row.moduleCode + " - " + row.moduleName));
            tr.appendChild(createCell(self.doc, row.grade + " · " + formatNumber(row.total) + "/100"));
            tr.appendChild(createCell(self.doc, formatTimestamp(row.reviewedAt)));
            tr.appendChild(createCell(self.doc, row.reviewedByUsername));

            var actionCell = self.doc.createElement("td");
            var link = self.doc.createElement("a");
            link.className = "btn btn-secondary btn-small";
            link.href = "results.html";
            link.textContent = "View result";
            actionCell.appendChild(link);
            tr.appendChild(actionCell);
            body.appendChild(tr);
        });

        if (notifications.length === 0) {
            body.appendChild(emptyRow(this.doc, 6, "No result notifications are available yet."));
        }
    };

    var HANDLERS = {
        "student-modules": true,
        "student-notifications": true
    };

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || !HANDLERS[body.getAttribute("data-page")]) {
            return;
        }
        var page = new PortalPage(document);
        page.init();
    });
}(window.ExamHubStudentPortal));
