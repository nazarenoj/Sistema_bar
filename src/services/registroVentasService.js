const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');
const Parametro = require('../models/parametroModel');
const { esFechaISO } = require('../utils/validaciones');

// Registro de ventas (Ventas RF19 a RF21, RN24, RN26). Lista sobre la tabla `ventas`, que es de solo
// lectura (RN19, RN25): el estado (cerrada / devuelta parcial / anulada) sale de lo devuelto.
const ESTADO_SQL = `CASE WHEN COALESCE(dv.devuelto, 0) = 0 THEN 'cerrada' WHEN dv.devuelto >= v.total THEN 'anulada' ELSE 'devuelta_parcial' END`;
const DESDE_SQL = `FROM ventas v
  JOIN mesas m ON m.id = v.mesa_id
  LEFT JOIN users u ON u.id = v.creado_por
  LEFT JOIN (SELECT venta_id, SUM(total) AS devuelto FROM devoluciones GROUP BY venta_id) dv ON dv.venta_id = v.id
  LEFT JOIN facturas f ON f.mesa_id = v.mesa_id AND f.sesion_apertura = v.sesion_apertura AND f.devolucion_id IS NULL`;
const ORDEN = { fecha: 'v.created_at', total: 'v.total', mesa: 'm.numero_mesa', numero: 'f.numero', usuario: 'u.username' };
const ESTADOS = ['cerrada', 'devuelta_parcial', 'anulada'];
const MODALIDADES = ['cae', 'caea', 'no_fiscal', 'sin_comprobante'];

class FiltroInvalido extends Error {}

