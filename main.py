import urllib.request
import urllib.parse
import time
import http.server
import os
import sqlite3
import hashlib
import secrets
import hmac
import re
import html
import json
from http.cookies import SimpleCookie
from urllib.parse import urlsplit, parse_qs
from gemini import preguntar_gemini

# =========================================================
# 1. CONFIGURACIÓN
# =========================================================

PORT = 5000
BASE_DATOS = "usuarios.db"
ITERACIONES = 310_000
CLIENT_ID = "123991874534-cniv247qkpevmjvpfci33k4tj9tonuq0.apps.googleusercontent.com"


# =========================================================
# 2. BASE DE DATOS
# =========================================================

def preparar_base_datos():
    with sqlite3.connect(BASE_DATOS) as conexion:
        conexion.execute("""
            CREATE TABLE IF NOT EXISTS usuarios (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                usuario TEXT NOT NULL COLLATE NOCASE UNIQUE,
                correo TEXT NOT NULL COLLATE NOCASE UNIQUE,
                salt TEXT NOT NULL,
                hash_contrasena TEXT NOT NULL
            )
        """)


# =========================================================
# 3. PROTEGER LAS CONTRASEÑAS
# =========================================================

def crear_hash(contrasena, salt=None):
    if salt is None:
        salt = secrets.token_bytes(16)

    resultado = hashlib.pbkdf2_hmac(
        "sha256",
        contrasena.encode("utf-8"),
        salt,
        ITERACIONES
    )

    return salt.hex(), resultado.hex()


def comprobar_contrasena(contrasena, salt_hex, hash_guardado):
    salt = bytes.fromhex(salt_hex)
    _, hash_calculado = crear_hash(contrasena, salt)

    return hmac.compare_digest(hash_calculado, hash_guardado)

def verificar_google(credencial):
    url = (
        "https://oauth2.googleapis.com/tokeninfo?id_token="
        + urllib.parse.quote(credencial)
    )

    try:
        with urllib.request.urlopen(url, timeout=10) as respuesta:
            datos = json.loads(respuesta.read().decode("utf-8"))

        if datos.get("aud") != CLIENT_ID:
            return None

        if datos.get("iss") not in (
            "accounts.google.com",
            "https://accounts.google.com"
        ):
            return None

        if datos.get("email_verified") != "true":
            return None

        if int(datos.get("exp", 0)) <= int(time.time()):
            return None

        return datos

    except Exception:
        return None
    
# =========================================================
# 4. SERVIDOR WEB
# =========================================================

