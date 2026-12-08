import { initializeApp } from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
    getAuth,
    GoogleAuthProvider,
    GithubAuthProvider
} from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import { getFirestore } from
"https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCMj9N9Cy1ucBlE7pp87-jLMNeOXTZA8J0M",
    authDomain: "gen-lang-client-0010014394.firebaseapp.com",
    projectId: "gen-lang-client-0010014394",
    storageBucket: "gen-lang-client-0010014394.firebasestorage.app",
    messagingSenderId: "123991874534",
    appId: "1:123991874534:web:a4c3d54da7b1f2e2049427",
    measurementId: "G-6D050HZ8SM"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);

export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();

googleProvider.setCustomParameters({
    prompt: "select_account"
});

githubProvider.addScope("user:email");

console.log("Firebase conectado a Orvian");     