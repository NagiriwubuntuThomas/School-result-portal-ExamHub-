/*
 * ExamHub login page behaviour.
 *
 * JavaScript validates the required fields. The browser then submits the form
 * to LoginServlet. Authentication is performed on the server with a salted
 * password hash from the MySQL users table. The servlet chooses the redirect
 * from the authenticated database role.
 */
"use strict";

(function () {
    var form = document.getElementById("loginForm");
    var username = document.getElementById("username");
    var password = document.getElementById("password");
    var usernameError = document.getElementById("usernameError");
    var passwordError = document.getElementById("passwordError");
    var formAlert = document.getElementById("formAlert");
    var toggleButton = document.getElementById("togglePassword");
    var eyeIcon = document.getElementById("eyeIcon");
    var eyeOffIcon = document.getElementById("eyeOffIcon");
    var signInButton = document.getElementById("signInButton");
    var buttonLabel = document.getElementById("buttonLabel");

    var SERVER_MESSAGES = {
        invalid: ["error", "Invalid username or password."],
        missing: ["error", "Enter both your username and password."],
        unavailable: ["error", "Sign-in is temporarily unavailable. Please try again later."],
        account: ["error", "This account is not linked to a valid student record."],
        created: ["success", "Student account created. You can sign in now."],
        lecturer_requested: ["success", "Lecturer request submitted. Wait for registrar approval before signing in."]
    };

    function setFieldError(input, errorElement, message) {
        errorElement.textContent = message;
        if (message) {
            input.setAttribute("aria-invalid", "true");
        } else {
            input.removeAttribute("aria-invalid");
        }
    }

    function clearErrors() {
        setFieldError(username, usernameError, "");
        setFieldError(password, passwordError, "");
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

        if (username.value.trim() === "") {
            setFieldError(username, usernameError, "Username is required.");
            valid = false;
        }

        if (password.value === "") {
            setFieldError(password, passwordError, "Password is required.");
            valid = false;
        }

        if (!valid) {
            if (username.value.trim() === "") {
                username.focus();
            } else if (password.value === "") {
                password.focus();
            }
        }

        return valid;
    }

    function setLoading(isLoading) {
        signInButton.disabled = isLoading;
        signInButton.setAttribute("aria-busy", String(isLoading));
        signInButton.classList.toggle("loading", isLoading);
        buttonLabel.textContent = isLoading ? "Signing In..." : "Sign In";
    }

    function showServerMessage() {
        var params = new URLSearchParams(window.location.search);
        var logout = params.get("logout");
        var created = params.get("created");
        var lecturerRequested = params.get("lecturer_requested");
        var error = created === "1" ? "created"
                : lecturerRequested === "1" ? "lecturer_requested"
                : params.get("error");

        if (logout === "1") {
            showAlert("success", "You have signed out successfully.");
            return;
        }

        if (error && SERVER_MESSAGES[error]) {
            showAlert(SERVER_MESSAGES[error][0], SERVER_MESSAGES[error][1]);
        }
    }

    toggleButton.addEventListener("click", function () {
        var nowVisible = password.type === "password";
        password.type = nowVisible ? "text" : "password";
        toggleButton.setAttribute("aria-pressed", String(nowVisible));
        toggleButton.setAttribute("aria-label", nowVisible ? "Hide password" : "Show password");
        // SVG elements do not reliably sync the hidden property with the attribute.
        if (nowVisible) {
            eyeIcon.setAttribute("hidden", "");
            eyeOffIcon.removeAttribute("hidden");
        } else {
            eyeIcon.removeAttribute("hidden");
            eyeOffIcon.setAttribute("hidden", "");
        }
        password.focus();
    });

    username.addEventListener("input", function () {
        setFieldError(username, usernameError, "");
        hideAlert();
    });

    password.addEventListener("input", function () {
        setFieldError(password, passwordError, "");
        hideAlert();
    });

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