class MiServidor(http.server.SimpleHTTPRequestHandler):

    def responder_json(self, correcto, mensaje, codigo=200):
        contenido = json.dumps(
            {"correcto": correcto, "mensaje": mensaje},
            ensure_ascii=False
        ).encode("utf-8")

        self.send_response(codigo)
        self.send_header(
            "Content-Type", "application/json; charset=utf-8"
        )
        self.send_header("Content-Length", str(len(contenido)))
        self.end_headers()
        self.wfile.write(contenido)

    def responder_html(self, titulo, mensaje, enlace="/login",
                       texto_enlace="Volver al inicio de sesión",
                       codigo=200):
        titulo_seguro = html.escape(titulo)
        mensaje_seguro = html.escape(mensaje)
        enlace_seguro = html.escape(enlace, quote=True)
        texto_seguro = html.escape(texto_enlace)

        contenido = f"""<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{titulo_seguro}</title>
</head>
<body>
    <main>
        <h1>{titulo_seguro}</h1>
        <p>{mensaje_seguro}</p>
        <a href="{enlace_seguro}">{texto_seguro}</a>
    </main>
</body>
</html>"""

        datos = contenido.encode("utf-8")
        self.send_response(codigo)
        self.send_header(
            "Content-Type", "text/html; charset=utf-8"
        )
        self.send_header("Content-Length", str(len(datos)))
        self.end_headers()
        self.wfile.write(datos)

    def redirigir(self, ruta):
        self.send_response(303)
        self.send_header("Location", ruta)
        self.end_headers()

    def obtener_datos_formulario(self):
        longitud = int(self.headers.get("Content-Length", "0"))

        if longitud <= 0 or longitud > 10_000:
            return None

        try:
            cuerpo = self.rfile.read(longitud).decode("utf-8")
            return parse_qs(cuerpo, keep_blank_values=True)
        except (UnicodeDecodeError, ValueError):
            return None

    def obtener_valor(self, datos, nombre):
        valores = datos.get(nombre, [])
        return valores[0].strip() if valores else ""

    def obtener_usuario_sesion(self):
        cookies = SimpleCookie()
        cookies.load(self.headers.get("Cookie", ""))

        if "sesion" not in cookies:
            return None

        token = cookies["sesion"].value
        return self.server.sesiones.get(token)

    # =====================================================
    # 5. PETICIONES GET: MOSTRAR PÁGINAS
    # =====================================================

    def do_GET(self):
        ruta = urlsplit(self.path).path
        ruta_actual = ruta.lower()

        paginas = {
            "/": "index.html",
            "/index.html": "index.html",
            "/contacto": "contacto.html",
            "/contacto.html": "contacto.html",
            "/login": "login.html",
            "/login.html": "login.html",
            "/registro": "login.html",
            "/registro.html": "login.html",
            "/home": "home.html",
            "/orvian": "home.html"
        }

        if ruta_actual in paginas:
            ruta_html = os.path.join(
                "templates", paginas[ruta_actual]
            )

            if os.path.isfile(ruta_html):
                self.send_response(200)
                self.send_header(
                    "Content-Type", "text/html; charset=utf-8"
                )
                self.end_headers()

                with open(ruta_html, "rb") as archivo:
                    self.wfile.write(archivo.read())
                return

            self.send_error(404, "No se encuentra la página")
            return

        # Página privada: solo usuarios con sesión
        if ruta_actual == "/cuenta":
            usuario = self.obtener_usuario_sesion()

            if not usuario:
                self.redirigir("/login")
                return

            self.responder_html(
                "Mi cuenta",
                f"Has iniciado sesión como {usuario}.",
                "/",
                "Ir a la página principal"
            )
            return

        # Archivos CSS, JavaScript e imágenes
        ruta_archivo = os.path.join(".", ruta.lstrip("/"))

        if os.path.isfile(ruta_archivo):
            return super().do_GET()

        ruta_error = os.path.join(
            "templates", "no_encontrado.html"
        )

        if os.path.isfile(ruta_error):
            self.send_response(404)
            self.send_header(
                "Content-Type", "text/html; charset=utf-8"
            )
            self.end_headers()

            with open(ruta_error, "rb") as archivo:
                self.wfile.write(archivo.read())
        else:
            self.send_error(404, "Página no encontrada")

    # =====================================================
    # 6. PETICIONES POST: REGISTRO E INICIO DE SESIÓN
    # =====================================================

    def do_POST(self):
        ruta = urlsplit(self.path).path.lower()

        if ruta not in (
            "/registro", "/login", "/cerrar-sesion", "/google-login", "/asking"
        ):
            self.send_error(404, "Ruta no encontrada")
            return

        # Cerrar sesión
        if ruta == "/cerrar-sesion":
            cookies = SimpleCookie()
            cookies.load(self.headers.get("Cookie", ""))

            if "sesion" in cookies:
                token = cookies["sesion"].value
                self.server.sesiones.pop(token, None)

            self.send_response(303)
            self.send_header(
                "Set-Cookie",
                "sesion=; Max-Age=0; Path=/; "
                "HttpOnly; SameSite=Lax"
            )
            self.send_header("Location", "/login")
            self.end_headers()
            return

        # ---------------- ASISTENTE ORVIAN ----------------
        if ruta == "/asking":

            # Comprobar que el usuario ha iniciado sesión
            usuario = self.obtener_usuario_sesion()

            if not usuario:
                self.responder_json(
                    False,
                    "Debes iniciar sesión para utilizar Orvian.",
                    401
                )
                return

            # Comprobar el tamaño de la petición
            try:
                longitud = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self.responder_json(False, "Petición no válida.", 400)
                return

            if longitud <= 0 or longitud > 10000:
                self.responder_json(
                    False,
                    "La pregunta está vacía o es demasiado larga.",
                    400
                )
                return

            # Leer y procesar el JSON
            try:
                cuerpo = self.rfile.read(longitud).decode("utf-8")
                datos = json.loads(cuerpo)

                if not isinstance(datos, dict):
                    raise ValueError()

                mensaje = datos.get("mensaje", "")

                if not isinstance(mensaje, str):
                    raise ValueError()

                mensaje = mensaje.strip()

            except (UnicodeDecodeError, json.JSONDecodeError, ValueError):
                self.responder_json(
                    False,
                    "No se ha podido interpretar la pregunta.",
                    400
                )
                return

            if not mensaje:
                self.responder_json(False, "Escribe una pregunta.", 400)
                return

            # Enviar la pregunta a Gemini
            try:
                respuesta = preguntar_gemini(mensaje)

                contenido = json.dumps(
                    {
                        "correcto": True,
                        "respuesta": respuesta
                    },
                    ensure_ascii=False
                ).encode("utf-8")

                self.send_response(200)
                self.send_header(
                    "Content-Type",
                    "application/json; charset=utf-8"
                )
                self.send_header(
                    "Content-Length",
                    str(len(contenido))
                )
                self.end_headers()

                self.wfile.write(contenido)

            except Exception as error:
                print("ERROR ORVIAN:", error)

                self.responder_json(
                    False,
                    "No se ha podido obtener una respuesta de Gemini.",
                    500
                )

            return

        # ---------------- INICIO DE SESIÓN CON GOOGLE ----------------

        if ruta == "/google-login":
            datos = self.obtener_datos_formulario()

            if datos is None:
                self.responder_json(
                    False, "No se recibió la credencial de Google.", 400
                )
                return

            credencial = self.obtener_valor(datos, "credential")
            informacion = verificar_google(credencial)

            if informacion is None:
                self.responder_json(
                    False, "No se pudo verificar tu cuenta de Google.", 401
                )
                return

            correo = informacion.get("email", "").lower()

            if not correo:
                self.responder_json(
                    False, "Google no ha proporcionado un correo.", 400
                )
                return

            with sqlite3.connect(BASE_DATOS) as conexion:
                fila = conexion.execute("""
                    SELECT usuario
                    FROM usuarios
                    WHERE correo = ? COLLATE NOCASE
                """, (correo,)).fetchone()

                if fila is None:
                    usuario = correo.split("@")[0][:30]
                    usuario_base = usuario
                    numero = 1

                    while conexion.execute("""
                        SELECT id FROM usuarios
                        WHERE usuario = ? COLLATE NOCASE
                    """, (usuario,)).fetchone():

                        sufijo = str(numero)
                        usuario = usuario_base[:30-len(sufijo)] + sufijo
                        numero += 1

                    salt, hash_contrasena = crear_hash(
                        secrets.token_urlsafe(32)
                    )

                    conexion.execute("""
                        INSERT INTO usuarios
                        (usuario, correo, salt, hash_contrasena)
                        VALUES (?, ?, ?, ?)
                    """, (
                        usuario, correo, salt, hash_contrasena
                    ))

                else:
                    usuario = fila[0]

            token = secrets.token_urlsafe(32)
            self.server.sesiones[token] = usuario

            contenido = json.dumps({
                "correcto": True,
                "mensaje": "Has iniciado sesión con Google."
            }).encode("utf-8")

            self.send_response(200)
            self.send_header(
                "Content-Type", "application/json; charset=utf-8"
            )
            self.send_header("Content-Length", str(len(contenido)))
            self.send_header(
                "Set-Cookie",
                f"sesion={token}; Path=/; HttpOnly; SameSite=Lax"
            )

            self.end_headers()
            self.wfile.write(contenido)
            return

        datos = self.obtener_datos_formulario()

        if datos is None:
            self.responder_json(
                False,
                "Los datos están vacíos o son demasiado grandes.",
                400
            )
            return

        # ---------------- REGISTRO ----------------

        if ruta == "/registro":
            usuario = self.obtener_valor(datos, "usuario")
            correo = self.obtener_valor(
                datos, "correo"
            ).lower()
            contrasena = self.obtener_valor(
                datos, "contrasena"
            )

            if not re.fullmatch(
                r"[A-Za-z0-9_-]{3,30}", usuario
            ):
                self.responder_json(
                    False,
                    "El usuario debe tener entre 3 y 30 "
                    "caracteres: letras, números, guion "
                    "o guion bajo.",
                    400
                )
                return

            if (
                len(correo) > 254
                or not re.fullmatch(
                    r"[^@\s]+@[^@\s]+\.[^@\s]+", correo
                )
            ):
                self.responder_json(
                    False, "Introduce un correo válido.", 400
                )
                return

            if len(contrasena) < 8 or len(contrasena) > 128:
                self.responder_json(
                    False,
                    "La contraseña debe tener entre "
                    "8 y 128 caracteres.",
                    400
                )
                return

            salt, hash_contrasena = crear_hash(contrasena)

            try:
                with sqlite3.connect(BASE_DATOS) as conexion:
                    conexion.execute("""
                        INSERT INTO usuarios
                        (usuario, correo, salt, hash_contrasena)
                        VALUES (?, ?, ?, ?)
                    """, (
                        usuario, correo, salt, hash_contrasena
                    ))

            except sqlite3.IntegrityError:
                self.responder_json(
                    False,
                    "Ese usuario o correo ya está registrado.",
                    409
                )
                return

            self.responder_json(
                True,
                "¡Cuenta creada correctamente! "
                "Ya puedes iniciar sesión."
            )
            return

        # ---------------- INICIO DE SESIÓN ----------------

        identificador = self.obtener_valor(
            datos, "identificador"
        )
        contrasena = self.obtener_valor(
            datos, "contrasena"
        )

        if not identificador or not contrasena:
            self.responder_json(
                False,
                "Introduce tu usuario o correo y tu contraseña.",
                400
            )
            return

        with sqlite3.connect(BASE_DATOS) as conexion:
            fila = conexion.execute("""
                SELECT usuario, salt, hash_contrasena
                FROM usuarios
                WHERE usuario = ? COLLATE NOCASE
                   OR correo = ? COLLATE NOCASE
            """, (identificador, identificador)).fetchone()

        if fila is None or not comprobar_contrasena(
            contrasena, fila[1], fila[2]
        ):
            self.responder_json(
                False,
                "El usuario, correo o contraseña no son correctos.",
                401
            )
            return

        # Crear una sesión nueva
        token = secrets.token_urlsafe(32)
        self.server.sesiones[token] = fila[0]

        contenido = json.dumps(
            {
                "correcto": True,
                "mensaje": "¡Has iniciado sesión correctamente!"
            },
            ensure_ascii=False
        ).encode("utf-8")

        self.send_response(200)
        self.send_header(
            "Content-Type", "application/json; charset=utf-8"
        )
        self.send_header("Content-Length", str(len(contenido)))
        self.send_header(
            "Set-Cookie",
            f"sesion={token}; Path=/; HttpOnly; SameSite=Lax"
        )
        self.end_headers()
        self.wfile.write(contenido)


# =========================================================
# 7. ARRANCAR EL SERVIDOR
# =========================================================

if __name__ == "__main__":
    preparar_base_datos()

    servidor = http.server.ThreadingHTTPServer(
        ("127.0.0.1", PORT), MiServidor
    )

    # Sesiones activas en memoria
    servidor.sesiones = {}

    print(
        f"Servidor funcionando en http://127.0.0.1:{PORT}"
    )

    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
    finally:
        servidor.server_close()
