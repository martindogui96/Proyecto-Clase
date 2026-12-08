import {
    signInWithPopup,
    getIdToken
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    auth,
    googleProvider
} from "./firebase.js";

async function iniciarGoogleFirebase() {
    try {
        const resultado = await signInWithPopup(
            auth,
            googleProvider
        );

        const usuario = resultado.user;

        const token = await getIdToken(usuario);

        console.log("Usuario autenticado:", usuario.email);
        console.log("Firebase ID Token:", token);

        alert("¡Bienvenido a Orvian, " + usuario.displayName + "!");

    } catch (error) {
        console.error("Error Firebase:", error);
        alert("No se pudo iniciar sesión: " + error.message);
    }
}

document.addEventListener("DOMContentLoaded", () => {
    const botones = [
        document.getElementById("google-login"),
        document.getElementById("google-register")
    ];

    botones.forEach(boton => {
        if (boton) {
            boton.addEventListener("click", iniciarGoogleFirebase);
        }
    });
});