// WHERE y parámetros del filtro, compartidos por la lista, los totales y la exportación (si se armaran dos
// veces, el archivo podría no coincidir con la pantalla).
const construir = (q = {}) => {
  const donde = ['v.sucursal_id IN (?)'];
  const params = [q.sucursales_ids];
  const falla = (m) => { throw new FiltroInvalido(m); };
  for (const c of ['desde', 'hasta']) if (q[c] !== undefined && q[c] !== '' && !esFechaISO(q[c])) falla(`"${c}" debe tener formato YYYY-MM-DD.`);
  if (q.desde) { donde.push('v.created_at >= ?'); params.push(`${q.desde} 00:00:00`); }
  if (q.hasta) { donde.push('v.created_at <= ?'); params.push(`${q.hasta} 23:59:59`); }
  if (q.estado) {
    if (!ESTADOS.includes(q.estado)) falla(`"estado" debe ser uno de: ${ESTADOS.join(', ')}.`);
    donde.push(`${ESTADO_SQL} = ?`); params.push(q.estado);
  } else if (q.incluir_anuladas !== '1') {
    donde.push(`${ESTADO_SQL} <> 'anulada'`); // los totales excluyen las anuladas salvo que el filtro las incluya (RN24)
  }
  if (q.forma_pago) { donde.push('EXISTS (SELECT 1 FROM pago_venta pv WHERE pv.venta_id = v.id AND pv.metodo_pago = ?)'); params.push(q.forma_pago); }
  if (q.modalidad) {
    if (!MODALIDADES.includes(q.modalidad)) falla(`"modalidad" debe ser uno de: ${MODALIDADES.join(', ')}.`);
    donde.push({
      cae: "f.id IS NOT NULL AND f.modalidad = 'CAE'", caea: "f.id IS NOT NULL AND f.modalidad = 'CAEA'",
      no_fiscal: "v.condicion_fiscal = 'no_fiscal'", sin_comprobante: "v.condicion_fiscal = 'fiscal' AND f.id IS NULL",
    }[q.modalidad]);
  }
  if (q.canal) { donde.push('v.modalidad = ?'); params.push(q.canal); } // salón, mostrador, para llevar, delivery o retiro
  if (q.pendiente_costo === '1') donde.push("EXISTS (SELECT 1 FROM mensajes_integracion md WHERE md.doc_id_global = v.id_global AND md.tipo = 'descuento_stock') AND NOT EXISTS (SELECT 1 FROM lineas_costo lc WHERE lc.doc_id_global = v.id_global)"); // RF20: el costo de la venta todavía no llegó de Stock
  // Series (VEN-SERIE, RF20): por número de serie y por estado de la garantía.
  if (q.serie) { donde.push('EXISTS (SELECT 1 FROM ventas_series vs WHERE vs.venta_id_global = v.id_global AND vs.numero_serie = ?)'); params.push(q.serie); }
  if (q.garantia) {
    if (!['vigente', 'vencida'].includes(q.garantia)) falla('"garantia" debe ser vigente o vencida.');
    donde.push(`EXISTS (SELECT 1 FROM ventas_series vs WHERE vs.venta_id_global = v.id_global AND vs.fecha_fin_garantia IS NOT NULL AND vs.fecha_fin_garantia ${q.garantia === 'vigente' ? '>=' : '<'} CURDATE())`);
  }
  if (q.estado_arca) { donde.push('f.estado = ?'); params.push(q.estado_arca); }
  if (q.mesa) { donde.push('m.numero_mesa = ?'); params.push(q.mesa); }
  if (q.usuario) { donde.push('u.username = ?'); params.push(q.usuario); }
  if (q.cliente_id) { donde.push('v.cliente_id = ?'); params.push(Number(q.cliente_id)); }
  if (q.alcance) { const a = q.alcance('v'); donde.push(a.sql); params.push(...a.params); } // alcance de datos (RN23): lo fija la ruta, no el cliente
  for (const [c, op] of [['importe_min', '>='], ['importe_max', '<=']]) {
    if (q[c] === undefined || q[c] === '') continue;
    if (!Number.isFinite(Number(q[c]))) falla(`"${c}" debe ser un número.`);
    donde.push(`v.total ${op} ?`); params.push(Number(q[c]));
  }
  if (q.pendiente_facturacion === '1') donde.push("v.condicion_fiscal = 'no_fiscal' AND v.total > v.importe_gift AND (f.id IS NULL OR f.estado <> 'aprobada')");
  if (q.integracion_pendiente === '1') donde.push("EXISTS (SELECT 1 FROM mensajes_integracion mi WHERE mi.doc_id_global = v.id_global AND (mi.estado <> 'confirmado' OR mi.descartado = 1))");
  // Filtros sobre los pedidos de la cuenta (venta y pedidos comparten mesa y sesión).
  const enCuenta = (sql, ...valores) => { donde.push(`EXISTS (SELECT 1 FROM pedidos p ${sql} AND p.mesa_id = v.mesa_id AND p.sesion_apertura = v.sesion_apertura)`); params.push(...valores); };
  if (q.origen) enCuenta('WHERE p.origen = ?', q.origen);
  if (q.silla_id) enCuenta('WHERE p.silla_id = ?', Number(q.silla_id));
  if (q.producto) enCuenta('JOIN pedido_productos pp ON pp.pedido_id = p.id WHERE pp.nombre LIKE ?', `%${q.producto}%`);
  if (q.categoria_id) enCuenta('JOIN pedido_productos pp ON pp.pedido_id = p.id JOIN productos pr ON pr.id = pp.producto_id WHERE pr.categoria_id = ?', Number(q.categoria_id));
  if (q.promocion_id) enCuenta('JOIN promociones_aplicadas pa ON pa.pedido_id = p.id WHERE pa.promocion_id = ?', Number(q.promocion_id));
  if (q.silla) { // número de silla de la cuenta
    if (!/^[1-9]\d{0,2}$/.test(q.silla)) falla('"silla" debe ser un número de silla.');
    donde.push("JSON_CONTAINS(COALESCE(JSON_EXTRACT(v.detalle, '$[*].silla'), '[]'), ?)"); params.push(String(q.silla));
  }
  // Caja (con Financiero): las ventas cobradas desde su terminal, según lo que Ventas le informó con cada cobro.
  // shortcut: si a la caja se le cambia la terminal, el filtro sigue a la terminal nueva; guardar la caja en la venta si eso pasa a ser habitual.
  if (q.caja_terminal) {
    donde.push("EXISTS (SELECT 1 FROM mensajes_integracion mc WHERE mc.doc_id_global = v.id_global AND mc.tipo = 'cobro_registrado' AND JSON_UNQUOTE(JSON_EXTRACT(mc.contenido, '$.terminal_id')) = ?)");
    params.push(String(Number(q.caja_terminal)));
  }
  if (q.salon_id) { donde.push('m.salon_id = ?'); params.push(Number(q.salon_id)); }
  if (q.mozo) { donde.push('EXISTS (SELECT 1 FROM users mz WHERE mz.id = v.mozo_id AND mz.username = ?)'); params.push(q.mozo); }
  if (q.receptor) {
    donde.push('(f.receptor_nombre LIKE ? OR f.doc_nro = ? OR EXISTS (SELECT 1 FROM ventas_clientes_copia vc WHERE vc.cliente_id = v.cliente_id AND vc.razon_social LIKE ?))');
    params.push(`%${q.receptor}%`, q.receptor, `%${q.receptor}%`);
  }
  if (q.numero) { // «12», «0001-00000012» o «NF 12»
    const n = Number(String(q.numero).split('-').pop().replace(/\D/g, ''));
    if (!n) falla('"numero" debe ser un número de comprobante.');
    donde.push('(f.numero = ? OR v.numero_no_fiscal = ?)'); params.push(n, n);
  }
  if (q.tipo_comprobante) {
    if (/^\d+$/.test(q.tipo_comprobante)) { donde.push('f.tipo_comprobante = ?'); params.push(Number(q.tipo_comprobante)); }
    else { donde.push('v.tipo_no_fiscal = ?'); params.push(q.tipo_comprobante); }
  }
  for (const [c, op] of [['hora_desde', '>='], ['hora_hasta', '<=']]) {
    if (!q[c]) continue;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(q[c])) falla(`"${c}" debe tener formato HH:MM.`);
    donde.push(`TIME_FORMAT(v.created_at, '%H:%i') ${op} ?`); params.push(q[c]);
  }
  if (q.turno) {
    if (!['manana', 'tarde'].includes(q.turno)) falla('"turno" debe ser manana o tarde.');
    donde.push(`HOUR(v.created_at) ${q.turno === 'manana' ? '<' : '>='} 15`); // mismo corte que el indicador «ventas por turno»
  }
  if (q.pendiente_caea === '1') donde.push("f.modalidad = 'CAEA' AND f.informado_ms IS NULL");
  const orden = `ORDER BY ${ORDEN[q.sort] ?? ORDEN.fecha} ${q.order === 'asc' ? 'ASC' : 'DESC'}, v.id DESC`;
  return { where: `WHERE ${donde.join(' AND ')}`, params, orden };
};

