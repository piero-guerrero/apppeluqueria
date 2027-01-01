const PROD_API_BASE = 'https://TU-BACKEND.onrender.com';

const API_BASE =
    window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        ? 'http://localhost:3001'
        : PROD_API_BASE;
const API_IA_URL = `${API_BASE}/api/ia-cita`;
const API_CLIENTES_URL = `${API_BASE}/api/clientes`;

const form = document.getElementById('form-cliente');
const listaClientes = document.getElementById('lista-clientes');
const buscador = document.getElementById('buscador');
const filtroEstado = document.getElementById('filtro-estado');
const btnExportarCSV = document.getElementById('btn-exportar-csv');
const btnTema = document.getElementById('btn-tema');
const submitBtn = form.querySelector('button[type="submit"]');

let clientes = JSON.parse(localStorage.getItem('clientes')) || [];
let editandoId = null;
let redactandoId = null;
let clienteModalActual = null;
let backendDisponible = true;

function obtenerAdminToken() {
    return sessionStorage.getItem('adminToken') || '';
}

function headersAdmin(conJson = false) {
    const h = {};
    if (conJson) h['Content-Type'] = 'application/json';
    const token = obtenerAdminToken();
    if (token) h['x-admin-token'] = token;
    return h;
}

const headerEl = document.querySelector('.brand-header');
if (headerEl && btnTema && !document.getElementById('link-web-publica')) {
    const linkWeb = document.createElement('a');
    linkWeb.id = 'link-web-publica';
    linkWeb.href = 'index.html';
    linkWeb.textContent = 'Ver web';
    linkWeb.className = 'btn-secundario';
    linkWeb.style.textDecoration = 'none';
    headerEl.insertBefore(linkWeb, btnTema);
}

const formActions = document.createElement('div');
formActions.className = 'form-actions';

const btnCancelar = document.createElement('button');
btnCancelar.type = 'button';
btnCancelar.textContent = 'Cancelar';
btnCancelar.className = 'btn-cancelar';
btnCancelar.style.display = 'none';

submitBtn.parentNode.insertBefore(formActions, submitBtn);
formActions.appendChild(submitBtn);
formActions.appendChild(btnCancelar);

const modalIA = document.getElementById('modal-ia');
const modalIACliente = document.getElementById('modal-ia-cliente');
const iaContexto = document.getElementById('ia-contexto');
const iaMensaje = document.getElementById('ia-mensaje');
const iaEstado = document.getElementById('ia-estado');
const btnGenerarIA = document.getElementById('btn-generar-ia');
const btnCopiarIA = document.getElementById('btn-copiar-ia');
const btnEnviarWAIA = document.getElementById('btn-enviar-wa-ia');
const btnCerrarIA = document.getElementById('btn-cerrar-ia');

function mostrarToast(mensaje, tipo = 'ok') {
    const cont = document.getElementById('toast-container');
    if (!cont) return;
    const el = document.createElement('div');
    el.className = `toast ${tipo}`;
    el.textContent = mensaje;
    cont.appendChild(el);
    setTimeout(() => el.remove(), 3000);
}

function aplicarTema(oscuro) {
    document.body.classList.toggle('dark', oscuro);
    if (btnTema) btnTema.textContent = oscuro ? 'Modo claro' : 'Modo oscuro';
    localStorage.setItem('temaOscuro', oscuro ? '1' : '0');
}

aplicarTema(localStorage.getItem('temaOscuro') === '1');

btnTema?.addEventListener('click', () => {
    const esOscuro = !document.body.classList.contains('dark');
    aplicarTema(esOscuro);
    mostrarToast(esOscuro ? 'Modo oscuro activado' : 'Modo claro activado', 'ok');
});

function guardarDatosLocal() {
    localStorage.setItem('clientes', JSON.stringify(clientes));
}

function normalizarTelefonoPE(telefono) {
    let numero = String(telefono || '').replace(/\D/g, '');
    if (!numero.startsWith('51') && numero.length === 9) {
        numero = '51' + numero;
    }
    return numero;
}

