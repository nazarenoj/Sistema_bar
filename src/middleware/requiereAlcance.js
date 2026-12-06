// Alcances de datos (Usuarios RF03): qué filas ve un usuario además de qué acciones puede hacer. El Administrador ve todo.
// Tipos distintos se suman como restricciones (Y); varios valores del mismo tipo, como alternativas (O). Un valor que no es un número no deja ver nada.
const pool = require('../config/db');
const Permiso = require('../models/permisoModel');
const puertos = require('../modulos/puertos');
const { permisosDe } = require('./requierePermiso');

const LIBRE = { propias: false, turno: false, cajas: null, depositos: null, sectores: null };

const alcancesDe = async (userId, esAdmin) => {
  if (esAdmin) return LIBRE;
  const filas = await Permiso.alcancesDe(userId);
  const valores = (tipo) => (filas.some((a) => a.tipo === tipo) ? filas.filter((a) => a.tipo === tipo).map((a) => Number(a.valor)).filter((n) => Number.isInteger(n) && n > 0) : null);
  return { propias: filas.some((a) => a.tipo === 'propias'), turno: filas.some((a) => a.tipo === 'turno'), cajas: valores('caja'), depositos: valores('deposito'), sectores: valores('sector') };
};

const delRequest = async (req) => {
  req.alcances ??= await alcancesDe(req.usuario.sub, (await permisosDe(req)).esAdmin);
  return req.alcances;
};

const VER_TODAS = 'ventas.historial.ver_todas';

// Alcance sobre las ventas (Ventas RN23): sin «ver las ventas de todos» son las propias, salvo que el usuario tenga asignado turno o caja.
const alcancesDeVentas = async (userId, { esAdmin, niveles }) => {
  const a = await alcancesDe(userId, esAdmin);
  return niveles[VER_TODAS] === 'permitido' || a.turno || a.cajas ? a : { ...a, propias: true };
};

// Condición sobre la tabla `ventas`: null si ve todas; si no, (alias) => ({ sql, params }). Turno y caja los resuelve Financiero por el puerto de cobros.
const condicionVentas = async (userId, permisos, { propias = true } = {}) => {
  const a = await alcancesDeVentas(userId, permisos);
  const partes = [];
  if (propias && a.propias) partes.push((v) => ({ sql: `${v}.creado_por = ?`, params: [userId] }));
  if (a.turno || a.cajas) partes.push((await puertos.obtener('cobros')).condicionAlcance({ userId, turno: a.turno, cajas: a.cajas }));
  if (!partes.length) return null;
  return (v) => { const r = partes.map((p) => p(v)); return { sql: r.map((x) => `(${x.sql})`).join(' AND '), params: r.flatMap((x) => x.params) }; };
};
const alcanceVentas = async (req) => condicionVentas(req.usuario.sub, await permisosDe(req));

const ventaVisible = async (req, idGlobal) => {
  const cond = await alcanceVentas(req);
  if (!cond) return true;
  const { sql, params } = cond('v');
  return (await pool.query(`SELECT 1 FROM ventas v WHERE v.id_global = ? AND ${sql}`, [idGlobal, ...params]))[0].length > 0;
};

// Informes que totalizan lo de todos: filtrados darían cifras parciales que parecen completas, así que con alcance de ventas no se entregan.
const sinAlcanceVentas = async (req, res, next) => {
  try {
    const a = await delRequest(req);
    const { niveles } = await permisosDe(req);
    // Quien consulta ventas o comprobantes pero no las ventas de todos tampoco recibe estos totales.
    if (niveles[VER_TODAS] !== 'permitido' && ['ventas.historial.ver', 'facturacion.ver'].some((p) => niveles[p] === 'permitido'))
      return res.status(403).json({ error: 'Este informe incluye ventas de todos: hace falta el permiso «Ver las ventas de todos», que por omisión tiene solo el Administrador.', codigo: 'FUERA_DE_ALCANCE' });
    if (a.propias || a.turno || a.cajas) return res.status(403).json({ error: 'Este informe incluye datos de todos: con tu alcance no está disponible.', codigo: 'FUERA_DE_ALCANCE' });
    next();
  } catch (err) { next(err); }
};

const fueraDeAlcance = (res, que) => res.status(403).json({ error: `${que} está fuera de tu alcance.`, codigo: 'FUERA_DE_ALCANCE' });

// Exige que cada depósito que nombra el cuerpo esté permitido. `campos(req)` devuelve los ids; uno sin indicar se resuelve con `predeterminado()`.
const exigirDepositos = (campos) => async (req, res, next) => {
  try {
    const { depositos } = await delRequest(req);
    if (!depositos) return next();
    const ids = await campos(req);
    return ids.every((id) => depositos.includes(Number(id))) ? next() : fueraDeAlcance(res, 'Ese depósito');
  } catch (err) { next(err); }
};

module.exports = { alcancesDe, alcancesDeVentas, delRequest, condicionVentas, alcanceVentas, ventaVisible, sinAlcanceVentas, fueraDeAlcance, exigirDepositos };
