
import { auth, db } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

import {
    doc,
    setDoc,
    getDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const $ = id => document.getElementById(id);

let mode = "signup";
let busy = false;

function setMode(nextMode) {
    mode = nextMode;

    const signup = mode === "signup";

    $("nameField").hidden = !signup;
    $("name").required = signup;

    $("signupTab").classList.toggle("active", signup);
    $("loginTab").classList.toggle("active", !signup);

    $("authTitle").textContent = signup
        ? "Discover what matters to you."
        : "Welcome back.";

    $("authSubtitle").textContent = signup
        ? "A more meaningful feed begins here."
        : "Your personalised world is waiting.";

    $("submitText").textContent = signup
        ? "Create my account"
        : "Sign in";

    $("switchLabel").textContent = signup
        ? "Already have an account?"
        : "New to FeedWise?";

    $("switchMode").textContent = signup
        ? "Sign in"
        : "Create account";

    $("password").autocomplete = signup
        ? "new-password"
        : "current-password";

    $("authError").textContent = "";
}

$("signupTab").onclick = () => {
    if (!busy) setMode("signup");
};

$("loginTab").onclick = () => {
    if (!busy) setMode("login");
};

$("switchMode").onclick = () => {
    if (!busy) {
        setMode(mode === "signup" ? "login" : "signup");
    }
};

$("showPassword").onclick = () => {
    const input = $("password");
    const hidden = input.type === "password";

    input.type = hidden ? "text" : "password";

    $("showPassword").textContent = hidden
        ? "Hide"
        : "Show";
};

async function routeUser(user) {

    const userRef = doc(db, "users", user.uid);

    let snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {

        await setDoc(userRef, {
            name: user.displayName || "FeedWise User",
            email: user.email,
            interests: [],
            categoryScores: {},
            liked: [],
            saved: [],
            hidden: [],
            interactions: 0,
            onboardingComplete: false,
            createdAt: serverTimestamp()
        });

        snapshot = await getDoc(userRef);
    }

    if (snapshot.data().onboardingComplete) {
        window.location.replace("feed.html");
    } else {
        window.location.replace("interests.html");
    }
}

function friendlyError(error) {

    const messages = {
        "auth/email-already-in-use":
            "This email already has an account. Please sign in.",

        "auth/invalid-email":
            "Please enter a valid email address.",

        "auth/weak-password":
            "Password must contain at least 6 characters.",

        "auth/invalid-credential":
            "Incorrect email or password.",

        "auth/network-request-failed":
            "Check your internet connection.",

        "auth/too-many-requests":
            "Too many attempts. Please try again later.",

        "permission-denied":
            "Database access denied. Check Firestore rules."
    };

    return messages[error.code] || error.message;
}

$("authForm").addEventListener("submit", async event => {

    event.preventDefault();

    if (busy) return;

    const email = $("email").value.trim();
    const password = $("password").value;
    const name = $("name").value.trim();

    if (mode === "signup" && !name) {
        $("authError").textContent = "Please enter your name.";
        return;
    }

    busy = true;

    $("submitBtn").disabled = true;
    $("submitText").textContent = "Please wait...";
    $("authError").textContent = "";

    try {

        let credential;

        if (mode === "signup") {

            credential = await createUserWithEmailAndPassword(
                auth, email, password
            );

            await updateProfile(credential.user, {
                displayName: name
            });

        } else {

            credential = await signInWithEmailAndPassword(
                auth, email, password
            );
        }

        await routeUser(credential.user);

    } catch (error) {

        console.error(error);

        $("authError").textContent = friendlyError(error);

    } finally {

        busy = false;

        $("submitBtn").disabled = false;

        $("submitText").textContent =
            mode === "signup" ? "Create my account" : "Sign in";
    }
});

setMode("signup");

onAuthStateChanged(auth, async user => {

    if (user && !busy) {

        try {
            await routeUser(user);
        } catch (error) {
            $("authError").textContent = friendlyError(error);
        }
    }
});
