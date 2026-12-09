const pool = require('../config/db');
const { idGlobal } = require('../utils/idGlobal');
const Funciones = require('../funciones/servicio');
const Sucursal = require('../sucursales/contexto');

// Cierre de la mesa (fin de la cuenta, no del pedido/silla individual): el momento en que se
// cerró el último pedido de la misma sesión (mismo mesa_id + sesion_apertura). Si todavía queda
// algún pedido activo de esa sesión, la cuenta sigue abierta y devuelve NULL.
const HORA_CIERRE_MESA_SUBQUERY = `(
  SELECT CASE WHEN SUM(p2.estado = 'activo') > 0 THEN NULL ELSE MAX(p2.fecha_cierre) END
  FROM pedidos p2
  WHERE p2.mesa_id = p.mesa_id AND p2.sesion_apertura = p.sesion_apertura
) AS hora_cierre_mesa`;

// LEFT JOIN facturas por (mesa_id, sesion_apertura): si la cuenta de este pedido ya tiene un
// comprobante fiscal (aprobado, pendiente o rechazado), viaja pegado al pedido para mostrarlo en
// el detalle del historial sin una consulta aparte.
const FACTURA_JOIN = `
  LEFT JOIN facturas f ON f.mesa_id = p.mesa_id AND f.sesion_apertura = p.sesion_apertura AND f.devolucion_id IS NULL`;
const FACTURA_COLUMNAS = `
  f.id AS factura_id, f.tipo_comprobante, f.punto_venta AS factura_punto_venta,
  f.numero AS factura_numero, f.cae, f.cae_vencimiento, f.estado AS factura_estado,
  f.importe_neto, f.importe_iva, f.importe_total AS factura_importe_total,
  f.observaciones AS factura_observaciones`;

// Alcance de ventas (`cond`, de requiereAlcance): la venta de la cuenta (mesa y sesión) de la fila `a` está dentro de él.
const cuentaEnAlcance = (a, cond) => { const c = cond('vp'); return { sql: `EXISTS (SELECT 1 FROM ventas vp WHERE vp.mesa_id = ${a}.mesa_id AND vp.sesion_apertura = ${a}.sesion_apertura AND ${c.sql})`, params: c.params }; };
const pedidoEnAlcance = async (pedidoId, cond) => { const c = cuentaEnAlcance('p', cond); return (await pool.query(`SELECT 1 FROM pedidos p WHERE p.id = ? AND (p.estado <> 'finalizado' OR ${c.sql})`, [pedidoId, ...c.params]))[0].length > 0; };

const getById = async (id, conn = pool) => {
  const [rows] = await conn.query(
    `SELECT p.*, (SELECT l.nombre FROM listas_precio l WHERE l.id = p.lista_precio_id) AS lista_precio, m.numero_mesa, m.estado AS mesa_estado, ${HORA_CIERRE_MESA_SUBQUERY}, ${FACTURA_COLUMNAS}
     FROM pedidos p
     JOIN mesas m ON p.mesa_id = m.id
     ${FACTURA_JOIN}
     WHERE p.id = ? AND p.sucursal_id = ?`,
    [id, await Sucursal.id()]
  );
  return rows[0] || null;
};

// La sesión (sesion_apertura) identifica la cuenta completa de la mesa: si ya hay un pedido
// activo en esa mesa, el nuevo pedido se suma a la misma sesión; si no, empieza una nueva ahora.
const create = async (mesa_id, { modalidad = 'salon', origen = 'local', mozo_id = null, silla_id = null, referencia = null } = {}) => {
  const snap = await Funciones.instantanea('pedido'); // las reglas del pedido quedan fijas hasta cerrarlo (RN75)
  const [result] = await pool.query(
    `INSERT INTO pedidos (mesa_id, sesion_apertura, id_global, config_version, config_instantanea, modalidad, origen, mozo_id, silla_id, referencia, sucursal_id)
     SELECT ?, COALESCE(
       (SELECT sesion_apertura FROM pedidos WHERE mesa_id = ? AND estado = 'activo' ORDER BY id ASC LIMIT 1),
       NOW()
     ), ?, ?, ?, ?, ?, ?, ?, ?, ?`,
    [mesa_id, mesa_id, await idGlobal(), snap.version, JSON.stringify(snap.funciones), modalidad, origen, mozo_id, silla_id, referencia, await Sucursal.id()]
  );
  const [rows] = await pool.query('SELECT * FROM pedidos WHERE id = ?', [result.insertId]);
  return rows[0];
};

