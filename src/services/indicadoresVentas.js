const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');
const Tablero = require('../servicios/tableroService');

// Indicadores de Ventas para el tablero (Ventas RF45, RN47): se calculan con los datos de la instancia, excluyen las ventas anuladas (todo lo
// vendido fue devuelto) y restan lo devuelto. Las gift cards no son venta (RN77). Un mozo con alcance "propias" ve solo lo suyo. Ventas es dueño de cada fórmula.
const NETA = 'v.total - v.importe_gift - COALESCE(dv.devuelto, 0)';
const BASE = `FROM ventas v LEFT JOIN (SELECT venta_id, SUM(total - importe_gift) AS devuelto FROM devoluciones GROUP BY venta_id) dv ON dv.venta_id = v.id
  WHERE v.sucursal_id = ? AND v.created_at >= ? AND v.created_at <= ? AND COALESCE(dv.devuelto, 0) < v.total - v.importe_gift`;
const suyas = ({ usuarioId, alcance }) => `${usuarioId ? ' AND v.mozo_id = ?' : ''}${alcance ? ` AND ${alcance('v').sql}` : ''}`;
const args = async ({ desde, hasta, usuarioId, alcance }) => [await Sucursal.id(), desde, hasta, ...(usuarioId ? [usuarioId] : []), ...(alcance?.('v').params ?? [])];
const n = (x) => Math.round(Number(x ?? 0) * 100) / 100;

const ventasTotal = async (c) => {
  const [[r]] = await pool.query(`SELECT COALESCE(SUM(${NETA}), 0) AS total, COUNT(*) AS cantidad ${BASE}${suyas(c)}`, await args(c));
  return { valor: n(r.total), detalle: { ventas: Number(r.cantidad) } };
};
const ticketPromedio = async (c) => {
  const t = await ventasTotal(c);
  return { valor: t.detalle.ventas ? n(t.valor / t.detalle.ventas) : 0, detalle: t.detalle };
};
const porClave = async (c, expr) => {
  const [rows] = await pool.query(`SELECT ${expr} AS clave, COALESCE(SUM(${NETA}), 0) AS total ${BASE}${suyas(c)} GROUP BY clave ORDER BY clave`, await args(c));
  return { valor: n(rows.reduce((s, r) => s + Number(r.total), 0)), serie: rows.map((r) => ({ clave: String(r.clave), valor: n(r.total) })) };
};
// Las ventas del período con cada línea y lo que quedó de ella después de las devoluciones parciales (`neta`).
const conLineasNetas = async (c) => {
  const [ventas] = await pool.query(`SELECT v.id, v.id_global, v.detalle ${BASE}${suyas(c)}`, await args(c));
  if (!ventas.length) return [];
  const [dev] = await pool.query('SELECT d.venta_id, di.linea, SUM(di.cantidad) AS cantidad FROM devolucion_items di JOIN devoluciones d ON d.id = di.devolucion_id WHERE d.venta_id IN (?) GROUP BY d.venta_id, di.linea', [ventas.map((v) => v.id)]);
  const devuelto = new Map(dev.map((d) => [`${d.venta_id}:${d.linea}`, Number(d.cantidad)]));
  const gift = new Set((await pool.query("SELECT id FROM productos WHERE tipo = 'gift_card'"))[0].map((p) => p.id));
  return ventas.map((v) => ({ ...v, lineas: JSON.parse(v.detalle).map((l, i) => ({ ...l, neta: gift.has(l.producto_id) ? 0 : Number(l.cantidad) - (devuelto.get(`${v.id}:${i}`) ?? 0) })) }));
};
const masVendidos = async (c) => {
  const cant = new Map();
  for (const v of await conLineasNetas(c)) for (const l of v.lineas) if (l.neta > 0) cant.set(l.nombre, (cant.get(l.nombre) ?? 0) + l.neta);
  const serie = [...cant].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([clave, valor]) => ({ clave, valor }));
  return { valor: serie.reduce((s, x) => s + x.valor, 0), serie };
};
const porMozo = async (c) => {
  const [rows] = await pool.query(`SELECT COALESCE(u.username, 'sin asignar') AS clave, SUM(${NETA}) AS total ${BASE}${suyas(c)} GROUP BY clave ORDER BY total DESC`.replace('FROM ventas v', 'FROM ventas v LEFT JOIN users u ON u.id = v.mozo_id'), await args(c));
  return { valor: n(rows.reduce((s, r) => s + Number(r.total), 0)), serie: rows.map((r) => ({ clave: r.clave, valor: n(r.total) })) };
};
const promos = async ({ desde, hasta }) => {
  const [[r]] = await pool.query('SELECT COUNT(*) AS veces, COALESCE(SUM(pa.importe), 0) AS importe FROM promociones_aplicadas pa JOIN pedidos p ON p.id = pa.pedido_id WHERE p.sucursal_id = ? AND pa.created_at >= ? AND pa.created_at <= ?', [await Sucursal.id(), desde, hasta]);
  return { valor: Number(r.veces), detalle: { descuento_total: n(r.importe) } };
};
const reservas = async ({ desde, hasta }) => {
  const [[r]] = await pool.query("SELECT SUM(estado = 'cumplida') AS cumplidas, SUM(estado = 'no_presento') AS no_presento FROM reservas_mesa WHERE sucursal_id = ? AND fecha_hora >= ? AND fecha_hora <= ?", [await Sucursal.id(), desde, hasta]);
  const c = Number(r.cumplidas ?? 0), np = Number(r.no_presento ?? 0);
  return { valor: c + np ? n(c / (c + np) * 100) : 0, detalle: { cumplidas: c, no_presento: np } };
};
// Minutos entre que la comanda se pasó a "en preparación" y quedó "lista" (Ventas RF38).
const preparacion = async ({ desde, hasta }) => {
  const [[r]] = await pool.query(
    `SELECT AVG(TIMESTAMPDIFF(SECOND, a.created_at, l.created_at)) / 60 AS minutos, COUNT(*) AS comandas FROM comanda_avances a
     JOIN comanda_avances l ON l.comanda_id = a.comanda_id AND l.hasta = 'listo' AND l.retroceso = 0
     JOIN comandas c ON c.id = a.comanda_id AND c.sucursal_id = ?
     WHERE a.hasta = 'en_preparacion' AND a.retroceso = 0 AND l.created_at >= ? AND l.created_at <= ?`, [await Sucursal.id(), desde, hasta]);
  return { valor: n(r.minutos), detalle: { comandas: Number(r.comandas) } };
};
// Margen realizado (neto de IVA menos costo de la venta). "Parcial" si hay líneas sin costo o con costo provisorio.
const margen = async (c0) => {
  const ventas = await conLineasNetas(c0);
  const alic = new Map((await pool.query('SELECT id, alicuota_iva FROM productos'))[0].map((p) => [p.id, Number(p.alicuota_iva)]));
  let margen = 0, parcial = false;
  for (const v of ventas) {
    const costos = new Map((await pool.query('SELECT linea, costo_unitario, provisorio FROM lineas_costo WHERE doc_id_global = ?', [v.id_global]))[0].map((c) => [c.linea, c]));
    v.lineas.forEach((l, i) => {
      if (l.neta <= 0) return;
      const neto = (l.cantidad * l.precio_unitario - (l.importe_descuento ?? 0)) * (l.neta / l.cantidad) / (1 + (alic.get(l.producto_id) ?? 21) / 100);
      const c = costos.get(i);
      if (!c || c.costo_unitario === null) { parcial = true; return; }
      if (c.provisorio) parcial = true;
      margen += neto - Number(c.costo_unitario) * l.neta;
    });
  }
  return { valor: n(margen), parcial, ...(parcial && { nota: 'Margen parcial: hay ventas sin costo o con costo provisorio.' }) };
};

