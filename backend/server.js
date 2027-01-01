require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { GoogleGenAI } = require('@google/genai');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const ADMIN_TOKEN = (process.env.ADMIN_TOKEN || '').trim();
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const ESTADOS_MAP = {
    pendiente: 'Pendiente',
    confirmada: 'Confirmada',
    atendida: 'Atendida',
    cancelada: 'Cancelada'
};

app.use(cors());
app.use(express.json());

function normalizarEstado(estado) {
    const clave = String(estado || '').trim().toLowerCase();
    return ESTADOS_MAP[clave] || null;
}

function tieneApiKeyConfigurada() {
    const key = (process.env.GEMINI_API_KEY || '').trim();
    return Boolean(
        key &&
        key !== 'tu_clave_aqui' &&
        key !== 'TU_CLAVE_REAL_DE_AI_STUDIO'
    );
}

function exigirAdmin(req, res, next) {
    if (!ADMIN_TOKEN) return next();
    const tokenRecibido = String(req.get('x-admin-token') || '').trim();
    if (tokenRecibido && tokenRecibido === ADMIN_TOKEN) {
        return next();
    }
    return res.status(401).json({ error: 'No autorizado para administrar citas.' });
}

function normalizarFila(row) {
    return {
        id: row.id,
        nombre: row.nombre,
        telefono: row.telefono,
        servicio: row.servicio || '',
        fechaCita: row.fecha_cita || '',
        horaCita: row.hora_cita || '',
        precio: Number(row.precio) || 0,
        estado: row.estado || 'Pendiente',
        notas: row.notas || '',
        ultimoMensaje: row.ultimo_mensaje || '',
        actualizadoEn: row.actualizado_en
    };
}

function validarClientePayload(body = {}, { parcial = false } = {}) {
    const errores = [];

    if (!parcial || Object.prototype.hasOwnProperty.call(body, 'nombre')) {
        if (typeof body.nombre !== 'string' || !body.nombre.trim()) {
            errores.push('El nombre es obligatorio.');
        }
    }

    if (!parcial || Object.prototype.hasOwnProperty.call(body, 'telefono')) {
        const digits = String(body.telefono ?? '').replace(/\D/g, '');
        if (digits.length < 6) {
            errores.push('El teléfono debe tener al menos 6 dígitos.');
        }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'precio')) {
        const precioNum = Number(body.precio);
        if (!Number.isFinite(precioNum) || precioNum < 0) {
            errores.push('El precio debe ser un número mayor o igual a 0.');
        }
    }

    if (Object.prototype.hasOwnProperty.call(body, 'estado')) {
        if (!normalizarEstado(body.estado)) {
            errores.push('Estado no válido.');
        }
    }

    return errores;
}

function parsearIdValido(rawId) {
    const id = Number(rawId);
    return Number.isInteger(id) && id > 0 ? id : null;
}

app.get('/health', (req, res) => {
    res.json({
        ok: true,
        servicio: 'backend-peluqueria',
        modelo: GEMINI_MODEL,
        geminiConfigurado: tieneApiKeyConfigurada(),
        adminProtegido: Boolean(ADMIN_TOKEN)
    });
});

app.post('/chat-prueba', (req, res) => {
    const { mensaje } = req.body || {};
    if (!mensaje || !String(mensaje).trim()) {
        return res.status(400).json({ error: 'Debes enviar el campo "mensaje".' });
    }
    res.json({
        recibido: mensaje,
        respuesta: 'Recepción virtual activa. Listo para conectar Gemini.'
    });
});

app.get('/api/clientes', exigirAdmin, (req, res) => {
    try {
        const rows = db.prepare(`
            SELECT * FROM clientes
            ORDER BY CASE WHEN fecha_cita = '' THEN 1 ELSE 0 END, fecha_cita ASC, hora_cita ASC, id DESC
        `).all();
        res.json(rows.map(normalizarFila));
    } catch (err) {
        console.error('Error GET /api/clientes:', err);
        res.status(500).json({ error: 'No se pudieron obtener los clientes.' });
    }
});