const getActivosByMesa = async (mesa_id, conn = pool) => {
  const [rows] = await conn.query(
    "SELECT id FROM pedidos WHERE mesa_id = ? AND estado = 'activo'",
    [mesa_id]
  );
  return rows;
};

// Todos los pedidos activos de una mesa, ordenados por creación (para permitir varios pedidos simultáneos)
const getActivosConDatosByMesa = async (mesa_id, conn = pool) => {
  const [rows] = await conn.query(
    "SELECT * FROM pedidos WHERE mesa_id = ? AND estado = 'activo' ORDER BY id ASC",
    [mesa_id]
  );
  return rows;
};

// Items de varios pedidos a la vez (para armar la lista agrupada por pedido y para descontar stock al cerrar)
const getItemsByPedidoIds = async (pedidoIds, conn = pool) => {
  if (!pedidoIds.length) return [];
  const placeholders = pedidoIds.map(() => '?').join(',');
  const [rows] = await conn.query(
    `SELECT id, pedido_id, producto_id, nombre, descripcion, cantidad, precio_unitario, entregado, enviado_at, observaciones, lote_indicado, alergenos_linea, alergenos_pendientes, importe_descuento, serie, peso, unidad, precio_medida, porciones_por_unidad,
            (SELECT l.nombre FROM listas_precio l WHERE l.id = pedido_productos.lista_precio_id) AS lista,
            (cantidad * precio_unitario - importe_descuento) AS subtotal
     FROM pedido_productos
     WHERE pedido_id IN (${placeholders})
     ORDER BY id ASC`,
    pedidoIds
  );
  return conModificadores(rows, conn);
};

const getTotalAcumulado = async (pedidoIds, conn) => {
  if (!pedidoIds.length) return 0;
  const placeholders = pedidoIds.map(() => '?').join(',');
  const [rows] = await conn.query(
    `SELECT COALESCE(SUM(cantidad * precio_unitario - importe_descuento), 0) AS total
     FROM pedido_productos
     WHERE pedido_id IN (${placeholders})`,
    pedidoIds
  );
  return Number(rows[0].total);
};

// `modificadores`: lo elegido en el ítem (VEN-MODIF), con su ajuste ya sumado a `precio_unitario` (Ventas RN41).
const addProductos = async (pedido_id, productos, conn) => {
  for (const { producto_id, cantidad, nombre, descripcion, precio_unitario, observaciones, lote_indicado, modificadores, alergenos, lista_precio_id, serie, peso, unidad, precio_medida, porciones_por_unidad } of productos) {
    const [r] = await conn.query(
      'INSERT INTO pedido_productos (pedido_id, producto_id, cantidad, nombre, descripcion, precio_unitario, observaciones, lote_indicado, alergenos_linea, alergenos_pendientes, lista_precio_id, serie, peso, unidad, precio_medida, porciones_por_unidad) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [pedido_id, producto_id, cantidad, nombre, descripcion ?? null, precio_unitario, observaciones ?? null, lote_indicado ?? null, alergenos ? JSON.stringify(alergenos.alergenos) : null, alergenos?.pendientes ? 1 : 0, lista_precio_id ?? null, serie ?? null, peso ?? null, unidad ?? null, precio_medida ?? null, porciones_por_unidad ?? null]
    );
    for (const m of modificadores ?? [])
      await conn.query('INSERT INTO pedido_item_modificadores (item_id, opcion_id, grupo_id, nombre, ajuste_precio_aplicado) VALUES (?, ?, ?, ?, ?)', [r.insertId, m.opcion_id, m.grupo_id, m.nombre, m.ajuste_precio_aplicado]);
  }
};

// Agrega a cada ítem lo elegido en sus modificadores: `opciones` (ids, para Stock) y `modificadores` (nombre y ajuste, para comanda, ticket y detalle).
const conModificadores = async (filas, conn) => {
  if (!filas.length) return filas;
  // Alergenos_Linea (VEN-ALERGENOS): se guardan como texto y salen como lista, con la marca de pendiente.
  const rows = filas.map(({ alergenos_linea, alergenos_pendientes, ...r }) => (alergenos_linea ? { ...r, alergenos: JSON.parse(alergenos_linea), alergenos_pendientes: !!alergenos_pendientes } : r));
  const [mods] = await conn.query(`SELECT item_id, opcion_id, nombre, ajuste_precio_aplicado FROM pedido_item_modificadores WHERE item_id IN (${rows.map(() => '?').join(',')}) ORDER BY id`, rows.map((r) => r.id));
  return rows.map((r) => {
    const ms = mods.filter((m) => m.item_id === r.id);
    return ms.length ? { ...r, opciones: ms.map((m) => m.opcion_id), modificadores: ms.map((m) => ({ nombre: m.nombre, ajuste: Number(m.ajuste_precio_aplicado) })) } : r;
  });
};

