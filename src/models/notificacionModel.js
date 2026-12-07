const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');

// Centro de notificaciones (Usuarios RF17). `clave` identifica una alerta que debe existir una sola vez
// mientras siga abierta (por ejemplo, "mensaje fallido X"): volver a emitirla la actualiza en vez de
// duplicarla, y se resuelve sola cuando el origen se resuelve.
const SEVERIDADES = ['baja', 'media', 'alta', 'critica'];

const destinatarios = (roles) => `,${roles.join(',')},`;

const enContexto = async () => (await Sucursal.actual())?.id ?? null;

// Emite una alerta. `roles`: códigos de rol destinatarios (el Administrador siempre puede verlas). Es de la sucursal en contexto, salvo las de la
// plataforma (módulo `usuarios`), que son del cliente entero (sucursal vacía) a menos que se indique `deSucursal`.
const crear = async ({ modulo, tipo, severidad, mensaje, roles, clave = null, deSucursal = modulo !== 'usuarios' }) => {
  if (!SEVERIDADES.includes(severidad)) throw new Error(`Severidad inválida: ${severidad}`);
  const sucursal = deSucursal ? await enContexto() : null;
  if (clave) {
    // Una general abierta con la misma clave también cuenta: las anteriores a las sucursales quedaron sin ella.
    const [[abierta]] = await pool.query("SELECT id FROM notificaciones WHERE clave = ? AND (sucursal_id IS NULL OR sucursal_id <=> ?) AND estado <> 'resuelta' LIMIT 1", [clave, sucursal]);
    if (abierta) {
      await pool.query('UPDATE notificaciones SET ts_ms = ?, mensaje = ?, severidad = ? WHERE id = ?', [Date.now(), mensaje.slice(0, 500), severidad, abierta.id]);
      return abierta.id;
    }
  }
  const [r] = await pool.query(
    'INSERT INTO notificaciones (ts_ms, modulo, tipo, severidad, mensaje, roles_destinatarios, clave, sucursal_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [Date.now(), modulo, tipo, severidad, mensaje.slice(0, 500), destinatarios(roles), clave, sucursal]
  );
  require('../servicios/correoService').alEmitir({ id: r.insertId, modulo, severidad, mensaje, roles, sucursal }).catch(() => {}); // USU-CORREO (RF24): si está activo, también por correo
  return r.insertId;
};

// Resuelve la alerta abierta de esa clave (por ejemplo, el mensaje fallido se confirmó o se descartó).
const resolverPorClave = async (clave, resolucion) => {
  const [r] = await pool.query(
    "UPDATE notificaciones SET estado = 'resuelta', resuelta_ms = ?, resolucion = ? WHERE clave = ? AND (sucursal_id IS NULL OR sucursal_id <=> ?) AND estado <> 'resuelta'",
    [Date.now(), resolucion.slice(0, 200), clave, await enContexto()]
  );
  return r.affectedRows;
};

// Para claves únicas en todo el cliente: la alerta se emitió en una sucursal y lo que la cierra puede pasar en otra.
const clavesAbiertas = async (prefijo) => (await pool.query("SELECT DISTINCT clave FROM notificaciones WHERE clave LIKE ? AND estado <> 'resuelta'", [`${prefijo}%`]))[0].map((r) => r.clave);
const resolverEnTodas = (clave, resolucion) => pool.query("UPDATE notificaciones SET estado = 'resuelta', resuelta_ms = ?, resolucion = ? WHERE clave = ? AND estado <> 'resuelta'", [Date.now(), resolucion.slice(0, 200), clave]);

// Las que le corresponden a una persona según sus roles (el Administrador ve las suyas y las de todos).
const listarPara = async ({ roles, esAdmin }, { estado, limite = 50 } = {}) => {
  const filtros = ['(sucursal_id IS NULL OR sucursal_id <=> ?)'];
  const params = [await enContexto()];
  if (!esAdmin) {
    filtros.push(`(${roles.map(() => 'roles_destinatarios LIKE ?').join(' OR ') || '0'})`);
    params.push(...roles.map((r) => `%,${r},%`));
  }
  if (estado) { filtros.push('estado = ?'); params.push(estado); }
  const [rows] = await pool.query(
    `SELECT * FROM notificaciones ${filtros.length ? 'WHERE ' + filtros.join(' AND ') : ''}
     ORDER BY FIELD(estado, 'nueva', 'leida', 'resuelta'), FIELD(severidad, 'critica', 'alta', 'media', 'baja'), ts_ms DESC LIMIT ?`,
    [...params, Math.min(Number(limite) || 50, 200)]
  );
  return rows.map((r) => ({ ...r, roles_destinatarios: r.roles_destinatarios.split(',').filter(Boolean) }));
};

const contarNuevas = async (destino) => (await listarPara(destino, { estado: 'nueva', limite: 200 })).length;

const marcar = async (id, estado) => {
  const [r] = await pool.query(
    'UPDATE notificaciones SET estado = ?, resuelta_ms = IF(? = \'resuelta\', ?, resuelta_ms) WHERE id = ? AND estado <> \'resuelta\'',
    [estado, estado, Date.now(), id]
  );
  return r.affectedRows;
};

module.exports = { SEVERIDADES, crear, resolverPorClave, clavesAbiertas, resolverEnTodas, listarPara, contarNuevas, marcar };
