/*
 * ExamHub registrar notifications page.
 *
 * All notices are derived from live registrar APIs: result workflow data,
 * missing marks and lecturer account requests. No notification is invented in
 * the browser and no mutation endpoint is called.
 */
window.ExamHubRegistrarNotifications = window.ExamHubRegistrarNotifications || {};

(function (namespace) {
    "use strict";

    var STATUS_BADGE = {
        DRAFT: "badge-info",
        SUBMITTED: "badge-warning",
        APPROVED: "badge-success",
        REJECTED: "badge-danger",
        OPEN: "badge-info",
        PENDING: "badge-warning"
    };

    var STATUS_LABEL = {
        DRAFT: "Draft",
        SUBMITTED: "Submitted",
        APPROVED: "Approved",
        REJECTED: "Rejected",
        OPEN: "Open",
        PENDING: "Pending"
    };

    function byId(id) {
        return document.getElementById(id);
    }

    function numberOr(value, fallback) {
        var number = Number(value);
        return isFinite(number) ? number : fallback;
    }

    function formatTimestamp(value) {
        if (!value) {
            return "—";
        }
        return String(value).replace("T", " ").replace(/\.\d+Z$/, "Z");
    }

    function showFeedback(type, message) {
        var element = byId("registrarFeedback");
        if (!element) {
            return;
        }
        element.className = "feedback visible feedback-" + type;
        element.textContent = message;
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

    function fetchJson(url) {
        return fetch(url, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            return response.json();
        });
    }

    function normalise(data) {
        var results = data && Array.isArray(data.results) ? data.results : [];
        var missingRows = data && Array.isArray(data.missingRows) ? data.missingRows : [];

        return {
            results: results.map(function (row) {
                return {
                    regNumber: row.regNumber || "",
                    studentName: row.studentName || "",
                    moduleCode: row.moduleCode || "",
                    moduleName: row.moduleName || "",
                    workflowStatus: row.workflowStatus || "DRAFT",
                    submittedAt: row.submittedAt || null,
                    submittedByUsername: row.submittedByUsername || null,
                    reviewedAt: row.reviewedAt || null,
                    reviewedByUsername: row.reviewedByUsername || null,
                    reviewNote: row.reviewNote || null
                };
            }),
            missingRows: missingRows.map(function (row) {
                return {
                    regNumber: row.regNumber || "",
                    studentName: row.studentName || "",
                    moduleCode: row.moduleCode || "",
                    moduleName: row.moduleName || ""
                };
            }),
            summary: (data && data.summary) || {}
        };
    }

    function normaliseRequests(data) {
        var rows = data && Array.isArray(data.requests) ? data.requests : [];
        return {
            rows: rows.map(function (row) {
                return {
                    requestId: row.requestId,
                    username: row.username || "",
                    fullName: row.fullName || "",
                    staffId: row.staffId || "",
                    department: row.department || "",
                    status: row.status || "PENDING",
                    createdAt: row.createdAt || null
                };
            }),
            summary: (data && data.summary) || {}
        };
    }

    function NotificationPage(documentRef) {
        this.doc = documentRef || document;
        this.apiUrl = this.doc.body.getAttribute("data-api-url") || "/ExamHub/api/registrar/review";
        this.requestsUrl = "/ExamHub/api/registrar/lecturer-requests";
        this.data = null;
        this.requests = null;
    }

    NotificationPage.prototype.init = function () {
        var self = this;
        var refresh = byId("refreshButton");
        if (refresh) {
            refresh.addEventListener("click", function () {
                self.load();
            });
        }
        this.load();
    };

    NotificationPage.prototype.load = function () {
        var self = this;
        showFeedback("info", "Loading live registrar notices...");

        Promise.all([
            fetchJson(this.apiUrl),
            fetchJson(this.requestsUrl).catch(function () {
                return { requests: [], summary: {} };
            })
        ]).then(function (results) {
            self.data = normalise(results[0]);
            self.requests = normaliseRequests(results[1]);
            self.render();
            showFeedback("success", "Live registrar notices loaded.");
        }).catch(function (error) {
            showFeedback("error", "Could not load registrar notices: " + error.message);
        });
    };

    NotificationPage.prototype.render = function () {
        var self = this;
        var body = byId("notificationsTableBody");
        var events = this.data.results.filter(function (row) {
            return row.workflowStatus !== "DRAFT" || !!row.submittedAt || !!row.reviewedAt;
        }).map(function (row) {
            return {
                row: row,
                eventAt: row.reviewedAt || row.submittedAt || null
            };
        }).sort(function (left, right) {
            return String(right.eventAt || "").localeCompare(String(left.eventAt || ""));
        });

        var waiting = numberOr(this.data.summary.submitted, this.data.results.filter(function (row) {
            return row.workflowStatus === "SUBMITTED";
        }).length);
        var rejected = numberOr(this.data.summary.rejected, this.data.results.filter(function (row) {
            return row.workflowStatus === "REJECTED";
        }).length);
        var missing = numberOr(this.data.summary.missingMarks, this.data.missingRows.length);
        var pendingRequests = (this.requests && this.requests.rows ? this.requests.rows : []).filter(function (row) {
            return row.status === "PENDING";
        });

        setText("notificationCardCount", events.length + this.data.missingRows.length + pendingRequests.length);
        setText("notificationCardLatest", events.length === 0 ? "—" : formatTimestamp(events[0].eventAt));
        setText("notificationCardWaiting", waiting);
        setText("notificationCardRejected", rejected);
        setText("notificationCardMissing", missing);
        setText("notificationCardLecturerRequests", numberOr(
            this.requests && this.requests.summary ? this.requests.summary.pending : 0,
            pendingRequests.length
        ));

        if (!body) {
            return;
        }
        body.innerHTML = "";

        events.forEach(function (event) {
            self.appendRow(event.row, event.eventAt,
                self.noticeLabel(event.row),
                event.row.reviewedByUsername || event.row.submittedByUsername);
        });

        this.data.missingRows.forEach(function (row) {
            self.appendRow(row, null, "Marks still missing", null, "OPEN");
        });

        pendingRequests.forEach(function (row) {
            self.appendRequestRow(row);
        });

        if (events.length === 0 && this.data.missingRows.length === 0 && pendingRequests.length === 0) {
            var empty = this.doc.createElement("tr");
            var cell = createCell(this.doc, "No registrar notices are available.", "empty-state");
            cell.colSpan = 7;
            empty.appendChild(cell);
            body.appendChild(empty);
        }
    };

    NotificationPage.prototype.noticeLabel = function (row) {
        if (row.workflowStatus === "REJECTED") {
            return "Result rejected" + (row.reviewNote ? " · " + row.reviewNote : "");
        }
        if (row.workflowStatus === "APPROVED") {
            return "Result approved";
        }
        if (row.workflowStatus === "SUBMITTED") {
            return "Submitted for lecturer review";
        }
        var label = STATUS_LABEL[row.workflowStatus] || row.workflowStatus || "—";
        return "Result status: " + label;
    };

    NotificationPage.prototype.appendRow = function (row, eventAt, notice, actor, overrideStatus) {
        var body = byId("notificationsTableBody");
        if (!body) {
            return;
        }
        var status = overrideStatus || row.workflowStatus;
        var tr = this.doc.createElement("tr");
        tr.appendChild(createCell(this.doc, notice));
        tr.appendChild(createCell(this.doc, row.regNumber + " / " + row.studentName));
        tr.appendChild(createCell(this.doc, row.moduleCode + " - " + row.moduleName));
        var statusCell = this.doc.createElement("td");
        statusCell.appendChild(createBadge(this.doc,
            STATUS_LABEL[status] || status, STATUS_BADGE[status] || "badge-info"));
        tr.appendChild(statusCell);
        tr.appendChild(createCell(this.doc, formatTimestamp(eventAt)));
        tr.appendChild(createCell(this.doc, actor));

        var actionCell = this.doc.createElement("td");
        var link = this.doc.createElement("a");
        link.className = "btn btn-secondary btn-small";
        link.href = "review.html";
        link.textContent = "Open review";
        actionCell.appendChild(link);
        tr.appendChild(actionCell);
        body.appendChild(tr);
    };

    NotificationPage.prototype.appendRequestRow = function (request) {
        var body = byId("notificationsTableBody");
        if (!body) {
            return;
        }
        var tr = this.doc.createElement("tr");
        tr.appendChild(createCell(this.doc, "Lecturer account request"));
        tr.appendChild(createCell(this.doc, request.username + " / " + request.fullName));
        tr.appendChild(createCell(this.doc, "Staff " + request.staffId + " · " + request.department));
        var statusCell = this.doc.createElement("td");
        statusCell.appendChild(createBadge(this.doc,
            STATUS_LABEL[request.status] || request.status, STATUS_BADGE[request.status] || "badge-info"));
        tr.appendChild(statusCell);
        tr.appendChild(createCell(this.doc, formatTimestamp(request.createdAt)));
        tr.appendChild(createCell(this.doc, ""));
        var actionCell = this.doc.createElement("td");
        var link = this.doc.createElement("a");
        link.className = "btn btn-secondary btn-small";
        link.href = "lecturer-approvals.html";
        link.textContent = "Open approvals";
        actionCell.appendChild(link);
        tr.appendChild(actionCell);
        body.appendChild(tr);
    };

    function setText(id, value) {
        var element = byId(id);
        if (element) {
            element.textContent = value === null || value === undefined || value === "" ? "—" : String(value);
        }
    }

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "registrar-notifications") {
            return;
        }
        var page = new NotificationPage(document);
        page.init();
    });
}(window.ExamHubRegistrarNotifications));