// Columnas por las que se puede ordenar el historial (whitelist: van directo a un ORDER BY
// armado con string concatenation, así que nunca se acepta el nombre de columna del cliente sin
// pasar por este mapa).
const SORT_COLUMNAS = {
  fecha_cierre: 'p.fecha_cierre',
  fecha_creacion: 'p.fecha_creacion',
  sesion_apertura: 'p.sesion_apertura',
  numero_mesa: 'm.numero_mesa',
  total: 'p.total',
};

// Armado del WHERE/ORDER BY del historial, compartido por la consulta paginada de la pantalla y
// por la del reporte exportable: si los filtros se armaran dos veces, el archivo descargado podría
// no coincidir con lo que el usuario ve en la tabla.
// filtros admitidos: desde/hasta (fecha_cierre, 'YYYY-MM-DD'), numero_mesa, metodo_pago,
// estado_factura, con_factura ('si'|'no' — si la cuenta se facturó ante ARCA o se cerró solo con
// ticket), sort (clave de SORT_COLUMNAS), order ('asc'|'desc').
const construirConsultaHistorial = async (filtros = {}) => {
  const { desde, hasta, numero_mesa, metodo_pago, estado_factura, con_factura, sort, order, alcance } = filtros;

  const condiciones = [`p.estado = 'finalizado'`, 'p.sucursal_id = ?'];
  const params = [await Sucursal.id()];
  if (desde) { condiciones.push('p.fecha_cierre >= ?'); params.push(`${desde} 00:00:00`); }
  if (hasta) { condiciones.push('p.fecha_cierre <= ?'); params.push(`${hasta} 23:59:59`); }
  if (numero_mesa) { condiciones.push('m.numero_mesa = ?'); params.push(numero_mesa); }
  if (metodo_pago) { condiciones.push('p.metodo_pago = ?'); params.push(metodo_pago); }
  if (estado_factura) { condiciones.push('f.estado = ?'); params.push(estado_factura); }
  if (con_factura === 'si') condiciones.push('f.id IS NOT NULL');
  if (con_factura === 'no') condiciones.push('f.id IS NULL');
  if (alcance) { const c = cuentaEnAlcance('p', alcance); condiciones.push(c.sql); params.push(...c.params); }

  const ordenDireccion = order === 'asc' ? 'ASC' : 'DESC';
  const ordenSql = SORT_COLUMNAS[sort]
    ? `ORDER BY ${SORT_COLUMNAS[sort]} ${ordenDireccion}`
    : `ORDER BY p.fecha_cierre DESC, p.fecha_creacion DESC`;

  return { whereSql: `WHERE ${condiciones.join(' AND ')}`, params, ordenSql };
};

// Paginado: con más uso el historial crece indefinidamente, así que nunca se trae completo.
const getHistorial = async (page, limit, filtros = {}) => {
  const offset = (page - 1) * limit;
  const { whereSql, params, ordenSql } = await construirConsultaHistorial(filtros);

  const [rows] = await pool.query(
    `SELECT p.id, p.mesa_id, m.numero_mesa, p.modalidad, p.estado, p.total, p.metodo_pago,
            p.sesion_apertura, p.fecha_creacion, p.fecha_cierre,
            ${HORA_CIERRE_MESA_SUBQUERY}, ${FACTURA_COLUMNAS}
     FROM pedidos p
     JOIN mesas m ON p.mesa_id = m.id
     ${FACTURA_JOIN}
     ${whereSql}
     ${ordenSql}
     LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  );
  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM pedidos p
     JOIN mesas m ON p.mesa_id = m.id
     ${FACTURA_JOIN}
     ${whereSql}`,
    params
  );
  return { rows, total };
};

// Mismo resultado que getHistorial pero sin paginar, para exportar el historial filtrado completo
// (el archivo tiene que traer todas las filas que coinciden, no las 20 de la página en pantalla).
// `maxFilas` es un tope de seguridad: se pide una fila extra para que el controller pueda detectar
// que el rango elegido se pasó del límite y pedirle al usuario que lo acote, en vez de armar un
// archivo gigante en memoria.
const getHistorialCompleto = async (filtros = {}, maxFilas = 5000) => {
  const { whereSql, params, ordenSql } = await construirConsultaHistorial(filtros);

  const [rows] = await pool.query(
    `SELECT p.id, p.mesa_id, m.numero_mesa, p.modalidad, p.estado, p.total, p.metodo_pago,
            p.sesion_apertura, p.fecha_creacion, p.fecha_cierre,
            ${HORA_CIERRE_MESA_SUBQUERY}, ${FACTURA_COLUMNAS}
     FROM pedidos p
     JOIN mesas m ON p.mesa_id = m.id
     ${FACTURA_JOIN}
     ${whereSql}
     ${ordenSql}
     LIMIT ?`,
    [...params, maxFilas + 1]
  );
  return rows;
};

