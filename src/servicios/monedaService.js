const pool = require('../config/db');
const Funciones = require('../funciones/servicio');
const Notificacion = require('../models/notificacionModel');

// Monedas y cotizaciones (Usuarios RF14, RN17, EX12): servicio de plataforma que usan Ventas (cobro en divisa) y los módulos de arriba.
// La moneda local es una; las extranjeras se agregan. Las cotizaciones (comprador y vendedor, con fecha y hora) son de solo agregar y la
// vigente a una fecha es la última cargada hasta ella. Si es más vieja que la antigüedad permitida, el servicio lo dice y cada módulo decide
// si advierte o bloquea. Se cargan a mano o, moneda por moneda, de forma automática desde el Banco Central (USU-COTIZ-AUTO).
class MonedaInvalida extends Error {}
const invalida = (m, status = 400) => Object.assign(new MonedaInvalida(m), { status });
const LOCAL = 'ARS';

const listar = async () => (await pool.query('SELECT m.*, COALESCE(f.activa, 0) AS cotizacion_automatica FROM monedas m LEFT JOIN cotizacion_fuentes f ON f.moneda = m.codigo ORDER BY m.es_local DESC, m.codigo'))[0]
  .map((m) => ({ ...m, es_local: !!m.es_local, activa: !!m.activa, cotizacion_automatica: !!m.cotizacion_automatica }));
const obtener = async (codigo) => (await listar()).find((m) => m.codigo === String(codigo).toUpperCase()) ?? null;

const crear = async ({ codigo, nombre, simbolo }) => {
  if (!/^[A-Z]{3}$/.test(codigo ?? '')) throw invalida('El código es el de 3 letras mayúsculas (ISO 4217), por ejemplo USD.');
  if (typeof nombre !== 'string' || !nombre.trim() || nombre.length > 60) throw invalida('El nombre es obligatorio (hasta 60 caracteres).');
  if (typeof simbolo !== 'string' || !simbolo.trim() || simbolo.length > 5) throw invalida('El símbolo es obligatorio (hasta 5 caracteres).');
  try { await pool.query('INSERT INTO monedas (codigo, nombre, simbolo) VALUES (?, ?, ?)', [codigo, nombre.trim(), simbolo.trim()]); } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw invalida('Esa moneda ya existe.', 409);
    throw err;
  }
  return obtener(codigo);
};
const activar = async (codigo, activa) => {
  const m = await obtener(codigo);
  if (!m) throw invalida('Moneda no encontrada.', 404);
  if (m.es_local && !activa) throw invalida('La moneda local no se desactiva.', 409);
  await pool.query('UPDATE monedas SET activa = ? WHERE codigo = ?', [activa ? 1 : 0, m.codigo]);
  return obtener(codigo);
};

const antiguedadMaxima = async () => Number((await pool.query("SELECT valor FROM parametros WHERE clave = 'cotizacion_antiguedad_horas'"))[0][0]?.valor ?? 24);
const aFecha = (f) => { const s = String(f).trim().replace('T', ' '); if (!/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2}(:\d{2})?)?$/.test(s)) throw invalida('La fecha va como AAAA-MM-DD HH:MM.'); return s.length === 10 ? `${s} 23:59:59` : s.length === 16 ? `${s}:00` : s; };

// Carga manual (la ruta exige el permiso). La fecha y hora por defecto son las del servidor; no puede ser futura.
const cargar = async ({ moneda, comprador, vendedor, fecha_hora }, { userId } = {}) => {
  const m = await obtener(moneda);
  if (!m || !m.activa) throw invalida('La moneda no existe o está desactivada.', 404);
  if (m.es_local) throw invalida('La moneda local no se cotiza.', 409);
  for (const [k, v] of [['comprador', comprador], ['vendedor', vendedor]]) if (!(Number(v) > 0) || !Number.isFinite(Number(v))) throw invalida(`La cotización ${k} debe ser un número mayor que cero.`);
  if (Number(vendedor) < Number(comprador)) throw invalida('El vendedor no puede ser menor que el comprador.');
  const fecha = fecha_hora ? aFecha(fecha_hora) : null;
  const [r] = await pool.query(`INSERT INTO cotizaciones (moneda, comprador, vendedor, fecha_hora, user_id) VALUES (?, ?, ?, ${fecha ? '?' : 'NOW()'}, ?)`,
    fecha ? [m.codigo, comprador, vendedor, fecha, userId ?? null] : [m.codigo, comprador, vendedor, userId ?? null]);
  return porId(r.insertId);
};