const COLUMNAS = `v.sucursal_id, v.modalidad AS canal, v.id_global, v.mesa_id, m.numero_mesa, v.total, v.created_at, v.condicion_fiscal, v.tipo_no_fiscal, v.numero_no_fiscal,
  u.username AS usuario, v.sesion_apertura AS apertura_mesa,
  (SELECT CASE WHEN SUM(pm.estado = 'activo') > 0 THEN NULL ELSE MAX(pm.fecha_cierre) END FROM pedidos pm WHERE pm.mesa_id = v.mesa_id AND pm.sesion_apertura = v.sesion_apertura) AS cierre_mesa,
  COALESCE(dv.devuelto, 0) AS devuelto, ${ESTADO_SQL} AS estado,
  f.id AS factura_id, f.tipo_comprobante, f.punto_venta, f.numero, f.estado AS estado_arca, f.modalidad, f.cae,
  (SELECT GROUP_CONCAT(pv.metodo_pago ORDER BY pv.id) FROM pago_venta pv WHERE pv.venta_id = v.id) AS formas,
  (SELECT GROUP_CONCAT(COALESCE(fp.nombre, pv.metodo_pago) ORDER BY pv.id SEPARATOR ' + ') FROM pago_venta pv LEFT JOIN formas_pago fp ON fp.codigo = pv.metodo_pago WHERE pv.venta_id = v.id) AS formas_nombres,
  (SELECT COUNT(*) FROM reimpresiones r WHERE r.venta_id = v.id) AS reimpresiones`;

