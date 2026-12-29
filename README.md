# Mi Peluquería — Gestión de Clientes y Citas

Aplicación web para administrar citas, ingresos, estados y mensajes de WhatsApp (con redacción asistida por IA) para una peluquería.

## Stack
- **Backend:** Node.js, Express, SQLite
- **Frontend:** HTML, CSS, JavaScript (Vanilla)
- **IA / Mensajería:** Gemini API + enlaces directos a WhatsApp

## Ejecución local
1. Backend:
   - Entra a `backend`, instala dependencias con `npm install` y arranca el servidor con `node server.js`.
   - Configura tu variable de entorno de Gemini en un archivo `.env` (no incluido en el repo).
2. Frontend:
   - Sirve `frontend/index.html` con Live Server o un servidor estático local.

## Capturas
![Vista principal](docs/inicio.png)
![Redacción con IA](docs/modal-ia.png)

## Cómo ejecutarlo

1. **Variables de entorno (IA)**
   Crea un archivo `.env` en `backend/` (puedes basarte en `.env.example`) y configura tu clave:
   ```env
   GEMINI_API_KEY=tu_clave_de_gemini
   PORT=3001