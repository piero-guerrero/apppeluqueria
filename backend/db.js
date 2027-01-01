const path = require('path');
const fs = require('fs');
const Database = require('better-sqlite3');

const dbPath = process.env.DB_PATH || path.join(__dirname, 'peluqueria.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS clientes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL,
    servicio TEXT DEFAULT '',
    fecha_cita TEXT DEFAULT '',
    hora_cita TEXT DEFAULT '',
    precio REAL DEFAULT 0,
    estado TEXT DEFAULT 'Pendiente',
    notas TEXT DEFAULT '',
    ultimo_mensaje TEXT DEFAULT '',
    actualizado_en DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

module.exports = db;