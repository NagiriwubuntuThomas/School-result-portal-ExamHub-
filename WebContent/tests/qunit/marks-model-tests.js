/*
 * ExamHub QUnit tests for the marks model.
 * These tests use the configured values from web.xml:
 * pass mark 50, first class 80, middle class 60, lower class 50.
 */
(function () {
    "use strict";

    function testConfig() {
        return {
            passMark: 50,
            caMax: 40,
            examMax: 60,
            firstClassMin: 80,
            middleClassMin: 60,
            lowerClassMin: 50,
            firstClassLabel: "FIRST_CLASS",
            middleClassLabel: "MIDDLE_CLASS",
            lowerClassLabel: "LOWER_CLASS",
            failedLabel: "FAILED"
        };
    }

    function newModel() {
        return new window.ExamHubMarks.MarksModel(testConfig());
    }

    QUnit.module("Marks model - mark validation");

    QUnit.test("CA boundary values 0 and 40 are accepted", function (assert) {
        assert.strictEqual(window.ExamHubMarks.markReason("0", 40), null, "0 is valid CA");
        assert.strictEqual(window.ExamHubMarks.markReason("40", 40), null, "40 is valid CA");

        var evaluation = newModel().evaluateRow({ caMark: "40", examMark: "60" });
        assert.strictEqual(evaluation.total, 100, "CA 40 plus exam 60 gives total 100");
    });

    QUnit.test("Exam boundary values 0 and 60 are accepted", function (assert) {
        assert.strictEqual(window.ExamHubMarks.markReason("0", 60), null, "0 is valid exam");
        assert.strictEqual(window.ExamHubMarks.markReason("60", 60), null, "60 is valid exam");
    });

    QUnit.test("CA above maximum is rejected", function (assert) {
        assert.strictEqual(window.ExamHubMarks.markReason("41", 40), "maximum", "41 is above 40");
        assert.strictEqual(window.ExamHubMarks.markReason("40.01", 40), "maximum", "40.01 is above 40");
    });

    QUnit.test("Exam above maximum is rejected", function (assert) {
        assert.strictEqual(window.ExamHubMarks.markReason("61", 60), "maximum", "61 is above 60");
        assert.strictEqual(window.ExamHubMarks.markReason("60.01", 60), "maximum", "60.01 is above 60");
    });

    QUnit.test("Negative marks are rejected", function (assert) {
        assert.strictEqual(window.ExamHubMarks.markReason("-1", 40), "negative", "negative CA rejected");
        assert.strictEqual(window.ExamHubMarks.markReason("-0.01", 60), "negative", "negative exam rejected");
    });

    QUnit.test("Required and format errors are returned", function (assert) {
        assert.strictEqual(window.ExamHubMarks.markReason("", 40), "required", "empty value is required");
        assert.strictEqual(window.ExamHubMarks.markReason("abc", 40), "format", "text is not a number");
    });

    QUnit.test("Invalid CA prevents total calculation", function (assert) {
        var evaluation = newModel().evaluateRow({ caMark: "45", examMark: "50" });
        assert.strictEqual(evaluation.caReason, "maximum", "CA error reason is returned");
        assert.strictEqual(evaluation.caValid, false, "CA is marked invalid");
        assert.strictEqual(evaluation.total, null, "no total is calculated");
        assert.strictEqual(evaluation.grade, null, "no grade is calculated");
    });

    QUnit.test("validateAll reports every invalid row", function (assert) {
        var model = newModel();
        model.rows = [
            { id: "a", caMark: "35", examMark: "52" },
            { id: "b", caMark: "41", examMark: "50" },
            { id: "c", caMark: "20", examMark: "61" }
        ];

        var invalid = model.validateAll();
        assert.strictEqual(invalid.length, 2, "two invalid rows are found");
        assert.strictEqual(invalid[0].errors.caMark, "maximum", "first error is CA maximum");
        assert.strictEqual(invalid[1].errors.examMark, "maximum", "second error is exam maximum");
    });

    QUnit.module("Marks model - totals, grades and pass status");

    QUnit.test("Total is CA plus exam", function (assert) {
        var evaluation = newModel().evaluateRow({ caMark: "35", examMark: "52" });
        assert.strictEqual(evaluation.total, 87, "35 + 52 = 87");
        assert.strictEqual(evaluation.grade, "FIRST_CLASS", "87 is first class");
        assert.strictEqual(evaluation.passed, true, "87 passes");
    });

    QUnit.test("First class boundary is 80", function (assert) {
        var model = newModel();
        assert.strictEqual(model.calculateGrade(80), "FIRST_CLASS", "80 is first class");
        assert.strictEqual(model.calculateGrade(79.99), "MIDDLE_CLASS", "79.99 is middle class");
        assert.strictEqual(model.calculateGrade(100), "FIRST_CLASS", "100 is first class");
    });

    QUnit.test("Middle class boundary is 60", function (assert) {
        var model = newModel();
        assert.strictEqual(model.calculateGrade(60), "MIDDLE_CLASS", "60 is middle class");
        assert.strictEqual(model.calculateGrade(59.99), "LOWER_CLASS", "59.99 is lower class");
    });

    QUnit.test("Lower class boundary is 50 and 49 fails", function (assert) {
        var model = newModel();
        assert.strictEqual(model.calculateGrade(50), "LOWER_CLASS", "50 is lower class");
        assert.strictEqual(model.calculateGrade(49.99), "FAILED", "49.99 fails");
        assert.strictEqual(model.calculateGrade(0), "FAILED", "0 fails");
    });

    QUnit.test("Pass mark boundary is 50", function (assert) {
        var model = newModel();
        assert.strictEqual(model.isPass(49), false, "49 fails");
        assert.strictEqual(model.isPass(50), true, "50 passes");
        assert.strictEqual(model.isPass(100), true, "100 passes");
    });
}());
