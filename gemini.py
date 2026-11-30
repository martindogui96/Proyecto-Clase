import os
import json
import urllib.request
import urllib.error
import ssl

from dotenv import load_dotenv


# Cargar las variables del archivo .env
load_dotenv()

# Obtener la API Key
API_KEY = os.getenv("GEMINI_API_KEY")

# Configurar el modelo
MODELO = "gemini-3.1-flash-lite"

URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    + MODELO
    + ":generateContent"
)


def preguntar_gemini(pregunta):

    if not API_KEY:
        raise Exception("No se encuentra la API Key de Gemini.")

    # Preparar los datos
    datos = {
        "contents": [
            {
                "parts": [
                    {
                        "text": pregunta
                    }
                ]
            }
        ]
    }

    datos_json = json.dumps(datos).encode("utf-8")

    # Configurar SSL
    contexto_ssl = ssl.create_default_context()
    contexto_ssl.verify_flags &= ~ssl.VERIFY_X509_STRICT

    # Preparar la petición
    peticion = urllib.request.Request(
        URL,
        data=datos_json,
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": API_KEY
        },
        method="POST"
    )

    # Enviar la petición
    try:

        with urllib.request.urlopen(
            peticion,
            timeout=60,
            context=contexto_ssl
        ) as respuesta:

            resultado = json.loads(
                respuesta.read().decode("utf-8")
            )

        # Obtener la respuesta de Gemini
        candidatos = resultado.get("candidates", [])

        if candidatos:

            partes = candidatos[0].get("content", {}).get("parts", [])

            textos = [
                parte["text"]
                for parte in partes
                if "text" in parte
            ]

            if textos:
                return "\n".join(textos)

        raise Exception("Gemini no ha devuelto ninguna respuesta.")

    except urllib.error.HTTPError as error:

        detalle = error.read().decode("utf-8", errors="replace")

        raise Exception(
            f"Error HTTP {error.code}: {detalle}"
        )

    except urllib.error.URLError as error:

        raise Exception(
            f"Error de conexión: {error.reason}"
        )