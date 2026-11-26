/*
 * ExamHub lecturer dashboard.
 * Loads modules, saved results and SQL summary counts from the lecturer API,
 * then renders the live cards, tables and grade chart.
 */
window.ExamHubLecturerDashboard = window.ExamHubLecturerDashboard || {};

(function (namespace) {
    "use strict";

    var BADGE_CLASS = {
        FIRST_CLASS: "badge-success",
        MIDDLE_CLASS: "badge-info",
        LOWER_CLASS: "badge-warning",
        FAILED: "badge-danger"
    };

    var CHART_COLOURS = {
        FIRST_CLASS: "#16A34A",
        MIDDLE_CLASS: "#2563EB",
        LOWER_CLASS: "#F59E0B",
        FAILED: "#DC2626"
    };

    function byId(id) {
        return document.getElementById(id);
    }

    function numberOr(value, fallback) {
        var number = Number(value);
        return isFinite(number) ? number : fallback;
    }

    function formatNumber(value) {
        var number = numberOr(value, null);
        return number === null ? "—" : number.toFixed(2);
    }

    function formatPercent(value) {
        var number = numberOr(value, null);
        return number === null ? "—" : number.toFixed(1) + "%";
    }

    function escapeHtml(value) {
        return String(value === null || value === undefined ? "" : value)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;")
                .replace(/"/g, "&quot;")
                .replace(/'/g, "&#39;");
    }

    function badgeClass(grade) {
        return BADGE_CLASS[String(grade || "").toUpperCase()] || "badge-info";
    }

    function friendlyGrade(label, fallback) {
        if (!label) {
            return fallback;
        }
        return String(label).toLowerCase().replace(/_/g, " ")
                .replace(/\b\w/g, function (ch) {
                    return ch.toUpperCase();
                });
    }

    function showFeedback(type, message) {
        var element = byId("lecturerFeedback");
        if (!element) {
            return;
        }
        element.className = "feedback visible feedback-" + type;
        element.textContent = message;
    }

    function setText(id, value) {
        var element = byId(id);
        if (element) {
            element.textContent = value;
        }
    }

    function normalise(data) {
        return {
            modules: (data && Array.isArray(data.modules) ? data.modules : []).map(function (module) {
                return {
                    id: Number(module.id),
                    code: String(module.code || ""),
                    name: String(module.name || ""),
                    credits: numberOr(module.credits, 0)
                };
            }),
            students: (data && Array.isArray(data.students) ? data.students : []),
            rows: (data && Array.isArray(data.rows) ? data.rows : []).map(function (row) {
                return {
                    studentId: Number(row.studentId),
                    regNumber: String(row.regNumber || ""),
                    studentName: String(row.studentName || ""),
                    moduleId: Number(row.moduleId),
                    moduleCode: String(row.moduleCode || ""),
                    moduleName: String(row.moduleName || ""),
                    credits: numberOr(row.credits, 0),
                    caMark: numberOr(row.caMark, null),
                    examMark: numberOr(row.examMark, null),
                    total: numberOr(row.total, null),
                    grade: String(row.grade || ""),
                    passed: row.passed === true || row.passed === "true"
                };
            }),
            summary: (data && data.summary) || {}
        };
    }

    function renderStats(data) {
        var summary = data.summary;
        setText("lecturerModules",
                summary.modules !== undefined ? summary.modules : data.modules.length);
        setText("lecturerStudents",
                summary.students !== undefined ? summary.students : data.students.length);
        setText("lecturerResults",
                summary.results !== undefined ? summary.results : data.rows.length);
        setText("lecturerPending",
                summary.pending !== undefined ? summary.pending : 0);
    }

    function renderModules(data) {
        var body = byId("lecturerModulesBody");
        if (!body) {
            return;
        }

        if (data.modules.length === 0) {
            body.innerHTML = "<tr><td colspan=\"5\">No modules are assigned to this lecturer.</td></tr>";
            return;
        }

        body.innerHTML = data.modules.map(function (module) {
            var count = data.rows.filter(function (row) {
                return row.moduleId === module.id;
            }).length;

            return "<tr>"
                    + "<td class=\"code-cell\">" + escapeHtml(module.code) + "</td>"
                    + "<td>" + escapeHtml(module.name) + "</td>"
                    + "<td>" + escapeHtml(module.credits) + "</td>"
                    + "<td>" + count + "</td>"
                    + "<td><div class=\"table-actions\">"
                    + "<a class=\"btn btn-primary btn-small\" href=\"marks-entry.html\">Enter marks</a>"
                    + "<a class=\"btn btn-secondary btn-small\" href=\"class-results.html\">Class results</a>"
                    + "</div></td>"
                    + "</tr>";
        }).join("");
    }

    function renderRecentResults(rows) {
        var body = byId("lecturerResultsBody");
        if (!body) {
            return;
        }

        if (rows.length === 0) {
            body.innerHTML = "<tr><td colspan=\"7\">No saved results yet.</td></tr>";
            return;
        }

        body.innerHTML = rows.slice(0, 6).map(function (row) {
            return "<tr>"
                    + "<td class=\"code-cell\">" + escapeHtml(row.regNumber) + "</td>"
                    + "<td>" + escapeHtml(row.studentName) + "</td>"
                    + "<td>" + escapeHtml(row.moduleCode) + "</td>"
                    + "<td>" + formatNumber(row.caMark) + "</td>"
                    + "<td>" + formatNumber(row.examMark) + "</td>"
                    + "<td>" + formatNumber(row.total) + "</td>"
                    + "<td><span class=\"badge " + badgeClass(row.grade) + "\">"
                    + escapeHtml(row.grade) + "</span></td>"
                    + "</tr>";
        }).join("");
    }

    function renderActivity(data) {
        var list = byId("lecturerActivityList");
        if (!list) {
            return;
        }

        if (data.modules.length === 0) {
            list.innerHTML = "<li class=\"activity-item\">No assigned modules to summarise.</li>";
            return;
        }

        list.innerHTML = data.modules.map(function (module) {
            var rows = data.rows.filter(function (row) {
                return row.moduleId === module.id;
            });
            var totals = rows.map(function (row) {
                return row.total;
            }).filter(function (value) {
                return value !== null;
            });
            var average = totals.length === 0
                    ? null
                    : totals.reduce(function (sum, value) {
                        return sum + value;
                    }, 0) / totals.length;
            var passed = rows.filter(function (row) {
                return row.passed;
            }).length;
            var rate = rows.length === 0 ? null : (passed / rows.length) * 100;

            return "<li class=\"activity-item\">"
                    + "<div class=\"activity-title\">"
                    + escapeHtml(module.code) + " · " + escapeHtml(module.name)
                    + "</div>"
                    + "<div class=\"activity-meta\">"
                    + rows.length + " result(s) · average " + formatNumber(average)
                    + " · pass rate " + formatPercent(rate)
                    + "</div>"
                    + "</li>";
        }).join("");
    }

    function renderChart(data) {
        var canvas = byId("lecturerGradeChart");
        var empty = byId("lecturerGradeEmpty");
        if (!canvas) {
            return;
        }

        if (data.rows.length === 0) {
            canvas.hidden = true;
            if (empty) {
                empty.hidden = false;
            }
            return;
        }

        var body = document.body;
        var labels = [
            friendlyGrade(body.getAttribute("data-grade-first-label"), "First Class"),
            friendlyGrade(body.getAttribute("data-grade-middle-label"), "Middle Class"),
            friendlyGrade(body.getAttribute("data-grade-lower-label"), "Lower Class"),
            friendlyGrade(body.getAttribute("data-grade-failed-label"), "Failed")
        ];
        var grades = ["FIRST_CLASS", "MIDDLE_CLASS", "LOWER_CLASS", "FAILED"];
        var counts = grades.map(function (grade) {
            return data.rows.filter(function (row) {
                return row.grade.toUpperCase() === grade;
            }).length;
        });

        canvas.hidden = false;
        if (empty) {
            empty.hidden = true;
        }

        if (typeof window.Chart !== "function") {
            return;
        }

        if (namespace.gradeChart) {
            namespace.gradeChart.destroy();
        }

        namespace.gradeChart = new window.Chart(canvas.getContext("2d"), {
            type: "doughnut",
            data: {
                labels: labels,
                datasets: [{
                    data: counts,
                    backgroundColor: grades.map(function (grade) {
                        return CHART_COLOURS[grade];
                    }),
                    borderWidth: 0,
                    hoverOffset: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: "62%",
                plugins: {
                    legend: {
                        position: "bottom",
                        labels: {
                            boxWidth: 12,
                            padding: 14,
                            usePointStyle: true
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function (context) {
                                return context.label + ": " + context.parsed + " result(s)";
                            }
                        }
                    }
                }
            }
        });
    }

    function render(data) {
        var normalised = normalise(data);
        renderStats(normalised);
        renderModules(normalised);
        renderRecentResults(normalised.rows);
        renderActivity(normalised);
        renderChart(normalised);
        showFeedback("success", "Teaching overview loaded from the server.");
    }

    function init() {
        var apiUrl = document.body.getAttribute("data-api-url") || "";
        if (!apiUrl) {
            showFeedback("error", "The lecturer API is not configured for this page.");
            return;
        }

        showFeedback("info", "Loading teaching overview...");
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
            render(data);
        }).catch(function (error) {
            showFeedback("error", "Could not load teaching overview: " + error.message + ".");
        });
    }

    namespace.init = init;
}(window.ExamHubLecturerDashboard));

document.addEventListener("DOMContentLoaded", function () {
    if (document.body.getAttribute("data-page") === "dashboard"
            && document.body.getAttribute("data-title") === "Lecturer Dashboard") {
        window.ExamHubLecturerDashboard.init();
    }
});
