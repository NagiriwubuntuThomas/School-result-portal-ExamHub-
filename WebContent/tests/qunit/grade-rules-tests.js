/*
 * ExamHub QUnit tests for the student results module.
 * The weighted-average helper is tested as a pure function, without DOM code.
 */
(function () {
    "use strict";

    QUnit.module("Student results - credit-weighted average");

    QUnit.test("Weighted average uses the real credit values", function (assert) {
        var rows = [
            { total: 87, credits: 3 },
            { total: 80, credits: 4 }
        ];

        var average = window.ExamHubStudent.calculateWeightedAverage(rows);
        assert.strictEqual(Number(average.toFixed(2)), 83, "(87x3 + 80x4) / 7 = 83");
    });

    QUnit.test("Weighted average returns null when no valid credits exist", function (assert) {
        var average = window.ExamHubStudent.calculateWeightedAverage([
            { total: 87, credits: null },
            { total: 80, credits: 0 }
        ]);
        assert.strictEqual(average, null, "no credit total means no average");
    });

    QUnit.test("Weighted average ignores rows without a total", function (assert) {
        var average = window.ExamHubStudent.calculateWeightedAverage([
            { total: null, credits: 4 },
            { total: 50, credits: 2 }
        ]);
        assert.strictEqual(average, 50, "only the completed module is counted");
    });

    QUnit.module("Student results - API row normalisation");

    QUnit.test("API rows are converted to numbers and booleans", function (assert) {
        var rows = window.ExamHubStudent.normaliseStudentRows([{
            moduleCode: "AWP401",
            moduleName: "Advanced Web Programming",
            credits: "3",
            caMark: "35",
            examMark: "52",
            total: "87",
            grade: "FIRST_CLASS",
            passed: "true"
        }]);

        assert.strictEqual(rows.length, 1, "one row is returned");
        assert.strictEqual(rows[0].credits, 3, "credits become a number");
        assert.strictEqual(rows[0].total, 87, "total becomes a number");
        assert.strictEqual(rows[0].passed, true, "passed becomes a boolean");
    });
}());
