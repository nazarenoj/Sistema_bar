// Sucursal en la que corre cada solicitud (base única por cliente). Viaja en AsyncLocalStorage, como la instancia. Sin sucursal en
// contexto vale la única activa; con más de una, pedirla falla: nunca "todas" ni una cualquiera por omisión.
// shortcut: las columnas `sucursal_id` y `empresa_id` de las migraciones 119 en adelante tienen DEFAULT 1 (copias viejas y datos de prueba); toda alta de la aplicación
// tiene que indicarlas (lo exige test/sucursales_separacion.test.js). Quitar el valor por omisión cuando una migración reescriba esas tablas.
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
      `SELECT s.id, s.empresa_id, s.activa, s.punto_venta, e.arca, COALESCE(s.codigo, c.codigo_instancia) AS codigo, COALESCE(s.nombre, c.sucursal) AS nombre
       FROM sucursales s JOIN empresas e ON e.id = s.empresa_id LEFT JOIN configuracion_instancia c ON c.id = 1 ORDER BY s.id`);
    lista = filas.map((f) => ({ ...f, activa: !!f.activa }));
    if (lista.length && lista.every((s) => s.codigo)) cache.set(codigo, lista); // sin alta todavía no se guarda
  }
  return lista;
};

const invalidar = () => { cache.delete(registro.actual().codigo); };
const activas = async () => (await todas()).filter((s) => s.activa);
// Una sucursal activa de cada empresa: para el trabajo que es de la empresa y tiene que correr una sola vez por cada una.
const unaPorEmpresa = async () => [...new Map((await activas()).reverse().map((s) => [s.empresa_id, s])).values()];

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

const SIN_SUCURSAL = 'No hay sucursal en contexto: la operación no identificó de qué sucursal es.';
const exigida = async () => {
  const s = await actual();
  if (!s) throw new Error(SIN_SUCURSAL);
  return s;
};
const id = async () => (await exigida()).id;
const empresaId = async () => (await exigida()).empresa_id;

// Para lo que no puede esperar (la configuración de ARCA): la de la solicitud o la única activa ya cargada; null si todavía no se cargó ninguna.
const enCurso = () => {
  const s = guardada();
  if (s) return s;
  const l = cache.get(registro.actual().codigo)?.filter((x) => x.activa);
  if (l?.length > 1) throw new Error(SIN_SUCURSAL);
  return l?.[0] ?? null;
};

const dentroDe = (sucursal, fn) => als.run({ instancia: registro.actual().codigo, sucursal }, fn);

// Corre `fn` en la sucursal guardada en un registro (un mensaje, un pendiente). Sin sucursal, tal como está.
const en = async (sucursalId, fn) => {
  const s = (await todas()).find((x) => x.id === sucursalId);
  return s ? dentroDe(s, fn) : fn();
};

// Prefijo de los ID_Global: el código de la sucursal; lo que es del cliente entero usa el de la instancia.
const prefijo = async () => (await actual())?.codigo ?? Instancia.codigo();

module.exports = { todas, activas, unaPorEmpresa, actual, exigida, id, empresaId, enCurso, dentroDe, en, prefijo, invalidar };
