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
            body: datos
        });

        const respuestaServidor = await resultado.json();

        if (!resultado.ok || !respuestaServidor.correcto) {
            alert(respuestaServidor.mensaje || "Error al iniciar sesión.");
            return;
        }

        window.location.replace("/home");

    } catch (error) {

        console.error("Error Google:", error);

        alert("No se ha podido conectar con Google.");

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
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                mensaje: mensaje
            })
        });

        const datos = await respuesta.json();

        if (!respuesta.ok) {
            throw new Error(datos.mensaje || "Error al conectar con Orvian");
        }

        return datos.respuesta;

    } catch (error) {
        console.error("Error al enviar el mensaje:", error);
        throw error;
    }
}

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

        const mensajeUsuario = document.createElement("p");
        mensajeUsuario.textContent = "Tú: " + mensaje;
        conversacion.appendChild(mensajeUsuario);

        pregunta.value = "";
        botonEnviar.disabled = true;

        const mensajeOrvian = document.createElement("p");
        mensajeOrvian.textContent = "Orvian está pensando...";
        conversacion.appendChild(mensajeOrvian);

        try {
            const respuesta = await enviarMensaje(mensaje);
            mensajeOrvian.textContent = "Orvian: " + respuesta;
        } catch (error) {
            mensajeOrvian.textContent = "Error: " + error.message;
        } finally {
            botonEnviar.disabled = false;
            pregunta.focus();
        }
    }

    botonEnviar.addEventListener("click", enviarPregunta);

    pregunta.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            enviarPregunta();
        }
    });
});