const { Router } = require('express');
const {
  create, moverMesa, dividir, addProductos, addProductosPorNombre, cerrarPedido, removePedido, removeItem,
  marcarItemEntregado, marcarPedidoEntregado, getHistorial, getReporte, getEstadisticas, getOne, abiertos, modificarItem,
} = require('../controllers/pedidoController');
const { ticketPedido } = require('../controllers/ticketController');

const { requierePermiso } = require('../middleware/requierePermiso');
const { alcanceVentas } = require('../middleware/requiereAlcance');
const Pedido = require('../models/pedidoModel');
const pool = require('../config/db');
const Listas = require('../services/listaPrecioService');
const LoteVenta = require('../services/loteVentaService');
const { guardar } = require('../sucursales/guardia');
const router = Router();
router.param('id', guardar(Pedido.sucursalDe, 'Pedido'));

router.post('/', requierePermiso('ventas.pedidos.operar'), create);
router.get('/historial', requierePermiso('ventas.historial.ver'), getHistorial);
router.get('/estadisticas', requierePermiso('ventas.historial.ver'), getEstadisticas);
router.get('/reporte', requierePermiso('ventas.historial.exportar'), getReporte);
router.get('/abiertos', requierePermiso('ventas.pedidos.operar'), abiertos);
// Lotes para elegir al agregar un producto (Ventas RF48): los ve quien toma pedidos, sin permisos de Stock.
router.get('/lotes/:productoId', requierePermiso('ventas.pedidos.operar'), async (req, res, next) => {
  const id = Number(req.params.productoId);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'El producto debe ser un entero positivo.' });
  try { res.json(await LoteVenta.disponibles(pool, id)); } catch (err) { next(err); }
});
// Un pedido ya cobrado fuera del alcance no se abre; los abiertos se siguen operando.
const dentroDelAlcance = async (req, res, next) => {
  try {
    const cond = await alcanceVentas(req);
    const id = Number(req.params.id);
    if (cond && Number.isInteger(id) && !(await Pedido.pedidoEnAlcance(id, cond))) return res.status(404).json({ error: `Pedido con id ${id} no encontrado.` });
    next();
  } catch (err) { next(err); }
};
router.get('/:id', requierePermiso('ventas.pedidos.operar'), dentroDelAlcance, getOne);
router.get('/:id/ticket', requierePermiso('ventas.pedidos.operar'), dentroDelAlcance, ticketPedido);
router.post('/:id/productos', requierePermiso('ventas.pedidos.operar'), addProductos);
router.post('/:id/productos/nombre', requierePermiso('ventas.pedidos.operar'), addProductosPorNombre);
router.post('/:id/cerrar', requierePermiso('ventas.cuenta.cobrar'), cerrarPedido);
router.patch('/:id/mesa', requierePermiso('ventas.pedidos.operar'), moverMesa);
router.post('/:id/dividir', requierePermiso('ventas.pedidos.operar'), dividir);
router.patch('/:id/entregado', requierePermiso('ventas.pedidos.operar'), marcarPedidoEntregado);
router.patch('/:id/productos/:itemId/entregado', requierePermiso('ventas.pedidos.operar'), marcarItemEntregado);
// Quitar un ítem ya enviado a producción pide además el permiso propio (con autorización de supervisor si el rol no lo tiene permitido).
const siEnviado = async (req, res, next) => {
  try {
    const [[it]] = await pool.query('SELECT enviado_at FROM pedido_productos WHERE id = ?', [req.params.itemId]);
    return it?.enviado_at ? requierePermiso('ventas.pedidos.quitar_enviado')(req, res, next) : next();
  } catch (err) { next(err); }
};
// Bajar la cantidad es anular unidades: pide el permiso de anular.
const siReduce = async (req, res, next) => {
  try {
    const [[it]] = await pool.query('SELECT cantidad FROM pedido_productos WHERE id = ?', [req.params.itemId]);
    return it && req.body.cantidad < it.cantidad ? requierePermiso('ventas.pedidos.anular')(req, res, next) : next();
  } catch (err) { next(err); }
};
router.patch('/:id/productos/:itemId', requierePermiso('ventas.pedidos.operar'), siReduce, modificarItem);
router.delete('/:id/productos/:itemId', requierePermiso('ventas.pedidos.anular'), siEnviado, removeItem);
// Identificar al cliente del pedido (cliente_id o null para quitarlo): aplica su lista de precios si tiene una vigente (Ventas RN81).
router.put('/:id/cliente', requierePermiso('ventas.pedidos.operar'), async (req, res, next) => {
  const cid = req.body?.cliente_id ?? null;
  if (cid !== null && !Number.isInteger(cid)) return res.status(400).json({ error: '"cliente_id" debe ser un entero o null.' });
  try { res.json(await Listas.asignarCliente(Number(req.params.id), cid)); } catch (err) {
    if (err instanceof Listas.ListaInvalida) return res.status(err.status).json({ error: err.message });
    next(err);
  }
});
// Borrar una silla con algo ya enviado pide lo mismo que quitar ese ítem.
const sillaConEnviados = async (req, res, next) => {
  try {
    const [[it]] = await pool.query('SELECT 1 AS si FROM pedido_productos WHERE pedido_id = ? AND enviado_at IS NOT NULL LIMIT 1', [req.params.id]);
    return it ? requierePermiso('ventas.pedidos.quitar_enviado')(req, res, next) : next();
  } catch (err) { next(err); }
};
router.delete('/:id', requierePermiso('ventas.pedidos.anular'), sillaConEnviados, removePedido);

module.exports = router;
