/*
 * ExamHub lecturer request page behaviour.
 *
 * Client validation improves feedback only. LecturerSignupServlet repeats every
 * check and stores a pending request; no role value comes from the browser.
 */
"use strict";

(function () {
    var form = document.getElementById("signupForm");
    if (!form) {
        return;
    }

    var username = document.getElementById("username");
    var fullName = document.getElementById("fullName");
    var staffId = document.getElementById("staffId");
    var department = document.getElementById("department");
    var password = document.getElementById("password");
    var confirmPassword = document.getElementById("confirmPassword");
    var formAlert = document.getElementById("formAlert");
    var toggleButton = document.getElementById("togglePassword");
    var eyeIcon = document.getElementById("eyeIcon");
    var eyeOffIcon = document.getElementById("eyeOffIcon");
    var signUpButton = document.getElementById("signUpButton");
    var buttonLabel = document.getElementById("buttonLabel");

    var USERNAME_PATTERN = /^[A-Za-z0-9._-]{3,50}$/;
    var STAFF_ID_PATTERN = /^[A-Za-z0-9/_-]{3,30}$/;

    var SERVER_MESSAGES = {
        invalid: ["error", "Please check the highlighted fields and try again."],
        username_taken: ["error", "That username is already in use."],
        staff_id_taken: ["error", "That staff ID already has a lecturer account or pending request."],
        duplicate: ["error", "That username or staff ID is already in use."],
        unavailable: ["error", "Request submission is temporarily unavailable. Please try again later."]
    };

    var FIELDS = [
        [username, document.getElementById("usernameError")],
        [fullName, document.getElementById("fullNameError")],
        [staffId, document.getElementById("staffIdError")],
        [department, document.getElementById("departmentError")],
        [password, document.getElementById("passwordError")],
        [confirmPassword, document.getElementById("confirmPasswordError")]
    ];

    function setFieldError(input, errorElement, message) {
        if (!input || !errorElement) {
            return;
        }
        errorElement.textContent = message;
        if (message) {
            input.setAttribute("aria-invalid", "true");
        } else {
            input.removeAttribute("aria-invalid");
        }
    }

    function clearErrors() {
        FIELDS.forEach(function (entry) {
            setFieldError(entry[0], entry[1], "");
        });
    }

    function showAlert(type, message) {
        formAlert.textContent = message;
        formAlert.className = "form-alert visible " + type;
    }

    function hideAlert() {
        formAlert.textContent = "";
        formAlert.className = "form-alert";
    }

    function validateForm() {
        var valid = true;
        clearErrors();

        var usernameValue = username.value.trim();
        var fullNameValue = fullName.value.trim();
        var staffIdValue = staffId.value.trim();
        var departmentValue = department.value.trim();
        var passwordValue = password.value;
        var confirmValue = confirmPassword.value;

        if (!USERNAME_PATTERN.test(usernameValue)) {
            setFieldError(username, document.getElementById("usernameError"),
                    "Use 3-50 letters, numbers, dots, underscores or hyphens.");
            valid = false;
        }
        if (fullNameValue.length < 2 || fullNameValue.length > 100) {
            setFieldError(fullName, document.getElementById("fullNameError"),
                    "Enter a name between 2 and 100 characters.");
            valid = false;
        }
        if (!STAFF_ID_PATTERN.test(staffIdValue)) {
            setFieldError(staffId, document.getElementById("staffIdError"),
                    "Use 3-30 letters, numbers, slashes, underscores or hyphens.");
            valid = false;
        }
        if (departmentValue.length < 2 || departmentValue.length > 100) {
            setFieldError(department, document.getElementById("departmentError"),
                    "Enter a department between 2 and 100 characters.");
            valid = false;
        }
        if (passwordValue.length < 8 || passwordValue.length > 200) {
            setFieldError(password, document.getElementById("passwordError"),
                    "Password must be between 8 and 200 characters.");
            valid = false;
        }
        if (confirmValue !== passwordValue || confirmValue.length === 0) {
            setFieldError(confirmPassword, document.getElementById("confirmPasswordError"),
                    "Passwords must match.");
            valid = false;
        }

        if (!valid) {
            var firstInvalid = form.querySelector("[aria-invalid='true']");
            if (firstInvalid) {
                firstInvalid.focus();
            }
        }

        return valid;
    }

    function setLoading(isLoading) {
        signUpButton.disabled = isLoading;
        signUpButton.setAttribute("aria-busy", String(isLoading));
        signUpButton.classList.toggle("loading", isLoading);
        buttonLabel.textContent = isLoading ? "Submitting Request..." : "Submit Request";
    }

    function showServerMessage() {
        var params = new URLSearchParams(window.location.search);
        var config = SERVER_MESSAGES[params.get("code")];
        if (config) {
            showAlert(config[0], config[1]);
        }
    }

    FIELDS.forEach(function (entry) {
        if (entry[0]) {
            entry[0].addEventListener("input", function () {
                setFieldError(entry[0], entry[1], "");
                hideAlert();
            });
        }
    });

    if (toggleButton && password && eyeIcon && eyeOffIcon) {
        toggleButton.addEventListener("click", function () {
            var nowVisible = password.type === "password";
            password.type = nowVisible ? "text" : "password";
            toggleButton.setAttribute("aria-pressed", String(nowVisible));
            toggleButton.setAttribute("aria-label", nowVisible ? "Hide password" : "Show password");
            if (nowVisible) {
                eyeIcon.setAttribute("hidden", "");
                eyeOffIcon.removeAttribute("hidden");
            } else {
                eyeIcon.removeAttribute("hidden");
                eyeOffIcon.setAttribute("hidden", "");
            }
            password.focus();
        });
    }

    form.addEventListener("submit", function (event) {
        event.preventDefault();
        hideAlert();

        if (!validateForm()) {
            showAlert("error", "Please correct the highlighted fields.");
            return;
        }

        setLoading(true);
        form.submit();
    });

    showServerMessage();
}());
