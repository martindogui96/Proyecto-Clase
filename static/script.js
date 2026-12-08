// =====================================================
// ORVIAN - SCRIPT PRINCIPAL
// Firebase Auth + Firestore + Chat + Navegador
// =====================================================


// =====================================================
// FIREBASE
// =====================================================

const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCM9jN9Cy1ucBlE7pp87-jLMNeOXTZA8J0M",
    authDomain: "gen-lang-client-0010014394.firebaseapp.com",
    projectId: "gen-lang-client-0010014394",
    storageBucket: "gen-lang-client-0010014394.firebasestorage.app",
    messagingSenderId: "123991874534",
    appId: "1:1239914394:web:a4c3d54da7b1f2e2049427",
    measurementId: "G-6D050HZ8SM"
};

let auth;
let db;

let GoogleAuthProvider;
let GithubAuthProvider;

let signInWithPopup;
let signInWithEmailAndPassword;
let createUserWithEmailAndPassword;
let signOut;
let onAuthStateChanged;
let updateProfile;

let setDoc;
let doc;

let firebaseInicializado = false;
let usuarioActual = null;

let resolverAuthReady;

const authReady = new Promise(resolve => {
    resolverAuthReady = resolve;
});


// Inicializar Firebase

const firebaseReady = (async () => {

    try {

        const [
            firebaseApp,
            firebaseAuth,
            firebaseFirestore
        ] = await Promise.all([

            import(
                "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js"
            ),

            import(
                "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js"
            ),

            import(
                "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js"
            )

        ]);

        const app = firebaseApp.initializeApp(FIREBASE_CONFIG);

        auth = firebaseAuth.getAuth(app);
        db = firebaseFirestore.getFirestore(app);

        GoogleAuthProvider = firebaseAuth.GoogleAuthProvider;
        GithubAuthProvider = firebaseAuth.GithubAuthProvider;

        signInWithPopup = firebaseAuth.signInWithPopup;
        signInWithEmailAndPassword =
            firebaseAuth.signInWithEmailAndPassword;

        createUserWithEmailAndPassword =
            firebaseAuth.createUserWithEmailAndPassword;

        signOut = firebaseAuth.signOut;
        onAuthStateChanged = firebaseAuth.onAuthStateChanged;
        updateProfile = firebaseAuth.updateProfile;

        setDoc = firebaseFirestore.setDoc;
        doc = firebaseFirestore.doc;

        firebaseInicializado = true;

        // Configurar proveedores

        const googleProvider = new GoogleAuthProvider();
        googleProvider.addScope("email");
        googleProvider.addScope("profile");

        const githubProvider = new GithubAuthProvider();
        githubProvider.addScope("user:email");

        // Escuchar cambios de sesión

        onAuthStateChanged(auth, usuario => {

            usuarioActual = usuario;

            resolverAuthReady(usuario);

            // Proteger la página principal

            if (
                window.location.pathname === "/home" &&
                !usuario
            ) {
                window.location.replace("/login");
                return;
            }

        }, error => {

            console.error(
                "Error comprobando la sesión:",
                error
            );

            resolverAuthReady(null);

        });

        window.orvianGoogleProvider = googleProvider;
        window.orvianGithubProvider = githubProvider;

        console.log("Firebase conectado correctamente.");

        return true;

    } catch (error) {

        console.error(
            "No se pudo inicializar Firebase:",
            error
        );

        alert(
            "No se ha podido conectar con Firebase. " +
            "Comprueba la conexión y la configuración."
        );

        resolverAuthReady(null);

        return false;

    }

})();


// Esperar a que Firebase conozca la sesión

async function esperarFirebase() {

    await firebaseReady;

    if (!firebaseInicializado) {
        throw new Error("Firebase no está disponible.");
    }

    await authReady;

}


// Obtener el token para el servidor Python

window.orvianGetIdToken = async function () {

    await esperarFirebase();

    const usuario = auth.currentUser;

    if (!usuario) {
        throw new Error("No has iniciado sesión.");
    }

    return await usuario.getIdToken();

};


// =====================================================
// FIRESTORE - PERFIL DEL USUARIO
// =====================================================

async function guardarPerfil(usuario) {

    if (!usuario) return;

    try {

        await setDoc(
            doc(db, "usuarios", usuario.uid),
            {
                uid: usuario.uid,
                nombre: usuario.displayName || "",
                correo: usuario.email || "",
                foto: usuario.photoURL || "",
                proveedor:
                    usuario.providerData[0]?.providerId || "",
                actualizado: new Date().toISOString()
            },
            {
                merge: true
            }
        );

        console.log("Perfil guardado en Firestore.");

    } catch (error) {

        console.error(
            "Error guardando el perfil:",
            error
        );

        throw error;

    }

}


