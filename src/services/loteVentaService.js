const puertos = require('../modulos/puertos');
const Sucursal = require('../sucursales/contexto');
const { aStock } = require('../utils/cantidadStock');

// Lote indicado en la línea (Ventas RF48, EX57): se controla al agregarla (el cierre vuelve a controlar). Lo que ya está cargado de
// un lote en pedidos abiertos no se ofrece de nuevo.
const redondear = (n) => Math.round(n * 1000) / 1000;
const enPedidos = async (conn, productoId) => {
  const [filas] = await conn.query(
    `SELECT pp.lote_indicado, pp.cantidad, pp.peso, pp.porciones_por_unidad FROM pedido_productos pp JOIN pedidos p ON p.id = pp.pedido_id
     WHERE pp.producto_id = ? AND pp.lote_indicado IS NOT NULL AND p.estado = 'activo' AND p.sucursal_id = ?`, [productoId, await Sucursal.id()]);
  const usado = new Map();
  for (const f of filas) usado.set(f.lote_indicado, redondear((usado.get(f.lote_indicado) ?? 0) + aStock(f)));
  return usado;
};

// Los lotes que se pueden elegir de un producto, el que vence antes primero. Vacío si no controla lote.
const disponibles = async (conn, productoId) => {
  const lotes = await (await puertos.obtener('stock')).lotesDeVenta(productoId);
  const usado = await enPedidos(conn, productoId);
  return lotes.map(({ saldo, ...l }) => ({ ...l, disponible: redondear(saldo - (usado.get(l.codigo) ?? 0)) })).filter((l) => l.disponible > 0);
};

// ¿Las líneas que se agregan entran en el lote que indican? Devuelve null, o { error, detalle } con la primera que no.
const rechazo = async (conn, lineas) => {
  const stock = await puertos.obtener('stock');
  for (const l of lineas.filter((x) => x.lote_indicado)) {
    const usado = (await enPedidos(conn, l.producto_id)).get(l.lote_indicado) ?? 0;
    const nuevo = lineas.filter((x) => x.producto_id === l.producto_id && x.lote_indicado === l.lote_indicado).reduce((a, x) => a + aStock(x), 0);
    // Si Stock no responde no se bloquea acá: el cierre decide.
    const motivo = await stock.motivoLote(l.producto_id, l.lote_indicado, redondear(usado + nuevo)).catch(() => null);
    if (motivo) return {
      error: `Lote no disponible: ${l.lote_indicado} de "${l.nombre}" (${motivo}${usado ? `, y ya hay ${usado} en pedidos abiertos` : ''}).`,
      detalle: [{ producto_id: l.producto_id, lote: l.lote_indicado, motivo }],
    };
  }
  return null;
};

module.exports = { disponibles, rechazo };
