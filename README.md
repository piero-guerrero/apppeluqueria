# KingBarberShop (Mi Peluquería) — Gestión de Clientes y Citas

Aplicación web para administrar citas, ingresos, estados y mensajes de WhatsApp (con redacción asistida por IA) para una barbería/peluquería.

## Stack

- **Backend:** Node.js, Express, SQLite
- **Frontend:** HTML, CSS, JavaScript (Vanilla)
- **IA / Mensajería:** Gemini API (`@google/genai`) + enlaces directos a WhatsApp
- **Deploy Backend:** Render (`[https://apppeluqueria.onrender.com](https://apppeluqueria.onrender.com)`)

## Seguridad y Variables de Entorno

El panel de administración y la generación de mensajes con IA están protegidos mediante el middleware `exigirAdmin`, que valida el header `x-admin-token`. **Nunca** subas estas claves al repositorio.

Configura estas variables en `backend/.env` (local) y en **Render → Environment** (producción):

```env
PORT=3001
GEMINI_API_KEY=tu_clave_de_gemini_aqui
ADMIN_TOKEN=tu_token_secreto_de_administrador