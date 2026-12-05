function euskedi() {
    window.open("https://www.euskedi.com");
}

function iniciarGITHUB() {
    window.location.href = "/github-login";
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
// INICIO DE SESIÓN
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

window.addEventListener("DOMContentLoaded", () => {
    const formularios = document.querySelectorAll(
        'form[action="/registro"], form[action="/login"]'
    );

    formularios.forEach(formulario => {
        formulario.addEventListener("submit", async evento => {
            evento.preventDefault();

            const boton = formulario.querySelector(
                'button[type="submit"]'
            );

            if (boton) boton.disabled = true;

            try {
                const respuesta = await fetch(formulario.action, {
                    method: "POST",
                    headers: {
                        "Content-Type":
                            "application/x-www-form-urlencoded"
                    },
                    body: new URLSearchParams(
                        new FormData(formulario)
                    )
                });

                const datos = await respuesta.json();

                alert(datos.mensaje);

                if (
                    datos.correcto &&
                    formulario.action.endsWith("/registro")
                ) {
                    formulario.reset();
                    mostrarFormulario("/login");
                } else if (
                    datos.correcto &&
                    formulario.action.endsWith("/login")
                ) {
                    window.location.href = "/";
                }

            } catch (error) {
                alert(
                    "No se ha podido conectar con el servidor. " +
                    "Inténtalo de nuevo."
                );

                console.error(error);

            } finally {
                if (boton) boton.disabled = false;
            }
        });
    });
});

// =====================================================
// INICIO DE SESIÓN CON GOOGLE
// =====================================================

const CLIENT_ID = "123991874534-cniv247qkpevmjvpfci33k4tj9tonuq0.apps.googleusercontent.com";

function iniciarGoogle() {

    if (!window.google || !google.accounts) {
        console.error("Google Identity Services no está disponible.");
        return;
    }

    google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: recibirGoogle
    });

    const opciones = {
        type: "standard",
        theme: "filled_black",
        size: "large",
        text: "continue_with",
        shape: "pill",
        logo_alignment: "left",
        width: 250,
        locale: "es"
    };

    const login = document.getElementById("google-login");
    const registro = document.getElementById("google-register");

    if (login) {
        google.accounts.id.renderButton(login, opciones);
    }

    if (registro) {
        google.accounts.id.renderButton(registro, opciones);
    }
}

async function recibirGoogle(respuesta) {

    try {

        const datos = new URLSearchParams();

        datos.append("credential", respuesta.credential);

        const resultado = await fetch("/google-login", {
            method: "POST",
            headers: {
                "Content-Type": "application/x-www-form-urlencoded"
            },
            body: datos,
            credentials: "same-origin"
        });

        const respuestaServidor = await resultado.json();

        console.log("Respuesta del servidor:", respuestaServidor);

        if (!resultado.ok || !respuestaServidor.correcto) {
            alert(respuestaServidor.mensaje || "Error de autenticación");
            return;
        }

        console.log("Autenticación correcta. Redirigiendo a /home...");

        window.location.replace("/home");

    } catch (error) {

        console.error("Error durante el inicio de sesión:", error);

        alert("No se ha podido completar el inicio de sesión con Google.");

    }
}

// Esperar a que Google esté cargado.
window.addEventListener("load", iniciarGoogle);

// =====================================================
// CHAT DE ORVIAN
// =====================================================

async function enviarMensaje(mensaje) {

    try {

        const respuesta = await fetch("/asking", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json"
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

        // Ocultar bienvenida
        const bienvenida = document.querySelector(".Bienvenido");

        if (bienvenida) {
            bienvenida.style.display = "none";
        }

        // Mensaje del usuario
        const mensajeUsuario = document.createElement("div");
        mensajeUsuario.classList.add("mensaje", "mensaje-usuario");
        mensajeUsuario.textContent = mensaje;

        conversacion.appendChild(mensajeUsuario);

        pregunta.value = "";
        botonEnviar.disabled = true;

        // Mensaje de Orvian
        const mensajeOrvian = document.createElement("div");
        mensajeOrvian.classList.add("mensaje", "mensaje-orvian");
        mensajeOrvian.textContent = "Orvian está pensando...";

        conversacion.appendChild(mensajeOrvian);

        conversacion.scrollTop = conversacion.scrollHeight;

        try {

            const respuesta = await enviarMensaje(mensaje);

            mensajeOrvian.textContent = respuesta;

        } catch (error) {

            mensajeOrvian.textContent = "Error: " + error.message;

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

// =================================
// MENU LATERAL CONTRAIBLE
// =================================

window.addEventListener("DOMContentLoaded", () => {

    const botonMenu = document.getElementById("toggle-menu");
    const body = document.getElementById("body");

    if (!botonMenu || !body) return;

    botonMenu.addEventListener("click", () => {

        body.classList.toggle("menu-contraido");

        const contraido = body.classList.contains("menu-contraido");

        botonMenu.setAttribute(
            "aria-label",
            contraido ? "Expandir menú" : "Contraer menú"
        );

    });

});

// =====================================
// NAVEGADOR DE ORVIAN
// =====================================

window.addEventListener("DOMContentLoaded", () => {

    const main = document.getElementById("main");

    const abrirIA = document.getElementById("abrir-ia");
    const abrirExplorador = document.getElementById("abrir-explorador");

    const urlInput = document.getElementById("navegador-url");
    const botonIr = document.getElementById("navegador-ir");

    const botonAtras = document.getElementById("navegador-atras");
    const botonAdelante = document.getElementById("navegador-adelante");
    const botonRecargar = document.getElementById("navegador-recargar");

    const frame = document.getElementById("navegador-frame");

    if (
        !main || !abrirIA || !abrirExplorador ||
        !urlInput || !botonIr || !frame
    ) return;

    // Cambiar entre IA y explorador

    abrirIA.addEventListener("click", (event) => {
        event.preventDefault();
        main.classList.remove("explorando");
    });

    abrirExplorador.addEventListener("click", (event) => {
        event.preventDefault();
        main.classList.add("explorando");
    });

    // Historial de direcciones introducidas

    let historial = [];
    let posicionHistorial = -1;

    // Navegar a una dirección

    function navegar() {

        let direccion = urlInput.value.trim();

        if (!direccion) return;

        // Si parece una búsqueda y no una URL,
        // buscarla en Google.

        if (!direccion.includes(".") && !direccion.includes("localhost")) {
            direccion = "https://www.google.com/search?q=" +
                encodeURIComponent(direccion);
        } else {
            if (!/^https?:\/\//i.test(direccion)) {
                direccion = "https://" + direccion;
            }
        }

        // Validar dirección

        try {
            const url = new URL(direccion);

            if (!["http:", "https:"].includes(url.protocol)) {
                throw new Error("Dirección no permitida");
            }

            direccion = url.href;

        } catch {
            alert("Introduce una dirección web válida.");
            return;
        }

        // Eliminar historial posterior si navegamos hacia atrás
        historial = historial.slice(0, posicionHistorial + 1);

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

    // Enter para navegar

    urlInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            navegar();
        }
    });

    // Atrás

    if (botonAtras) {
        botonAtras.addEventListener("click", () => {

            if (posicionHistorial > 0) {
                posicionHistorial--;

                cargarPagina(historial[posicionHistorial]);
            }

        });
    }

    // Adelante

    if (botonAdelante) {
        botonAdelante.addEventListener("click", () => {

            if (posicionHistorial < historial.length - 1) {
                posicionHistorial++;

                cargarPagina(historial[posicionHistorial]);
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