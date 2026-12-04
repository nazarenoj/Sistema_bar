const pool = require('../config/db');
const registro = require('../instancias/registro');
const Sucursal = require('../sucursales/contexto');

// Los parámetros se leen en cada request autenticado (vencimiento por inactividad), así que se
// guardan en memoria unos segundos.
// shortcut: un cambio en la tabla `parametros` tarda hasta TTL_MS en notarse; subir a un
// invalidador explícito si algún día se edita desde pantalla.
const TTL_MS = 10000;
const cache = new Map(); // `codigo:sucursal` -> { valores, hasta }

// Los comunes, pisados por los que la sucursal en contexto haya cambiado (parametros_sucursal).
const todos = async () => {
  const sucursal = (await Sucursal.actual())?.id ?? 0;
  const llave = `${registro.actual().codigo}:${sucursal}`;
  const c = cache.get(llave);
  if (c && Date.now() < c.hasta) return c.valores;
  const [comunes] = await pool.query('SELECT clave, valor FROM parametros');
  const [propios] = await pool.query('SELECT clave, valor FROM parametros_sucursal WHERE sucursal_id = ?', [sucursal]);
  const valores = Object.fromEntries([...comunes, ...propios].map((r) => [r.clave, Number(r.valor)]));
  cache.set(llave, { valores, hasta: Date.now() + TTL_MS });
  return valores;
};

const invalidar = () => {
  const prefijo = `${registro.actual().codigo}:`;
  for (const k of cache.keys()) if (k.startsWith(prefijo)) cache.delete(k);
};

module.exports = { todos, invalidar };
