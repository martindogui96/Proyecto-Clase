import {
    signInWithPopup,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    updateProfile,
    onAuthStateChanged,
    signOut,
    setPersistence,
    browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
    auth,
    db,
    googleProvider,
    githubProvider
} from "./firebase.js";


// ======================================
// PERSISTENCIA DE SESIÓN
// ======================================

await setPersistence(auth, browserLocalPersistence);


// ======================================
// GUARDAR PERFIL EN FIRESTORE
// ======================================

async function guardarPerfil(usuario) {

    await setDoc(
        doc(db, "usuarios", usuario.uid),
        {
            uid: usuario.uid,
            nombre: usuario.displayName || "",
            correo: usuario.email || "",
            foto: usuario.photoURL || "",
            proveedor: usuario.providerData[0]?.providerId || "",
            actualizado: serverTimestamp()
        },
        { merge: true }
    );

}


// ======================================
// GOOGLE
// ======================================

async function iniciarGoogle() {

    try {

        const resultado = await signInWithPopup(
            auth,
            googleProvider
        );

        await guardarPerfil(resultado.user);

        window.location.replace("/home");

    } catch (error) {

        console.error("Error Google:", error);

        alert("Error al iniciar sesión con Google: " + error.message);

    }

}


// ======================================
// GITHUB
// ======================================

async function iniciarGitHub() {

    try {

        const resultado = await signInWithPopup(
            auth,
            githubProvider
        );

        await guardarPerfil(resultado.user);

        window.location.replace("/home");

    } catch (error) {

        console.error("Error GitHub:", error);

        alert("Error al iniciar sesión con GitHub: " + error.message);

    }

}


// ======================================
// REGISTRO CON CORREO Y CONTRASEÑA
// ======================================

async function registrarCorreo(event) {

    event.preventDefault();

    const nombre = document.getElementById("registro-nombre").value.trim();
    const correo = document.getElementById("registro-correo").value.trim();
    const contrasena = document.getElementById("registro-contrasena").value;

    try {

        const resultado = await createUserWithEmailAndPassword(
            auth,
            correo,
            contrasena
        );

        await updateProfile(resultado.user, {
            displayName: nombre
        });

        await guardarPerfil(resultado.user);

        alert("¡Cuenta creada correctamente en Orvian!");

        window.location.replace("/home");

    } catch (error) {

        console.error("Error registro:", error);

        alert("No se pudo crear la cuenta: " + error.message);

    }

}


// ======================================
// INICIO CON CORREO Y CONTRASEÑA
// ======================================

async function iniciarCorreo(event) {

    event.preventDefault();

    const correo = document.getElementById("login-correo").value.trim();
    const contrasena = document.getElementById("login-contrasena").value;

    try {

        const resultado = await signInWithEmailAndPassword(
            auth,
            correo,
            contrasena
        );

        await guardarPerfil(resultado.user);

        window.location.replace("/home");

    } catch (error) {

        console.error("Error login:", error);

        alert("No se pudo iniciar sesión: " + error.message);

    }

}


// ======================================
// CERRAR SESIÓN
// ======================================

async function cerrarSesion() {

    try {

        await signOut(auth);

        window.location.replace("/login");

    } catch (error) {

        console.error(error);

    }

}


// ======================================
// TOKEN PARA EL SERVIDOR PYTHON
// ======================================

window.orvianGetIdToken = async function () {

    const usuario = auth.currentUser;

    if (!usuario) {
        throw new Error("No has iniciado sesión en Orvian.");
    }

    return await usuario.getIdToken();

};


// ======================================
// ESTADO DE AUTENTICACIÓN
// ======================================

onAuthStateChanged(auth, async usuario => {

    window.orvianUsuario = usuario;

    if (usuario) {

        console.log("Usuario conectado:", usuario.email);

    } else {

        console.log("No hay ningún usuario conectado.");

    }

});


// ======================================
// CONECTAR BOTONES
// ======================================

document.addEventListener("DOMContentLoaded", () => {

    document.getElementById("google-login")
        ?.addEventListener("click", iniciarGoogle);

    document.getElementById("google-register")
        ?.addEventListener("click", iniciarGoogle);

    document.getElementById("github-login")
        ?.addEventListener("click", iniciarGitHub);

    document.getElementById("github-register")
        ?.addEventListener("click", iniciarGitHub);

    document.getElementById("login-email-form")
        ?.addEventListener("submit", iniciarCorreo);

    document.getElementById("register-email-form")
        ?.addEventListener("submit", registrarCorreo);

    document.getElementById("cerrar-sesion")
        ?.addEventListener("click", cerrarSesion);

});