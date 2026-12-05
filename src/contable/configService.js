const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');
const Modulos = require('../modulos/registro');
const Funciones = require('../funciones/servicio');
const { cuentasDe, PERFILES } = require('./plantillas');
const Reglas = require('./reglaService');
const { invalida, fechaLocal, esFecha, iso, DE_EMPRESA } = require('./comun');

// Inicio de la contabilidad (Contable RF13, RN01, RN18, EX12). Contable se instala como cualquier módulo, pero recién cuenta movimientos desde la fecha de inicio que elige el
// Administrador: la de hoy o una posterior, nunca una anterior. Lo anterior no se reconstruye (queda en «Movimientos anteriores al inicio») y sus saldos entran por el asiento de apertura.
const MESES = (desde, hasta) => {
  const salida = [];
  let [a, m] = [Number(desde.slice(0, 4)), Number(desde.slice(5, 7))];
  const [af, mf] = [Number(hasta.slice(0, 4)), Number(hasta.slice(5, 7))];
  while (a < af || (a === af && m <= mf)) { salida.push([a, m]); m++; if (m > 12) { m = 1; a++; } }
  return salida;
};

// Una configuración por empresa: la de una empresa nueva se crea la primera vez que se pide.
const config = async (db = pool) => {
  const empresa = await Sucursal.empresaId();
  const leer = async (candado = '') => (await db.query(`SELECT * FROM con_config WHERE empresa_id = ? ${candado}`, [empresa]))[0][0];
  const c = await leer();
  if (c) return c;
  await db.query('INSERT IGNORE INTO con_config (empresa_id) VALUES (?)', [empresa]);
  return leer('LOCK IN SHARE MODE'); // si la creó otra solicitud a la vez, hay que ver su fila
};
const vista = (c) => ({ fecha_inicio: iso(c.fecha_inicio), iniciada: !!c.fecha_inicio, perfil_rubro: c.perfil_rubro, momento_costo_no_fiscal: c.momento_costo_no_fiscal, asiento_apertura_id: c.asiento_apertura_id, es_casa_central: !!c.es_casa_central,
  retencion_anios: c.retencion_anios, bloquear_cierre_controles: !!c.bloquear_cierre_controles, responsable_id: c.responsable_id, plazo_pendientes_dias: c.plazo_pendientes_dias });

// Primer ejercicio: desde el inicio hasta fin de año (puede durar menos de 12 meses, RF02).
const crearEjercicio = async (conn, desde, hasta) => {
  const empresa = await Sucursal.empresaId();
  const [e] = await conn.query('INSERT INTO con_ejercicios (empresa_id, desde, hasta) VALUES (?, ?, ?)', [empresa, desde, hasta]);
  for (const [a, m] of MESES(desde, hasta)) await conn.query('INSERT IGNORE INTO con_periodos (empresa_id, ejercicio_id, anio, mes) VALUES (?, ?, ?, ?)', [empresa, e.insertId, a, m]);
  await conn.query('INSERT IGNORE INTO con_numeracion (ejercicio_id, ultimo) VALUES (?, 0)', [e.insertId]);
  return e.insertId;
};

const cargarPlan = async (conn, perfil) => {
  const requisitos = new Map();
  for (const m of ['stock', 'compras', 'financiero', 'clientes', 'ventas_online']) requisitos.set(`m:${m}`, await Modulos.estaInstalado(m));
  const cumple = (req) => (req.modulo ? requisitos.get(`m:${req.modulo}`) : req.funcion ? funcionesActivas.has(req.funcion) : true);
  const funcionesActivas = new Set((await Funciones.estado(conn)).funciones.filter((f) => f.activa).map((f) => f.id));
  const ids = new Map();
  const empresa = await Sucursal.empresaId();
  for (const c of cuentasDe(perfil, cumple)) {
    const [r] = await conn.query('INSERT IGNORE INTO con_cuentas (empresa_id, codigo, nombre, tipo, padre_id, imputable, clave) VALUES (?, ?, ?, ?, ?, ?, ?)', [empresa, c.codigo, c.nombre, c.tipo, c.padre ? ids.get(c.padre) ?? null : null, c.imputable ? 1 : 0, c.clave]);
    if (r.insertId) ids.set(c.codigo, r.insertId);
    else ids.set(c.codigo, (await conn.query('SELECT id FROM con_cuentas WHERE codigo = ? AND empresa_id = ?', [c.codigo, empresa]))[0][0].id);
  }
  return ids.size;
};

const estado = async () => {
  const c = await config();
  const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM con_cuentas WHERE empresa_id = ?', [await Sucursal.empresaId()]);
  // Propone el primer día del período abierto más cercano a hoy: hoy si es el primero del mes y, si no, el primero del mes siguiente (nunca antes de hoy, RF13).
  const hoy = fechaLocal();
  const d = new Date(); const sig = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  const propuesta = hoy.slice(8) === '01' ? hoy : fechaLocal(sig);
  return { ...vista(c), propuesta_inicio: propuesta, cuentas: Number(n), perfiles: PERFILES };
};

