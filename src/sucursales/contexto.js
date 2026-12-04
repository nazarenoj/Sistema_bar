// Sucursal en la que corre cada solicitud (base única por cliente). Viaja en AsyncLocalStorage, como la instancia. Sin sucursal en
// contexto vale la única activa; con más de una, pedirla falla: nunca "todas" ni una cualquiera por omisión.
// shortcut: terminales, sesiones y mensajes_integracion tienen `sucursal_id` DEFAULT 1 (copias viejas y datos de prueba); quitarlo antes de permitir una segunda sucursal.
const { AsyncLocalStorage } = require('async_hooks');
const pool = require('../config/db');
const registro = require('../instancias/registro');
const Instancia = require('../models/instanciaModel');

const als = new AsyncLocalStorage();
const cache = new Map(); // codigo de instancia -> sucursales. Quien dé de alta, cambie o restaure sucursales llama a invalidar().

const todas = async () => {
  const { codigo } = registro.actual();
  let lista = cache.get(codigo);
  if (!lista) {
    // Una sucursal sin código o sin nombre propios usa los de la instancia (la sucursal 1).
    const [filas] = await pool.query(
      `SELECT s.id, s.empresa_id, s.activa, COALESCE(s.codigo, c.codigo_instancia) AS codigo, COALESCE(s.nombre, c.sucursal) AS nombre
       FROM sucursales s LEFT JOIN configuracion_instancia c ON c.id = 1 ORDER BY s.id`);
    lista = filas.map((f) => ({ ...f, activa: !!f.activa }));
    if (lista.length && lista.every((s) => s.codigo)) cache.set(codigo, lista); // sin alta todavía no se guarda
  }
  return lista;
};

const invalidar = () => { cache.delete(registro.actual().codigo); };
const activas = async () => (await todas()).filter((s) => s.activa);

const guardada = () => {
  const s = als.getStore();
  return s && s.instancia === registro.actual()?.codigo ? s.sucursal : null; // la de otra instancia no vale
};

const actual = async () => {
  const s = guardada();
  if (s) return s;
  const l = await activas();
  return l.length === 1 ? l[0] : null;
};

const id = async () => {
  const s = await actual();
  if (!s) throw new Error('No hay sucursal en contexto: la operación no identificó de qué sucursal es.');
  return s.id;
};

const dentroDe = (sucursal, fn) => als.run({ instancia: registro.actual().codigo, sucursal }, fn);

// Corre `fn` en la sucursal guardada en un registro (un mensaje, un pendiente). Sin sucursal, tal como está.
const en = async (sucursalId, fn) => {
  const s = (await todas()).find((x) => x.id === sucursalId);
  return s ? dentroDe(s, fn) : fn();
};

// Prefijo de los ID_Global: el código de la sucursal; lo que es del cliente entero usa el de la instancia.
const prefijo = async () => (await actual())?.codigo ?? Instancia.codigo();

module.exports = { todas, activas, actual, id, dentroDe, en, prefijo, invalidar };
