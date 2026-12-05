const pool = require('../config/db');
const Consultas = require('../modulos/consultas');
const Costos = require('./costoService');
const Sucursal = require('../sucursales/contexto');

// Lo que Stock responde a Contable (llamada n.º 18): el inventario valorizado y el movimiento de un documento de origen.
// La contabilidad es de la empresa: entra el inventario de todas sus sucursales, también las dadas de baja.
Consultas.registrar('stock', 'inventario', async () => {
  const empresa = await Sucursal.empresaId();
  let total = 0;
  const items = [];
  for (const s of (await Sucursal.todas()).filter((x) => x.empresa_id === empresa)) {
    const v = await Sucursal.dentroDe(s, () => Costos.valorizado({}));
    total += v.total;
    items.push(...v.items);
  }
  const distintos = (l) => new Set(l.map((i) => `${i.tipo}:${i.item_id}`)).size;
  return { total: Costos.redondear(total), items: distintos(items), sin_costo: distintos(items.filter((i) => i.cantidad_sin_costo !== 0)) };
});

Consultas.registrar('stock', 'documento', async ({ id }) => {
  const [[m]] = await pool.query('SELECT COUNT(*) AS movimientos, MIN(motivo) AS motivo, SUM(-cantidad * COALESCE(costo_unitario, 0)) AS valor FROM stock_movimientos WHERE documento = ?', [id]);
  return Number(m.movimientos) ? { tipo: 'movimientos_de_stock', id_global: id, movimientos: Number(m.movimientos), motivo: m.motivo, valor: Math.round(Number(m.valor) * 100) / 100 } : null;
});