// Agrupa las ventas cerradas por hora (tipo='dia') o por día (tipo='semana'/'mes') para graficar.
// fecha ('YYYY-MM-DD') es la fecha ancla: para 'semana' se usa la semana (lunes a domingo) que la
// contiene, para 'mes' el mes calendario que la contiene. Se arma con componentes locales de Date
// (no parseo de ISO string, que interpreta en UTC) para no correr el día por husos horarios.
const getEstadisticas = async (tipo, fecha, alcance = null) => {
  const c = alcance?.('v');
  const [anio, mes, dia] = fecha.split('-').map(Number);
  const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  let desde, hasta, agruparPor;
  if (tipo === 'dia') {
    desde = hasta = fecha;
    agruparPor = 'HOUR(v.created_at)';
  } else if (tipo === 'semana') {
    const base = new Date(anio, mes - 1, dia);
    const offsetLunes = (base.getDay() + 6) % 7; // lunes=0 ... domingo=6
    const lunes = new Date(anio, mes - 1, dia - offsetLunes);
    const domingo = new Date(lunes.getFullYear(), lunes.getMonth(), lunes.getDate() + 6);
    desde = fmt(lunes);
    hasta = fmt(domingo);
    agruparPor = "DATE_FORMAT(v.created_at, '%Y-%m-%d')";
  } else {
    const primerDia = new Date(anio, mes - 1, 1);
    const ultimoDia = new Date(anio, mes, 0);
    desde = fmt(primerDia);
    hasta = fmt(ultimoDia);
    agruparPor = "DATE_FORMAT(v.created_at, '%Y-%m-%d')";
  }

  const [rows] = await pool.query(
    `SELECT ${agruparPor} AS clave, COUNT(*) AS cantidad,
            COALESCE(SUM(v.total - COALESCE((SELECT SUM(d.total) FROM devoluciones d WHERE d.venta_id = v.id), 0)), 0) AS total
     FROM ventas v
     WHERE v.sucursal_id = ? AND v.created_at >= ? AND v.created_at <= ?${c ? ` AND ${c.sql}` : ''}
     GROUP BY clave`,
    [await Sucursal.id(), `${desde} 00:00:00`, `${hasta} 23:59:59`, ...(c?.params ?? [])]
  );

  return { desde, hasta, rows };
};

const getItems = async (pedido_id, conn = pool) => {
  const [rows] = await conn.query(
    `SELECT id, pedido_id, producto_id, nombre, descripcion, cantidad, precio_unitario, entregado, enviado_at, observaciones, lote_indicado, alergenos_linea, alergenos_pendientes, importe_descuento, serie, peso, unidad, precio_medida, porciones_por_unidad,
            (SELECT l.nombre FROM listas_precio l WHERE l.id = pedido_productos.lista_precio_id) AS lista,
            (cantidad * precio_unitario - importe_descuento) AS subtotal
     FROM pedido_productos
     WHERE pedido_id = ?
     ORDER BY id ASC`,
    [pedido_id]
  );
  return conModificadores(rows, conn);
};

// Ids de todos los pedidos (sillas) de una misma sesión de mesa, ordenados por apertura;
// sirve para saber "silla N de M" al imprimir el ticket.
const getSillasSesion = async (mesa_id, sesion_apertura, conn = pool) => {
  const [rows] = await conn.query(
    'SELECT id FROM pedidos WHERE mesa_id = ? AND sesion_apertura = ? ORDER BY id ASC',
    [mesa_id, sesion_apertura]
  );
  return rows.map((r) => r.id);
};

// sesion_apertura de la última cuenta cerrada de una mesa (para el ticket consolidado tras
// "Cerrar Cuenta"), o null si esa mesa nunca tuvo una cuenta finalizada.
const getUltimaSesionCerrada = async (mesa_id, conn = pool) => {
  const [rows] = await conn.query(
    `SELECT sesion_apertura FROM pedidos
     WHERE mesa_id = ? AND fecha_cierre IS NOT NULL
     ORDER BY fecha_cierre DESC LIMIT 1`,
    [mesa_id]
  );
  return rows[0]?.sesion_apertura ?? null;
};

