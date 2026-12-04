const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');

// Existencias por sucursal (base única por cliente): un movimiento es de la sucursal de su depósito.
const deSucursal = (columna = 'deposito_id') => `${columna} IN (SELECT id FROM depositos WHERE sucursal_id = ?)`;

const COL = { insumo: 'insumo_id', producto: 'producto_id' };

// Pone en el `stock` de las filas de insumos o productos la existencia de la sucursal en contexto. La columna es el total del cliente: con una sola sucursal es lo mismo.
// shortcut: con varias suma los movimientos en cada lectura; si el volumen lo pide, guardar el saldo por sucursal.
const aplicar = async (tipo, filas, conn = pool, clave = 'id') => {
  if (!filas.length || (await Sucursal.todas()).length < 2) return filas;
  const col = COL[tipo];
  const [sumas] = await conn.query(`SELECT ${col} AS id, SUM(cantidad) AS s FROM stock_movimientos WHERE ${col} IN (?) AND ${deSucursal()} GROUP BY ${col}`,
    [filas.map((f) => f[clave]), await Sucursal.id()]);
  const porItem = new Map(sumas.map((x) => [x.id, Number(x.s)]));
  for (const f of filas) if ('stock' in f) f.stock = tipo === 'insumo' ? (porItem.get(f[clave]) ?? 0).toFixed(3) : porItem.get(f[clave]) ?? 0; // con la forma de cada columna
  return filas;
};

module.exports = { deSucursal, aplicar };
