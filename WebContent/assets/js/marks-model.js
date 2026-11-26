/*
 * ExamHub marks entry model.
 *
 * Responsibility: data only.
 * This file contains no DOM code. The controller supplies configuration,
 * including pass mark and grade boundaries from servlet initialisation
 * parameters. In this UI stage those values are placed on <body> so the page
 * can be tested before the servlet layer exists.
 */
window.ExamHubMarks = window.ExamHubMarks || {};

(function (namespace) {
    "use strict";

    var STORAGE_PREFIX = "examhub.marks.draft.";
    var NUMBER_PATTERN = /^-?\d+(\.\d{1,2})?$/;

    var CATALOG = {
        modules: [
            { id: "1", code: "AWP401", name: "Advanced Web Programming", credits: 3 },
            { id: "2", code: "DBM401", name: "Database Management Systems", credits: 4 },
            { id: "3", code: "SAD401", name: "System Analysis and Design", credits: 3 },
            { id: "4", code: "NWS401", name: "Networking Systems", credits: 2 }
        ],
        students: [
            { studentId: 6, regNumber: "ULK/2026/001", fullName: "Thomas Dev", programme: "Software Engineering" },
            { studentId: 7, regNumber: "ULK/2026/002", fullName: "Alice Ishimwe", programme: "Software Engineering" },
            { studentId: 8, regNumber: "ULK/2026/003", fullName: "Gracie Dev", programme: "Software Engineering" },
            { studentId: 9, regNumber: "ULK/2026/004", fullName: "Imanzi Aline", programme: "Software Engineering" },
            { studentId: 10, regNumber: "ULK/2026/005", fullName: "Mugisha Dylan", programme: "Software Engineering" },
            { studentId: 11, regNumber: "ULK/2026/006", fullName: "Niyonsaba Erica", programme: "Software Engineering" },
            { studentId: 12, regNumber: "ULK/2026/007", fullName: "Uwase Bella", programme: "Software Engineering" },
            { studentId: 13, regNumber: "ULK/2026/008", fullName: "Kwizera Brian", programme: "Software Engineering" }
        ],
        results: {
            "1": [
                { studentId: 6, ca: 35, exam: 52 },
                { studentId: 7, ca: 38, exam: 55 },
                { studentId: 8, ca: 31, exam: 49 },
                { studentId: 9, ca: 38, exam: 57 },
                { studentId: 10, ca: 32, exam: 45 },
                { studentId: 11, ca: 26, exam: 28 },
                { studentId: 12, ca: 20, exam: 22 },
                { studentId: 13, ca: 36, exam: 54 }
            ],
            "2": [
                { studentId: 6, ca: 32, exam: 55 },
                { studentId: 7, ca: 34, exam: 51 },
                { studentId: 8, ca: 35, exam: 54 },
                { studentId: 9, ca: 39, exam: 58 },
                { studentId: 10, ca: 30, exam: 44 },
                { studentId: 11, ca: 25, exam: 27 },
                { studentId: 12, ca: 18, exam: 20 },
                { studentId: 13, ca: 30, exam: 43 }
            ],
            "3": [
                { studentId: 6, ca: 30, exam: 50 },
                { studentId: 7, ca: 29, exam: 53 },
                { studentId: 8, ca: 33, exam: 52 },
                { studentId: 9, ca: 37, exam: 56 },
                { studentId: 10, ca: 33, exam: 46 },
                { studentId: 11, ca: 24, exam: 26 },
                { studentId: 12, ca: 22, exam: 23 },
                { studentId: 13, ca: 25, exam: 27 }
            ],
            "4": [
                { studentId: 6, ca: 36, exam: 48 },
                { studentId: 7, ca: 37, exam: 56 },
                { studentId: 8, ca: 39, exam: 57 },
                { studentId: 9, ca: 40, exam: 60 },
                { studentId: 10, ca: 31, exam: 43 },
                { studentId: 11, ca: 27, exam: 29 },
                { studentId: 12, ca: 19, exam: 21 },
                { studentId: 13, ca: 15, exam: 18 }
            ]
        }
    };

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    /* Converts the lecturer API response into the shape used by this model. */
    function normaliseCatalog(data) {
        if (!data || !Array.isArray(data.modules) || !Array.isArray(data.students)) {
            throw new Error("The marks API did not return modules and students.");
        }

        var modules = data.modules.map(function (module) {
            return {
                id: String(module.id),
                code: String(module.code || ""),
                name: String(module.name || ""),
                credits: Number(module.credits)
            };
        });

        var students = data.students.map(function (student) {
            return {
                studentId: Number(student.studentId),
                regNumber: String(student.regNumber || ""),
                fullName: String(student.fullName || ""),
                programme: String(student.programme || "")
            };
        });

        var results = {};
        modules.forEach(function (module) {
            results[module.id] = [];
        });

        (Array.isArray(data.rows) ? data.rows : []).forEach(function (row) {
            var moduleId = String(row.moduleId);
            if (!results[moduleId]) {
                results[moduleId] = [];
            }
            results[moduleId].push({
                studentId: Number(row.studentId),
                ca: row.caMark,
                exam: row.examMark,
                workflowStatus: row.workflowStatus || null
            });
        });

        return { modules: modules, students: students, results: results };
    }

    function requiredNumber(config, key, label) {
        var value = Number(config[key]);
        if (!isFinite(value)) {
            throw new Error("Missing or invalid configuration value: " + label);
        }
        return value;
    }

    function requiredText(config, key, label) {
        var value = config[key];
        if (typeof value !== "string" || value.trim() === "") {
            throw new Error("Missing or invalid configuration value: " + label);
        }
        return value.trim();
    }

    function normaliseConfig(config) {
        config = config || {};
        return {
            passMark: requiredNumber(config, "passMark", "pass mark"),
            caMax: requiredNumber(config, "caMax", "CA maximum"),
            examMax: requiredNumber(config, "examMax", "exam maximum"),
            firstClassMin: requiredNumber(config, "firstClassMin", "first class minimum"),
            middleClassMin: requiredNumber(config, "middleClassMin", "middle class minimum"),
            lowerClassMin: requiredNumber(config, "lowerClassMin", "lower class minimum"),
            firstClassLabel: requiredText(config, "firstClassLabel", "first class label"),
            middleClassLabel: requiredText(config, "middleClassLabel", "middle class label"),
            lowerClassLabel: requiredText(config, "lowerClassLabel", "lower class label"),
            failedLabel: requiredText(config, "failedLabel", "failed label")
        };
    }

    /*
     * Returns a reason code, not a DOM message. This keeps the model free of
     * presentation concerns. The view converts reason codes into text.
     */
    function markReason(rawValue, maximum) {
        var value = rawValue === null || rawValue === undefined ? "" : String(rawValue).trim();

        if (value === "") {
            return "required";
        }
        if (!NUMBER_PATTERN.test(value)) {
            return "format";
        }

        var number = Number(value);
        if (!isFinite(number)) {
            return "number";
        }
        if (number < 0) {
            return "negative";
        }
        if (number > maximum) {
            return "maximum";
        }
        return null;
    }

    function numberOrNull(rawValue) {
        var value = String(rawValue === null || rawValue === undefined ? "" : rawValue).trim();
        if (!NUMBER_PATTERN.test(value)) {
            return null;
        }
        var number = Number(value);
        return isFinite(number) ? number : null;
    }

    function MarksModel(config) {
        this.config = normaliseConfig(config);
        this.catalog = CATALOG;
        this.moduleId = null;
        this.rows = [];
        this.savedRows = [];
        this.nextDraftId = 1;
    }

    MarksModel.prototype.setCatalog = function (catalog) {
        this.catalog = normaliseCatalog(catalog);
        this.moduleId = null;
        this.rows = [];
        this.savedRows = [];
    };

    MarksModel.prototype.getModules = function () {
        return clone(this.catalog.modules);
    };

    MarksModel.prototype.getStudents = function () {
        return clone(this.catalog.students);
    };

    MarksModel.prototype.getModule = function (moduleId) {
        var id = String(moduleId);
        var found = null;
        this.getModules().forEach(function (module) {
            if (module.id === id) {
                found = module;
            }
        });
        return found;
    };

    MarksModel.prototype.getRows = function () {
        return clone(this.rows);
    };

    MarksModel.prototype.getRow = function (id) {
        var found = null;
        this.rows.forEach(function (row) {
            if (row.id === id) {
                found = row;
            }
        });
        return found;
    };

    MarksModel.prototype.buildInitialRows = function (moduleId) {
        var self = this;
        var marksById = {};

        (this.catalog.results[moduleId] || []).forEach(function (mark) {
            marksById[mark.studentId] = mark;
        });

        return this.catalog.students.map(function (student) {
            var mark = marksById[student.studentId];
            return {
                id: "student-" + student.studentId,
                studentId: student.studentId,
                regNumber: student.regNumber,
                studentName: student.fullName,
                caMark: mark ? mark.ca : "",
                examMark: mark ? mark.exam : "",
                workflowStatus: mark && mark.workflowStatus ? mark.workflowStatus : null,
                isDraft: false,
                dirty: false
            };
        });
    };

    /* A signature lets a local draft be restored only while server data is unchanged. */
    MarksModel.prototype.signatureForRows = function (rows) {
        return JSON.stringify((rows || []).map(function (row) {
            return [
                String(row.studentId),
                String(row.regNumber || ""),
                String(row.studentName || ""),
                row.caMark === null || row.caMark === undefined ? "" : String(row.caMark),
                row.examMark === null || row.examMark === undefined ? "" : String(row.examMark),
                String(row.workflowStatus || "")
            ];
        }));
    };

    MarksModel.prototype.getServerSignature = function () {
        return this.signatureForRows(this.buildInitialRows(this.moduleId));
    };

    MarksModel.prototype.readDraft = function (moduleId) {
        try {
            var raw = window.localStorage.getItem(STORAGE_PREFIX + moduleId);
            if (!raw) {
                return null;
            }
            var draft = JSON.parse(raw);
            if (!draft || String(draft.moduleId) !== String(moduleId)
                    || !draft.signature || !Array.isArray(draft.rows)
                    || !Array.isArray(draft.baseline)) {
                return null;
            }
            return draft;
        } catch (error) {
            return null;
        }
    };

    MarksModel.prototype.loadModule = function (moduleId) {
        var self = this;
        this.moduleId = String(moduleId);

        var baseRows = this.buildInitialRows(this.moduleId);
        var expectedSignature = this.signatureForRows(baseRows);
        var draft = this.readDraft(this.moduleId);
        var useDraft = draft && draft.signature === expectedSignature;

        if (draft && !useDraft) {
            this.clearDraft(this.moduleId);
        }

        this.rows = clone(useDraft ? draft.rows : baseRows);
        this.savedRows = clone(useDraft ? draft.baseline : baseRows);

        this.nextDraftId = 1;
        this.rows.forEach(function (row) {
            var match = /^draft-(\d+)$/.exec(String(row.id));
            if (match) {
                self.nextDraftId = Math.max(self.nextDraftId, Number(match[1]) + 1);
            }
        });

        return this.getRows();
    };

    MarksModel.prototype.updateMark = function (id, field, value) {
        if (field !== "caMark" && field !== "examMark") {
            return false;
        }
        var row = this.getRow(id);
        if (!row) {
            return false;
        }
        row[field] = value;
        row.dirty = true;
        return true;
    };

    MarksModel.prototype.hasStudent = function (studentId) {
        var id = Number(studentId);
        var found = false;
        this.rows.forEach(function (row) {
            if (Number(row.studentId) === id) {
                found = true;
            }
        });
        return found;
    };

    MarksModel.prototype.availableStudents = function () {
        var self = this;
        return this.catalog.students.filter(function (student) {
            return !self.hasStudent(student.studentId);
        });
    };

    MarksModel.prototype.addRow = function (studentId) {
        if (this.hasStudent(studentId)) {
            return null;
        }

        var added = null;
        this.catalog.students.forEach(function (student) {
            if (student.studentId === Number(studentId)) {
                added = student;
            }
        });
        if (!added) {
            return null;
        }

        var row = {
            id: "draft-" + this.nextDraftId++,
            studentId: added.studentId,
            regNumber: added.regNumber,
            studentName: added.fullName,
            caMark: "",
            examMark: "",
            isDraft: true,
            dirty: true
        };
        this.rows.push(row);
        return clone(row);
    };

    MarksModel.prototype.deleteRow = function (id) {
        var row = this.getRow(id);
        if (!row || !row.isDraft) {
            return false;
        }
        this.rows = this.rows.filter(function (item) {
            return item.id !== id;
        });
        return true;
    };

    MarksModel.prototype.evaluateRow = function (row) {
        var caReason = markReason(row.caMark, this.config.caMax);
        var examReason = markReason(row.examMark, this.config.examMax);
        var caValue = caReason ? null : numberOrNull(row.caMark);
        var examValue = examReason ? null : numberOrNull(row.examMark);

        var total = null;
        var grade = null;
        var passed = null;

        if (caValue !== null && examValue !== null) {
            total = caValue + examValue;
            grade = this.calculateGrade(total);
            passed = total >= this.config.passMark;
        }

        return {
            caReason: caReason,
            examReason: examReason,
            caValid: caReason === null,
            examValid: examReason === null,
            total: total,
            grade: grade,
            passed: passed
        };
    };

    MarksModel.prototype.calculateGrade = function (total) {
        var value = Number(total);
        if (!isFinite(value)) {
            return this.config.failedLabel;
        }
        if (value >= this.config.firstClassMin) {
            return this.config.firstClassLabel;
        }
        if (value >= this.config.middleClassMin) {
            return this.config.middleClassLabel;
        }
        if (value >= this.config.lowerClassMin) {
            return this.config.lowerClassLabel;
        }
        return this.config.failedLabel;
    };

    MarksModel.prototype.isPass = function (total) {
        return Number(total) >= this.config.passMark;
    };

    MarksModel.prototype.getRowErrors = function (row) {
        var evaluation = this.evaluateRow(row);
        var errors = {};

        if (evaluation.caReason) {
            errors.caMark = evaluation.caReason;
        }
        if (evaluation.examReason) {
            errors.examMark = evaluation.examReason;
        }
        return errors;
    };

    MarksModel.prototype.validateAll = function () {
        var self = this;
        var invalid = [];
        this.rows.forEach(function (row) {
            var errors = self.getRowErrors(row);
            if (Object.keys(errors).length > 0) {
                invalid.push({ id: row.id, errors: errors });
            }
        });
        return invalid;
    };

    MarksModel.prototype.summarize = function () {
        var self = this;
        var validCount = 0;
        var invalidCount = 0;
        var totalSum = 0;
        var totalCount = 0;

        this.rows.forEach(function (row) {
            var evaluation = self.evaluateRow(row);
            if (evaluation.caValid && evaluation.examValid) {
                validCount += 1;
                totalSum += evaluation.total;
                totalCount += 1;
            } else {
                invalidCount += 1;
            }
        });

        return {
            rowCount: this.rows.length,
            validCount: validCount,
            invalidCount: invalidCount,
            average: totalCount === 0 ? null : totalSum / totalCount
        };
    };

    MarksModel.prototype.hasDirty = function () {
        var dirty = false;
        this.rows.forEach(function (row) {
            if (row.dirty || row.isDraft) {
                dirty = true;
            }
        });
        return dirty;
    };

    MarksModel.prototype.restore = function () {
        this.rows = clone(this.savedRows);
    };

    MarksModel.prototype.syncCatalogFromRows = function () {
        var id = String(this.moduleId);
        this.catalog.results[id] = this.savedRows.map(function (row) {
            return {
                studentId: Number(row.studentId),
                ca: row.caMark,
                exam: row.examMark,
                workflowStatus: row.workflowStatus || null
            };
        });
    };

    MarksModel.prototype.markSaved = function () {
        this.savedRows = clone(this.rows);
        this.savedRows.forEach(function (row) {
            if (row.dirty || row.isDraft) {
                row.workflowStatus = "DRAFT";
            }
            row.dirty = false;
            row.isDraft = false;
        });
        this.rows = clone(this.savedRows);
        this.syncCatalogFromRows();
        this.persistDraft();
    };

    MarksModel.prototype.markSubmitted = function () {
        this.rows.forEach(function (row) {
            if (row.workflowStatus === "DRAFT" || row.workflowStatus === "REJECTED") {
                row.workflowStatus = "SUBMITTED";
            }
        });
        this.savedRows = clone(this.rows);
        this.syncCatalogFromRows();
        this.persistDraft();
    };

    MarksModel.prototype.getWorkflowState = function () {
        var seen = {};
        this.rows.forEach(function (row) {
            if (row.workflowStatus) {
                seen[row.workflowStatus] = true;
            }
        });
        if (seen.SUBMITTED) {
            return "SUBMITTED";
        }
        if (seen.REJECTED) {
            return "REJECTED";
        }
        if (seen.DRAFT) {
            return "DRAFT";
        }
        if (seen.APPROVED) {
            return "APPROVED";
        }
        return "NO_RESULTS";
    };

    MarksModel.prototype.getWorkflowCount = function (state) {
        var count = 0;
        this.rows.forEach(function (row) {
            if (row.workflowStatus === state) {
                count += 1;
            }
        });
        return count;
    };

    MarksModel.prototype.persistDraft = function () {
        if (this.moduleId === null || this.moduleId === undefined) {
            return;
        }
        try {
            window.localStorage.setItem(
                STORAGE_PREFIX + this.moduleId,
                JSON.stringify({
                    moduleId: this.moduleId,
                    signature: this.getServerSignature(),
                    rows: this.rows,
                    baseline: this.savedRows
                })
            );
        } catch (error) {
            // Local draft storage is optional. Server persistence remains authoritative.
        }
    };

    MarksModel.prototype.clearDraft = function (moduleId) {
        var id = moduleId === undefined || moduleId === null ? this.moduleId : moduleId;
        if (id === null || id === undefined) {
            return;
        }
        try {
            window.localStorage.removeItem(STORAGE_PREFIX + id);
        } catch (error) {
            // Ignore storage failures in private browsing modes.
        }
    };

    MarksModel.prototype.toPayload = function () {
        return {
            moduleId: Number(this.moduleId),
            grading: {
                passMark: this.config.passMark,
                firstClassMin: this.config.firstClassMin,
                middleClassMin: this.config.middleClassMin,
                lowerClassMin: this.config.lowerClassMin
            },
            rows: this.rows.map(function (row) {
                return {
                    studentId: row.studentId,
                    regNumber: row.regNumber,
                    caMark: Number(row.caMark),
                    examMark: Number(row.examMark)
                };
            })
        };
    };

    namespace.MarksModel = MarksModel;
    namespace.markReason = markReason;
    namespace.normaliseMarksCatalog = normaliseCatalog;
}(window.ExamHubMarks));