// =====================================================
// MENSAJES DE ERROR DE FIREBASE
// =====================================================

function traducirErrorFirebase(error) {

    const errores = {

        "auth/invalid-email":
            "El correo electrónico no es válido.",

        "auth/user-not-found":
            "No existe ninguna cuenta con ese correo.",

        "auth/wrong-password":
            "La contraseña es incorrecta.",

        "auth/invalid-credential":
            "El correo o la contraseña son incorrectos.",

        "auth/email-already-in-use":
            "Ya existe una cuenta con ese correo.",

        "auth/weak-password":
            "La contraseña debe tener al menos 6 caracteres.",

        "auth/popup-closed-by-user":
            "Has cerrado la ventana de inicio de sesión.",

        "auth/popup-blocked":
            "El navegador ha bloqueado la ventana emergente.",

        "auth/account-exists-with-different-credential":
            "Ya existe una cuenta con ese correo usando otro método.",

        "auth/network-request-failed":
            "Error de conexión. Comprueba tu Internet."

    };

    return errores[error.code] ||
        error.message ||
        "Ha ocurrido un error inesperado.";

}


// =====================================================
// INICIAR SESIÓN CON GOOGLE
// =====================================================

async function iniciarGoogle() {

    try {

        await esperarFirebase();

        const resultado = await signInWithPopup(
            auth,
            window.orvianGoogleProvider
        );

        await guardarPerfil(resultado.user);

        window.location.replace("/home");

    } catch (error) {

        console.error("Error con Google:", error);

        alert(traducirErrorFirebase(error));

    }

}


// =====================================================
// INICIAR SESIÓN CON GITHUB
// =====================================================

async function iniciarGITHUB() {

    try {

        await esperarFirebase();

        const resultado = await signInWithPopup(
            auth,
            window.orvianGithubProvider
        );

        await guardarPerfil(resultado.user);

        window.location.replace("/home");

    } catch (error) {

        console.error("Error con GitHub:", error);

        alert(traducirErrorFirebase(error));

    }

}


// =====================================================
// REGISTRO CON CORREO Y CONTRASEÑA
// =====================================================

async function registrarCorreo() {

    try {

        await esperarFirebase();

        const correo =
            document.getElementById("register-email")?.value.trim();

        const contraseña =
            document.getElementById("register-password")?.value;

        const nombre =
            document.getElementById("register-name")?.value.trim();

        if (!correo || !contraseña) {

            alert("Introduce un correo y una contraseña.");

            return;

        }

        if (contraseña.length < 6) {

            alert(
                "La contraseña debe tener al menos 6 caracteres."
            );

            return;

        }

        const resultado = await createUserWithEmailAndPassword(
            auth,
            correo,
            contraseña
        );

        if (nombre) {

            await updateProfile(resultado.user, {
                displayName: nombre
            });

        }

        await guardarPerfil(resultado.user);

        alert("¡Tu cuenta de Orvian se ha creado correctamente!");

        window.location.replace("/home");

    } catch (error) {

        console.error("Error registrando usuario:", error);

        alert(traducirErrorFirebase(error));

    }

}


// =====================================================
// INICIAR SESIÓN CON CORREO Y CONTRASEÑA
// =====================================================

async function iniciarSesionCorreo() {

    try {

        await esperarFirebase();

        const correo =
            document.getElementById("login-email")?.value.trim();

        const contraseña =
            document.getElementById("login-password")?.value;

        if (!correo || !contraseña) {

            alert("Introduce tu correo y contraseña.");

            return;

        }

        const resultado = await signInWithEmailAndPassword(
            auth,
            correo,
            contraseña
        );

        await guardarPerfil(resultado.user);

        window.location.replace("/home");

    } catch (error) {

        console.error("Error iniciando sesión:", error);

        alert(traducirErrorFirebase(error));

    }

}


// =====================================================
// CERRAR SESIÓN
// =====================================================

async function cerrarSesion() {

    try {

        await esperarFirebase();

        await signOut(auth);

        window.location.replace("/login");

    } catch (error) {

        console.error("Error cerrando sesión:", error);

        alert(traducirErrorFirebase(error));

    }

}


// Hacer funciones accesibles desde HTML