// Fija (o corrige, mientras no haya asiento de apertura) la fecha de inicio y arma el primer ejercicio con sus períodos y el plan de cuentas del perfil.
const iniciar = async ({ fecha_inicio: fecha, perfil }, { hoy = fechaLocal() } = {}) => {
  if (!esFecha(fecha)) throw invalida('La fecha de inicio va como AAAA-MM-DD.');
  if (fecha < hoy) throw invalida('La contabilidad no puede empezar antes de hoy: no hay generación retroactiva.', 409, { codigo: 'INICIO_ANTERIOR' });
  if (!PERFILES.includes(perfil)) throw invalida(`El perfil de rubro es uno de: ${PERFILES.join(', ')}.`);
  const c = await config();
  if (c.asiento_apertura_id) throw invalida('Ya hay un asiento de apertura: la fecha de inicio no se modifica. Corregí con un asiento manual de ajuste.', 409, { codigo: 'INICIO_FIJO' }); // EX12
  const empresa = await Sucursal.empresaId();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[{ n }]] = await conn.query(`SELECT COUNT(*) AS n FROM con_asientos a WHERE ${DE_EMPRESA()}`, [empresa]);
    if (Number(n)) throw invalida('Ya hay asientos: la fecha de inicio no se modifica.', 409, { codigo: 'INICIO_FIJO' });
    await conn.query('DELETE n FROM con_numeracion n JOIN con_ejercicios e ON e.id = n.ejercicio_id WHERE e.empresa_id = ?', [empresa]);
    await conn.query('DELETE FROM con_periodos WHERE empresa_id = ?', [empresa]); await conn.query('DELETE FROM con_ejercicios WHERE empresa_id = ?', [empresa]);
    await crearEjercicio(conn, fecha, `${fecha.slice(0, 4)}-12-31`);
    if (!c.perfil_rubro) { await cargarPlan(conn, perfil); await Reglas.sembrar(conn, fecha); await require('./divisas').sincronizar(conn); }
    await conn.query('UPDATE con_config SET fecha_inicio = ?, perfil_rubro = COALESCE(perfil_rubro, ?), iniciada_ms = COALESCE(iniciada_ms, ?) WHERE id = ?', [fecha, perfil, Date.now(), c.id]);
    await conn.commit();
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
  return estado();
};

const actualizar = async (d) => {
  const campos = {};
  if (d.momento_costo_no_fiscal !== undefined) { if (!['movimiento', 'regularizar'].includes(d.momento_costo_no_fiscal)) throw invalida('El momento es movimiento o regularizar.'); campos.momento_costo_no_fiscal = d.momento_costo_no_fiscal; }
  if (d.retencion_anios !== undefined) { if (!Number.isInteger(d.retencion_anios) || d.retencion_anios < 1 || d.retencion_anios > 50) throw invalida('La retención son entre 1 y 50 años.'); campos.retencion_anios = d.retencion_anios; }
  if (d.responsable_id !== undefined) campos.responsable_id = d.responsable_id ? Number(d.responsable_id) : null;
  if (d.plazo_pendientes_dias !== undefined) { if (!Number.isInteger(d.plazo_pendientes_dias) || d.plazo_pendientes_dias < 1 || d.plazo_pendientes_dias > 90) throw invalida('El plazo son entre 1 y 90 días.'); campos.plazo_pendientes_dias = d.plazo_pendientes_dias; }
  if (d.bloquear_cierre_controles !== undefined) campos.bloquear_cierre_controles = d.bloquear_cierre_controles ? 1 : 0;
  const k = Object.keys(campos);
  if (k.length) await pool.query(`UPDATE con_config SET ${k.map((x) => `${x} = ?`).join(', ')} WHERE id = ?`, [...k.map((x) => campos[x]), (await config()).id]);
  return estado();
};

// Suma al plan las cuentas de módulos o funciones que se incorporaron después de iniciar (RN19) y las reglas predeterminadas que les corresponden; no toca lo que ya existe.
const actualizarPlan = async () => {
  const c = await config();
  if (!c.perfil_rubro) throw invalida('Todavía no se inició la contabilidad.', 409, { codigo: 'SIN_INICIO' });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const empresa = await Sucursal.empresaId();
    const [[{ antes }]] = await conn.query('SELECT COUNT(*) AS antes FROM con_cuentas WHERE empresa_id = ?', [empresa]);
    await cargarPlan(conn, c.perfil_rubro);
    await require('./divisas').sincronizar(conn); // las cajas y cuentas en divisa que Financiero tenga
    const [[{ despues }]] = await conn.query('SELECT COUNT(*) AS despues FROM con_cuentas WHERE empresa_id = ?', [empresa]);
    const r = await Reglas.sembrar(conn, iso(c.fecha_inicio) > fechaLocal() ? iso(c.fecha_inicio) : fechaLocal());
    await conn.commit();
    return { cuentas_nuevas: Number(despues) - Number(antes), reglas_nuevas: r.nuevas };
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
};

// Plazo de conservación (RN15): los libros no se borran nunca; se informa cuántos asientos ya cumplieron el plazo legal para que el estudio los archive por fuera.
const retencion = async () => {
  const cfg = await config();
  const limite = new Date(); limite.setFullYear(limite.getFullYear() - Number(cfg.retencion_anios));
  const empresa = await Sucursal.empresaId();
  const [[{ n }]] = await pool.query(`SELECT COUNT(*) AS n FROM con_asientos a WHERE a.fecha < ? AND ${DE_EMPRESA()}`, [fechaLocal(limite), empresa]);
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM con_asientos a WHERE ${DE_EMPRESA()}`, [empresa]);
  return { retencion_anios: cfg.retencion_anios, fecha_limite: fechaLocal(limite), asientos_fuera_de_plazo: Number(n), asientos_total: Number(total), se_purga: false };
};

module.exports = { config, estado, iniciar, actualizar, actualizarPlan, retencion, crearEjercicio, MESES, cargarPlan };
