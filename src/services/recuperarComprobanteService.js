const pool = require('../config/db');
const wsfeClient = require('../afip/wsfeClient');
const Notificacion = require('../models/notificacionModel');
const logger = require('../utils/logger');

// Comprobante fiscal aprobado al que le faltan datos de emisión (Ventas EX16): se recuperan de ARCA (WSFE). Si no se puede, se alerta al administrador.
// Solo se completa con un comprobante autorizado y del mismo importe: nunca se pisa lo local con el de otra venta.
const recuperarDesdeArca = async (factura) => {
  const clave = `comprobante-incompleto-${factura.id}`;
  const fallo = async (motivo, status = 409) => {
    logger.error(`Comprobante incompleto (factura ${factura.id}): ${motivo}`);
    await Notificacion.crear({ modulo: 'ventas', tipo: 'comprobante_incompleto', severidad: 'alta', roles: ['administrador'], clave,
      mensaje: `La factura ${factura.id} no tiene los datos de emisión completos y no se puede reimprimir. ${motivo}` });
    return { ok: false, status, motivo };
  };
  if (!factura.numero) return fallo('No tiene número de comprobante: no se puede consultar en ARCA.');
  let a;
  try {
    a = await wsfeClient.compConsultar(factura.punto_venta, factura.tipo_comprobante, factura.numero);
  } catch (err) {
    return fallo(`No se pudo consultar a ARCA (${err.message}).`, 502);
  }
  if (!a || a.resultado !== 'A' || !a.cae) return fallo('ARCA no tiene ese comprobante como autorizado.');
  if (a.importe === undefined || Math.round(a.importe * 100) !== Math.round(Number(factura.importe_total) * 100))
    return fallo(`El importe en ARCA (${a.importe ?? 'sin dato'}) no coincide con el local (${factura.importe_total}).`);
  await pool.query('UPDATE facturas SET cae = ?, cae_vencimiento = COALESCE(?, cae_vencimiento) WHERE id = ?', [a.cae, a.caeVencimiento, factura.id]);
  await Notificacion.resolverPorClave(clave, 'Datos recuperados desde ARCA');
  return { ok: true, cae: a.cae };
};

module.exports = { recuperarDesdeArca };