window.iniciarGoogle = iniciarGoogle;
window.iniciarGITHUB = iniciarGITHUB;
window.registrarCorreo = registrarCorreo;
window.iniciarSesionCorreo = iniciarSesionCorreo;
window.cerrarSesion = cerrarSesion;


// =====================================================
// CONECTAR BOTONES DE AUTENTICACIÓN
// =====================================================

window.addEventListener("DOMContentLoaded", () => {

    const googleLogin = document.getElementById("google-login");
    const googleRegister = document.getElementById("google-register");

    if (googleLogin) {
        googleLogin.addEventListener("click", iniciarGoogle);
    }

    if (googleRegister) {
        googleRegister.addEventListener("click", iniciarGoogle);
    }

    const githubLogin = document.getElementById("github-login");
    const githubRegister = document.getElementById("github-register");

    if (githubLogin) {
        githubLogin.addEventListener("click", iniciarGITHUB);
    }

    if (githubRegister) {
        githubRegister.addEventListener("click", iniciarGITHUB);
    }

    const formularioLogin = document.getElementById("form-login");

    if (formularioLogin) {

        formularioLogin.addEventListener("submit", event => {

            event.preventDefault();

            iniciarSesionCorreo();

        });

    }

    const formularioRegistro =
        document.getElementById("form-register");

    if (formularioRegistro) {

        formularioRegistro.addEventListener("submit", event => {

            event.preventDefault();

            registrarCorreo();

        });

    }

});


// =====================================================
// CONTACTO
// =====================================================

function euskedi() {

    window.open("https://www.euskedi.com");

}


function abrirCorreo(event) {

    event.preventDefault();

    const correoCreador = "tu_correo_real@gmail.com";

    const asunto = document.getElementById("asunto").value;
    const mensaje = document.getElementById("mensaje").value;

    const asuntoCodificado = encodeURIComponent(asunto);
    const mensajeCodificado = encodeURIComponent(mensaje);

    const enlaceMailto =
        `mailto:${correoCreador}?subject=${asuntoCodificado}&body=${mensajeCodificado}`;

    window.location.href = enlaceMailto;

}


// =====================================================
// CAMBIAR ENTRE LOGIN Y REGISTRO
// =====================================================

function mostrarFormulario(ruta) {

    const login = document.getElementById("login");
    const registro = document.getElementById("registrar");

    if (!login || !registro) return;

    if (ruta === "/login") {

        login.style.display = "flex";
        registro.style.display = "none";

    } else if (ruta === "/registro") {

        login.style.display = "none";
        registro.style.display = "flex";

    } else {

        return;

    }

    if (window.location.pathname !== ruta) {

        history.pushState({}, "", ruta);

    }

}


function cargarFormulario() {

    const ruta = window.location.pathname;

    if (ruta === "/registro") {

        mostrarFormulario("/registro");

    } else {

        mostrarFormulario("/login");

    }

}


window.addEventListener("DOMContentLoaded", cargarFormulario);
window.addEventListener("popstate", cargarFormulario);


// =====================================================
// CHAT DE ORVIAN
// =====================================================

async function enviarMensaje(mensaje) {

    try {

        const token = await window.orvianGetIdToken();

        const respuesta = await fetch("/asking", {

            method: "POST",

            headers: {

                "Content-Type": "application/json",

                "Authorization": `Bearer ${token}`

            },

            body: JSON.stringify({

                mensaje: mensaje

            })

        });

        const datos = await respuesta.json();

        console.log("Respuesta de Orvian:", datos);

        if (!respuesta.ok) {

            throw new Error(
                datos.mensaje || "Error al conectar con Orvian"
            );

        }

        return datos.respuesta;

    } catch (error) {

        console.error("Error al enviar el mensaje:", error);

        throw error;

    }

}


// =====================================================
// INTERFAZ DEL CHAT
// =====================================================

