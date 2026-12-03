const pool = require('../config/db');

const getAll = async () => {
  const [rows] = await pool.query('SELECT * FROM salones ORDER BY orden ASC, id ASC');
  return rows;
};

const getById = async (id, conn = pool) => {
  const [rows] = await conn.query('SELECT * FROM salones WHERE id = ?', [id]);
  return rows[0] || null;
};

const create = async (nombre, color_fondo) => {
  const [maxRow] = await pool.query('SELECT COALESCE(MAX(orden), -1) AS maxOrden FROM salones');
  const orden = maxRow[0].maxOrden + 1;
  const [result] = await pool.query(
    'INSERT INTO salones (nombre, color_fondo, orden) VALUES (?, ?, ?)',
    [nombre, color_fondo ?? '#f9fafb', orden]
  );
  return getById(result.insertId);
};

const update = async (id, { nombre, color_fondo }) => {
  const [result] = await pool.query(
    'UPDATE salones SET nombre = ?, color_fondo = ? WHERE id = ?',
    [nombre, color_fondo, id]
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
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[otro]] = await conn.query('SELECT id FROM salones WHERE id <> ? ORDER BY orden ASC, id ASC LIMIT 1', [id]);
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

module.exports = { getAll, getById, create, update, hasMesas, hasEstructuras, remove };
