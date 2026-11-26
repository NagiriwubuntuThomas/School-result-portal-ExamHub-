/*
 * ExamHub registrar review page.
 *
 * Responsibility: render the review queue returned by the registrar workflow API
 * and send approve/reject decisions for the selected submitted results.
 * No mark values or grades are calculated in this file.
 */
window.ExamHubReview = window.ExamHubReview || {};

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

    function readConfig(body) {
        return {
            apiUrl: body.getAttribute("data-api-url") || "",
            decisionUrl: body.getAttribute("data-decision-url") || ""
        };
    }

    function readNumber(value) {
        if (value === null || value === undefined || value === "") {
            return null;
        }
        var number = Number(value);
        return isFinite(number) ? number : null;
    }

    function formatNumber(value) {
        return value === null || value === undefined ? "—" : Number(value).toFixed(2);
    }

    function formatTimestamp(value) {
        if (!value) {
            return "—";
        }
        return String(value).replace("T", " ").replace(/\.\d+Z$/, "Z");
    }

    function normaliseRows(data) {
        var students = data && Array.isArray(data.students) ? data.students : [];
        var modules = data && Array.isArray(data.modules) ? data.modules : [];
        var source = data && Array.isArray(data.results) ? data.results : [];
        var studentById = {};
        var moduleById = {};

        students.forEach(function (student) {
            studentById[student.studentId] = student;
        });
        modules.forEach(function (module) {
            moduleById[module.id] = module;
        });

        return source.map(function (row) {
            var student = studentById[row.studentId] || {};
            var module = moduleById[row.moduleId] || {};
            return {
                resultId: Number(row.resultId),
                studentId: Number(row.studentId),
                regNumber: row.regNumber || student.regNumber || "",
                studentName: row.studentName || student.fullName || "",
                moduleId: Number(row.moduleId),
                moduleCode: row.moduleCode || module.code || "",
                moduleName: row.moduleName || module.name || "",
                caMark: readNumber(row.caMark),
                examMark: readNumber(row.examMark),
                total: readNumber(row.total),
                grade: row.grade || "",
                workflowStatus: row.workflowStatus || "DRAFT",
                submittedAt: row.submittedAt || null,
                submittedByUsername: row.submittedByUsername || null,
                reviewNote: row.reviewNote || null
            };
        }).filter(function (row) {
            return isFinite(row.resultId) && row.resultId > 0;
        });
    }

    function ReviewPage(documentRef) {
        this.doc = documentRef || document;
        this.config = null;
        this.rows = [];
        this.filteredRows = [];
        this.selected = {};
        this.busy = false;
        this.dom = {
            feedback: this.doc.getElementById("reviewFeedback"),
            refreshButton: this.doc.getElementById("refreshButton"),
            submittedCount: this.doc.getElementById("reviewSubmittedCount"),
            draftCount: this.doc.getElementById("reviewDraftCount"),
            approvedCount: this.doc.getElementById("reviewApprovedCount"),
            rejectedCount: this.doc.getElementById("reviewRejectedCount"),
            missingCount: this.doc.getElementById("reviewMissingCount"),
            statusFilter: this.doc.getElementById("reviewStatusFilter"),
            moduleFilter: this.doc.getElementById("reviewModuleFilter"),
            studentFilter: this.doc.getElementById("reviewStudentFilter"),
            count: this.doc.getElementById("reviewCount"),
            selectAll: this.doc.getElementById("selectAllCheck"),
            tableBody: this.doc.getElementById("reviewTableBody"),
            note: this.doc.getElementById("reviewNote"),
            selectedCount: this.doc.getElementById("selectedCount"),
            approveButton: this.doc.getElementById("approveSelectedButton"),
            rejectButton: this.doc.getElementById("rejectSelectedButton")
        };
    }

    ReviewPage.prototype.init = function () {
        this.config = readConfig(this.doc.body);
        var self = this;

        if (this.dom.refreshButton) {
            this.dom.refreshButton.addEventListener("click", function () {
                self.load();
            });
        }
        if (this.dom.statusFilter) {
            this.dom.statusFilter.addEventListener("change", function () {
                self.applyFilters();
            });
        }
        if (this.dom.moduleFilter) {
            this.dom.moduleFilter.addEventListener("change", function () {
                self.applyFilters();
            });
        }
        if (this.dom.studentFilter) {
            this.dom.studentFilter.addEventListener("change", function () {
                self.applyFilters();
            });
        }
        if (this.dom.selectAll) {
            this.dom.selectAll.addEventListener("change", function () {
                self.selectAllVisible(self.dom.selectAll.checked);
            });
        }
        if (this.dom.tableBody) {
            this.dom.tableBody.addEventListener("change", function (event) {
                self.handleRowSelection(event);
            });
        }
        if (this.dom.approveButton) {
            this.dom.approveButton.addEventListener("click", function () {
                self.sendDecision("APPROVE");
            });
        }
        if (this.dom.rejectButton) {
            this.dom.rejectButton.addEventListener("click", function () {
                self.sendDecision("REJECT");
            });
        }

        this.load();
    };

    ReviewPage.prototype.showFeedback = function (type, message) {
        if (!this.dom.feedback) {
            return;
        }
        this.dom.feedback.className = "feedback visible feedback-" + type;
        this.dom.feedback.textContent = message;
    };

    ReviewPage.prototype.load = function () {
        var self = this;
        if (!this.config.apiUrl) {
            this.showFeedback("error", "The review API is not configured.");
            return;
        }

        this.showFeedback("info", "Loading the review queue...");
        fetch(this.config.apiUrl, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            return response.json();
        }).then(function (data) {
            self.rows = normaliseRows(data);
            self.selected = {};
            self.renderSummary(data && data.summary);
            self.populateFilters(data);
            self.applyFilters();
            self.showFeedback("success", "Review queue loaded from the server.");
        }).catch(function (error) {
            self.showFeedback("error", "Could not load the review queue: " + error.message);
        });
    };

    ReviewPage.prototype.renderSummary = function (summary) {
        var values = summary || {};
        var counts = {
            submittedCount: values.submitted,
            draftCount: values.draft,
            approvedCount: values.approved,
            rejectedCount: values.rejected,
            missingCount: values.missingMarks
        };
        var self = this;
        Object.keys(counts).forEach(function (key) {
            var element = self.dom[key];
            if (element) {
                element.textContent = String(readNumber(counts[key]) === null ? 0 : counts[key]);
            }
        });
    };

    ReviewPage.prototype.populateFilters = function (data) {
        var modules = data && Array.isArray(data.modules) ? data.modules : [];
        var students = data && Array.isArray(data.students) ? data.students : [];

        this.replaceOptions(this.dom.moduleFilter, modules.map(function (module) {
            return {
                value: String(module.id),
                label: String(module.code || "") + (module.name ? " - " + module.name : "")
            };
        }), "All modules");

        this.replaceOptions(this.dom.studentFilter, students.map(function (student) {
            return {
                value: String(student.studentId),
                label: String(student.regNumber || "") + (student.fullName ? " - " + student.fullName : "")
            };
        }), "All students");
    };

    ReviewPage.prototype.replaceOptions = function (select, options, allLabel) {
        if (!select) {
            return;
        }
        var previous = select.value;
        select.innerHTML = "";

        var allOption = this.doc.createElement("option");
        allOption.value = "";
        allOption.textContent = allLabel;
        select.appendChild(allOption);

        options.forEach(function (option) {
            var element = this.doc.createElement("option");
            element.value = option.value;
            element.textContent = option.label;
            select.appendChild(element);
        }, this);

        var stillAvailable = false;
        for (var index = 0; index < select.options.length; index++) {
            if (select.options[index].value === previous) {
                stillAvailable = true;
                break;
            }
        }
        select.value = stillAvailable ? previous : "";
    };

    ReviewPage.prototype.applyFilters = function () {
        var status = this.dom.statusFilter ? this.dom.statusFilter.value : "SUBMITTED";
        var moduleId = this.dom.moduleFilter ? this.dom.moduleFilter.value : "";
        var studentId = this.dom.studentFilter ? this.dom.studentFilter.value : "";
        var self = this;

        this.filteredRows = this.rows.filter(function (row) {
            if (status !== "ALL" && row.workflowStatus !== status) {
                return false;
            }
            if (moduleId && String(row.moduleId || "") !== String(moduleId)) {
                return false;
            }
            if (studentId && String(row.studentId) !== String(studentId)) {
                return false;
            }
            return true;
        });

        this.renderTable();
        this.updateDecisionControls();
    };

    ReviewPage.prototype.createCell = function (text, className) {
        var cell = this.doc.createElement("td");
        if (className) {
            cell.className = className;
        }
        cell.textContent = text === null || text === undefined || text === "" ? "—" : String(text);
        return cell;
    };

    ReviewPage.prototype.createBadge = function (text, className) {
        var badge = this.doc.createElement("span");
        badge.className = "badge " + className;
        badge.textContent = text;
        return badge;
    };

    ReviewPage.prototype.renderTable = function () {
        var body = this.dom.tableBody;
        if (!body) {
            return;
        }
        body.innerHTML = "";

        this.filteredRows.forEach(function (row) {
            var tr = this.doc.createElement("tr");
            var selectable = row.workflowStatus === "SUBMITTED";

            var selectCell = this.doc.createElement("td");
            selectCell.className = "checkbox-cell";
            var checkbox = this.doc.createElement("input");
            checkbox.type = "checkbox";
            checkbox.setAttribute("data-result-id", String(row.resultId));
            checkbox.checked = selectable && this.selected[row.resultId] === true;
            checkbox.disabled = !selectable || this.busy;
            checkbox.setAttribute("aria-label", "Select " + row.regNumber + " - " + row.moduleCode);
            selectCell.appendChild(checkbox);
            tr.appendChild(selectCell);

            tr.appendChild(this.createCell(row.regNumber, "code-cell"));
            tr.appendChild(this.createCell(row.studentName));
            tr.appendChild(this.createCell(row.moduleCode + (row.moduleName ? " - " + row.moduleName : "")));
            tr.appendChild(this.createCell(formatNumber(row.caMark)));
            tr.appendChild(this.createCell(formatNumber(row.examMark)));
            tr.appendChild(this.createCell(formatNumber(row.total)));

            var gradeCell = this.doc.createElement("td");
            gradeCell.appendChild(this.createBadge(row.grade, "badge-info"));
            tr.appendChild(gradeCell);

            var statusCell = this.doc.createElement("td");
            statusCell.appendChild(this.createBadge(
                STATUS_LABEL[row.workflowStatus] || row.workflowStatus,
                STATUS_BADGE[row.workflowStatus] || "badge-info"
            ));
            tr.appendChild(statusCell);

            tr.appendChild(this.createCell(formatTimestamp(row.submittedAt)));
            tr.appendChild(this.createCell(row.reviewNote));
            body.appendChild(tr);
        }, this);

        if (this.dom.count) {
            this.dom.count.textContent = String(this.filteredRows.length);
        }
        this.updateSelectAll();
    };

    ReviewPage.prototype.visibleSubmittedRows = function () {
        return this.filteredRows.filter(function (row) {
            return row.workflowStatus === "SUBMITTED";
        });
    };

    ReviewPage.prototype.updateSelectAll = function () {
        if (!this.dom.selectAll) {
            return;
        }
        var visible = this.visibleSubmittedRows();
        var selectedCount = visible.filter(function (row) {
            return this.selected[row.resultId] === true;
        }, this).length;
        this.dom.selectAll.disabled = visible.length === 0 || this.busy;
        this.dom.selectAll.checked = visible.length > 0 && selectedCount === visible.length;
    };

    ReviewPage.prototype.handleRowSelection = function (event) {
        var target = event.target;
        if (!target || target.type !== "checkbox" || !target.hasAttribute("data-result-id")) {
            return;
        }
        var resultId = Number(target.getAttribute("data-result-id"));
        if (target.checked) {
            this.selected[resultId] = true;
        } else {
            delete this.selected[resultId];
        }
        this.updateSelectAll();
        this.updateDecisionControls();
    };

    ReviewPage.prototype.selectAllVisible = function (checked) {
        var self = this;
        this.visibleSubmittedRows().forEach(function (row) {
            if (checked) {
                self.selected[row.resultId] = true;
            } else {
                delete self.selected[row.resultId];
            }
        });
        this.renderTable();
        this.updateDecisionControls();
    };

    ReviewPage.prototype.selectedResultIds = function () {
        var self = this;
        return Object.keys(this.selected).filter(function (key) {
            if (self.selected[key] !== true) {
                return false;
            }
            var id = Number(key);
            var row = self.rows.filter(function (item) {
                return item.resultId === id;
            })[0];
            return !!row && row.workflowStatus === "SUBMITTED";
        }).map(function (key) {
            return Number(key);
        });
    };

    ReviewPage.prototype.updateDecisionControls = function () {
        var ids = this.selectedResultIds();
        var count = ids.length;

        if (this.dom.selectedCount) {
            this.dom.selectedCount.textContent = count === 0
                ? "No submitted result selected."
                : count === 1
                    ? "1 submitted result selected."
                    : count + " submitted results selected.";
        }
        if (this.dom.approveButton) {
            this.dom.approveButton.disabled = this.busy || count === 0 || !this.config.decisionUrl;
        }
        if (this.dom.rejectButton) {
            this.dom.rejectButton.disabled = this.busy || count === 0 || !this.config.decisionUrl;
        }
    };

    ReviewPage.prototype.sendDecision = function (decision) {
        var ids = this.selectedResultIds();
        if (ids.length === 0) {
            this.showFeedback("error", "Select at least one submitted result first.");
            return;
        }
        if (!this.config.decisionUrl) {
            this.showFeedback("error", "The decision API is not configured.");
            return;
        }

        var note = this.dom.note ? this.dom.note.value.trim() : "";
        if (decision === "REJECT" && !note) {
            this.showFeedback("error", "Give a reason before rejecting results.");
            return;
        }

        var self = this;
        this.busy = true;
        this.updateDecisionControls();
        this.renderTable();
        this.showFeedback("info", "Sending " + decision.toLowerCase() + " decision for " + ids.length + " result(s)...");

        fetch(this.config.decisionUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                decision: decision,
                resultIds: ids,
                reviewNote: note || null
            })
        }).then(function (response) {
            if (!response.ok) {
                return response.json().catch(function () {
                    return {};
                }).then(function (data) {
                    var error = new Error(data.message || ("HTTP " + response.status));
                    error.details = data;
                    throw error;
                });
            }
            return response.json().catch(function () {
                return {};
            });
        }).then(function (data) {
            self.showFeedback("success", (data && data.message) || "Review decision saved.");
            if (self.dom.note) {
                self.dom.note.value = "";
            }
            self.load();
        }).catch(function (error) {
            self.showFeedback("error", (error.message || "Server error") + " No decision was saved.");
        }).finally(function () {
            self.busy = false;
            self.updateDecisionControls();
            self.renderTable();
        });
    };

    namespace.ReviewPage = ReviewPage;

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "registrar-review") {
            return;
        }
        var page = new ReviewPage(document);
        page.init();
    });
}(window.ExamHubReview));