// Todos los pedidos (sillas) de una sesión de mesa puntual, para armar el ticket consolidado
const getPedidosSesion = async (mesa_id, sesion_apertura, conn = pool) => {
  const [rows] = await conn.query(
    'SELECT * FROM pedidos WHERE mesa_id = ? AND sesion_apertura = ? ORDER BY id ASC',
    [mesa_id, sesion_apertura]
  );
  return rows;
};

const getItem = async (id, conn = pool) => {
  const [rows] = await conn.query('SELECT * FROM pedido_productos WHERE id = ?', [id]);
  return rows[0] || null;
};

const removeItem = async (id, conn) => {
  await conn.query('DELETE FROM pedido_productos WHERE id = ?', [id]);
};

// Marca un producto puntual como entregado o no (seguimiento de servicio, no afecta el total)
const setItemEntregado = async (id, entregado, conn = pool) => {
  await conn.query('UPDATE pedido_productos SET entregado = ? WHERE id = ?', [entregado ? 1 : 0, id]);
};

// Marca todos los productos de un pedido (silla) de una sola vez
const setPedidoEntregado = async (pedido_id, entregado, conn = pool) => {
  await conn.query('UPDATE pedido_productos SET entregado = ? WHERE pedido_id = ?', [entregado ? 1 : 0, pedido_id]);
};

// Elimina un pedido activo por completo (sus items primero, por la FK)
const remove = async (pedido_id, conn) => {
  await conn.query('DELETE FROM pedido_productos WHERE pedido_id = ?', [pedido_id]);
  await conn.query('DELETE FROM pedidos WHERE id = ?', [pedido_id]);
};

// Guarda el método de pago en todos los pedidos de la cuenta (misma mesa y sesión), incluidos los
// que se cerraron antes por silla. Vive en `pedidos` y no en `facturas` para no perderlo cuando la
// cuenta se cierra sin facturar.
const setMetodoPago = async (mesa_id, sesion_apertura, metodo_pago, conn) => {
  await conn.query(
    'UPDATE pedidos SET metodo_pago = ? WHERE mesa_id = ? AND sesion_apertura = ?',
    [metodo_pago, mesa_id, sesion_apertura]
  );
};

// Cierra un único pedido (a diferencia de cerrarPedidosMesa, que cierra todos los de la mesa a la vez)
const cerrarPedidoIndividual = async (pedido_id, conn) => {
  await conn.query(
    `UPDATE pedidos p
     LEFT JOIN (
       SELECT pedido_id, SUM(cantidad * precio_unitario - importe_descuento) AS subtotal
       FROM pedido_productos
       WHERE pedido_id = ?
       GROUP BY pedido_id
     ) pp ON p.id = pp.pedido_id
     SET p.total  = COALESCE(pp.subtotal, 0),
         p.estado = 'finalizado',
         p.fecha_cierre = NOW()
     WHERE p.id = ?`,
    [pedido_id, pedido_id]
  );
};

// UPDATE con JOIN para calcular el total individual de cada pedido y marcarlo finalizado
const cerrarPedidosMesa = async (mesa_id, conn) => {
  await conn.query(
    `UPDATE pedidos p
     LEFT JOIN (
       SELECT pedido_id, SUM(cantidad * precio_unitario - importe_descuento) AS subtotal
       FROM pedido_productos
       GROUP BY pedido_id
     ) pp ON p.id = pp.pedido_id
     SET p.total  = COALESCE(pp.subtotal, 0),
         p.estado = 'finalizado',
         p.fecha_cierre = NOW()
     WHERE p.mesa_id = ? AND p.estado = 'activo'`,
    [mesa_id]
  );
};

const sucursalDe = async (id) => (await pool.query('SELECT sucursal_id FROM pedidos WHERE id = ?', [id]))[0][0]?.sucursal_id ?? null;

module.exports = {
  sucursalDe,
  cuentaEnAlcance,
  pedidoEnAlcance,
  getById,
  create,
  getActivosByMesa,
  getActivosConDatosByMesa,
  getItemsByPedidoIds,
  getTotalAcumulado,
  addProductos,
  cerrarPedidosMesa,
  setMetodoPago,
  cerrarPedidoIndividual,
  getHistorial,
  getHistorialCompleto,
  getEstadisticas,
  SORT_CAMPOS_VALIDOS: Object.keys(SORT_COLUMNAS),
  getItems,
  getItem,
  getSillasSesion,
  getUltimaSesionCerrada,
  getPedidosSesion,
  setItemEntregado,
  setPedidoEntregado,
  removeItem,
  remove,
};
