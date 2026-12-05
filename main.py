import urllib.request
import urllib.parse
import time
import http.server
import os
import sqlite3
import hashlib
import secrets
import re
import html
import json
from http.cookies import SimpleCookie
from urllib.parse import urlsplit, parse_qs

from dotenv import load_dotenv
from gemini import preguntar_gemini

load_dotenv()

# =========================================================
# 1. CONFIGURACIÓN
# =========================================================

PORT = 5000
BASE_DATOS = "usuarios.db"
ITERACIONES = 310_000

GOOGLE_CLIENT_ID = "123991874534-cniv247qkpevmjvpfci33k4tj9tonuq0.apps.googleusercontent.com"

GITHUB_CLIENT_ID = os.getenv("GITHUB_CLIENT_ID")
GITHUB_CLIENT_SECRET = os.getenv("GITHUB_CLIENT_SECRET")
GITHUB_REDIRECT_URI = "http://localhost:5000/github-callback"


# =========================================================
# 2. BASE DE DATOS Y CUENTAS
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


def crear_o_buscar_usuario(correo, nombre_preferido):
    """Devuelve el nombre de usuario asociado al correo o crea uno nuevo."""
    correo = correo.strip().lower()
    if not correo:
        raise ValueError("El proveedor no ha proporcionado un correo válido.")

    with sqlite3.connect(BASE_DATOS) as conexion:
        fila = conexion.execute(
            "SELECT usuario FROM usuarios WHERE correo = ? COLLATE NOCASE",
            (correo,)
        ).fetchone()

        if fila:
            return fila[0]

        usuario_base = re.sub(r"[^A-Za-z0-9_-]", "", nombre_preferido)[:30]
        if len(usuario_base) < 3:
            usuario_base = "usuario"

        usuario = usuario_base
        numero = 1
        while conexion.execute(
            "SELECT id FROM usuarios WHERE usuario = ? COLLATE NOCASE",
            (usuario,)
        ).fetchone():
            sufijo = str(numero)
            usuario = usuario_base[:30 - len(sufijo)] + sufijo
            numero += 1

        # Las cuentas OAuth no utilizan contraseña local. Se conserva el
        # esquema actual de SQLite generando valores aleatorios no utilizables.
        salt, hash_contrasena = crear_hash(secrets.token_urlsafe(48))
        conexion.execute("""
            INSERT INTO usuarios (usuario, correo, salt, hash_contrasena)
            VALUES (?, ?, ?, ?)
        """, (usuario, correo, salt, hash_contrasena))

        return usuario


# =========================================================
# 3. AUTENTICACIÓN CON GOOGLE
# =========================================================

def verificar_google(credencial):
    if not credencial:
        return None

    url = (
        "https://oauth2.googleapis.com/tokeninfo?id_token="
        + urllib.parse.quote(credencial)
    )

    try:
        with urllib.request.urlopen(url, timeout=10) as respuesta:
            datos = json.loads(respuesta.read().decode("utf-8"))

        if datos.get("aud") != GOOGLE_CLIENT_ID:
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
    except (OSError, ValueError, TypeError, json.JSONDecodeError):
        return None


# =========================================================
# 4. AUTENTICACIÓN CON GITHUB
# =========================================================

def obtener_token_github(codigo):
    datos = urllib.parse.urlencode({
        "client_id": GITHUB_CLIENT_ID,
        "client_secret": GITHUB_CLIENT_SECRET,
        "code": codigo,
        "redirect_uri": GITHUB_REDIRECT_URI
    }).encode("utf-8")

    peticion = urllib.request.Request(
        "https://github.com/login/oauth/access_token",
        data=datos,
        headers={
            "Accept": "application/json",
            "User-Agent": "Orvian"
        }
    )

    with urllib.request.urlopen(peticion, timeout=15) as respuesta:
        informacion = json.loads(respuesta.read().decode("utf-8"))

    token = informacion.get("access_token")
    if not token:
        raise ValueError(informacion.get("error_description", "GitHub no ha devuelto un token."))
    return token


def obtener_usuario_github(token):
    cabeceras = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "User-Agent": "Orvian"
    }

    peticion_usuario = urllib.request.Request(
        "https://api.github.com/user",
        headers=cabeceras
    )
    with urllib.request.urlopen(peticion_usuario, timeout=15) as respuesta:
        usuario = json.loads(respuesta.read().decode("utf-8"))

    peticion_correos = urllib.request.Request(
        "https://api.github.com/user/emails",
        headers=cabeceras
    )
    with urllib.request.urlopen(peticion_correos, timeout=15) as respuesta:
        correos = json.loads(respuesta.read().decode("utf-8"))

    correo = next((
        elemento.get("email")
        for elemento in correos
        if elemento.get("primary") and elemento.get("verified")
    ), None)

    if not correo:
        return None

    return {
        "id": usuario.get("id"),
        "login": usuario.get("login", "github_user"),
        "email": correo.lower()
    }


