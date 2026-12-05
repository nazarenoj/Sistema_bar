const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');

// Depósitos (Stock RF03): varios por sucursal, siempre uno predeterminado y activo. Los de otra sucursal no existen.
const buscar = async (conn, donde, params = [], candado = '') => (await conn.query(`SELECT * FROM depositos WHERE sucursal_id = ? AND ${donde} LIMIT 1 ${candado}`, [await Sucursal.id(), ...params]))[0][0] ?? null;
const getById = async (id, conn = pool) => buscar(conn, 'id = ?', [id]);

// Una sucursal nueva todavía no tiene depósito: se le crea el principal la primera vez que hace falta.
const getPredeterminado = async (conn = pool) => {
  const d = await buscar(conn, 'predeterminado = 1');
  if (d) return d;
  await conn.query("INSERT INTO depositos (sucursal_id, nombre, predeterminado) VALUES (?, 'Depósito principal', 1) ON DUPLICATE KEY UPDATE predeterminado = 1, activo = 1", [await Sucursal.id()]);
  return buscar(conn, 'predeterminado = 1', [], 'LOCK IN SHARE MODE'); // si lo creó otra solicitud a la vez, hay que ver su fila
};

const getAll = async () => {
  await getPredeterminado();
  return (await pool.query('SELECT * FROM depositos WHERE sucursal_id = ? ORDER BY predeterminado DESC, nombre', [await Sucursal.id()]))[0];
};

const create = async (nombre) => {
  await getPredeterminado();
  const [r] = await pool.query('INSERT INTO depositos (sucursal_id, nombre) VALUES (?, ?)', [await Sucursal.id(), nombre]);
  return getById(r.insertId);
};

// Cambia el predeterminado de forma atómica: nunca quedan cero ni dos.
const setPredeterminado = async (id) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const d = await getById(id, conn);
    if (!d || !d.activo) { await conn.rollback(); return null; }
    await conn.query('UPDATE depositos SET predeterminado = 0 WHERE sucursal_id = ? AND predeterminado = 1', [d.sucursal_id]);
    await conn.query('UPDATE depositos SET predeterminado = 1 WHERE id = ?', [id]);
    await conn.commit();
    return getById(id);
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
};

const update = async (id, { nombre, activo }) => {
  await pool.query('UPDATE depositos SET nombre = ?, activo = ? WHERE id = ?', [nombre, activo === false ? 0 : 1, id]);
  return getById(id);
};

// De qué depósito descuenta un sector de comanda: el asignado, o el predeterminado (RF03).
const depositoDeSector = async (sectorId, conn = pool) => {
  if (sectorId !== null && sectorId !== undefined) {
    const [[a]] = await conn.query('SELECT d.* FROM sector_deposito sd JOIN depositos d ON d.id = sd.deposito_id WHERE sd.sector_id = ? AND d.activo = 1 AND d.sucursal_id = ?', [sectorId, await Sucursal.id()]);
    if (a) return a;
  }
  return getPredeterminado(conn);
};

// El sector de comanda de un artículo (el propio de la sucursal, si lo tiene) y su depósito.
const depositoDeProducto = async (productoId, conn = pool) => {
  const [[p]] = await conn.query('SELECT COALESCE(ps.sector_id, p.sector_id) AS sector_id FROM productos p LEFT JOIN producto_sucursal ps ON ps.producto_id = p.id AND ps.sucursal_id = ? WHERE p.id = ?', [await Sucursal.id(), productoId]);
  return depositoDeSector(p?.sector_id ?? null, conn);
};

const esSectorPropio = async (sectorId) => (await pool.query('SELECT 1 FROM sectores_comanda WHERE id = ? AND sucursal_id = ?', [sectorId, await Sucursal.id()]))[0].length > 0;
const asignarSector = async (sectorId, depositoId) => {
  await pool.query('INSERT INTO sector_deposito (sector_id, deposito_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE deposito_id = VALUES(deposito_id)', [sectorId, depositoId]);
};
const quitarSector = async (sectorId) => (await pool.query('DELETE sd FROM sector_deposito sd JOIN sectores_comanda s ON s.id = sd.sector_id WHERE sd.sector_id = ? AND s.sucursal_id = ?', [sectorId, await Sucursal.id()]))[0].affectedRows > 0;
const sectores = async () => (await pool.query('SELECT s.id AS sector_id, s.nombre AS sector, sd.deposito_id FROM sectores_comanda s LEFT JOIN sector_deposito sd ON sd.sector_id = s.id WHERE s.sucursal_id = ? ORDER BY s.nombre', [await Sucursal.id()]))[0];

// Configuración del ítem por depósito (stock mínimo y punto de reposición, RF01).
const configItem = async (insumoId) => (await pool.query(
  'SELECT c.deposito_id, d.nombre AS deposito, c.stock_minimo, c.punto_reposicion FROM item_deposito_config c JOIN depositos d ON d.id = c.deposito_id WHERE c.insumo_id = ? AND d.sucursal_id = ? ORDER BY d.nombre', [insumoId, await Sucursal.id()]))[0];
const setConfigItem = async (insumoId, depositoId, { stock_minimo, punto_reposicion }) => {
  await pool.query(
    'INSERT INTO item_deposito_config (insumo_id, deposito_id, stock_minimo, punto_reposicion) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE stock_minimo = VALUES(stock_minimo), punto_reposicion = VALUES(punto_reposicion)',
    [insumoId, depositoId, stock_minimo, punto_reposicion]);
};

module.exports = { getAll, getById, getPredeterminado, create, setPredeterminado, update, depositoDeSector, depositoDeProducto, esSectorPropio, asignarSector, quitarSector, sectores, configItem, setConfigItem };
