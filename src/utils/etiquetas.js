// Etiquetas legibles de los códigos que se guardan en la base, compartidas por los controllers y
// los servicios de reportes para que no se dupliquen (antes estaban repetidas en
// facturaController.js y en el frontend).

const TIPO_COMPROBANTE_LABEL = { 1: 'Factura A', 6: 'Factura B', 11: 'Factura C', 3: 'Nota de Crédito A', 8: 'Nota de Crédito B', 13: 'Nota de Crédito C' };

// Versión corta, para columnas angostas (la tabla del historial muestra solo la letra).
const TIPO_COMPROBANTE_LETRA = { 1: 'A', 6: 'B', 11: 'C', 3: 'NC A', 8: 'NC B', 13: 'NC C' };

const METODO_PAGO_LABEL = {
  efectivo: 'Efectivo',
  mixto: 'Mixto',
  tarjeta_debito: 'Tarjeta débito',
  tarjeta_credito: 'Tarjeta crédito',
  transferencia: 'Transferencia',
  otro: 'Otro',
  cuenta_corriente: 'Cuenta corriente',
  vale: 'Vale / Gift card / Puntos',
  cobro_online: 'Cobro online (pasarela)',
  cobro_plataforma: 'Cobro por plataforma',
  compensacion_cambio: 'Compensación por cambio',
};

// El número 0 es la mesa propia de un pedido sin salón: se nombra por su canal.
const CANAL_LABEL = { mostrador: 'Mostrador', para_llevar: 'Para llevar', delivery: 'Delivery', retiro: 'Retiro' };
const nombreMesa = (numero, canal) => (String(numero) === '0' ? (CANAL_LABEL[canal] ?? 'Sin mesa') : `Mesa ${numero}`);

const ESTADO_FACTURA_LABEL = {
  pendiente: 'Pendiente',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  error: 'Error ARCA',
};

// Devuelve la etiqueta del mapa o, si el código no está mapeado, el código crudo (nunca vacío:
// en un reporte contable es peor perder el dato que mostrar un número sin traducir).
const etiqueta = (mapa, valor, fallback = '—') =>
  valor === null || valor === undefined || valor === '' ? fallback : (mapa[valor] ?? String(valor));

module.exports = {
  TIPO_COMPROBANTE_LABEL,
  TIPO_COMPROBANTE_LETRA,
  METODO_PAGO_LABEL,
  ESTADO_FACTURA_LABEL,
  etiqueta,
  nombreMesa,
};