function obtenerHoyLocalISO() {
    const ahora = new Date();
    const y = ahora.getFullYear();
    const m = String(ahora.getMonth() + 1).padStart(2, '0');
    const d = String(ahora.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function normalizarFechaISO(valor) {
    const txt = String(valor || '').trim();
    if (!txt) return '';
    if (/^\d{4}-\d{2}-\d{2}/.test(txt)) return txt.slice(0, 10);
    const match = txt.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (match) return `${match[3]}-${match[2]}-${match[1]}`;
    return txt;
}

function armarLinkWhatsApp(cliente, mensajePersonalizado = '') {
    const numero = normalizarTelefonoPE(cliente.telefono);
    const citaTxt = cliente.fechaCita
        ? ` el ${cliente.fechaCita}${cliente.horaCita ? ` a las ${cliente.horaCita}` : ''}`
        : '';
    const servicioTxt = cliente.servicio ? ` (${cliente.servicio})` : '';
    const mensaje = mensajePersonalizado.trim()
        || `Hola ${cliente.nombre}, te escribimos de KingBarberShop para confirmar tu cita${servicioTxt}${citaTxt}.`;

    return `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
}

function limpiarEdicion() {
    editandoId = null;
    submitBtn.textContent = 'Registrar Cliente';
    btnCancelar.style.display = 'none';
    form.reset();
    const estadoInput = document.getElementById('estado');
    if (estadoInput) estadoInput.value = 'Pendiente';
}

btnCancelar.addEventListener('click', limpiarEdicion);

function escaparHTML(texto) {
    return String(texto ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function leerFormularioCliente() {
    return {
        nombre: document.getElementById('nombre').value.trim(),
        telefono: document.getElementById('telefono').value.trim(),
        servicio: document.getElementById('servicio')?.value.trim() || '',
        fechaCita: document.getElementById('fecha-cita')?.value || '',
        horaCita: document.getElementById('hora-cita')?.value || '',
        precio: Number(document.getElementById('precio')?.value) || 0,
        estado: document.getElementById('estado')?.value || 'Pendiente',
        notas: document.getElementById('notas')?.value.trim() || ''
    };
}

function actualizarResumen(lista) {
    const hoyISO = obtenerHoyLocalISO();
    const citasHoy = lista.filter(c => normalizarFechaISO(c.fechaCita || c.fecha) === hoyISO).length;
    const pendientes = lista.filter(c => (c.estado || 'Pendiente') === 'Pendiente').length;
    const ingresos = lista
        .filter(c => c.estado !== 'Cancelada')
        .reduce((acc, c) => acc + (Number(c.precio) || 0), 0);

    const elHoy = document.getElementById('stat-hoy');
    const elIngresos = document.getElementById('stat-ingresos');
    const elPendientes = document.getElementById('stat-pendientes');

    if (elHoy) elHoy.textContent = String(citasHoy);
    if (elIngresos) elIngresos.textContent = `S/ ${ingresos.toFixed(2)}`;
    if (elPendientes) elPendientes.textContent = String(pendientes);
}

function claseEstado(estado) {
    const mapa = {
        Pendiente: 'badge-pendiente',
        Confirmada: 'badge-confirmada',
        Atendida: 'badge-confirmada',
        Cancelada: 'badge-cancelada'
    };
    return mapa[estado] || 'badge-pendiente';
}

async function pedirTokenSiRequiere() {
    const ingresado = window.prompt('Clave de administrador (déjalo vacío si el backend no tiene ADMIN_TOKEN):');
    if (ingresado && ingresado.trim()) {
        sessionStorage.setItem('adminToken', ingresado.trim());
        return true;
    }
    return false;
}

async function cargarClientes() {
    try {
        let res = await fetch(API_CLIENTES_URL, { headers: headersAdmin(false) });
        if (res.status === 401) {
            const reintento = await pedirTokenSiRequiere();
            if (reintento) {
                res = await fetch(API_CLIENTES_URL, { headers: headersAdmin(false) });
            }
        }
        if (!res.ok) throw new Error('Error al cargar clientes desde SQLite');
        clientes = await res.json();
        backendDisponible = true;
        guardarDatosLocal();
    } catch (err) {
        console.warn('Usando respaldo localStorage:', err.message);
        backendDisponible = false;
        clientes = JSON.parse(localStorage.getItem('clientes')) || [];
    }
    renderizarClientes(buscador?.value || '');
}

async function crearClienteAPI(payload) {
    const res = await fetch(API_CLIENTES_URL, {
        method: 'POST',
        headers: headersAdmin(true),
        body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'No se pudo guardar el cliente en SQLite');
    }
    return res.json();
}

async function actualizarClienteAPI(id, payload) {
    const res = await fetch(`${API_CLIENTES_URL}/${id}`, {
        method: 'PUT',
        headers: headersAdmin(true),
        body: JSON.stringify(payload)
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'No se pudo actualizar el cliente en SQLite');
    }
    return res.json();
}

async function eliminarClienteAPI(id) {
    const res = await fetch(`${API_CLIENTES_URL}/${id}`, {
        method: 'DELETE',
        headers: headersAdmin(false)
    });
    if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || 'No se pudo eliminar el cliente en SQLite');
    }
}

function renderizarClientes(filtro = '') {
    listaClientes.innerHTML = '';
    actualizarResumen(clientes);

    const texto = String(filtro || '').trim().toLowerCase();
    const estadoSel = filtroEstado?.value || 'ALL';

    const filtrados = clientes.filter(c => {
        const estadoActual = c.estado || 'Pendiente';
        const matchEstado = estadoSel === 'ALL' || estadoActual === estadoSel;
        const matchTexto = !texto ||
            String(c.nombre || '').toLowerCase().includes(texto) ||
            String(c.telefono || '').includes(texto) ||
            String(c.servicio || '').toLowerCase().includes(texto) ||
            estadoActual.toLowerCase().includes(texto);
        return matchEstado && matchTexto;
    });

    filtrados.forEach((cliente) => {
        const fila = document.createElement('tr');
        const waLink = armarLinkWhatsApp(cliente);
        const estaGenerando = redactandoId === cliente.id;
        const citaTxt = [cliente.fechaCita, cliente.horaCita].filter(Boolean).join(' ') || '-';
        const precioNum = Number(cliente.precio) || 0;
        const estadoActual = cliente.estado || 'Pendiente';
        const ultimoTxt = cliente.ultimoMensaje
            ? `<small style="display:block;color:#6b7280;margin-top:4px;">Último WA: ${escaparHTML(String(cliente.ultimoMensaje).slice(0, 70))}</small>`
            : '';

        fila.innerHTML = `
            <td><strong>${escaparHTML(cliente.nombre)}</strong><br><small>${escaparHTML(cliente.telefono)}</small></td>
            <td>${escaparHTML(citaTxt)}</td>
            <td>${escaparHTML(cliente.servicio || '-')} · S/ ${precioNum.toFixed(2)}</td>
            <td>
                <span class="badge-estado ${claseEstado(estadoActual)}">${escaparHTML(estadoActual)}</span><br>
                <select onchange="cambiarEstadoCliente(${cliente.id}, this.value)">
                    ${['Pendiente', 'Confirmada', 'Atendida', 'Cancelada'].map(est =>
                        `<option value="${est}" ${estadoActual === est ? 'selected' : ''}>${est}</option>`
                    ).join('')}
                </select>
            </td>
            <td>${escaparHTML(cliente.notas || '-')}${ultimoTxt}</td>
            <td>
                <div class="acciones">
                    <a class="btn-whatsapp" href="${waLink}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
                    <button
                        type="button"
                        class="btn-ia"
                        ${estaGenerando ? 'disabled' : ''}
                        onclick="redactarConIA(${cliente.id})"
                    >${estaGenerando ? 'Redactando...' : 'Redactar con IA'}</button>
                    <button type="button" class="btn-editar" onclick="editarCliente(${cliente.id})">Editar</button>
                    <button type="button" class="btn-eliminar" onclick="eliminarCliente(${cliente.id})">Eliminar</button>
                </div>
            </td>
        `;
        listaClientes.appendChild(fila);
    });
}

async function cambiarEstadoCliente(id, nuevoEstado) {
    try {
        if (backendDisponible) {
            const actualizado = await actualizarClienteAPI(id, { estado: nuevoEstado });
            clientes = clientes.map(c => c.id === id ? actualizado : c);
        } else {
            clientes = clientes.map(c => c.id === id ? { ...c, estado: nuevoEstado } : c);
        }
        guardarDatosLocal();
        renderizarClientes(buscador?.value || '');
        mostrarToast(`Estado actualizado a ${nuevoEstado}`, 'ok');
    } catch (err) {
        mostrarToast(err.message, 'error');
        await cargarClientes();
    }
}

function cerrarModalIA() {
    if (!modalIA) return;
    modalIA.style.display = 'none';
    clienteModalActual = null;
    if (iaEstado) iaEstado.textContent = '';
}

async function solicitarBorradorIA() {
    if (!clienteModalActual) return;

    const contexto = (iaContexto?.value || '').trim()
        || `Confirmar cita para ${clienteModalActual.nombre}. Servicio: ${clienteModalActual.servicio || 'general'}. Notas: ${clienteModalActual.notas || 'ninguna'}.`;

    if (btnGenerarIA) btnGenerarIA.disabled = true;
    if (iaEstado) iaEstado.textContent = 'Consultando Gemini...';

    try {
        const res = await fetch(API_IA_URL, {
            method: 'POST',
            headers: headersAdmin(true),
            body: JSON.stringify({
                mensaje: contexto,
                cliente: {
                    nombre: clienteModalActual.nombre,
                    telefono: clienteModalActual.telefono,
                    servicio: clienteModalActual.servicio || '',
                    fechaCita: clienteModalActual.fechaCita || '',
                    horaCita: clienteModalActual.horaCita || '',
                    estado: clienteModalActual.estado || 'Pendiente',
                    notas: clienteModalActual.notas || ''
                }
            })
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || data.detalle || 'Error al generar mensaje.');
        }

        if (iaMensaje) iaMensaje.value = data.respuesta || '';
        if (iaEstado) iaEstado.textContent = 'Listo para editar o enviar.';
    } catch (err) {
        console.error(err);
        if (iaEstado) iaEstado.textContent = err.message || 'Error de conexión con el backend.';
    } finally {
        if (btnGenerarIA) btnGenerarIA.disabled = false;
    }
}

async function redactarConIA(id) {
    const cliente = clientes.find(c => c.id === id);
    if (!cliente || redactandoId !== null || !modalIA) return;

    clienteModalActual = cliente;
    redactandoId = id;
    renderizarClientes(buscador?.value || '');

    const detalleCita = [cliente.servicio, cliente.fechaCita, cliente.horaCita].filter(Boolean).join(' · ');
    if (modalIACliente) {
        modalIACliente.textContent = `${cliente.nombre} · ${cliente.telefono}${detalleCita ? ` · ${detalleCita}` : ''}`;
    }
    if (iaContexto) {
        iaContexto.value = `Confirmar cita de ${cliente.servicio || 'peluquería'}${cliente.fechaCita ? ` para ${cliente.fechaCita}` : ''}${cliente.horaCita ? ` a las ${cliente.horaCita}` : ''}.`;
    }
    if (iaMensaje) iaMensaje.value = cliente.ultimoMensaje || '';
    modalIA.style.display = 'flex';

    try {
        await solicitarBorradorIA();
    } finally {
        redactandoId = null;
        renderizarClientes(buscador?.value || '');
    }
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const payload = leerFormularioCliente();
    if (!payload.nombre || !payload.telefono) return;

    submitBtn.disabled = true;

    try {
        if (editandoId !== null) {
            if (backendDisponible) {
                const actualizado = await actualizarClienteAPI(editandoId, payload);
                clientes = clientes.map(c => c.id === editandoId ? actualizado : c);
            } else {
                clientes = clientes.map(c => c.id === editandoId ? { ...c, ...payload } : c);
            }
            guardarDatosLocal();
            renderizarClientes(buscador?.value || '');
            limpiarEdicion();
            mostrarToast('Cambios guardados', 'ok');
            return;
        }

        if (backendDisponible) {
            const creado = await crearClienteAPI(payload);
            clientes.unshift(creado);
        } else {
            clientes.push({ id: Date.now(), ...payload, ultimoMensaje: '' });
        }
        guardarDatosLocal();
        renderizarClientes(buscador?.value || '');
        limpiarEdicion();
        mostrarToast('Cliente registrado', 'ok');
    } catch (err) {
        mostrarToast(err.message, 'error');
    } finally {
        submitBtn.disabled = false;
    }
});

function editarCliente(id) {
    const cliente = clientes.find(c => c.id === id);
    if (!cliente) return;

    document.getElementById('nombre').value = cliente.nombre;
    document.getElementById('telefono').value = cliente.telefono;
    if (document.getElementById('servicio')) document.getElementById('servicio').value = cliente.servicio || '';
    if (document.getElementById('fecha-cita')) document.getElementById('fecha-cita').value = cliente.fechaCita || '';
    if (document.getElementById('hora-cita')) document.getElementById('hora-cita').value = cliente.horaCita || '';
    if (document.getElementById('precio')) document.getElementById('precio').value = cliente.precio || '';
    if (document.getElementById('estado')) document.getElementById('estado').value = cliente.estado || 'Pendiente';
    if (document.getElementById('notas')) document.getElementById('notas').value = cliente.notas || '';

    editandoId = id;
    submitBtn.textContent = 'Guardar Cambios';
    btnCancelar.style.display = 'inline-block';
}

async function eliminarCliente(id) {
    try {
        if (backendDisponible) {
            await eliminarClienteAPI(id);
        }
        if (editandoId === id) limpiarEdicion();
        clientes = clientes.filter(c => c.id !== id);
        guardarDatosLocal();
        renderizarClientes(buscador?.value || '');
        mostrarToast('Cliente eliminado', 'ok');
    } catch (err) {
        mostrarToast(err.message, 'error');
    }
}

btnGenerarIA?.addEventListener('click', solicitarBorradorIA);
btnCerrarIA?.addEventListener('click', cerrarModalIA);

let copiaTimer = null;

btnCopiarIA?.addEventListener('click', async () => {
    const texto = (iaMensaje?.value || '').trim();
    if (!texto) return;

    try {
        await navigator.clipboard.writeText(texto);
        if (iaEstado) iaEstado.textContent = 'Copiado al portapapeles.';
        mostrarToast('Mensaje copiado', 'ok');
        btnCopiarIA.textContent = '¡Copiado!';
        clearTimeout(copiaTimer);
        copiaTimer = setTimeout(() => {
            btnCopiarIA.textContent = 'Copiar';
        }, 1500);
    } catch {
        if (iaEstado) iaEstado.textContent = 'No se pudo copiar automáticamente.';
        mostrarToast('No se pudo copiar automáticamente', 'error');
    }
});

btnEnviarWAIA?.addEventListener('click', async () => {
    if (!clienteModalActual) return;
    const texto = (iaMensaje?.value || '').trim();
    if (!texto) {
        if (iaEstado) iaEstado.textContent = 'Primero genera o escribe un mensaje.';
        return;
    }

    if (backendDisponible) {
        try {
            const actualizado = await actualizarClienteAPI(clienteModalActual.id, {
                ultimoMensaje: texto
            });
            clientes = clientes.map(c => c.id === actualizado.id ? actualizado : c);
            guardarDatosLocal();
            renderizarClientes(buscador?.value || '');
        } catch (err) {
            console.warn('No se pudo guardar ultimoMensaje en SQLite:', err.message);
        }
    }

    const waUrl = armarLinkWhatsApp(clienteModalActual, texto);
    const ventana = window.open(waUrl, '_blank', 'noopener,noreferrer');
    if (!ventana) window.location.href = waUrl;
});

modalIA?.addEventListener('click', (e) => {
    if (e.target === modalIA) cerrarModalIA();
});

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalIA?.style.display === 'flex') {
        cerrarModalIA();
    }
});

buscador?.addEventListener('input', (e) => {
    renderizarClientes(e.target.value);
});

filtroEstado?.addEventListener('change', () => {
    renderizarClientes(buscador?.value || '');
});

const inputServicio = document.getElementById('servicio');
const inputPrecio = document.getElementById('precio');

inputServicio?.addEventListener('change', () => {
    const valor = inputServicio.value.trim().toLowerCase();
    const opcion = Array.from(document.querySelectorAll('#lista-servicios option'))
        .find(opt => opt.value.trim().toLowerCase() === valor);
    if (opcion && inputPrecio) {
        inputPrecio.value = opcion.dataset.precio;
    }
});

btnExportarCSV?.addEventListener('click', () => {
    if (!Array.isArray(clientes) || clientes.length === 0) {
        mostrarToast('No hay clientes para exportar', 'error');
        return;
    }

    const cabecera = [
        'ID',
        'Nombre',
        'Telefono',
        'Servicio',
        'FechaCita',
        'HoraCita',
        'Precio',
        'Estado',
        'Notas',
        'UltimoMensaje'
    ];

    const filas = clientes.map((c) => [
        c.id ?? '',
        c.nombre ?? '',
        c.telefono ?? '',
        c.servicio ?? '',
        c.fechaCita ?? '',
        c.horaCita ?? '',
        Number(c.precio) || 0,
        c.estado ?? 'Pendiente',
        c.notas ?? '',
        c.ultimoMensaje ?? ''
    ].map((val) => `"${String(val).replace(/"/g, '""')}"`).join(','));

    const csv = '\uFEFF' + [cabecera.join(','), ...filas].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `clientes-peluqueria-${obtenerHoyLocalISO()}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    URL.revokeObjectURL(url);

    mostrarToast('CSV exportado correctamente', 'ok');
});

cargarClientes();