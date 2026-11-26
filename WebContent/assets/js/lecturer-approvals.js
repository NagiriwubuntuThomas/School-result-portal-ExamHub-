/*
 * ExamHub registrar lecturer approval page.
 *
 * All requests come from the registrar API. Approve and Reject call the
 * registrar decision API with the authenticated session. No account detail is
 * invented in the browser and no password is read or displayed here.
 */
window.ExamHubLecturerApprovals = window.ExamHubLecturerApprovals || {};

(function (namespace) {
    "use strict";

    var STATUS_BADGE = {
        PENDING: "badge-warning",
        APPROVED: "badge-success",
        REJECTED: "badge-danger"
    };

    var STATUS_LABEL = {
        PENDING: "Pending",
        APPROVED: "Approved",
        REJECTED: "Rejected"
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

    function formatTimestamp(value) {
        if (!value) {
            return "—";
        }
        return String(value).replace("T", " ").replace(/\.\d+Z$/, "Z");
    }

    function showFeedback(type, message) {
        var element = byId("approvalFeedback");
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

    function createBadge(doc, status) {
        var badge = doc.createElement("span");
        badge.className = "badge " + (STATUS_BADGE[status] || "badge-info");
        badge.textContent = STATUS_LABEL[status] || status || "—";
        return badge;
    }

    function normalise(data) {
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
                    createdAt: row.createdAt || null,
                    reviewedAt: row.reviewedAt || null,
                    reviewedByUsername: row.reviewedByUsername || null,
                    reviewNote: row.reviewNote || null
                };
            }),
            summary: (data && data.summary) || {}
        };
    }

    function ApprovalPage(documentRef) {
        this.doc = documentRef || document;
        this.body = this.doc.body;
        this.apiUrl = this.body.getAttribute("data-api-url") || "/ExamHub/api/registrar/lecturer-requests";
        this.decisionUrl = this.body.getAttribute("data-decision-url")
                || "/ExamHub/api/registrar/lecturer-decision";
        this.data = null;
        this.rejecting = null;
    }

    ApprovalPage.prototype.init = function () {
        var self = this;
        var refresh = byId("refreshButton");
        if (refresh) {
            refresh.addEventListener("click", function () {
                self.load();
            });
        }

        var confirmReject = byId("confirmReject");
        if (confirmReject) {
            confirmReject.addEventListener("click", function () {
                self.sendDecision("REJECT");
            });
        }

        var cancelReject = byId("cancelReject");
        if (cancelReject) {
            cancelReject.addEventListener("click", function () {
                self.clearRejection();
            });
        }

        this.load();
    };

    ApprovalPage.prototype.load = function () {
        var self = this;
        showFeedback("info", "Loading lecturer requests...");

        fetch(this.apiUrl, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            return response.json();
        }).then(function (data) {
            self.data = normalise(data);
            self.render();
            showFeedback("success", "Lecturer requests loaded from the server.");
        }).catch(function (error) {
            showFeedback("error", "Could not load lecturer requests: " + error.message);
        });
    };

    ApprovalPage.prototype.render = function () {
        var self = this;
        var tableBody = byId("approvalTableBody");
        var summary = this.data.summary;

        setText("approvalCardPending", numberOr(summary.pending, this.countStatus("PENDING")));
        setText("approvalCardApproved", numberOr(summary.approved, this.countStatus("APPROVED")));
        setText("approvalCardRejected", numberOr(summary.rejected, this.countStatus("REJECTED")));
        setText("approvalCardTotal", numberOr(summary.total, this.data.rows.length));

        if (!tableBody) {
            return;
        }
        tableBody.innerHTML = "";

        this.data.rows.forEach(function (row) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, row.username));
            tr.appendChild(createCell(self.doc, row.fullName));
            tr.appendChild(createCell(self.doc, row.staffId));
            tr.appendChild(createCell(self.doc, row.department));
            tr.appendChild(createCell(self.doc, formatTimestamp(row.createdAt)));

            var statusCell = self.doc.createElement("td");
            statusCell.appendChild(createBadge(self.doc, row.status));
            tr.appendChild(statusCell);

            var detail = formatTimestamp(row.reviewedAt);
            if (row.reviewedByUsername) {
                detail += " · " + row.reviewedByUsername;
            }
            if (row.reviewNote) {
                detail += " · " + row.reviewNote;
            }
            tr.appendChild(createCell(self.doc, detail));

            var actionCell = self.doc.createElement("td");
            if (row.status === "PENDING") {
                var approve = self.doc.createElement("button");
                approve.type = "button";
                approve.className = "btn btn-primary btn-small";
                approve.textContent = "Approve";
                approve.setAttribute("data-approve-id", String(row.requestId));
                approve.addEventListener("click", function () {
                    self.askApprove(row);
                });
                actionCell.appendChild(approve);

                var reject = self.doc.createElement("button");
                reject.type = "button";
                reject.className = "btn btn-secondary btn-small";
                reject.style.marginLeft = "6px";
                reject.textContent = "Reject";
                reject.setAttribute("data-reject-id", String(row.requestId));
                reject.addEventListener("click", function () {
                    self.beginRejection(row);
                });
                actionCell.appendChild(reject);
            } else {
                actionCell.appendChild(createCell(self.doc, "—"));
            }
            tr.appendChild(actionCell);
            tableBody.appendChild(tr);
        });

        if (this.data.rows.length === 0) {
            var empty = this.doc.createElement("tr");
            var cell = createCell(self.doc, "No lecturer account requests are recorded.", "empty-state");
            cell.colSpan = 8;
            empty.appendChild(cell);
            tableBody.appendChild(empty);
        }
    };

    ApprovalPage.prototype.countStatus = function (status) {
        return this.data.rows.filter(function (row) {
            return row.status === status;
        }).length;
    };

    ApprovalPage.prototype.askApprove = function (row) {
        var message = "Approve the lecturer account request for " + row.username + " (" + row.fullName + ")?";
        if (window.confirm(message)) {
            this.sendDecision("APPROVE");
        }
    };

    ApprovalPage.prototype.beginRejection = function (row) {
        this.rejecting = row;
        var panel = byId("rejectPanel");
        if (panel) {
            panel.removeAttribute("hidden");
        }
        setText("rejectRequestLabel", "Rejecting request for " + row.username + " (" + row.fullName + ").");
        var note = byId("rejectNote");
        if (note) {
            note.value = "";
            note.focus();
        }
        showFeedback("info", "Give a rejection reason, then confirm.");
    };

    ApprovalPage.prototype.clearRejection = function () {
        this.rejecting = null;
        var panel = byId("rejectPanel");
        if (panel) {
            panel.setAttribute("hidden", "");
        }
        var note = byId("rejectNote");
        if (note) {
            note.value = "";
        }
    };

    ApprovalPage.prototype.sendDecision = function (decision) {
        var self = this;
        var row = this.rejecting;
        if (!row || row.status !== "PENDING") {
            showFeedback("error", "Select a pending request first.");
            return;
        }

        var noteElement = byId("rejectNote");
        var reviewNote = decision === "REJECT" && noteElement ? noteElement.value.trim() : null;
        if (decision === "REJECT" && !reviewNote) {
            showFeedback("error", "Give a reason before rejecting this request.");
            if (noteElement) {
                noteElement.focus();
            }
            return;
        }

        showFeedback("info", "Saving " + decision.toLowerCase() + " decision for " + row.username + "...");

        fetch(this.decisionUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                requestId: row.requestId,
                decision: decision,
                reviewNote: reviewNote
            })
        }).then(function (response) {
            return response.json().then(function (data) {
                if (!response.ok) {
                    throw new Error(data.message || data.error || ("HTTP " + response.status));
                }
                return data;
            });
        }).then(function (data) {
            self.clearRejection();
            self.load();
            showFeedback("success", data.message || "Decision saved.");
        }).catch(function (error) {
            showFeedback("error", "Decision failed: " + error.message);
        });
    };

    namespace.ApprovalPage = ApprovalPage;

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "registrar-lecturer-approvals") {
            return;
        }
        var page = new namespace.ApprovalPage(document);
        page.init();
    });
}(window.ExamHubLecturerApprovals));
