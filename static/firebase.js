// Firebase SDK
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
    getAuth,
    GoogleAuthProvider,
    GithubAuthProvider
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    getFirestore
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

// Configuración de Orvian
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyCMjN9Cy1ucBlE7pp87-jLMNeOXTZA8J0M",
    authDomain: "gen-lang-client-0010014394.firebaseapp.com",
    projectId: "gen-lang-client-0010014394",
    storageBucket: "gen-lang-client-0010014394.firebasestorage.app",
    messagingSenderId: "123991874534",
    appId: "1:123991874534:web:a4c3d54da7b1f2e2049427",
    measurementId: "G-6D050HZ8SM"
};

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Authentication
export const auth = getAuth(app);

// Firestore
export const db = getFirestore(app);

// Proveedores
export const googleProvider = new GoogleAuthProvider();
export const githubProvider = new GithubAuthProvider();

console.log("Firebase conectado correctamente a Orvian");