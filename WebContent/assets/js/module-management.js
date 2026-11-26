/*
 * ExamHub registrar module management page.
 *
 * All module and lecturer rows come from the registrar API. Create, update and
 * delete actions are saved through the same API using the authenticated session.
 * A module with enrolments is shown as "In use" and cannot be deleted.
 */
window.ExamHubModules = window.ExamHubModules || {};

(function (namespace) {
    "use strict";

    var CODE_PATTERN = /^[A-Za-z0-9_-]{2,20}$/;
    var MAX_CREDITS = 12;

    function byId(id) {
        return document.getElementById(id);
    }

    function setText(id, value) {
        var element = byId(id);
        if (element) {
            var text = value === null || value === undefined || value === "" ? "—" : String(value);
            element.textContent = text;
        }
    }

    function numberOr(value, fallback) {
        var number = Number(value);
        return isFinite(number) ? number : fallback;
    }

    function showFeedback(type, message) {
        var element = byId("moduleFeedback");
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

    function readJson(response) {
        return response.json().catch(function () {
            return {};
        }).then(function (data) {
            if (!response.ok) {
                throw new Error(data.message || data.error || ("HTTP " + response.status));
            }
            return data;
        });
    }

    function normalise(data) {
        return {
            modules: (data && Array.isArray(data.modules)) ? data.modules.map(function (row) {
                return {
                    id: row.id,
                    code: row.code || "",
                    name: row.name || "",
                    credits: numberOr(row.credits, 0),
                    lecturerId: row.lecturerId,
                    lecturerUsername: row.lecturerUsername || "",
                    enrollmentCount: numberOr(row.enrollmentCount, 0)
                };
            }) : [],
            lecturers: (data && Array.isArray(data.lecturers)) ? data.lecturers.map(function (row) {
                return {
                    id: row.id,
                    username: row.username || ("Lecturer " + row.id)
                };
            }) : [],
            summary: (data && data.summary) || {
                totalModules: (data && data.totalModules) || 0,
                withEnrollments: (data && data.withEnrollments) || 0,
                totalCredits: (data && data.totalCredits) || 0
            }
        };
    }

    function ModulesPage(documentRef) {
        this.doc = documentRef || document;
        this.body = this.doc.body;
        this.apiUrl = this.body.getAttribute("data-api-url") || "/ExamHub/api/registrar/modules";
        this.data = normalise(null);
        this.editing = null;
        this.searchTerm = "";
    }

    ModulesPage.prototype.init = function () {
        var self = this;

        var refresh = byId("refreshButton");
        if (refresh) {
            refresh.addEventListener("click", function () {
                self.load();
            });
        }

        var form = byId("moduleForm");
        if (form) {
            form.addEventListener("submit", function (event) {
                self.save(event);
            });
        }

        var reset = byId("resetModuleButton");
        if (reset) {
            reset.addEventListener("click", function () {
                self.resetForm();
                showFeedback("info", "The form is ready for a new module.");
            });
        }

        var search = byId("moduleSearch");
        if (search) {
            search.addEventListener("input", function () {
                self.searchTerm = search.value.trim().toLowerCase();
                self.renderTable();
            });
        }

        this.load();
    };

    ModulesPage.prototype.load = function (silent) {
        var self = this;
        if (!silent) {
            showFeedback("info", "Loading modules from the server...");
        }

        fetch(this.apiUrl, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            return readJson(response);
        }).then(function (data) {
            self.data = normalise(data);
            self.renderSummary();
            self.renderLecturerOptions();
            self.renderTable();
            if (!silent) {
                showFeedback("success", "Modules loaded from the server.");
            }
        }).catch(function (error) {
            showFeedback("error", "Could not load modules: " + error.message);
        });
    };

    ModulesPage.prototype.renderSummary = function () {
        var summary = this.data.summary;
        var total = numberOr(summary.totalModules, this.data.modules.length);
        var withEnrollments = numberOr(summary.withEnrollments, this.countWithEnrollments());

        setText("moduleCardTotal", total);
        setText("moduleCardEnrolled", withEnrollments);
        setText("moduleCardDeletable", Math.max(0, total - withEnrollments));
        setText("moduleCardCredits", summary.totalCredits);
    };

    ModulesPage.prototype.countWithEnrollments = function () {
        return this.data.modules.filter(function (module) {
            return module.enrollmentCount > 0;
        }).length;
    };

    ModulesPage.prototype.renderLecturerOptions = function () {
        var select = byId("moduleLecturer");
        if (!select) {
            return;
        }

        var selected = select.value;
        select.innerHTML = "";

        var placeholder = this.doc.createElement("option");
        placeholder.value = "";
        placeholder.textContent = this.data.lecturers.length === 0
                ? "No lecturer accounts available" : "Choose a lecturer";
        select.appendChild(placeholder);

        this.data.lecturers.forEach(function (lecturer) {
            var option = this.doc.createElement("option");
            option.value = String(lecturer.id);
            option.textContent = lecturer.username;
            select.appendChild(option);
        }, this);

        if (selected) {
            select.value = selected;
        }
    };

    ModulesPage.prototype.renderTable = function () {
        var self = this;
        var tableBody = byId("moduleTableBody");
        if (!tableBody) {
            return;
        }

        tableBody.innerHTML = "";
        var rows = this.data.modules.filter(function (module) {
            if (!self.searchTerm) {
                return true;
            }
            var haystack = (module.code + " " + module.name + " " + module.lecturerUsername).toLowerCase();
            return haystack.indexOf(self.searchTerm) !== -1;
        });

        rows.forEach(function (module) {
            var tr = self.doc.createElement("tr");
            tr.appendChild(createCell(self.doc, module.code));
            tr.appendChild(createCell(self.doc, module.name));
            tr.appendChild(createCell(self.doc, module.credits));
            tr.appendChild(createCell(self.doc, module.lecturerUsername));
            tr.appendChild(createCell(self.doc, module.enrollmentCount));

            var actionCell = self.doc.createElement("td");
            var edit = self.doc.createElement("button");
            edit.type = "button";
            edit.className = "btn btn-secondary btn-small";
            edit.textContent = "Edit";
            edit.setAttribute("data-edit-id", String(module.id));
            edit.addEventListener("click", function () {
                self.beginEdit(module);
            });
            actionCell.appendChild(edit);

            if (module.enrollmentCount === 0) {
                var remove = self.doc.createElement("button");
                remove.type = "button";
                remove.className = "btn btn-secondary btn-small";
                remove.style.marginLeft = "6px";
                remove.textContent = "Delete";
                remove.setAttribute("data-delete-id", String(module.id));
                remove.addEventListener("click", function () {
                    self.askDelete(module);
                });
                actionCell.appendChild(remove);
            } else {
                var inUse = self.doc.createElement("span");
                inUse.className = "preview-badge";
                inUse.style.marginLeft = "6px";
                inUse.textContent = "In use";
                actionCell.appendChild(inUse);
            }
            tr.appendChild(actionCell);
            tableBody.appendChild(tr);
        });

        if (rows.length === 0) {
            var empty = this.doc.createElement("tr");
            var cell = createCell(this.doc,
                    this.data.modules.length === 0
                            ? "No modules are recorded yet."
                            : "No modules match this search.", "empty-state");
            cell.colSpan = 6;
            empty.appendChild(cell);
            tableBody.appendChild(empty);
        }
    };

    ModulesPage.prototype.beginEdit = function (module) {
        this.editing = module.id;
        setText("moduleFormMode", "Editing " + module.code + ". Changes are saved to the server.");
        setText("moduleFormHeading", "Edit Module");

        var code = byId("moduleCode");
        var name = byId("moduleName");
        var credits = byId("moduleCredits");
        var lecturer = byId("moduleLecturer");
        var save = byId("saveModuleButton");

        if (code) {
            code.value = module.code;
        }
        if (name) {
            name.value = module.name;
        }
        if (credits) {
            credits.value = String(module.credits);
        }
        if (lecturer) {
            lecturer.value = String(module.lecturerId);
        }
        if (save) {
            save.textContent = "Update Module";
        }
        showFeedback("info", "Editing " + module.code + ". Clear the form to add a new module.");
    };

    ModulesPage.prototype.resetForm = function () {
        this.editing = null;
        var form = byId("moduleForm");
        if (form) {
            form.reset();
        }
        setText("moduleFormHeading", "Add or Edit Module");
        setText("moduleFormMode", "Create a new module, or choose Edit in the table below.");

        var credits = byId("moduleCredits");
        if (credits) {
            credits.value = "3";
        }
        var save = byId("saveModuleButton");
        if (save) {
            save.textContent = "Add Module";
            save.disabled = false;
        }
    };

    ModulesPage.prototype.validateForm = function () {
        var codeElement = byId("moduleCode");
        var nameElement = byId("moduleName");
        var creditsElement = byId("moduleCredits");
        var lecturerElement = byId("moduleLecturer");

        var code = codeElement ? codeElement.value.trim().toUpperCase() : "";
        var name = nameElement ? nameElement.value.trim() : "";
        var credits = creditsElement ? Number(creditsElement.value) : 0;
        var lecturerId = lecturerElement ? Number(lecturerElement.value) : 0;

        if (!CODE_PATTERN.test(code)) {
            return { error: "Use 2 to 20 letters, numbers, hyphens or underscores for the module code." };
        }
        if (!name || name.length > 100) {
            return { error: "Enter a module name of 100 characters or fewer." };
        }
        if (!isFinite(credits) || credits % 1 !== 0 || credits < 1 || credits > MAX_CREDITS) {
            return { error: "Credits must be a whole number from 1 to " + MAX_CREDITS + "." };
        }
        if (!isFinite(lecturerId) || lecturerId <= 0) {
            return { error: "Choose a lecturer for this module." };
        }
        return {
            code: code,
            name: name,
            credits: credits,
            lecturerId: lecturerId
        };
    };

    ModulesPage.prototype.save = function (event) {
        event.preventDefault();
        var self = this;
        var values = this.validateForm();
        if (values.error) {
            showFeedback("error", values.error);
            return;
        }

        var payload = {
            action: this.editing ? "UPDATE" : "CREATE",
            code: values.code,
            name: values.name,
            credits: values.credits,
            lecturerId: values.lecturerId
        };
        if (this.editing) {
            payload.moduleId = this.editing;
        }

        var save = byId("saveModuleButton");
        if (save) {
            save.disabled = true;
        }
        showFeedback("info", "Saving module...");

        fetch(this.apiUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        }).then(function (response) {
            return readJson(response);
        }).then(function (data) {
            self.resetForm();
            self.load(true);
            showFeedback("success", data.message || "Module saved.");
        }).catch(function (error) {
            showFeedback("error", "Save failed: " + error.message);
        }).then(function () {
            if (save) {
                save.disabled = false;
            }
        });
    };

    ModulesPage.prototype.askDelete = function (module) {
        var self = this;
        if (module.enrollmentCount > 0) {
            showFeedback("error", module.code + " has enrolled students and cannot be deleted.");
            return;
        }
        if (!window.confirm("Delete module " + module.code + " (" + module.name + ")?")) {
            return;
        }

        showFeedback("info", "Deleting " + module.code + "...");
        fetch(this.apiUrl, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                action: "DELETE",
                moduleId: module.id
            })
        }).then(function (response) {
            return readJson(response);
        }).then(function (data) {
            if (self.editing === module.id) {
                self.resetForm();
            }
            self.load(true);
            showFeedback("success", data.message || "Module deleted.");
        }).catch(function (error) {
            showFeedback("error", "Delete failed: " + error.message);
        });
    };

    namespace.ModulesPage = ModulesPage;

    document.addEventListener("DOMContentLoaded", function () {
        var body = document.body;
        if (!body || body.getAttribute("data-page") !== "registrar-modules") {
            return;
        }
        var page = new namespace.ModulesPage(document);
        page.init();
    });
}(window.ExamHubModules));
