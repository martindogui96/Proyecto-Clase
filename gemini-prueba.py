
import os
import json
import urllib.request
import urllib.error
import ssl

# 1. Obtener la API Key
<<<<<<< HEAD
API_KEY = ("AQ.Ab8RN6JYly-ZGKsvaMjU7HtnmUhy_BTDiFn1FfkK8kaMSbmbyA")
=======
API_KEY = ("GEMINI-API")
>>>>>>> cac32d2b7e093649cb75e8493b11c5fe7b314d52

if not API_KEY:
    print("ERROR: No se encuentra la API Key")
    exit()

# 2. Configurar el modelo
MODELO = "gemini-3.1-flash-lite"

URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    + MODELO
    + ":generateContent"
)

# 3. Preparar la pregunta
datos = {
    "contents": [
        {
            "parts": [
                {
                    "text": "Hola Gemini. Estoy creando una web llamada Proyecto Clase. Preséntate brevemente."
                }
            ]
        }
    ]
}

# 4. Convertir los datos a JSON
datos_json = json.dumps(datos).encode("utf-8")

# 5. Configurar SSL
contexto_ssl = ssl.create_default_context()
contexto_ssl.verify_flags &= ~ssl.VERIFY_X509_STRICT

# 6. Preparar la petición
peticion = urllib.request.Request(
    URL,
    data=datos_json,
    headers={
        "Content-Type": "application/json",
        "x-goog-api-key": API_KEY
    },
    method="POST"
)

# 7. Enviar la petición
try:
    with urllib.request.urlopen(
        peticion,
        timeout=60,
        context=contexto_ssl
    ) as respuesta:

        resultado = json.loads(
            respuesta.read().decode("utf-8")
        )

    # 8. Mostrar la respuesta
    candidatos = resultado.get("candidates", [])

    if candidatos:
        partes = candidatos[0]["content"]["parts"]

        print("\n--- RESPUESTA DE GEMINI ---\n")

        for parte in partes:
            if "text" in parte:
                print(parte["text"])
    else:
        print("Gemini no ha devuelto ninguna respuesta.")
        print(json.dumps(resultado, indent=2, ensure_ascii=False))

except urllib.error.HTTPError as error:
    print("ERROR HTTP:", error.code)
    print("MOTIVO:", error.reason)
    print("CABECERAS:", error.headers)

    detalle = error.read().decode("utf-8", errors="replace")

    if detalle:
        print("DETALLES DE GOOGLE:")
        print(detalle)
    else:
        print("Google no ha enviado un cuerpo de respuesta.")

except urllib.error.URLError as error:
    print("ERROR DE CONEXIÓN:", error.reason)

except Exception as error:
    print("ERROR:", error)
