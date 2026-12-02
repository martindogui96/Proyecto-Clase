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
        alert("Google todavía no se ha cargado. Inténtalo de nuevo.");
        return;
    }

    google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: recibirGoogle
    });

    google.accounts.id.prompt();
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
            alert(respuestaServidor.mensaje || "No se pudo iniciar sesión con Google.");
            return;
        }

        window.location.href = "/home";

    } catch (error) {
        console.error("Error con Google:", error);
        alert("Ha ocurrido un error al conectar con Google.");
    }
}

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