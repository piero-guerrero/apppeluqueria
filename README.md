KingBarberShop (Mi Peluquería) — Gestión de Clientes y CitasAplicación web para administrar citas, ingresos, estados y mensajes de WhatsApp (con redacción asistida por IA) para una barbería/peluquería.StackBackend: Node.js, Express, SQLiteFrontend: HTML, CSS, JavaScript (Vanilla)IA / Mensajería: Gemini API (@google/genai) + enlaces directos a WhatsAppDeploy Backend: Render (https://apppeluqueria.onrender.com)Seguridad y Variables de EntornoEl panel de administración y la generación de mensajes con IA están protegidos mediante el middleware exigirAdmin, que valida el header x-admin-token. Nunca subas estas claves al repositorio.Configura estas variables en un archivo backend/.env (local) y en Render → Environment (producción):GEMINI_API_KEY=tu_api_key_de_gemini
ADMIN_TOKEN=tu_token_secreto_de_administrador
Endpoints de la APIMétodoRutaAccesoDescripciónGET/healthPúblicoEstado del servidor y si adminProtegido está activoPOST/api/clientesPúblicoRegistrar una nueva cita o clienteGET/api/clientesAdmin (x-admin-token)Listar citas y clientesPUT/api/clientes/:idAdmin (x-admin-token)Actualizar estado o datos de una citaDELETE/api/clientes/:idAdmin (x-admin-token)Eliminar una citaPOST/api/ia-citaAdmin (x-admin-token)Redactar mensaje de WhatsApp con GeminiEjecución localBackend:cd backend
npm install
node server.js
Asegúrate de tener configurado tu backend/.env (no incluido en el repo).Frontend:
Sirve la carpeta frontend/ con Live Server en VS Code (o cualquier servidor HTTP estático local) y abre:frontend/index.html — formulario público de registro/reservafrontend/admin.html — panel de administración (requiere ingresar tu ADMIN_TOKEN)Verificación rápida de la API en producción# Health check
curl.exe -s "https://apppeluqueria.onrender.com/health"

# Sin token (debe devolver 401 Unauthorized)
curl.exe -i -s "https://apppeluqueria.onrender.com/api/clientes"

# Con token (debe devolver 200 OK)
curl.exe -i -s -H "x-admin-token: TU_ADMIN_TOKEN" "https://apppeluqueria.onrender.com/api/clientes"