const dar = (c, max) => c && ({ id: c.id, moneda: c.moneda, comprador: Number(c.comprador), vendedor: Number(c.vendedor), fecha_hora: c.fecha_hora, origen: c.origen,
  antiguedad_horas: Math.round(Number(c.horas) * 10) / 10, vencida: Number(c.horas) > max });
const porId = async (id) => dar((await pool.query('SELECT *, TIMESTAMPDIFF(MINUTE, fecha_hora, NOW()) / 60 AS horas FROM cotizaciones WHERE id = ?', [id]))[0][0], await antiguedadMaxima());

// La cotización vigente a una fecha (por defecto, ahora): la última cargada hasta ella. null si no hay ninguna.
const vigente = async (moneda, fecha = null) => {
  const m = await obtener(moneda);
  if (!m) throw invalida('Moneda no encontrada.', 404);
  if (m.es_local) return { id: null, moneda: m.codigo, comprador: 1, vendedor: 1, fecha_hora: null, origen: null, antiguedad_horas: 0, vencida: false };
  const hasta = fecha ? aFecha(fecha) : null;
  const [[c]] = await pool.query(`SELECT *, TIMESTAMPDIFF(MINUTE, fecha_hora, ${hasta ? '?' : 'NOW()'}) / 60 AS horas FROM cotizaciones WHERE moneda = ? AND fecha_hora <= ${hasta ? '?' : 'NOW()'} ORDER BY fecha_hora DESC, id DESC LIMIT 1`,
    hasta ? [hasta, m.codigo, hasta] : [m.codigo]);
  return dar(c, await antiguedadMaxima()) ?? null;
};

const historial = async (moneda, limite = 100) => {
  const max = await antiguedadMaxima();
  const m = moneda ? String(moneda).toUpperCase() : null;
  return (await pool.query('SELECT *, TIMESTAMPDIFF(MINUTE, fecha_hora, NOW()) / 60 AS horas FROM cotizaciones WHERE (? IS NULL OR moneda = ?) ORDER BY fecha_hora DESC, id DESC LIMIT ?', [m, m, Math.min(Number(limite) || 100, 500)]))[0].map((c) => dar(c, max));
};

// ---- Actualización automática (RF22, EX12) ----
// La única fuente es el Banco Central, que publica un solo valor: comprador y vendedor quedan iguales. `traer` se puede reemplazar en las pruebas.
const BCRA = 'https://api.bcra.gob.ar/estadisticascambiarias/v1.0/Cotizaciones';
const RUTA = 'results.0.detalle.0.tipoCotizacion';
const CODIGO_BCRA = { MXN: 'MXP' }; // donde el Banco Central no usa el código ISO
let traer = async (url) => { const r = await fetch(url, { signal: AbortSignal.timeout(10000) }); if (!r.ok) throw Object.assign(new Error(`el Banco Central respondió ${r.status}`), { status: r.status }); return r.json(); };
const usarFuente = (fn) => { traer = fn; };

const delBanco = async (moneda) => {
  const codigo = CODIGO_BCRA[moneda] ?? moneda;
  const noPublica = () => invalida(`El Banco Central no publica la cotización de ${moneda}.`, 409);
  let json;
  try { json = await traer(`${BCRA}/${codigo}`); } catch (err) {
    if (err.status === 400 || err.status === 404) throw noPublica();
    throw invalida(`No se pudo consultar al Banco Central (${err.message}).`, 502);
  }
  const d = json?.results?.[0]?.detalle?.find((x) => x.codigoMoneda === codigo);
  // Algunas se publican cada 1.000 unidades (dong). Las que figuran en cero no se cotizan.
  const valor = Math.round((Number(d?.tipoCotizacion) / (/C\/\s*1\.000/.test(d?.descripcion ?? '') ? 1000 : 1)) * 10000) / 10000;
  if (!(valor > 0)) throw noPublica();
  return valor;
};
const guardarAutomatica = (moneda, valor) => pool.query("INSERT INTO cotizaciones (moneda, comprador, vendedor, fecha_hora, origen) VALUES (?, ?, ?, NOW(), 'automatica')", [moneda, valor, valor]);

// Las monedas que el Banco Central cotiza hoy, con su código y nombre, para sugerirlas al dar de alta. Sin conexión no hay sugerencias.
const delBancoTodas = async () => {
  let json;
  try { json = await traer(BCRA); } catch { return []; }
  // En la lista completa `results` es un solo objeto; consultando una moneda, una lista.
  return ([].concat(json?.results ?? [])[0]?.detalle ?? []).filter((d) => d.codigoMoneda !== LOCAL && Number(d.tipoCotizacion) > 0)
    .map((d) => ({ codigo: d.codigoMoneda, nombre: String(d.descripcion).trim() })).sort((a, b) => a.codigo.localeCompare(b.codigo));
};

