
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
// REGISTRO E INICIO DE SESIÓN CON ALERT()
// =====================================================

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
// CLIENT ID DE GOOGLE
const CLIENT_ID = "123991874534-cniv247qkpevmjvpfci33k4tj9tonuq0.apps.googleusercontent.com";

// Inicializar Google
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

// Recibir la respuesta de Google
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

        if (respuestaServidor.correcto) {
            window.location.href = "/cuenta";
        } else {
            alert(respuestaServidor.mensaje || "No se pudo iniciar sesión con Google.");        }

    } catch (error) {
        console.error("Error con Google:", error);
        alert("Ha ocurrido un error al conectar con Google.");
    }
}

async function enviarMensaje(mensaje) {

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

    console.log(datos);
}