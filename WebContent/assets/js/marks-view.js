/*
 * ExamHub marks entry view.
 *
 * Responsibility: rendering only.
 * This file does not calculate grades and does not decide what is valid.
 * It receives rows, evaluations and error codes from the controller/model.
 */
window.ExamHubMarks = window.ExamHubMarks || {};

(function (namespace) {
    "use strict";

    var BADGE_CLASS = {
        FIRST_CLASS: "badge-success",
        MIDDLE_CLASS: "badge-info",
        LOWER_CLASS: "badge-warning",
        FAILED: "badge-danger"
    };

    var WORKFLOW_LABEL = {
        DRAFT: "Draft",
        SUBMITTED: "Submitted",
        APPROVED: "Approved",
        REJECTED: "Rejected",
        NO_RESULTS: "No saved results"
    };

    var WORKFLOW_BADGE = {
        DRAFT: "badge-info",
        SUBMITTED: "badge-warning",
        APPROVED: "badge-success",
        REJECTED: "badge-danger",
        NO_RESULTS: "badge-info"
    };

    function formatNumber(value) {
        if (value === null || value === undefined || value === "") {
            return "—";
        }
        return Number(value).toFixed(2);
    }

    function reasonMessage(reason, label, maximum) {
        if (reason === "required") {
            return label + " is required.";
        }
        if (reason === "format") {
            return "Use a number with at most 2 decimal places.";
        }
        if (reason === "number") {
            return "Enter a valid number.";
        }
        if (reason === "negative") {
            return "Negative marks are not allowed.";
        }
        if (reason === "maximum") {
            return label + " cannot exceed " + maximum + ".";
        }
        return "";
    }

    function badgeClassForGrade(grade) {
        return BADGE_CLASS[grade] || "badge-info";
    }

    function MarksView(documentRef) {
        this.doc = documentRef || document;
        this.caMax = this.doc.body ? this.doc.body.getAttribute("data-ca-max") : null;
        this.examMax = this.doc.body ? this.doc.body.getAttribute("data-exam-max") : null;
        this.dom = {
            feedback: this.doc.getElementById("marksFeedback"),
            moduleSelect: this.doc.getElementById("moduleSelect"),
            moduleCode: this.doc.getElementById("moduleCode"),
            moduleName: this.doc.getElementById("moduleName"),
            moduleCredits: this.doc.getElementById("moduleCredits"),
            moduleClassSize: this.doc.getElementById("moduleClassSize"),
            moduleWorkflowStatus: this.doc.getElementById("moduleWorkflowStatus"),
            marksTableBody: this.doc.getElementById("marksTableBody"),
            summaryStrip: this.doc.getElementById("summaryStrip"),
            saveState: this.doc.getElementById("saveState"),
            addRowButton: this.doc.getElementById("addRowButton"),
            addRowForm: this.doc.getElementById("addRowForm"),
            addRowSubmit: this.doc.getElementById("addRowSubmit"),
            addRowCancel: this.doc.getElementById("addRowCancel"),
            studentSelect: this.doc.getElementById("studentSelect"),
            saveButton: this.doc.getElementById("saveButton"),
            submitButton: this.doc.getElementById("submitButton"),
            cancelButton: this.doc.getElementById("cancelButton")
        };
    }

    MarksView.prototype.setModules = function (modules, selectedId) {
        if (!this.dom.moduleSelect) {
            return;
        }
        this.dom.moduleSelect.innerHTML = "";
        modules.forEach(function (module) {
            var option = this.doc.createElement("option");
            option.value = module.id;
            option.textContent = module.code + " - " + module.name;
            if (String(module.id) === String(selectedId)) {
                option.selected = true;
            }
            this.dom.moduleSelect.appendChild(option);
        }, this);
    };

    MarksView.prototype.renderModuleInfo = function (module, classSize) {
        if (!module) {
            return;
        }
        this.dom.moduleCode.textContent = module.code;
        this.dom.moduleName.textContent = module.name;
        this.dom.moduleCredits.textContent = String(module.credits);
        this.dom.moduleClassSize.textContent = String(classSize);
    };

    MarksView.prototype.createMarkCell = function (row, field, label, maximum, errorCode, editable) {
        var wrapper = this.doc.createElement("div");
        wrapper.className = "mark-field";

        var input = this.doc.createElement("input");
        input.type = "text";
        input.inputMode = "decimal";
        input.className = "mark-input";
        input.value = row[field] === null || row[field] === undefined ? "" : String(row[field]);
        input.max = String(maximum);
        input.disabled = !editable;
        input.setAttribute("data-row-id", row.id);
        input.setAttribute("data-field", field);
        input.setAttribute("data-label", label);
        input.setAttribute("aria-label", label + " for " + row.studentName);
        if (errorCode) {
            input.classList.add("invalid");
            input.setAttribute("aria-invalid", "true");
        }

        var error = this.doc.createElement("div");
        error.className = "field-error";
        error.setAttribute("data-error-for", field);
        error.textContent = errorCode ? reasonMessage(errorCode, label, maximum) : "";

        wrapper.appendChild(input);
        wrapper.appendChild(error);
        return wrapper;
    };

    MarksView.prototype.createActionCell = function (row, editable) {
        var cell = this.doc.createElement("td");
        var actions = this.doc.createElement("div");
        actions.className = "row-actions";

        var editButton = this.doc.createElement("button");
        editButton.type = "button";
        editButton.className = "btn btn-secondary btn-small";
        editButton.setAttribute("data-row-id", row.id);
        editButton.setAttribute("data-action", editable ? "done" : "edit");
        editButton.textContent = editable ? "Done" : "Edit";

        var deleteButton = this.doc.createElement("button");
        deleteButton.type = "button";
        deleteButton.className = "btn btn-secondary btn-small";
        deleteButton.setAttribute("data-row-id", row.id);
        deleteButton.setAttribute("data-action", "delete");
        deleteButton.textContent = "Delete";
        deleteButton.disabled = !row.isDraft;
        if (!row.isDraft) {
            deleteButton.title = "Saved rows require an authorised delete operation.";
        }

        actions.appendChild(editButton);
        actions.appendChild(deleteButton);
        cell.appendChild(actions);
        return cell;
    };

    MarksView.prototype.renderTable = function (rows, evaluations, errors, editingIds) {
        var tbody = this.dom.marksTableBody;
        if (!tbody) {
            return;
        }

        tbody.innerHTML = "";
        editingIds = editingIds || {};
        errors = errors || {};
        evaluations = evaluations || {};

        if (rows.length === 0) {
            var emptyRow = this.doc.createElement("tr");
            var emptyCell = this.doc.createElement("td");
            emptyCell.colSpan = 9;
            emptyCell.className = "empty-state";
            emptyCell.textContent = "No students are enrolled for this module.";
            emptyRow.appendChild(emptyCell);
            tbody.appendChild(emptyRow);
            return;
        }

        var self = this;

        rows.forEach(function (row, index) {
            var evaluation = evaluations[row.id] || {};
            var rowErrors = errors[row.id] || {};
            var editable = row.isDraft || editingIds[row.id] === true;

            var tr = self.doc.createElement("tr");
            tr.setAttribute("data-row-id", row.id);
            if (row.dirty || row.isDraft) {
                tr.classList.add("is-dirty");
            }
            if (row.isDraft) {
                tr.classList.add("is-draft");
            }

            var numberCell = self.doc.createElement("td");
            numberCell.textContent = String(index + 1);

            var regCell = self.doc.createElement("td");
            regCell.className = "code-cell";
            regCell.textContent = row.regNumber;

            var nameCell = self.doc.createElement("td");
            nameCell.textContent = row.studentName;

            var caCell = self.doc.createElement("td");
            caCell.appendChild(self.createMarkCell(row, "caMark", "CA mark", self.caMax, rowErrors.caMark, editable));

            var examCell = self.doc.createElement("td");
            examCell.appendChild(self.createMarkCell(row, "examMark", "Exam mark", self.examMax, rowErrors.examMark, editable));

            var totalCell = self.doc.createElement("td");
            var totalText = self.doc.createElement("span");
            totalText.className = "computed-cell";
            totalText.setAttribute("data-cell", "total");
            totalText.textContent = formatNumber(evaluation.total);
            totalCell.appendChild(totalText);

            var gradeCell = self.doc.createElement("td");
            var gradeBadge = self.doc.createElement("span");
            gradeBadge.className = "badge " + badgeClassForGrade(evaluation.grade);
            gradeBadge.setAttribute("data-cell", "grade");
            gradeBadge.textContent = evaluation.grade || "—";
            gradeCell.appendChild(gradeBadge);

            var statusCell = self.doc.createElement("td");
            var statusBadge = self.doc.createElement("span");
            statusBadge.className = "badge " + (evaluation.passed ? "badge-success" : "badge-danger");
            statusBadge.setAttribute("data-cell", "status");
            statusBadge.textContent = evaluation.passed === null ? "—" : (evaluation.passed ? "PASS" : "FAIL");
            statusCell.appendChild(statusBadge);

            tr.appendChild(numberCell);
            tr.appendChild(regCell);
            tr.appendChild(nameCell);
            tr.appendChild(caCell);
            tr.appendChild(examCell);
            tr.appendChild(totalCell);
            tr.appendChild(gradeCell);
            tr.appendChild(statusCell);
            tr.appendChild(self.createActionCell(row, editable));

            tbody.appendChild(tr);
        });
    };

    MarksView.prototype.findRowElement = function (rowId) {
        var rows = this.dom.marksTableBody.querySelectorAll("tr[data-row-id]");
        for (var i = 0; i < rows.length; i++) {
            if (rows[i].getAttribute("data-row-id") === String(rowId)) {
                return rows[i];
            }
        }
        return null;
    };

    MarksView.prototype.updateRow = function (rowId, evaluation, errors) {
        var tr = this.findRowElement(rowId);
        if (!tr) {
            return;
        }

        var self = this;
        var cell = function (name) {
            return tr.querySelector('[data-cell="' + name + '"]');
        };

        var total = cell("total");
        var grade = cell("grade");
        var status = cell("status");

        if (total) {
            total.textContent = formatNumber(evaluation.total);
        }
        if (grade) {
            grade.textContent = evaluation.grade || "—";
            grade.className = "badge " + badgeClassForGrade(evaluation.grade);
        }
        if (status) {
            status.textContent = evaluation.passed === null ? "—" : (evaluation.passed ? "PASS" : "FAIL");
            status.className = "badge " + (evaluation.passed ? "badge-success" : "badge-danger");
        }

        ["caMark", "examMark"].forEach(function (field) {
            var input = tr.querySelector('input[data-field="' + field + '"]');
            var error = tr.querySelector('[data-error-for="' + field + '"]');
            var reason = errors[field];

            if (!input || !error) {
                return;
            }
            if (reason) {
                input.classList.add("invalid");
                input.setAttribute("aria-invalid", "true");
                error.textContent = reasonMessage(reason, input.getAttribute("data-label"), input.max);
            } else {
                input.classList.remove("invalid");
                input.removeAttribute("aria-invalid");
                error.textContent = "";
            }
        });

        self.setDirtyRowAppearance(rowId, tr);
    };

    MarksView.prototype.setDirtyRowAppearance = function (rowId, tr) {
        var input = tr.querySelector('input[data-field="caMark"]');
        var isDraft = tr.classList.contains("is-draft");
        if (isDraft || tr.classList.contains("is-dirty")) {
            return;
        }
        if (input && input.value !== "") {
            tr.classList.add("is-dirty");
        }
    };

    MarksView.prototype.renderSummary = function (summary) {
        if (!this.dom.summaryStrip) {
            return;
        }
        this.dom.summaryStrip.textContent =
            "Rows: " + summary.rowCount +
            " | Valid: " + summary.validCount +
            " | Invalid: " + summary.invalidCount +
            " | Average total: " + formatNumber(summary.average);
    };

    MarksView.prototype.renderStudentOptions = function (students) {
        if (!this.dom.studentSelect) {
            return;
        }
        this.dom.studentSelect.innerHTML = "";

        var placeholder = this.doc.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Select a student";
        this.dom.studentSelect.appendChild(placeholder);

        students.forEach(function (student) {
            var option = this.doc.createElement("option");
            option.value = String(student.studentId);
            option.textContent = student.regNumber + " - " + student.fullName;
            this.dom.studentSelect.appendChild(option);
        }, this);

        var hasStudents = students.length > 0;
        this.dom.studentSelect.disabled = !hasStudents;
        if (this.dom.addRowSubmit) {
            this.dom.addRowSubmit.disabled = !hasStudents;
        }
        if (!hasStudents) {
            placeholder.textContent = "All enrolled students already have a row";
            placeholder.disabled = true;
            placeholder.selected = true;
        }
    };

    MarksView.prototype.showAddForm = function (visible) {
        if (!this.dom.addRowForm) {
            return;
        }
        this.dom.addRowForm.classList.toggle("visible", visible);
        this.dom.addRowForm.setAttribute("aria-hidden", String(!visible));
        if (visible && this.dom.studentSelect) {
            this.dom.studentSelect.focus();
        }
    };

    MarksView.prototype.showFeedback = function (type, message) {
        if (!this.dom.feedback) {
            return;
        }
        if (!message) {
            this.dom.feedback.className = "feedback";
            this.dom.feedback.textContent = "";
            return;
        }
        this.dom.feedback.className = "feedback visible feedback-" + type;
        this.dom.feedback.textContent = message;
    };

    MarksView.prototype.setSaveState = function (dirty) {
        if (!this.dom.saveState) {
            return;
        }
        this.dom.saveState.textContent = dirty ? "Unsaved changes" : "All changes saved";
        this.dom.saveState.className = dirty ? "save-state dirty" : "save-state clean";
    };

    MarksView.prototype.renderWorkflowStatus = function (state, count) {
        var element = this.dom.moduleWorkflowStatus;
        if (!element) {
            return;
        }
        var label = WORKFLOW_LABEL[state] || state || "Not loaded";
        if (count && state !== "NO_RESULTS") {
            label += " (" + count + ")";
        }
        element.textContent = label;
        element.className = "badge " + (WORKFLOW_BADGE[state] || "badge-info");
    };

    MarksView.prototype.setSubmitState = function (enabled, title) {
        var button = this.dom.submitButton;
        if (!button) {
            return;
        }
        button.disabled = !enabled;
        button.title = title || "";
    };

    MarksView.prototype.focusFirstInvalid = function (invalidRows) {
        if (!invalidRows.length || !this.dom.marksTableBody) {
            return;
        }
        var first = invalidRows[0];
        var field = Object.keys(first.errors)[0];
        if (!field) {
            return;
        }
        var tr = this.findRowElement(first.id);
        if (!tr) {
            return;
        }
        var input = tr.querySelector('input[data-field="' + field + '"]');
        if (input) {
            input.focus();
        }
    };

    namespace.MarksView = MarksView;
}(window.ExamHubMarks));
