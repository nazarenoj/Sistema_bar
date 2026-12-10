const crypto = require('crypto');
const pool = require('../config/db');
const puertos = require('../modulos/puertos');
const llamar = require('../modulos/llamar');

// Gift cards vendidas (Ventas RF51, RN77): no son venta ni entran en la factura. Lo que Ventas sabe de ellas sale de sus propios mensajes de emisión.
const redondear2 = (n) => Math.round(Number(n) * 100) / 100;

// Cuánto de estas líneas es gift card.
const importeDe = async (conn, items) => {
  if (!items.length) return 0;
  const [filas] = await conn.query("SELECT id FROM productos WHERE tipo = 'gift_card' AND id IN (?)", [items.map((i) => i.producto_id)]);
  const ids = new Set(filas.map((f) => f.id));
  return redondear2(items.filter((i) => ids.has(i.producto_id)).reduce((a, i) => a + Number(i.cantidad) * Number(i.precio_unitario) - Number(i.importe_descuento ?? 0), 0));
};

// Las que emitió una venta: código, importe, línea y estado ('activa', 'pendiente de activación' o 'anulada').
const deVenta = async (idGlobalVenta, conn = pool) => {
  const [msgs] = await conn.query("SELECT tipo, estado, contenido FROM mensajes_integracion WHERE doc_id_global = ? AND tipo IN ('emision_gift_card', 'reversion_emision') ORDER BY id", [idGlobalVenta]);
  const anuladas = new Set(msgs.filter((m) => m.tipo === 'reversion_emision').flatMap((m) => JSON.parse(m.contenido).codigos ?? []));
  return msgs.filter((m) => m.tipo === 'emision_gift_card').map((m) => {
    const c = JSON.parse(m.contenido);
    return { codigo: c.codigo, importe: c.importe, linea: c.linea, estado: anuladas.has(c.codigo) ? 'anulada' : m.estado === 'confirmado' ? 'activa' : 'pendiente de activación' };
  });
};

const liberar = async (retenciones) => {
  if (!retenciones.length) return;
  const puerto = await puertos.obtener('credito');
  for (const id of retenciones) await puerto.liberarRetencion?.(id)?.catch?.(() => {});
};

// Antes de reintegrar una gift card se le retiene todo el saldo (llamada n.º 2): si ya se usó algo, no alcanza y la devolución se rechaza (RN77.5, EX59).
// Devuelve los códigos a anular, cuánto de lo devuelto es gift card y las retenciones tomadas. `fallar(mensaje)` arma el error.
const retenerParaDevolver = async (conn, idGlobalVenta, itemsDev, fallar) => {
  const emitidas = await deVenta(idGlobalVenta, conn);
  const codigos = [], retenciones = [];
  let importe = 0;
  try {
    for (const item of itemsDev) {
      const delItem = emitidas.filter((g) => g.linea === item.linea);
      if (!delItem.length) continue; // no es una gift card
      let faltan = item.cantidad, motivo = 'ya se usó';
      for (const g of delItem.filter((x) => x.estado !== 'anulada')) {
        if (!faltan) break;
        if (g.estado === 'activa') { // sin activar no se pudo canjear: no hay nada que retener
          const puerto = await puertos.obtener('credito');
          if (!puerto.fidelizacion) throw fallar('Para devolver una gift card tiene que estar activo el módulo Clientes con la fidelización.');
          let r;
          try { r = await llamar(2, 'ventas', async () => puerto.retenerSaldo({ codigo: g.codigo, importe: g.importe, idSolicitud: `devgc-${crypto.randomUUID()}` })); } catch (err) {
            if (err.codigo !== 'LLAMADA_CERRADA') throw err;
            throw fallar('Clientes no respondió: no se puede saber si la gift card se usó. Probá de nuevo en un momento.');
          }
          if (r.valor?.estado !== 'retenida') { motivo = r.valor?.motivo ?? motivo; continue; }
          retenciones.push(r.valor.id_retencion);
        }
        codigos.push(g.codigo);
        faltan--;
      }
      if (faltan) throw fallar(`No se puede devolver "${item.nombre}": la gift card ${motivo.replace(/\.$/, '').replace(/^El instrumento /, '')}.`);
      importe += item.importe;
    }
  } catch (err) {
    await liberar(retenciones);
    throw err;
  }
  return { codigos, importe: redondear2(importe), retenciones };
};

// Los comprobantes fiscales no incluyen las líneas de gift card.
const sinGift = async (items) => {
  if (!items.length) return items;
  const [filas] = await pool.query("SELECT id FROM productos WHERE tipo = 'gift_card' AND id IN (?)", [items.map((i) => i.producto_id)]);
  const ids = new Set(filas.map((f) => f.id));
  return items.filter((i) => !ids.has(i.producto_id));
};

module.exports = { importeDe, deVenta, retenerParaDevolver, liberar, sinGift };
