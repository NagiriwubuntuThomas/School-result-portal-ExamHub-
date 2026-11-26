/*
 * ExamHub marks entry controller.
 *
 * Responsibility: connect model and view, handle events and trigger saves.
 * Business rules live in marks-model.js. Rendering lives in marks-view.js.
 */
window.ExamHubMarks = window.ExamHubMarks || {};

(function (namespace) {
    "use strict";

    function readConfig(body) {
        return {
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

    function readJsonResponse(response) {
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
    }

    function MarksController(options) {
        options = options || {};
        this.view = new namespace.MarksView(options.document || document);
        this.saveUrl = options.saveUrl || this.view.doc.body.getAttribute("data-save-url") || "";
        this.submitUrl = options.submitUrl || this.view.doc.body.getAttribute("data-submit-url") || "";
        this.model = null;
        this.editing = {};
    }

    MarksController.prototype.init = function () {
        var self = this;

        try {
            this.model = new namespace.MarksModel(readConfig(this.view.doc.body));
        } catch (error) {
            this.view.showFeedback("error", error.message);
            return;
        }

        var apiUrl = this.view.doc.body.getAttribute("data-api-url") || "";
        if (!apiUrl) {
            this.start();
            return;
        }

        this.view.showFeedback("info", "Loading marks sheet from the server...");
        fetch(apiUrl, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            return response.json();
        }).then(function (data) {
            self.model.setCatalog(data);
            // Drafts are kept, but loadModule() only restores them when the live data still matches.
            self.start();
            self.view.showFeedback("success", "Marks sheet loaded from the server.");
        }).catch(function (error) {
            self.view.showFeedback("error", "Could not load marks: " + error.message + ".");
        });
    };

    MarksController.prototype.start = function () {
        var modules = this.model.getModules();
        if (modules.length === 0) {
            this.view.showFeedback("error", "No modules are assigned to this lecturer.");
            return;
        }

        this.view.setModules(modules, modules[0].id);
        this.bindEvents();
        this.loadModule(modules[0].id, true);
    };

    MarksController.prototype.bindEvents = function () {
        var self = this;

        this.view.dom.moduleSelect.addEventListener("change", function () {
            var nextId = this.value;
            if (self.model.hasDirty() && !window.confirm("Discard unsaved changes and switch module?")) {
                this.value = String(self.model.moduleId);
                return;
            }
            self.loadModule(nextId);
        });

        this.view.dom.marksTableBody.addEventListener("input", function (event) {
            self.handleMarkInput(event);
        });

        this.view.dom.marksTableBody.addEventListener("click", function (event) {
            self.handleRowAction(event);
        });

        this.view.dom.addRowButton.addEventListener("click", function () {
            self.view.renderStudentOptions(self.model.availableStudents());
            self.view.showAddForm(true);
            self.view.showFeedback("info", "Choose a student to add an unsaved row.");
        });

        this.view.dom.addRowCancel.addEventListener("click", function () {
            self.view.showAddForm(false);
            self.view.showFeedback("info", "Add row cancelled.");
        });

        this.view.dom.addRowForm.addEventListener("submit", function (event) {
            self.handleAddRow(event);
        });

        this.view.dom.saveButton.addEventListener("click", function () {
            self.saveAll();
        });

        if (this.view.dom.submitButton) {
            this.view.dom.submitButton.addEventListener("click", function () {
                self.submitForReview();
            });
        }

        this.view.dom.cancelButton.addEventListener("click", function () {
            self.cancelChanges();
        });
    };

    MarksController.prototype.loadModule = function (moduleId, silent) {
        this.model.loadModule(moduleId);
        this.editing = {};
        this.view.showAddForm(false);
        this.refreshAll();

        if (!silent) {
            var module = this.model.getModule(moduleId);
            this.view.showFeedback("info", "Loaded " + module.code + " - " + module.name + ".");
        } else {
            this.view.showFeedback("info", "Select a module, then check or enter marks. Unsaved changes stay in this browser as a draft.");
        }
    };

    MarksController.prototype.refreshAll = function () {
        var self = this;
        var rows = this.model.getRows();
        var evaluations = {};
        var errors = {};

        rows.forEach(function (row) {
            evaluations[row.id] = self.model.evaluateRow(row);
            errors[row.id] = self.model.getRowErrors(row);
        });

        this.view.renderModuleInfo(this.model.getModule(this.model.moduleId), rows.length);
        this.view.renderTable(rows, evaluations, errors, this.editing);
        this.view.renderSummary(this.model.summarize());
        this.view.setSaveState(this.model.hasDirty());

        this.updateWorkflowControls();
    };

    MarksController.prototype.updateWorkflowControls = function () {
        var workflowState = this.model.getWorkflowState();
        this.view.renderWorkflowStatus(
            workflowState,
            this.model.getWorkflowCount(workflowState)
        );

        var submitState = this.getSubmitState(workflowState);
        this.view.setSubmitState(submitState.enabled, submitState.title);
    };

    MarksController.prototype.getSubmitState = function (workflowState) {
        if (this.model.hasDirty()) {
            return {
                enabled: false,
                title: "Save all changes before submitting."
            };
        }
        if (!this.submitUrl) {
            return {
                enabled: false,
                title: "Submit requires the live server."
            };
        }
        if (workflowState === "DRAFT" || workflowState === "REJECTED") {
            return {
                enabled: true,
                title: "Submit all saved results for registrar review."
            };
        }
        if (workflowState === "SUBMITTED") {
            return {
                enabled: false,
                title: "Already submitted and waiting for registrar review."
            };
        }
        if (workflowState === "APPROVED") {
            return {
                enabled: false,
                title: "All saved results are already approved."
            };
        }
        return {
            enabled: false,
            title: "No saved results to submit."
        };
    };

    MarksController.prototype.handleMarkInput = function (event) {
        var input = event.target;
        if (!input || input.tagName !== "INPUT") {
            return;
        }

        var field = input.getAttribute("data-field");
        var rowId = input.getAttribute("data-row-id");
        if (!field || !rowId || !this.model.updateMark(rowId, field, input.value)) {
            return;
        }

        var row = this.model.getRow(rowId);
        var evaluation = this.model.evaluateRow(row);
        var errors = this.model.getRowErrors(row);

        this.view.updateRow(rowId, evaluation, errors);
        this.view.renderSummary(this.model.summarize());
        this.view.setSaveState(this.model.hasDirty());
        this.updateWorkflowControls();
        this.model.persistDraft();
        this.view.showFeedback("info", "Marks recalculated. Unsaved changes are kept in this browser until you save.");
    };

    MarksController.prototype.handleRowAction = function (event) {
        var button = event.target.closest ? event.target.closest("button[data-action]") : null;
        if (!button || !this.view.dom.marksTableBody.contains(button)) {
            return;
        }

        var rowId = button.getAttribute("data-row-id");
        var action = button.getAttribute("data-action");

        if (action === "edit") {
            this.editing[rowId] = true;
            this.refreshAll();
            this.view.showFeedback("info", "Editing enabled for this row.");
            return;
        }

        if (action === "done") {
            delete this.editing[rowId];
            this.refreshAll();
            this.view.showFeedback("info", "Row editing closed. Changes are not saved yet.");
            return;
        }

        if (action === "delete") {
            if (this.model.deleteRow(rowId)) {
                delete this.editing[rowId];
                this.refreshAll();
                this.model.persistDraft();
                this.view.showFeedback("info", "Unsaved row removed.");
            } else {
                this.view.showFeedback("error", "Saved rows require an authorised delete operation.");
            }
        }
    };

    MarksController.prototype.handleAddRow = function (event) {
        event.preventDefault();

        var studentId = this.view.dom.studentSelect.value;
        if (!studentId) {
            this.view.showFeedback("error", "Select a student before adding a row.");
            return;
        }

        var row = this.model.addRow(studentId);
        if (!row) {
            this.view.showFeedback("error", "That student already has a row for this module.");
            return;
        }

        this.editing[row.id] = true;
        this.view.showAddForm(false);
        this.refreshAll();
        this.model.persistDraft();
        this.view.showFeedback("info", "Unsaved row added for " + row.studentName + ".");
    };

    MarksController.prototype.cancelChanges = function () {
        if (!this.model.hasDirty()) {
            this.view.showFeedback("info", "There are no unsaved changes.");
            return;
        }
        this.model.restore();
        this.editing = {};
        this.refreshAll();
        this.model.persistDraft();
        this.view.showFeedback("info", "Changes cancelled. Last saved marks restored.");
    };

    MarksController.prototype.saveAll = function () {
        var invalidRows = this.model.validateAll();
        if (invalidRows.length > 0) {
            this.refreshAll();
            this.view.focusFirstInvalid(invalidRows);
            this.view.showFeedback(
                "error",
                "Fix " + invalidRows.length + " invalid row(s) before saving. No marks were submitted."
            );
            return;
        }

        var payload = this.model.toPayload();
        var self = this;

        if (!this.saveUrl) {
            this.model.markSaved();
            this.editing = {};
            this.refreshAll();
            this.view.showFeedback(
                "success",
                "UI preview: all marks saved locally as a draft. MySQL save will be connected to a servlet later."
            );
            return;
        }

        this.view.dom.saveButton.disabled = true;
        this.view.showFeedback("info", "Saving marks...");

        fetch(this.saveUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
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
            self.model.markSaved();
            self.editing = {};
            self.refreshAll();
            self.view.showFeedback("success",
                    (data && data.message ? data.message + " " : "") +
                    "Submit for review when the class is ready.");
        }).catch(function (error) {
            self.view.showFeedback("error", (error.message || "Server error") + " No changes were saved.");
        }).finally(function () {
            self.view.dom.saveButton.disabled = false;
        });
    };

    MarksController.prototype.submitForReview = function () {
        var workflowState = this.model.getWorkflowState();
        var submitState = this.getSubmitState(workflowState);
        if (!submitState.enabled) {
            this.view.showFeedback("info", submitState.title);
            return;
        }

        var self = this;
        this.view.dom.submitButton.disabled = true;
        this.view.showFeedback("info", "Submitting " + this.model.getModule(this.model.moduleId).code + " for review...");

        fetch(this.submitUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ moduleId: Number(this.model.moduleId) })
        }).then(readJsonResponse).then(function (data) {
            self.model.markSubmitted();
            self.view.showFeedback("success", (data && data.message) || "Results submitted for review.");
        }).catch(function (error) {
            self.view.showFeedback("error", (error.message || "Server error") + " No results were submitted.");
        }).finally(function () {
            self.refreshAll();
        });
    };

    namespace.MarksController = MarksController;
    namespace.readMarksConfig = readConfig;

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "marks") {
            return;
        }
        var controller = new namespace.MarksController({ document: document });
        controller.init();
    });
}(window.ExamHubMarks));
