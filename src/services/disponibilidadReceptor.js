const M = require('../mensajeria/servicio');
const PorSucursal = require('../models/productoSucursalModel');

// Ventas como receptor de la disponibilidad que informa Stock (Stock RF32): pone o quita la marca automática de agotado, que se
// muestra en cocina/barra y no impide agregar el artículo a un pedido (Ventas RN01). Idempotente: fija el estado, no lo alterna.
M.registrarReceptor('ventas', 'disponibilidad_item', async (conn, c) => {
  await PorSucursal.fijar(c.producto_id, { agotado_auto: c.agotado ? 1 : 0 }, conn); // la de la sucursal que informó: el receptor corre en ella
  return { producto_id: c.producto_id, agotado: !!c.agotado };
}, {});
