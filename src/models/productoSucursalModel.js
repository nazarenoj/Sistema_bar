const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');
const puertos = require('../modulos/puertos');

// La carta es de todo el cliente; acá, lo que la sucursal en contexto cambia.

// Precio propio, sector de comanda y agotado (manual y de Stock) de un artículo. Vacío = vale la ficha.
const COLUMNAS = ['precio', 'sector_id', 'agotado', 'agotado_auto'];

// Pisa en `filas` de productos lo que la sucursal tiene propio. Los valores de la ficha que se editan quedan en `precio_base` y `sector_base`.
const aplicar = async (filas, conn = pool, clave = 'id') => {
  if (!filas.length) return filas;
  const [propios] = await conn.query('SELECT * FROM producto_sucursal WHERE sucursal_id = ? AND producto_id IN (?)', [await Sucursal.id(), filas.map((f) => f[clave])]);
  const porProducto = new Map(propios.map((p) => [p.producto_id, p]));
  for (const f of filas) {
    const propio = porProducto.get(f[clave]);
    if (!propio) continue;
    if (propio.precio !== null && 'precio' in f) f.precio_base = f.precio;
    if (propio.sector_id !== null && 'sector_id' in f) f.sector_base = f.sector_id;
    for (const c of COLUMNAS) if (propio[c] !== null && c in f) f[c] = propio[c];
  }
  if ('stock' in filas[0]) await (await puertos.obtener('stock')).existencias(filas, conn, clave); // la existencia es de la sucursal
  return filas;
};

// Guarda solo las columnas indicadas; con null vuelve a valer la ficha.
const fijar = async (productoId, cambios, conn = pool) => {
  const cols = COLUMNAS.filter((c) => cambios[c] !== undefined);
  if (!cols.length) return;
  await conn.query(
    `INSERT INTO producto_sucursal (sucursal_id, producto_id, ${cols.join(', ')}) VALUES (?, ?${', ?'.repeat(cols.length)})
     ON DUPLICATE KEY UPDATE ${cols.map((c) => `${c} = VALUES(${c})`).join(', ')}`,
    [await Sucursal.id(), productoId, ...cols.map((c) => cambios[c])]);
};

// Listas de precios ('lista_precio'), promociones y franjas que la sucursal no usa.
const excluidos = async (tipo, conn = pool) =>
  new Set((await conn.query('SELECT objeto_id FROM sucursal_exclusiones WHERE sucursal_id = ? AND tipo = ?', [await Sucursal.id(), tipo]))[0].map((r) => r.objeto_id));

const usar = async (tipo, objetoId, aplica) => {
  const sucursal = await Sucursal.id();
  if (aplica) await pool.query('DELETE FROM sucursal_exclusiones WHERE sucursal_id = ? AND tipo = ? AND objeto_id = ?', [sucursal, tipo, objetoId]);
  else await pool.query('INSERT IGNORE INTO sucursal_exclusiones (sucursal_id, tipo, objeto_id) VALUES (?, ?, ?)', [sucursal, tipo, objetoId]);
};

module.exports = { aplicar, fijar, excluidos, usar };
