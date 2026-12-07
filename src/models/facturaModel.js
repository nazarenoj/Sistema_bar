const pool = require('../config/db');
const { cuentaEnAlcance } = require('./pedidoModel');
const filtro = (alcance) => (alcance ? cuentaEnAlcance('f', alcance) : { sql: '1 = 1', params: [] });
const { idGlobal } = require('../utils/idGlobal');
const Sucursal = require('../sucursales/contexto');

const create = async (data, conn = pool) => {
  const [result] = await conn.query(
    `INSERT INTO facturas
       (mesa_id, sesion_apertura, metodo_pago, tipo_comprobante, punto_venta, doc_tipo, doc_nro,
        condicion_iva_receptor_id, receptor_nombre, domicilio_receptor, importe_total, entorno, creado_por, id_global, modalidad,
        devolucion_id, comprobante_origen_id, sucursal_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.mesa_id, data.sesion_apertura, data.metodo_pago, data.tipo_comprobante,
      data.punto_venta, data.doc_tipo, data.doc_nro, data.condicion_iva_receptor_id,
      data.receptor_nombre ?? null, data.domicilio_receptor ?? null, data.importe_total,
      data.entorno, data.creado_por ?? null, await idGlobal(), data.modalidad ?? 'CAE',
      data.devolucion_id ?? null, data.comprobante_origen_id ?? null, await Sucursal.id(),
    ]
  );
  const [rows] = await conn.query('SELECT * FROM facturas WHERE id = ?', [result.insertId]);
  return rows[0];
};

// Vuelca el resultado de afipService.emitirFactura (o del reintento) sobre la fila ya creada.
const updateResultado = async (id, { estado, numero, cae, caeVencimiento, importeNeto, importeIva, importeTotal, observaciones, caeaId }, conn = pool) => {
  await conn.query(
    `UPDATE facturas
     SET estado = ?, numero = ?, cae = ?, cae_vencimiento = ?, importe_neto = ?, importe_iva = ?,
         importe_total = ?, observaciones = ?, fecha_cae = NOW(), caea_id = COALESCE(?, caea_id)
     WHERE id = ?`,
    [
      estado, numero ?? null, cae ?? null, caeVencimiento ?? null,
      importeNeto ?? 0, importeIva ?? 0, importeTotal, observaciones ?? null, caeaId ?? null, id,
    ]
  );
};

const getBySesion = async (mesa_id, sesion_apertura, conn = pool) => {
  const [rows] = await conn.query(
    'SELECT * FROM facturas WHERE mesa_id = ? AND sesion_apertura = ? AND devolucion_id IS NULL',
    [mesa_id, sesion_apertura]
  );
  return rows[0] || null;
};

const getById = async (id, conn = pool) => {
  const [rows] = await conn.query('SELECT * FROM facturas WHERE id = ?', [id]);
  return rows[0] || null;
};

// Paginado, mismo patrón que Pedido.getHistorial: con más uso la tabla crece indefinidamente.
const getHistorial = async (page, limit, alcance = null) => {
  const a = filtro(alcance);
  const sucursal = await Sucursal.id();
  const offset = (page - 1) * limit;
  const [rows] = await pool.query(
    `SELECT f.*, m.numero_mesa, (SELECT v.modalidad FROM ventas v WHERE v.mesa_id = f.mesa_id AND v.sesion_apertura = f.sesion_apertura LIMIT 1) AS canal
     FROM facturas f
     JOIN mesas m ON f.mesa_id = m.id
     WHERE f.sucursal_id = ? AND ${a.sql}
     ORDER BY f.fecha_emision DESC
     LIMIT ? OFFSET ?`,
    [sucursal, ...a.params, limit, offset]
  );
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM facturas f WHERE f.sucursal_id = ? AND ${a.sql}`, [sucursal, ...a.params]);
  return { rows, total };
};

// Ventas ya facturadas (con CAE aprobado) para el reporte contable. `desde`/`hasta` son fechas
// 'YYYY-MM-DD' opcionales; sin ellas trae todo el historial aprobado.
const getVentasFacturadas = async (desde, hasta, alcance = null) => {
  const condiciones = ['f.sucursal_id = ?', "f.estado = 'aprobada'"]; // las notas de crédito entran con `signo` -1: restan
  const params = [await Sucursal.id()];
  if (desde) {
    condiciones.push('f.fecha_emision >= ?');
    params.push(`${desde} 00:00:00`);
  }
  if (hasta) {
    condiciones.push('f.fecha_emision <= ?');
    params.push(`${hasta} 23:59:59`);
  }

  if (alcance) { const a = filtro(alcance); condiciones.push(a.sql); params.push(...a.params); }

  const [rows] = await pool.query(
    `SELECT f.*, m.numero_mesa, (SELECT v.modalidad FROM ventas v WHERE v.mesa_id = f.mesa_id AND v.sesion_apertura = f.sesion_apertura LIMIT 1) AS canal, IF(f.devolucion_id IS NULL, 1, -1) AS signo
     FROM facturas f
     JOIN mesas m ON f.mesa_id = m.id
     WHERE ${condiciones.join(' AND ')}
     ORDER BY f.fecha_emision ASC`,
    params
  );
  return rows;
};

const facturaEnAlcance = async (facturaId, alcance) => { const a = filtro(alcance); return (await pool.query(`SELECT 1 FROM facturas f WHERE f.id = ? AND ${a.sql}`, [facturaId, ...a.params]))[0].length > 0; };

const sucursalDe = async (id) => (await pool.query('SELECT sucursal_id FROM facturas WHERE id = ?', [id]))[0][0]?.sucursal_id ?? null;

module.exports = { sucursalDe, facturaEnAlcance, create, updateResultado, getBySesion, getById, getHistorial, getVentasFacturadas };
