
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyDFREvumsm_KymBTHZ3GvKZHTBP04-1lP0",
    authDomain: "feedwise-dee42.firebaseapp.com",
    projectId: "feedwise-dee42",
    storageBucket: "feedwise-dee42.firebasestorage.app",
    messagingSenderId: "216046782896",
    appId: "1:216046782896:web:f87ae2eefcab841488ee75"
};

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);

export { app, auth, db };