window.addEventListener("DOMContentLoaded", () => {

    const pregunta = document.getElementById("pregunta");

    const botonEnviar = document.getElementById("boton_enviar");

    const conversacion = document.getElementById("conversacion");

    if (!pregunta || !botonEnviar || !conversacion) {
        return;
    }


    async function enviarPregunta() {

        const mensaje = pregunta.value.trim();

        if (!mensaje) return;

        const bienvenida = document.querySelector(".Bienvenido");

        if (bienvenida) {

            bienvenida.style.display = "none";

        }


        const mensajeUsuario = document.createElement("div");

        mensajeUsuario.classList.add(
            "mensaje",
            "mensaje-usuario"
        );

        mensajeUsuario.textContent = mensaje;

        conversacion.appendChild(mensajeUsuario);

        pregunta.value = "";

        botonEnviar.disabled = true;


        const mensajeOrvian = document.createElement("div");

        mensajeOrvian.classList.add(
            "mensaje",
            "mensaje-orvian"
        );

        mensajeOrvian.textContent = "Orvian está pensando...";

        conversacion.appendChild(mensajeOrvian);

        conversacion.scrollTop = conversacion.scrollHeight;


        try {

            const respuesta = await enviarMensaje(mensaje);

            mensajeOrvian.textContent = respuesta;

        } catch (error) {

            mensajeOrvian.textContent =
                "Error: " + error.message;

        } finally {

            botonEnviar.disabled = false;

            pregunta.focus();

            conversacion.scrollTop = conversacion.scrollHeight;

        }

    }


    botonEnviar.addEventListener("click", enviarPregunta);

    pregunta.addEventListener("keydown", event => {

        if (event.key === "Enter") {

            event.preventDefault();

            enviarPregunta();

        }

    });

});


// =====================================================
// MENÚ LATERAL
// =====================================================

window.addEventListener("DOMContentLoaded", () => {

    const botonMenu = document.getElementById("toggle-menu");

    const body = document.getElementById("body");

    if (!botonMenu || !body) return;

    botonMenu.addEventListener("click", () => {

        body.classList.toggle("menu-contraido");

        const contraido =
            body.classList.contains("menu-contraido");

        botonMenu.setAttribute(
            "aria-label",
            contraido ? "Expandir menú" : "Contraer menú"
        );

    });

});


// =====================================================
// NAVEGADOR DE ORVIAN
// =====================================================

window.addEventListener("DOMContentLoaded", () => {

    const main = document.getElementById("main");

    const abrirIA = document.getElementById("abrir-ia");

    const abrirExplorador =
        document.getElementById("abrir-explorador");

    const urlInput = document.getElementById("navegador-url");

    const botonIr = document.getElementById("navegador-ir");

    const botonAtras =
        document.getElementById("navegador-atras");

    const botonAdelante =
        document.getElementById("navegador-adelante");

    const botonRecargar =
        document.getElementById("navegador-recargar");

    const frame = document.getElementById("navegador-frame");


    if (
        !main ||
        !abrirIA ||
        !abrirExplorador ||
        !urlInput ||
        !botonIr ||
        !frame
    ) {

        return;

    }


    // Cambiar entre IA y explorador

    abrirIA.addEventListener("click", event => {

        event.preventDefault();

        main.classList.remove("explorando");

    });


    abrirExplorador.addEventListener("click", event => {

        event.preventDefault();

        main.classList.add("explorando");

    });


    // Historial

    let historial = [];

    let posicionHistorial = -1;


    // Navegar

    function navegar() {

        let direccion = urlInput.value.trim();

        if (!direccion) return;


        if (
            !direccion.includes(".") &&
            !direccion.includes("localhost")
        ) {

            direccion =
                "https://www.google.com/search?q=" +
                encodeURIComponent(direccion);

        } else {

            if (!/^https?:\/\//i.test(direccion)) {

                direccion = "https://" + direccion;

            }

        }


        try {

            const url = new URL(direccion);

            if (
                !["http:", "https:"].includes(url.protocol)
            ) {

                throw new Error("Dirección no permitida");

            }

            direccion = url.href;

        } catch {

            alert("Introduce una dirección web válida.");

            return;

        }


        historial = historial.slice(
            0,
            posicionHistorial + 1
        );

        historial.push(direccion);

        posicionHistorial++;

        cargarPagina(direccion);

    }


    // Cargar página

    function cargarPagina(direccion) {

        frame.src = direccion;

        urlInput.value = direccion;

    }


    // Botón Ir

    botonIr.addEventListener("click", navegar);


    // Enter

    urlInput.addEventListener("keydown", event => {

        if (event.key === "Enter") {

            navegar();

        }

    });


    // Atrás

    if (botonAtras) {

        botonAtras.addEventListener("click", () => {

            if (posicionHistorial > 0) {

                posicionHistorial--;

                cargarPagina(
                    historial[posicionHistorial]
                );

            }

        });

    }


    // Adelante

    if (botonAdelante) {

        botonAdelante.addEventListener("click", () => {

            if (
                posicionHistorial < historial.length - 1
            ) {

                posicionHistorial++;

                cargarPagina(
                    historial[posicionHistorial]
                );

            }

        });

    }


    // Recargar

    if (botonRecargar) {

        botonRecargar.addEventListener("click", () => {

            frame.src = frame.src;

        });

    }

});