// Público: permite que index.html registre reservas nuevas
app.post('/api/clientes', (req, res) => {
    try {
        const body = req.body || {};
        const errores = validarClientePayload(body);
        if (errores.length) {
            return res.status(400).json({ error: errores.join(' ') });
        }

        const {
            nombre,
            telefono,
            servicio = '',
            fechaCita = '',
            horaCita = '',
            precio = 0,
            estado = 'Pendiente',
            notas = '',
            ultimoMensaje = ''
        } = body;

        const estadoLimpio = normalizarEstado(estado) || 'Pendiente';

        const info = db.prepare(`
            INSERT INTO clientes (nombre, telefono, servicio, fecha_cita, hora_cita, precio, estado, notas, ultimo_mensaje)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
            String(nombre).trim(),
            String(telefono).trim(),
            String(servicio).trim(),
            String(fechaCita).trim(),
            String(horaCita).trim(),
            Number(precio) || 0,
            estadoLimpio,
            String(notas).trim(),
            String(ultimoMensaje).trim()
        );

        const creado = db.prepare('SELECT * FROM clientes WHERE id = ?').get(info.lastInsertRowid);
        res.status(201).json(normalizarFila(creado));
    } catch (err) {
        console.error('Error POST /api/clientes:', err);
        res.status(500).json({ error: 'No se pudo guardar el cliente.' });
    }
});

app.put('/api/clientes/:id', exigirAdmin, (req, res) => {
    try {
        const id = parsearIdValido(req.params.id);
        if (!id) {
            return res.status(400).json({ error: 'ID de cliente no válido.' });
        }

        const body = req.body || {};
        const errores = validarClientePayload(body, { parcial: true });
        if (errores.length) {
            return res.status(400).json({ error: errores.join(' ') });
        }

        const actual = db.prepare('SELECT * FROM clientes WHERE id = ?').get(id);
        if (!actual) return res.status(404).json({ error: 'Cliente no encontrado.' });

        const nombre = body.nombre !== undefined ? String(body.nombre).trim() : actual.nombre;
        const telefono = body.telefono !== undefined ? String(body.telefono).trim() : actual.telefono;
        const servicio = body.servicio !== undefined ? String(body.servicio).trim() : actual.servicio;
        const fechaCita = body.fechaCita !== undefined ? String(body.fechaCita).trim() : actual.fecha_cita;
        const horaCita = body.horaCita !== undefined ? String(body.horaCita).trim() : actual.hora_cita;
        const precio = body.precio !== undefined ? Number(body.precio) : actual.precio;
        const estado = body.estado !== undefined ? normalizarEstado(body.estado) : actual.estado;
        const notas = body.notas !== undefined ? String(body.notas).trim() : actual.notas;
        const ultimoMensaje = body.ultimoMensaje !== undefined ? String(body.ultimoMensaje).trim() : actual.ultimo_mensaje;

        db.prepare(`
            UPDATE clientes
            SET nombre = ?, telefono = ?, servicio = ?, fecha_cita = ?, hora_cita = ?,
                precio = ?, estado = ?, notas = ?, ultimo_mensaje = ?, actualizado_en = CURRENT_TIMESTAMP
            WHERE id = ?
        `).run(nombre, telefono, servicio, fechaCita, horaCita, precio, estado, notas, ultimoMensaje, id);

        const actualizado = db.prepare('SELECT * FROM clientes WHERE id = ?').get(id);
        res.json(normalizarFila(actualizado));
    } catch (err) {
        console.error('Error PUT /api/clientes/:id:', err);
        res.status(500).json({ error: 'No se pudo actualizar el cliente.' });
    }
});

app.delete('/api/clientes/:id', exigirAdmin, (req, res) => {
    try {
        const id = parsearIdValido(req.params.id);
        if (!id) {
            return res.status(400).json({ error: 'ID de cliente no válido.' });
        }

        const info = db.prepare('DELETE FROM clientes WHERE id = ?').run(id);
        if (info.changes === 0) return res.status(404).json({ error: 'Cliente no encontrado.' });
        res.json({ ok: true });
    } catch (err) {
        console.error('Error DELETE /api/clientes/:id:', err);
        res.status(500).json({ error: 'No se pudo eliminar el cliente.' });
    }
});

app.post('/api/ia-cita', exigirAdmin, async (req, res) => {
    try {
        const { mensaje, cliente } = req.body || {};
        if (!mensaje || !String(mensaje).trim()) {
            return res.status(400).json({ error: 'Debes enviar el campo "mensaje".' });
        }
        if (!tieneApiKeyConfigurada()) {
            return res.status(400).json({ error: 'Falta configurar GEMINI_API_KEY en .env' });
        }

        const contextoCliente = cliente
            ? `Cliente: ${cliente.nombre || 'N/A'}, Servicio/Notas: ${cliente.notas || cliente.servicio || 'ninguna'}.`
            : '';

        const prompt = [
            'Eres recepcionista virtual de una peluquería/barbería.',
            'Responde breve, amable y en español para ayudar a coordinar o confirmar una cita por WhatsApp.',
            'No menciones ni repitas el número de teléfono del cliente en el mensaje.',
            contextoCliente,
            `Mensaje: ${mensaje}`
        ].join(' ');

        const response = await ai.models.generateContent({
            model: GEMINI_MODEL,
            contents: prompt
        });

        res.json({
            respuesta: response.text,
            modelo: GEMINI_MODEL
        });
    } catch (err) {
        const status = err?.status || err?.statusCode || 500;
        console.error('Error Gemini:', err);
        res.status(status).json({
            error: 'Error al consultar Gemini',
            detalle: err?.message || 'Error desconocido',
            modelo: GEMINI_MODEL
        });
    }
});

app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT} (modelo: ${GEMINI_MODEL})`);
});