// Los filtros del usuario, siempre dentro de las sucursales que fija la ruta (va al final para que la consulta no pueda pisarlas).
const armar = async (q, sucursales) => construir({ ...q, sucursales_ids: sucursales?.map((s) => s.id) ?? [await Sucursal.id()] });
const conNombre = (ventas, sucursales) => (sucursales ? ventas.map((v) => ({ ...v, sucursal: sucursales.find((s) => s.id === v.sucursal_id)?.nombre })) : ventas);

// Cantidad, total vendido (neto de devoluciones: las notas de crédito restan, RN24) y desglose por forma de pago (RF21).
const totales = async ({ where, params }) => {
  const [[t]] = await pool.query(`SELECT COUNT(*) AS cantidad, COALESCE(SUM(v.total - COALESCE(dv.devuelto, 0)), 0) AS total ${DESDE_SQL} ${where}`, params);
  const [pagos] = await pool.query(
    `SELECT pv.metodo_pago AS forma, SUM(pv.importe) AS total FROM pago_venta pv WHERE pv.venta_id IN (SELECT v.id ${DESDE_SQL} ${where}) GROUP BY pv.metodo_pago`, params);
  const [reintegros] = await pool.query(
    `SELECT r.metodo_pago AS forma, SUM(r.importe) AS total FROM devolucion_reintegros r JOIN devoluciones d ON d.id = r.devolucion_id
     WHERE d.venta_id IN (SELECT v.id ${DESDE_SQL} ${where}) GROUP BY r.metodo_pago`, params);
  const porForma = new Map(pagos.map((p) => [p.forma, Number(p.total)]));
  for (const r of reintegros) porForma.set(r.forma, (porForma.get(r.forma) ?? 0) - Number(r.total));
  const nombres = new Map((await pool.query('SELECT codigo, nombre FROM formas_pago'))[0].map((f) => [f.codigo, f.nombre]));
  return { cantidad: Number(t.cantidad), total: Number(t.total), por_forma_pago: [...porForma].map(([forma, total]) => ({ forma, nombre: nombres.get(forma) ?? forma, total })).sort((a, b) => b.total - a.total) };
};

const listar = async (q = {}, sucursales = null) => {
  const page = Math.max(1, parseInt(q.page, 10) || 1);
  const limit = Math.min(200, Math.max(1, parseInt(q.limit, 10) || 50)); // 50 filas por página (RN26)
  const f = await armar(q, sucursales);
  const [ventas] = await pool.query(`SELECT ${COLUMNAS} ${DESDE_SQL} ${f.where} ${f.orden} LIMIT ? OFFSET ?`, [...f.params, limit, (page - 1) * limit]);
  const tot = await totales(f);
  return { ventas: conNombre(ventas, sucursales), totales: tot, page, limit, total_paginas: Math.max(1, Math.ceil(tot.cantidad / limit)) };
};

// Todas las filas del filtro para exportar; si superan el límite no se trunca en silencio (EX17).
const paraExportar = async (q = {}, sucursales = null) => {
  const f = await armar(q, sucursales);
  const max = (await Parametro.todos()).exportar_max_filas ?? 10000;
  const [ventas] = await pool.query(`SELECT ${COLUMNAS}, v.detalle ${DESDE_SQL} ${f.where} ${f.orden} LIMIT ?`, [...f.params, max + 1]);
  if (ventas.length > max) throw Object.assign(new FiltroInvalido(`El resultado supera el límite de ${max} filas: acotá el filtro o dividí por períodos.`), { limite: max });
  return { ventas: conNombre(ventas, sucursales), totales: await totales(f) };
};

module.exports = { listar, paraExportar, FiltroInvalido };
