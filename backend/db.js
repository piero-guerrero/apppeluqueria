const path = require('path');
const Database = require('better-sqlite3');

const db = new Database(path.join(__dirname, 'peluqueria.db'));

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
    actualizado_en TEXT DEFAULT CURRENT_TIMESTAMP
  )
`);

module.exports = db;