# =========================================================
# 5. SERVIDOR WEB
# =========================================================

class MiServidor(http.server.SimpleHTTPRequestHandler):

    def responder_json(self, correcto, mensaje, codigo=200):
        contenido = json.dumps(
            {"correcto": correcto, "mensaje": mensaje},
            ensure_ascii=False
        ).encode("utf-8")
        self.send_response(codigo)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(contenido)))
        self.end_headers()
        self.wfile.write(contenido)

    def responder_html(self, titulo, mensaje, enlace="/login",
                       texto_enlace="Volver", codigo=400):
        contenido = f"""<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{html.escape(titulo)}</title>
</head>
<body>
    <main>
        <h1>{html.escape(titulo)}</h1>
        <p>{html.escape(mensaje)}</p>
        <a href="{html.escape(enlace, quote=True)}">{html.escape(texto_enlace)}</a>
    </main>
</body>
</html>""".encode("utf-8")

        self.send_response(codigo)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(contenido)))
        self.end_headers()
        self.wfile.write(contenido)

    def redirigir(self, ruta):
        self.send_response(303)
        self.send_header("Location", ruta)
        self.end_headers()

    def obtener_datos_formulario(self):
        try:
            longitud = int(self.headers.get("Content-Length", "0"))
            if longitud <= 0 or longitud > 10_000:
                return None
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
            print("DEBUG: No se ha recibido la cookie sesion")
            return None

        token = cookies["sesion"].value

        usuario = self.server.sesiones.get(token)

        if not usuario:
            print("DEBUG: Cookie recibida, pero sesión inexistente")
            print("DEBUG: Sesiones activas:", len(self.server.sesiones))
            return None

        print("DEBUG: Sesión reconocida:", usuario)

        return usuario

    def crear_sesion_y_redirigir(self, usuario, destino="/home"):
        token = secrets.token_urlsafe(32)
        self.server.sesiones[token] = usuario
        self.send_response(303)
        self.send_header(
            "Set-Cookie",
            f"sesion={token}; Path=/; HttpOnly; SameSite=Lax"
        )
        self.send_header("Location", destino)
        self.end_headers()

    # -----------------------------------------------------
    # GET
    # -----------------------------------------------------
    def do_GET(self):
        ruta = urlsplit(self.path).path
        ruta_actual = ruta.lower()

        # Inicio del flujo OAuth de GitHub.
        if ruta_actual == "/github-login":
            if not GITHUB_CLIENT_ID or not GITHUB_CLIENT_SECRET:
                self.responder_html(
                    "Configuración incompleta",
                    "Faltan las credenciales de GitHub en el archivo .env.",
                    codigo=500
                )
                return

            estado = secrets.token_urlsafe(32)
            self.server.estados_github[estado] = time.time()
            parametros = urllib.parse.urlencode({
                "client_id": GITHUB_CLIENT_ID,
                "redirect_uri": GITHUB_REDIRECT_URI,
                "scope": "read:user user:email",
                "state": estado
            })
            self.redirigir(
                "https://github.com/login/oauth/authorize?" + parametros
            )
            return

        # GitHub devuelve aquí al usuario después de autorizar Orvian.
        if ruta_actual == "/github-callback":
            parametros = parse_qs(urlsplit(self.path).query)
            codigo = parametros.get("code", [""])[0]
            estado = parametros.get("state", [""])[0]
            estado_guardado = self.server.estados_github.pop(estado, None)

            if (
                not codigo
                or estado_guardado is None
                or time.time() - estado_guardado > 600
            ):
                self.responder_html(
                    "Error de autenticación",
                    "La autorización de GitHub no es válida o ha caducado.",
                    codigo=400
                )
                return

            try:
                token_github = obtener_token_github(codigo)
                informacion = obtener_usuario_github(token_github)
                if not informacion:
                    raise ValueError(
                        "Tu cuenta de GitHub no tiene un correo principal verificado."
                    )

                usuario = crear_o_buscar_usuario(
                    informacion["email"],
                    informacion["login"]
                )
                self.crear_sesion_y_redirigir(usuario)
            except Exception as error:
                print("ERROR GITHUB:", error)
                self.responder_html(
                    "Error de autenticación",
                    "No se ha podido iniciar sesión con GitHub. Comprueba que tu cuenta tenga un correo verificado.",
                    codigo=500
                )
            return

        # Páginas públicas. El registro tradicional ya no existe.
        paginas = {
            "/": "index.html",
            "/index.html": "index.html",
            "/contacto": "contacto.html",
            "/contacto.html": "contacto.html",
            "/login": "login.html",
            "/login.html": "login.html",
            "/home": "home.html"
        }

        if ruta_actual in ("/registro", "/registro.html"):
            self.redirigir("/login")
            return


            if not os.path.isfile(ruta_html):
                self.send_error(404, "No se encuentra home.html")
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            with open(ruta_html, "rb") as archivo:
                self.wfile.write(archivo.read())
            return

        if ruta_actual in paginas:
            ruta_html = os.path.join("templates", paginas[ruta_actual])
            if os.path.isfile(ruta_html):
                self.send_response(200)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.end_headers()
                with open(ruta_html, "rb") as archivo:
                    self.wfile.write(archivo.read())
                return
            self.send_error(404, "No se encuentra la página")
            return

        if ruta_actual == "/cuenta":
            usuario = self.obtener_usuario_sesion()
            if not usuario:
                self.redirigir("/login")
                return
            self.responder_html(
                "Mi cuenta",
                f"Has iniciado sesión como {usuario}.",
                "/home",
                "Ir a Orvian",
                200
            )
            return

        # Archivos CSS, JavaScript e imágenes.
        ruta_archivo = os.path.join(".", ruta.lstrip("/"))
        if os.path.isfile(ruta_archivo):
            super().do_GET()
            return

        ruta_error = os.path.join("templates", "no_encontrado.html")
        if os.path.isfile(ruta_error):
            self.send_response(404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            with open(ruta_error, "rb") as archivo:
                self.wfile.write(archivo.read())
        else:
            self.send_error(404, "Página no encontrada")

    # -----------------------------------------------------
    # POST
    # -----------------------------------------------------
    def do_POST(self):
        ruta = urlsplit(self.path).path.lower()

        # Solo se mantienen las acciones OAuth, cierre de sesión y chat.
        if ruta not in ("/cerrar-sesion", "/google-login", "/asking"):
            self.send_error(404, "Ruta no encontrada")
            return

        if ruta == "/cerrar-sesion":
            cookies = SimpleCookie()
            cookies.load(self.headers.get("Cookie", ""))
            if "sesion" in cookies:
                self.server.sesiones.pop(cookies["sesion"].value, None)

            self.send_response(303)
            self.send_header(
                "Set-Cookie",
                "sesion=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax"
            )
            self.send_header("Location", "/login")
            self.end_headers()
            return

        if ruta == "/asking":
            if not self.obtener_usuario_sesion():
                self.responder_json(
                    False,
                    "Debes iniciar sesión para utilizar Orvian.",
                    401
                )
                return

            try:
                longitud = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self.responder_json(False, "Petición no válida.", 400)
                return

            if longitud <= 0 or longitud > 10_000:
                self.responder_json(
                    False,
                    "La pregunta está vacía o es demasiado larga.",
                    400
                )
                return

            try:
                cuerpo = self.rfile.read(longitud).decode("utf-8")
                datos = json.loads(cuerpo)
                if not isinstance(datos, dict):
                    raise ValueError
                mensaje = datos.get("mensaje", "")
                if not isinstance(mensaje, str):
                    raise ValueError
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

            try:
                respuesta = preguntar_gemini(mensaje)
                contenido = json.dumps(
                    {"correcto": True, "respuesta": respuesta},
                    ensure_ascii=False
                ).encode("utf-8")
                self.send_response(200)
                self.send_header(
                    "Content-Type", "application/json; charset=utf-8"
                )
                self.send_header("Content-Length", str(len(contenido)))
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

        if ruta == "/google-login":
            datos = self.obtener_datos_formulario()
            if datos is None:
                self.responder_json(
                    False,
                    "No se recibió la credencial de Google.",
                    400
                )
                return

            credencial = self.obtener_valor(datos, "credential")
            informacion = verificar_google(credencial)
            if informacion is None:
                self.responder_json(
                    False,
                    "No se pudo verificar tu cuenta de Google.",
                    401
                )
                return

            correo = informacion.get("email", "").lower()
            if not correo:
                self.responder_json(
                    False,
                    "Google no ha proporcionado un correo.",
                    400
                )
                return

            try:
                usuario = crear_o_buscar_usuario(
                    correo,
                    correo.split("@", 1)[0]
                )
            except Exception as error:
                print("ERROR GOOGLE:", error)
                self.responder_json(
                    False,
                    "No se ha podido crear o recuperar tu cuenta.",
                    500
                )
                return

            token = secrets.token_urlsafe(32)
            self.server.sesiones[token] = usuario
            contenido = json.dumps({
                "correcto": True,
                "mensaje": "Has iniciado sesión con Google."
            }, ensure_ascii=False).encode("utf-8")

            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(contenido)))
            self.send_header(
                "Set-Cookie",
                f"sesion={token}; Path=/; HttpOnly; SameSite=Lax"
            )
            self.end_headers()
            self.wfile.write(contenido)
            return


# =========================================================
# 6. ARRANCAR EL SERVIDOR
# =========================================================

if __name__ == "__main__":
    preparar_base_datos()

    servidor = http.server.ThreadingHTTPServer(
        ("127.0.0.1", PORT),
        MiServidor
    )
    servidor.sesiones = {}
    servidor.estados_github = {}

    print(f"Servidor funcionando en http://localhost:{PORT}")

    try:
        servidor.serve_forever()
    except KeyboardInterrupt:
        print("\nServidor detenido.")
    finally:
        servidor.server_close()