Tablero.registrar([
  { id: 'ventas.total', nombre: 'Ventas', modulo: 'ventas', permiso: 'ventas.historial.ver', alcance: true, comparable: true, unidad: '$', calcular: ventasTotal },
  { id: 'ventas.ticket_promedio', nombre: 'Ticket promedio', modulo: 'ventas', permiso: 'ventas.historial.ver', alcance: true, comparable: true, unidad: '$', calcular: ticketPromedio },
  { id: 'ventas.por_hora', nombre: 'Ventas por hora', modulo: 'ventas', permiso: 'ventas.historial.ver', alcance: true, unidad: '$', calcular: (c) => porClave(c, 'HOUR(v.created_at)') },
  { id: 'ventas.por_dia', nombre: 'Ventas por día', modulo: 'ventas', permiso: 'ventas.historial.ver', alcance: true, unidad: '$', calcular: (c) => porClave(c, "DATE_FORMAT(v.created_at, '%Y-%m-%d')") },
  { id: 'ventas.por_turno', nombre: 'Ventas por turno', modulo: 'ventas', permiso: 'ventas.historial.ver', alcance: true, unidad: '$', calcular: (c) => porClave(c, "IF(HOUR(v.created_at) < 15, 'mañana', 'tarde')") },
  { id: 'ventas.mas_vendidos', nombre: 'Productos más vendidos', modulo: 'ventas', permiso: 'ventas.historial.ver', alcance: true, unidad: 'u', calcular: masVendidos },
  { id: 'ventas.por_mozo', nombre: 'Ventas por mozo', modulo: 'ventas', permiso: 'ventas.historial.ver', alcance: true, unidad: '$', calcular: porMozo },
  { id: 'ventas.promociones', nombre: 'Promociones aplicadas', modulo: 'ventas', funcion: 'VEN-PROMOS', permiso: 'ventas.historial.ver', comparable: true, unidad: 'veces', calcular: promos },
  { id: 'ventas.reservas', nombre: 'Reservas cumplidas', modulo: 'ventas', funcion: 'VEN-RESERVAS', permiso: 'ventas.historial.ver', comparable: true, unidad: '%', calcular: reservas },
  { id: 'ventas.preparacion', nombre: 'Tiempo medio de preparación', modulo: 'ventas', funcion: 'VEN-KDS', permiso: 'ventas.historial.ver', comparable: true, unidad: 'min', calcular: preparacion },
  { id: 'ventas.margen_realizado', nombre: 'Margen realizado', modulo: 'ventas', algunoDe: ['stock', 'compras'], permiso: 'ventas.historial.ver', alcance: true, comparable: true, unidad: '$', calcular: margen },
]);
