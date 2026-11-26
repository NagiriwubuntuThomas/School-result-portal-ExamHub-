/*
 * ExamHub shared dashboard behaviour.
 * Handles sidebar collapse, mobile navigation, profile menu, active links
 * and the signed-in profile loaded from the session-only profile API.
 */
"use strict";

(function () {
    var body = document.body;
    var sidebarToggle = document.getElementById("sidebarToggle");
    var mobileMenuButton = document.getElementById("mobileMenuButton");
    var mobileOverlay = document.getElementById("mobileOverlay");
    var profileTrigger = document.getElementById("profileTrigger");
    var profileMenu = document.getElementById("profileMenu");
    var topbarTitle = document.getElementById("topbarTitle");
    var profileUrl = "/ExamHub/api/profile";

    function closeProfileMenu() {
        if (profileMenu) {
            profileMenu.classList.remove("open");
        }
        if (profileTrigger) {
            profileTrigger.setAttribute("aria-expanded", "false");
        }
    }

    if (sidebarToggle) {
        sidebarToggle.addEventListener("click", function () {
            var collapsed = body.classList.toggle("sidebar-collapsed");
            sidebarToggle.setAttribute("aria-pressed", String(collapsed));
        });
    }

    if (mobileMenuButton) {
        mobileMenuButton.addEventListener("click", function () {
            var open = body.classList.toggle("sidebar-open");
            mobileMenuButton.setAttribute("aria-expanded", String(open));
        });
    }

    if (mobileOverlay) {
        mobileOverlay.addEventListener("click", function () {
            body.classList.remove("sidebar-open");
            if (mobileMenuButton) {
                mobileMenuButton.setAttribute("aria-expanded", "false");
            }
        });
    }

    if (profileTrigger && profileMenu) {
        profileTrigger.addEventListener("click", function (event) {
            event.stopPropagation();
            var open = profileMenu.classList.toggle("open");
            profileTrigger.setAttribute("aria-expanded", String(open));
        });

        document.addEventListener("click", function (event) {
            if (!profileMenu.contains(event.target) && event.target !== profileTrigger) {
                closeProfileMenu();
            }
        });

        document.addEventListener("keydown", function (event) {
            if (event.key === "Escape") {
                closeProfileMenu();
                body.classList.remove("sidebar-open");
                if (mobileMenuButton) {
                    mobileMenuButton.setAttribute("aria-expanded", "false");
                }
            }
        });
    }

    var page = body.getAttribute("data-page");
    var title = body.getAttribute("data-title");

    if (title && topbarTitle) {
        topbarTitle.textContent = title;
    }

    var links = document.querySelectorAll("[data-nav]");
    for (var i = 0; i < links.length; i++) {
        if (links[i].getAttribute("data-nav") === page) {
            links[i].classList.add("active");
            links[i].setAttribute("aria-current", "page");
        }
    }

    function initialsFor(name) {
        if (!name) {
            return "?";
        }
        var parts = String(name).trim().split(/\s+/);
        var result = "";
        for (var index = 0; index < parts.length && result.length < 2; index++) {
            var ch = parts[index].charAt(0);
            if (/[A-Za-z0-9]/.test(ch)) {
                result += ch.toUpperCase();
            }
        }
        return result || "?";
    }

    function setTextFor(selector, value) {
        if (value === null || value === undefined || value === "") {
            return;
        }
        var elements = document.querySelectorAll(selector);
        for (var index = 0; index < elements.length; index++) {
            elements[index].textContent = value;
        }
    }

    function fillGreeting(element, profile, firstName, displayName, roleLabel) {
        var template = element.getAttribute("data-profile-greeting")
                || "Welcome back, {firstName}.";
        var message = template
                .replace(/\{firstName\}/g, firstName)
                .replace(/\{displayName\}/g, displayName)
                .replace(/\{name\}/g, displayName)
                .replace(/\{role\}/g, roleLabel);
        element.textContent = message;
    }

    function applyProfile(profile) {
        if (!profile || !profile.role) {
            return;
        }

        var username = profile.username || "";
        var displayName = profile.displayName || username || "Signed-in user";
        var roleLabel = profile.roleLabel || profile.role;
        var firstName = displayName.split(/\s+/)[0];
        var initials = profile.initials || initialsFor(displayName);

        setTextFor(".profile-trigger .avatar", initials);
        setTextFor(".profile-trigger .profile-name", displayName);
        setTextFor(".profile-trigger .profile-role", roleLabel);

        setTextFor("[data-profile='avatar']", initials);
        setTextFor("[data-profile='display-name']", displayName);
        setTextFor("[data-profile='first-name']", firstName);
        setTextFor("[data-profile='username']", username);
        setTextFor("[data-profile='role-label']", roleLabel);
        setTextFor("[data-profile='reg-number']", profile.regNumber);
        setTextFor("[data-profile='programme']", profile.programme);
        setTextFor("[data-profile='academic-year']", profile.academicYear);
        setTextFor("[data-profile='university']", profile.universityName);

        var greetings = document.querySelectorAll("[data-profile='greeting']");
        for (var index = 0; index < greetings.length; index++) {
            fillGreeting(greetings[index], profile, firstName, displayName, roleLabel);
        }

        setTextFor("[data-session-role]", roleLabel + " access · ULK");
        body.setAttribute("data-user-role", profile.role);
    }

    function loadProfile() {
        if (!page) {
            return;
        }

        fetch(profileUrl, {
            method: "GET",
            credentials: "same-origin",
            headers: { "Accept": "application/json" }
        }).then(function (response) {
            if (!response.ok) {
                throw new Error("HTTP " + response.status);
            }
            return response.json();
        }).then(function (profile) {
            applyProfile(profile);
        }).catch(function () {
            /* Static labels remain as a safe fallback if the profile API is unavailable. */
        });
    }

    loadProfile();
}());
