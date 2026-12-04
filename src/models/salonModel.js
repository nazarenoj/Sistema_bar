const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');

const getAll = async () => {
  const [rows] = await pool.query('SELECT * FROM salones WHERE sucursal_id = ? ORDER BY orden ASC, id ASC', [await Sucursal.id()]);
  return rows;
};

// Solo los de la sucursal en contexto: el de otra es como si no existiera.
const getById = async (id, conn = pool) => {
  const [rows] = await conn.query('SELECT * FROM salones WHERE id = ? AND sucursal_id = ?', [id, await Sucursal.id()]);
  return rows[0] || null;
};

const create = async (nombre, color_fondo) => {
  const sucursal = await Sucursal.id();
  const [maxRow] = await pool.query('SELECT COALESCE(MAX(orden), -1) AS maxOrden FROM salones WHERE sucursal_id = ?', [sucursal]);
  const orden = maxRow[0].maxOrden + 1;
  const [result] = await pool.query(
    'INSERT INTO salones (nombre, color_fondo, orden, sucursal_id) VALUES (?, ?, ?, ?)',
    [nombre, color_fondo ?? '#f9fafb', orden, sucursal]
  );
  return getById(result.insertId);
};

const update = async (id, { nombre, color_fondo }) => {
  const [result] = await pool.query(
    'UPDATE salones SET nombre = ?, color_fondo = ? WHERE id = ? AND sucursal_id = ?',
    [nombre, color_fondo, id, await Sucursal.id()]
  );
  return result.affectedRows;
};

// Las mesas se borran de forma lógica (activa = 0): solo cuentan las que se ven en el salón.
const hasMesas = async (id) => {
  const [rows] = await pool.query('SELECT COUNT(*) AS total FROM mesas WHERE salon_id = ? AND activa = 1', [id]);
  return rows[0].total > 0;
};

const hasEstructuras = async (id) => {
  const [rows] = await pool.query('SELECT COUNT(*) AS total FROM estructuras WHERE salon_id = ?', [id]);
  return rows[0].total > 0;
};

// Las mesas dadas de baja (y sus grupos) siguen existiendo por el historial y la clave foránea impide borrar el salón:
// se pasan a otro salón y recién entonces se borra. Sin otro salón al que pasarlas devuelve null (no se borra nada).
const remove = async (id) => {
  const sucursal = await Sucursal.id();
  if (!await getById(id)) return 0;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[otro]] = await conn.query('SELECT id FROM salones WHERE id <> ? AND sucursal_id = ? ORDER BY orden ASC, id ASC LIMIT 1', [id, sucursal]);
    const [[{ n }]] = await conn.query('SELECT (SELECT COUNT(*) FROM mesas WHERE salon_id = ?) + (SELECT COUNT(*) FROM mesa_grupos WHERE salon_id = ?) AS n', [id, id]);
    if (n > 0) {
      if (!otro) { await conn.rollback(); return null; }
      await conn.query('UPDATE mesas SET salon_id = ? WHERE salon_id = ?', [otro.id, id]);
      await conn.query('UPDATE mesa_grupos SET salon_id = ? WHERE salon_id = ?', [otro.id, id]);
    }
    const [result] = await conn.query('DELETE FROM salones WHERE id = ?', [id]);
    await conn.commit();
    return result.affectedRows;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

const sucursalDe = async (id) => (await pool.query('SELECT sucursal_id FROM salones WHERE id = ?', [id]))[0][0]?.sucursal_id ?? null;

module.exports = { getAll, getById, create, update, hasMesas, hasEstructuras, remove, sucursalDe };