// Activa o quita la cotización automática de una moneda. Solo se activa si el Banco Central la publica ahora, y deja cargado ese valor.
const automatizar = async (codigo, activa) => {
  const m = await obtener(codigo);
  if (!m) throw invalida('Moneda no encontrada.', 404);
  if (m.es_local) throw invalida('La moneda local no se cotiza.', 409);
  if (!activa) {
    await pool.query('UPDATE cotizacion_fuentes SET activa = 0 WHERE moneda = ?', [m.codigo]);
    return obtener(m.codigo);
  }
  if (!(await Funciones.estaActiva('USU-COTIZ-AUTO'))) throw invalida('Primero activá la función «Actualización automática de cotizaciones».', 409);
  if (!m.activa) throw invalida('La moneda está desactivada.', 409);
  const valor = await delBanco(m.codigo);
  await pool.query('INSERT INTO cotizacion_fuentes (moneda, url, ruta_comprador, ruta_vendedor, activa) VALUES (?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE url = VALUES(url), ruta_comprador = VALUES(ruta_comprador), ruta_vendedor = VALUES(ruta_vendedor), activa = 1, ultimo_error = NULL',
    [m.codigo, `${BCRA}/${CODIGO_BCRA[m.codigo] ?? m.codigo}`, RUTA, RUTA]);
  await guardarAutomatica(m.codigo, valor);
  await Notificacion.resolverPorClave(`cotizacion-auto-${m.codigo}`, 'Cotización tomada del Banco Central');
  return obtener(m.codigo);
};
const fuentes = async () => (await pool.query('SELECT * FROM cotizacion_fuentes ORDER BY moneda'))[0];

// Consulta cada fuente activa. Si falla, mantiene la última cotización y alerta cuando supera la antigüedad permitida (EX12).
const actualizarAutomaticas = async ({ ahora = new Date(), forzar = false } = {}) => {
  if (!(await Funciones.estaActiva('USU-COTIZ-AUTO'))) return [];
  const dia = ahora.getDay();
  if (!forzar && (dia === 0 || dia === 6)) return []; // día hábil
  const cada = Number((await pool.query("SELECT valor FROM parametros WHERE clave = 'cotizacion_auto_horas'"))[0][0]?.valor ?? 24);
  const resultados = [];
  for (const f of (await pool.query('SELECT f.moneda FROM cotizacion_fuentes f JOIN monedas m ON m.codigo = f.moneda WHERE f.activa = 1 AND m.activa = 1'))[0]) {
    const ult = (await pool.query("SELECT MAX(fecha_hora) AS f FROM cotizaciones WHERE moneda = ? AND origen = 'automatica'", [f.moneda]))[0][0].f;
    if (!forzar && ult && (ahora - new Date(ult)) / 3600000 < cada) continue;
    const clave = `cotizacion-auto-${f.moneda}`;
    try {
      const valor = await delBanco(f.moneda);
      await guardarAutomatica(f.moneda, valor);
      await pool.query('UPDATE cotizacion_fuentes SET ultimo_intento = NOW(), ultimo_error = NULL WHERE moneda = ?', [f.moneda]);
      await Notificacion.resolverPorClave(clave, 'El Banco Central volvió a responder');
      resultados.push({ moneda: f.moneda, ok: true, comprador: valor, vendedor: valor });
    } catch (err) {
      await pool.query('UPDATE cotizacion_fuentes SET ultimo_intento = NOW(), ultimo_error = ? WHERE moneda = ?', [String(err.message).slice(0, 255), f.moneda]);
      const v = await vigente(f.moneda);
      if (!v || v.vencida)
        await Notificacion.crear({ modulo: 'usuarios', tipo: 'cotizacion_vencida', severidad: 'alta', roles: ['administrador', 'gerente'], clave, mensaje: `No se pudo actualizar la cotización de ${f.moneda} (${err.message}) y la última superó la antigüedad permitida: cargala a mano.` });
      resultados.push({ moneda: f.moneda, ok: false, error: err.message, ultima_vigente: v });
    }
  }
  return resultados;
};

module.exports = { usarFuente, delBancoTodas, automatizar, fuentes, actualizarAutomaticas, MonedaInvalida, LOCAL, listar, obtener, crear, activar, cargar, vigente, historial, porId };
