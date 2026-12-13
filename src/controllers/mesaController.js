const pool = require('../config/db');
const Mesa = require('../models/mesaModel');
const Sucursal = require('../sucursales/contexto');
const Pedido = require('../models/pedidoModel');
const Producto = require('../models/productoModel');
const puertos = require('../modulos/puertos');
const Factura = require('../models/facturaModel');
const Venta = require('../services/ventaService');
const Devolucion = require('../services/devolucionService');
const GiftCards = require('../services/giftCardService');
const Promociones = require('../services/promocionService');
const { validarAutorizacion, permisosDe } = require('../middleware/requierePermiso');
const Descuentos = require('../services/descuentoService');
const Funciones = require('../funciones/servicio');
const { auditar } = require('../utils/auditar');
const Mensajeria = require('../mensajeria/servicio');
const Caea = require('../services/caeaService');
const afipService = require('../services/afipService');
const afipConfig = require('../config/afipConfig');
const logger = require('../utils/logger');

const getAll = async (req, res) => {
  const salon_id = parseInt(req.query.salon_id, 10);
  if (isNaN(salon_id))
    return res.status(400).json({ error: 'El parámetro "salon_id" es obligatorio y debe ser un entero.' });

  try {
    res.json(await Mesa.getAll(salon_id));
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const todas = async (req, res, next) => {
  try { res.json(await Mesa.getTodas()); } catch (err) { next(err); }
};

const create = async (req, res) => {
  const { numero_mesa, salon_id } = req.body;

  if (numero_mesa === undefined || numero_mesa === null)
    return res.status(400).json({ error: 'El campo "numero_mesa" es obligatorio.' });
  if (!Number.isInteger(numero_mesa) || numero_mesa <= 0)
    return res.status(400).json({ error: '"numero_mesa" debe ser un entero positivo.' });
  if (!Number.isInteger(salon_id))
    return res.status(400).json({ error: 'El campo "salon_id" es obligatorio y debe ser un entero.' });

  try {
    const mesa = await Mesa.create(numero_mesa, salon_id);
    res.status(201).json(mesa);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(400).json({ error: `Ya existe la mesa número ${numero_mesa}.` });
    if (err.code === 'SALON_NO_ENCONTRADO')
      return res.status(404).json({ error: err.message });
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// Una silla que se cobra mientras quedan otras abiertas es una cuenta propia: se le da una sesión que ninguna otra cuenta de la
// mesa use (venta y factura son únicas por mesa y sesión). Se busca hacia atrás para no chocar con una cuenta que se abra después.
const separarSesion = async (conn, mesaId, pedidoId) => {
  for (let s = 1; ; s++) {
    const [[usada]] = await conn.query(
      `SELECT EXISTS(SELECT 1 FROM pedidos x WHERE x.mesa_id = p.mesa_id AND x.sesion_apertura = DATE_SUB(p.sesion_apertura, INTERVAL ? SECOND))
           OR EXISTS(SELECT 1 FROM ventas v WHERE v.mesa_id = p.mesa_id AND v.sesion_apertura = DATE_SUB(p.sesion_apertura, INTERVAL ? SECOND))
           OR EXISTS(SELECT 1 FROM facturas f WHERE f.mesa_id = p.mesa_id AND f.sesion_apertura = DATE_SUB(p.sesion_apertura, INTERVAL ? SECOND)) AS si
       FROM pedidos p WHERE p.id = ? AND p.mesa_id = ?`, [s, s, s, pedidoId, mesaId]);
    if (!usada.si) {
      await conn.query('UPDATE pedidos SET sesion_apertura = DATE_SUB(sesion_apertura, INTERVAL ? SECOND) WHERE id = ?', [s, pedidoId]);
      const [[p]] = await conn.query('SELECT * FROM pedidos WHERE id = ?', [pedidoId]);
      return p;
    }
  }
};

// El descuento manual pide su permiso: «permitido» pasa y «requiere autorización» necesita un supervisor.
const autorizarDescuento = async (req) => {
  const permiso = 'ventas.descuentos.aplicar';
  const nivel = (await permisosDe(req)).niveles[permiso] ?? 'denegado';
  if (nivel === 'permitido') return { ok: true, supervisor: null };
  if (nivel === 'requiere_autorizacion') return { permiso, ...(await validarAutorizacion(req, permiso)) };
  await auditar(req, { modulo: 'permisos', accion: 'acceso_denegado', resultado: 'denegado', entidad: 'permiso', entidad_id: permiso, detalle: 'descuento manual' });
  return { ok: false, status: 403, codigo: 'SIN_PERMISO', error: 'No tenés permiso para aplicar descuentos ni recargos.', permiso };
};

// Cierra la cuenta de una mesa o, con `pedidoId`, solo la de esa silla: el cobro es el mismo en los dos casos.
const cerrar = async (req, res, id, pedidoId = null) => {
  if (isNaN(id))
    return res.status(400).json({ error: 'El parámetro "id" debe ser un entero válido.' });

  const { metodo_pago, tipo_comprobante, doc_tipo, doc_nro, condicion_iva_receptor_id, receptor_nombre, domicilio_receptor } = req.body;

  // Pago simple (`metodo_pago`: el total en una sola forma) o mixto (`pagos`: [{ forma, importe, referencia?, recibido? }]).
  if (!Array.isArray(req.body.pagos) && typeof metodo_pago !== 'string')
    return res.status(400).json({ error: 'Indicá "metodo_pago" o la lista "pagos".' });

  // Modalidad del comprobante: CAE (por defecto), CAEA (sin ARCA en línea) o no fiscal (queda pendiente de facturación).
  const modalidad = req.body.modalidad ?? 'cae';
  if (!['cae', 'caea', 'no_fiscal'].includes(modalidad))
    return res.status(400).json({ error: '"modalidad" debe ser cae, caea o no_fiscal.' });
  const tipoNoFiscal = modalidad === 'no_fiscal' ? (req.body.tipo_no_fiscal ?? 'ticket') : null;
  if (tipoNoFiscal && !Venta.TIPOS_NO_FISCAL.includes(tipoNoFiscal))
    return res.status(400).json({ error: `"tipo_no_fiscal" debe ser uno de: ${Venta.TIPOS_NO_FISCAL.join(', ')}.` });

  // Facturar es opcional: si "tipo_comprobante" viene null/undefined, la cuenta se cierra sin
  // emitir comprobante fiscal (sin fila en `facturas` ni llamado a ARCA), para no bloquear el
  // cierre si el dueño/empleado decide no facturar esa cuenta o si ARCA está fuera de servicio.
  let facturar = modalidad !== 'no_fiscal' && tipo_comprobante !== null && tipo_comprobante !== undefined;

  // Devolución con cambio (Ventas RF50): lo que trae el cliente paga esta venta; se cobra o se reintegra solo la diferencia.
  const cambio = req.body.cambio ?? null;
  if (cambio && pedidoId !== null) return res.status(400).json({ error: 'Un cambio se cobra cerrando la cuenta completa.' });

  if (facturar) {
    const tiposValidos = afipService.TIPOS_VALIDOS_POR_CONDICION[afipConfig.condicionIvaEmisor];
    if (!Number.isInteger(tipo_comprobante) || !tiposValidos.includes(tipo_comprobante))
      return res.status(400).json({
        error: `"tipo_comprobante" inválido para la condición IVA configurada (${afipConfig.condicionIvaEmisor}). ` +
          `Válidos: ${tiposValidos.map((t) => afipService.TIPOS_COMPROBANTE[t]).join(', ')}.`,
      });
    if (!Number.isInteger(doc_tipo))
      return res.status(400).json({ error: '"doc_tipo" es obligatorio (80=CUIT, 96=DNI, 99=Consumidor Final).' });
    if (doc_nro === undefined || doc_nro === null || doc_nro === '')
      return res.status(400).json({ error: '"doc_nro" es obligatorio (usar "0" para consumidor final).' });
    // ARCA rechaza (error 10015) cualquier DocTipo distinto de 99 con DocNro <= 0.
    if (doc_tipo !== 99 && (!/^\d+$/.test(String(doc_nro)) || Number(doc_nro) <= 0))
      return res.status(400).json({ error: 'Para "doc_tipo" distinto de 99 (Consumidor Final), "doc_nro" debe ser un número mayor a 0.' });
    if (!Number.isInteger(condicion_iva_receptor_id))
      return res.status(400).json({ error: '"condicion_iva_receptor_id" es obligatorio y debe ser un entero.' });
  }

  let supervisorDescuento = null;
  if (req.body.descuento) {
    try { Descuentos.validar(req.body.descuento); } catch (err) { return res.status(400).json({ error: err.message, codigo: 'DESCUENTO_INVALIDO' }); }
    const a = await autorizarDescuento(req);
    if (!a.ok) return res.status(a.status).json({ error: a.error, codigo: a.codigo, permiso: a.permiso });
    supervisorDescuento = a.supervisor?.id ?? null;
  }

  const conn = await pool.getConnection();
  let quedanAbiertos = false, descuento = null;
  let mesa, pedidoIds, totalAcumulado, factura, venta, metodoPago, idCompromiso, credito, canjes = [], premioAplicado = null, turnoVerif = { turnoNoVerificado: false };
  let importeFiscal, devCambio = null;
  try {
    await conn.beginTransaction();

    // Bloquea la fila de la mesa para evitar cierres concurrentes
    const [mesaRows] = await conn.query('SELECT * FROM mesas WHERE id = ? AND salon_id IN (SELECT id FROM salones WHERE sucursal_id = ?) FOR UPDATE', [id, await Sucursal.id()]);
    if (!mesaRows.length) {
      await conn.rollback();
      return res.status(404).json({ error: `Mesa con id ${id} no encontrada.` });
    }

    mesa = mesaRows[0];
    if (mesa.ticket_pendiente) {
      await conn.rollback();
      return res.status(400).json({ error: 'Esta mesa tiene un ticket pendiente de imprimir o descargar. Resolvé eso antes de cerrar la cuenta.' });
    }
    if (mesa.estado === 'libre') {
      await conn.rollback();
      return res.status(400).json({ error: 'La mesa ya está libre. No hay cuenta activa que cerrar.' });
    }

    let pedidosActivos = await Pedido.getActivosConDatosByMesa(id, conn);
    if (!pedidosActivos.length) {
      await conn.rollback();
      return res.status(400).json({ error: 'No hay pedidos activos en esta mesa.' });
    }
    // Número de silla tal como se ve en pantalla al cobrar; queda en cada línea de la venta (filtro del registro, RF20).
    const sillas = new Map(pedidosActivos.map((p, i) => [p.id, i + 1]));
    if (pedidoId !== null) {
      const silla = pedidosActivos.find((p) => p.id === pedidoId);
      if (!silla) {
        await conn.rollback();
        return res.status(400).json({ error: 'Este pedido ya está cerrado.' });
      }
      if (!(await Pedido.getItems(pedidoId, conn)).length) {
        await conn.rollback();
        return res.status(400).json({ error: 'No se puede cerrar un pedido sin productos. Eliminalo en su lugar.' });
      }
      quedanAbiertos = pedidosActivos.length > 1;
      const mismaCuenta = pedidosActivos.some((p) => p.id !== pedidoId && +p.sesion_apertura === +silla.sesion_apertura);
      pedidosActivos = [mismaCuenta ? await separarSesion(conn, id, pedidoId) : silla];
    }

    pedidoIds = pedidosActivos.map(p => p.id);
    // El cliente puede venir en el cierre o haberse identificado antes en el pedido (Ventas RN81).
    const [[delPedido]] = await conn.query('SELECT cliente_id FROM pedidos WHERE id IN (?) AND cliente_id IS NOT NULL LIMIT 1', [pedidoIds]);
    const clienteId = req.body.cliente_id ?? delPedido?.cliente_id ?? null;
    // Las promociones se evalúan al cobrar y dejan su descuento en cada línea (Ventas RN33); con pago mixto no rige la de forma de pago.
    const formaPromo = Array.isArray(req.body.pagos) ? (req.body.pagos.length === 1 ? req.body.pagos[0].forma : null) : metodo_pago;
    await Promociones.aplicar(conn, pedidoIds, { formaPago: formaPromo, clave: `cuenta:${id}:${pedidosActivos[0].sesion_apertura}`, socio: await Venta.esSocioLocal(clienteId, conn) }); // promociones para socios (Clientes RN30)
    premioAplicado = await Venta.aplicarPremio(conn, pedidoIds, { clienteId: clienteId, premio: req.body.premio_sellos }); // premio de sellos (Clientes RF24)
    await Descuentos.aplicarForma(conn, pedidoIds, formaPromo); // antes del descuento manual, igual que en la vista previa; con pago mixto no rige
    if (req.body.descuento) descuento = await Descuentos.aplicar(conn, pedidoIds, req.body.descuento);
    totalAcumulado = await Pedido.getTotalAcumulado(pedidoIds, conn);
    const items = await Pedido.getItemsByPedidoIds(pedidoIds, conn);
    // Las gift cards no entran en la factura (Ventas RN77): una cuenta que es solo gift cards no se factura.
    const importeGift = await GiftCards.importeDe(conn, items);
    importeFiscal = Math.round((totalAcumulado - importeGift) * 100) / 100;
    if (importeFiscal <= 0) facturar = false; // solo gift cards, o un premio que cubre toda la cuenta

    let original = null, autorizadoCambio = null, compensacion = 0;
    if (cambio) {
      if (importeGift > 0) throw new Venta.PagoInvalido('Una gift card no se entrega como cambio: vendela aparte.');
      original = await Venta.obtener(String(cambio.venta_id_global ?? ''), { deLaEmpresa: true });
      if (!original) throw new Devolucion.DevolucionInvalida('La venta de lo que se devuelve no existe.');
      if (await Devolucion.necesitaAutorizacion(original, cambio.reintegro)) {
        const a = await validarAutorizacion(req, 'ventas.devoluciones.crear');
        if (!a.ok) throw Object.assign(new Devolucion.DevolucionInvalida('Devolver con otra forma de pago exige la autorización de un supervisor.'), { status: a.status, codigo: a.codigo });
        autorizadoCambio = a.supervisor.id;
      }
      compensacion = Math.min(Devolucion.valorDe(original, cambio.items), totalAcumulado);
    }
    const aCobrar = Math.round((totalAcumulado - compensacion) * 100) / 100;

    // Las reglas del receptor (tipo A, tope de consumidor final) se miran antes de cerrar la cuenta, no después.
    if (facturar && modalidad === 'caea' && !(await Caea.vigente(afipConfig.puntoVenta)))
      throw Object.assign(new Error('No hay un CAEA vigente: emití como no fiscal o esperá a recuperar la conexión.'), { status: 409, codigo: 'SIN_CAEA' });
    if (facturar) await afipService.validarReceptor({ tipoComprobante: tipo_comprobante, docTipo: doc_tipo, condicionIvaReceptorId: condicion_iva_receptor_id, importeTotal: importeFiscal });

    // "Sin disponible" no se cierra (RN63); si Stock no responde en 3 s, solo con la autorización de un supervisor.
    idCompromiso = await Venta.comprometerStock(items, { idSolicitud: req.get('X-ID-Solicitud'), userId: req.usuario?.sub ?? null, autorizar: () => validarAutorizacion(req, 'ventas.cuenta.cobrar') });

    if (pedidoId === null) await Pedido.cerrarPedidosMesa(id, conn);
    else await Pedido.cerrarPedidoIndividual(pedidoId, conn);
    // En un cambio sin diferencia a favor del local no hay nada que cobrar.
    const pagos = (cambio || premioAplicado) && aCobrar <= 0 ? [] : await Venta.validarPagos(conn, Array.isArray(req.body.pagos) ? req.body.pagos : [{ forma: metodo_pago, importe: aCobrar }], aCobrar);
    if (importeGift > 0 && pagos.some((p) => p.forma === 'vale')) throw new Venta.PagoInvalido('Una gift card no se puede pagar con «Vale / Gift card / Puntos».');
    if (compensacion > 0) pagos.unshift({ forma: 'compensacion_cambio', importe: compensacion, referencia: null, recibido: null, vuelto: 0 });
    turnoVerif = await Venta.verificarTurno(pagos, { terminalId: req.usuario?.terminal_id ?? null, autorizar: () => validarAutorizacion(req, 'ventas.cuenta.cobrar') }); // turno de caja para cobrar en efectivo (Financiero RN04)
    // Venta a cuenta corriente: veredicto y reserva de crédito de Clientes antes de cerrar (Ventas RF16, Clientes RF12, RF26); el débito viaja con la venta.
    credito = await Venta.reservarCredito(pagos, { clienteId: clienteId, idSolicitud: req.get('X-ID-Solicitud') ?? `cuenta:${id}:${pedidosActivos[0].sesion_apertura}`, userId: req.usuario?.sub ?? null,
      autorizar: () => validarAutorizacion(req, 'ventas.credito.autorizar'), motivoContingencia: req.body.motivo_contingencia, moneda: String(req.body.cuenta_moneda ?? 'ARS').toUpperCase() });
    canjes = await Venta.retenerCanjes(pagos, { clienteId: clienteId, idSolicitud: req.get('X-ID-Solicitud') ?? `cuenta:${id}:${pedidosActivos[0].sesion_apertura}` }); // retención de saldo de vales, gift cards y puntos
    metodoPago = Venta.metodoResumen(pagos);
    await Pedido.setMetodoPago(id, pedidosActivos[0].sesion_apertura, metodoPago, conn);
    // La venta y los mensajes de sus efectos se graban en esta misma transacción (Ventas RN58).
    venta = await Venta.registrar(conn, {
      mesa_id: id, sesion_apertura: pedidosActivos[0].sesion_apertura, items: items.map((i) => ({ ...i, silla: pedidosActivos[0].modalidad === 'salon' ? sillas.get(i.pedido_id) : undefined })), total: totalAcumulado, pagos,
      idSolicitud: req.get('X-ID-Solicitud'), userId: req.usuario?.sub ?? null, tipoNoFiscal,
      modalidad: pedidosActivos[0].modalidad, mozoId: pedidosActivos[0].mozo_id, idCompromiso, credito,
      fid: clienteId ? { clienteId, premio: premioAplicado } : null, clienteId, terminalId: req.usuario?.terminal_id ?? null, turnoNoVerificado: turnoVerif.turnoNoVerificado,
    });
    // La mesa sigue "ocupada": recién se libera cuando se confirma que se imprimió/descargó el
    // comprobante (ver confirmarTicket), para no dejar la mesa disponible sin haberlo entregado.
    if (!quedanAbiertos) await Mesa.setTicketPendiente(id, true, conn);
    if (descuento) await conn.query('INSERT INTO descuentos_manuales (venta_id_global, tipo, valor, importe, motivo, user_id, autorizado_por) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [venta.id_global, descuento.tipo, descuento.valor, descuento.importe, descuento.motivo, req.usuario?.sub ?? null, supervisorDescuento]);

    // Se crea la fila de facturas ya dentro de la transacción (estado 'pendiente'), aunque ARCA
    // todavía no respondió: así no se pierde el método de pago ni la trazabilidad si el pedido a
    // ARCA falla más abajo. Si se eligió no facturar, directamente no se crea esta fila.
    if (facturar) {
      factura = await Factura.create({
        mesa_id: id,
        sesion_apertura: pedidosActivos[0].sesion_apertura,
        metodo_pago: metodoPago,
        tipo_comprobante,
        punto_venta: afipConfig.puntoVenta,
        doc_tipo,
        doc_nro: String(doc_nro),
        condicion_iva_receptor_id,
        receptor_nombre: receptor_nombre || null,
        domicilio_receptor: domicilio_receptor || null,
        importe_total: importeFiscal,
        entorno: afipConfig.entorno,
        creado_por: req.usuario?.sub ?? null,
        modalidad: modalidad === 'caea' ? 'CAEA' : 'CAE',
      }, conn);
    }

    // La devolución de lo que trae va en la misma transacción: si no se puede devolver, tampoco queda la venta nueva.
    if (cambio) devCambio = await Devolucion.devolver(original.id_global,
      { items: cambio.items, motivo: cambio.motivo, reingreso: cambio.reingreso, reintegro: cambio.reintegro, series: cambio.series, cliente_id: clienteId },
      { idSolicitud: req.get('X-ID-Solicitud'), userId: req.usuario?.sub, autorizadoPor: autorizadoCambio ?? req.autorizadoPor?.id ?? null, terminalId: req.usuario?.terminal_id ?? null,
        autorizar: () => validarAutorizacion(req, 'ventas.devoluciones.crear'), conn, cambio: { venta_id_global: venta.id_global, compensacion } });

    await conn.commit();
    Mensajeria.despertar();
  } catch (err) {
    await conn.rollback();
    await Venta.liberarCompromiso(idCompromiso);
    await Venta.liberarCredito(credito);
    await Venta.liberarCanjes(canjes); // la venta no se confirmó: el saldo retenido vuelve // la venta no se confirmó: la reserva de crédito se libera
    await Venta.liberarSeries(req.get('X-ID-Solicitud')); // la venta no se confirmó: lo comprometido se libera
    if (['SIN_DISPONIBLE', 'STOCK_NO_RESPONDE', 'LOTE_NO_DISPONIBLE', 'SERIE_NO_DISPONIBLE'].includes(err.codigo)) return res.status(409).json({ error: err.message, codigo: err.codigo, detalle: err.detalle });
    if (['CREDITO_BLOQUEADO', 'CREDITO_REQUIERE_AUTORIZACION', 'CREDITO_NO_RESPONDE', 'CLIENTE_NO_IDENTIFICADO', 'CUENTA_CORRIENTE_NO_DISPONIBLE', 'CANJE_NO_DISPONIBLE', 'SALDO_INSUFICIENTE', 'INSTRUMENTO_RECHAZADO', 'PREMIO_NO_DISPONIBLE', 'COTIZACION_NO_DISPONIBLE', 'SIN_TURNO_ABIERTO', 'TURNO_NO_VERIFICADO'].includes(err.codigo)) return res.status(err.status ?? 409).json({ error: err.message, codigo: err.codigo, detalle: err.detalle });
    if (err instanceof Devolucion.DevolucionInvalida) return res.status(err.status ?? 400).json({ error: err.message, codigo: err.codigo ?? 'DEVOLUCION_INVALIDA' });
    if (err instanceof Descuentos.DescuentoInvalido) return res.status(400).json({ error: err.message, codigo: 'DESCUENTO_INVALIDO' });
    if (err instanceof Venta.PagoInvalido) return res.status(400).json({ error: err.message, codigo: err.codigo ?? 'PAGO_INVALIDO' });
    if (['SIN_CAEA', 'ARCA_SIN_CONFIGURAR'].includes(err.codigo)) return res.status(409).json({ error: err.message, codigo: err.codigo });
    if (err.status === 400) return res.status(400).json({ error: err.message, codigo: 'RECEPTOR_INVALIDO' });
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    return res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  } finally {
    conn.release();
  }

  // Fuera de la transacción y en su propio try/catch: si ARCA está caído, la cuenta ya quedó
  // cerrada igual (no hay rollback posible ni deseable acá). La factura queda 'error' y se puede
  // reintentar después desde el historial, sin bloquear la operación del local.
  if (facturar) {
    try {
      const emitir = modalidad === 'caea' ? afipService.emitirConCaea : afipService.emitirFactura;
      const resultado = await emitir({
        tipoComprobante: tipo_comprobante,
        docTipo: doc_tipo,
        docNro: String(doc_nro),
        condicionIvaReceptorId: condicion_iva_receptor_id,
        importeTotal: importeFiscal,
        idIntento: req.get('X-ID-Solicitud'),
        facturaId: factura.id,
      });
      await Factura.updateResultado(factura.id, resultado);
    } catch (err) {
      logger.error(`${req.method} ${req.originalUrl} - ARCA rechazó la factura ${factura.id} (mesa ${id}): ${err.message}`, { stack: err.stack });
      await Factura.updateResultado(factura.id, {
        estado: 'error',
        numero: null,
        cae: null,
        caeVencimiento: null,
        importeNeto: 0,
        importeIva: 0,
        importeTotal: importeFiscal,
        observaciones: err.message,
      });
    }
  }

  // Primero la factura de la venta nueva y, con ella autorizada, la nota de crédito de lo devuelto (RF50, EX61).
  let notaCredito = null;
  if (devCambio) notaCredito = await devCambio.emitirNotaCredito({
    idIntento: `nc:${req.get('X-ID-Solicitud') ?? venta.id_global}`.slice(0, 64),
    pendiente: facturar && (await Factura.getById(factura.id)).estado !== 'aprobada' ? 'Nota de crédito pendiente: primero tiene que autorizarse la factura de la venta nueva.' : null,
  });

  if (descuento) await auditar(req, { modulo: 'ventas', accion: descuento.importe < 0 ? 'recargo_manual' : 'descuento_manual', entidad: 'venta', entidad_id: venta.id_global, detalle: `$${Math.abs(descuento.importe).toFixed(2)}: ${descuento.motivo}` });

  res.json({
    message: quedanAbiertos ? 'Silla cobrada.' : `Cuenta cerrada para la mesa ${mesa.numero_mesa}. Imprimí o descargá el comprobante para liberarla.`,
    mesa_id: id,
    pedidos_cerrados: pedidoIds.length,
    total_acumulado: totalAcumulado,
    total: totalAcumulado,
    ...(pedidoId !== null && { pedido_id: pedidoId }),
    ...(descuento && (descuento.importe < 0 ? { recargo: -descuento.importe } : { descuento: descuento.importe })),
    ticket_pendiente: !quedanAbiertos,
    venta_id_global: venta.id_global,
    ...(venta.gift_cards.length && { gift_cards: venta.gift_cards }),
    ...(devCambio && { cambio: { devolucion: devCambio.devolucion, reintegros: devCambio.reintegros, nota_credito: notaCredito } }),
    ...(tipoNoFiscal && { no_fiscal: { tipo: tipoNoFiscal, numero: venta.numero_no_fiscal } }),
    factura: factura ? await Factura.getById(factura.id) : null,
  });
};

const cerrarCuenta = (req, res) => cerrar(req, res, parseInt(req.params.id, 10));

// Lo que se va a cobrar si se confirma ahora (con las promociones vigentes), para repartir pagos y ver el efecto del descuento.
const totalCobro = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  try {
    let pedidos = await Pedido.getActivosConDatosByMesa(id);
    if (req.query.pedido_id) pedidos = pedidos.filter((p) => p.id === Number(req.query.pedido_id));
    if (!pedidos.length) return res.status(400).json({ error: 'No hay pedidos activos para cobrar.' });
    const ids = pedidos.map((p) => p.id);
    const items = await Pedido.getItemsByPedidoIds(ids);
    const bruto = items.reduce((a, i) => a + Math.round(i.cantidad * i.precio_unitario * 100), 0) / 100;
    const clienteId = Number(req.query.cliente_id) || pedidos.find((p) => p.cliente_id)?.cliente_id || null;
    const promos = (await Funciones.estaActiva('VEN-PROMOS'))
      ? await Promociones.simular(ids, { formaPago: req.query.forma_pago || null, socio: await Venta.esSocioLocal(clienteId) })
      : { descuento: 0, aplicadas: [] };
    const premio = req.query.premio_regla_id ? await Venta.calcularPremio(items, { clienteId, premio: { regla_id: Number(req.query.premio_regla_id) } }) : null;
    const neto = Math.max(Math.round((bruto - promos.descuento - (premio?.monto ?? 0)) * 100), 0);
    const ajuste = await Descuentos.ajusteForma(pool, req.query.forma_pago, neto);
    res.json({ bruto, promociones: promos.aplicadas, descuento_promociones: promos.descuento, total: (neto + (ajuste?.centavos ?? 0)) / 100, cliente_id: clienteId,
      ...(premio && { premio: { nombre: premio.nombre, importe: premio.monto } }),
      ...(ajuste && { ajuste_forma_pago: { nombre: ajuste.nombre, porcentaje: ajuste.porcentaje, importe: ajuste.centavos / 100 } }) });
  } catch (err) {
    if (err.codigo === 'PREMIO_NO_DISPONIBLE') return res.status(409).json({ error: err.message, codigo: err.codigo });
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// Se llama después de imprimir o descargar el ticket de una cuenta ya cerrada: recién en este
// momento la mesa pasa a "libre" y queda disponible para nuevos pedidos.
const confirmarTicket = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id))
    return res.status(400).json({ error: 'El parámetro "id" debe ser un entero válido.' });

  try {
    const mesa = await Mesa.getById(id);
    if (!mesa)
      return res.status(404).json({ error: `Mesa con id ${id} no encontrada.` });
    if (!mesa.ticket_pendiente)
      return res.status(400).json({ error: 'Esta mesa no tiene ningún ticket pendiente.' });

    await Mesa.setTicketPendiente(id, false);
    await Mesa.updateEstado(id, 'libre');
    if (mesa.es_virtual) await pool.query('UPDATE mesas SET activa = 0 WHERE id = ?', [id]); // mesa de un pedido sin salón: no vuelve a usarse

    res.json({ message: `Mesa ${mesa.numero_mesa} liberada.`, mesa_id: id });
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const remove = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id))
    return res.status(400).json({ error: 'El parámetro "id" debe ser un entero válido.' });

  try {
    const mesa = await Mesa.getById(id);
    if (!mesa)
      return res.status(404).json({ error: `Mesa con id ${id} no encontrada.` });

    if (mesa.estado !== 'libre')
      return res.status(400).json({ error: `No se puede eliminar la mesa ${mesa.numero_mesa}: tiene una cuenta abierta o un ticket pendiente de imprimir/descargar.` });
    if (await Mesa.hasGrupo(id))
      return res.status(400).json({ error: `No se puede eliminar la mesa ${mesa.numero_mesa}: está combinada con otra. Separalas primero.` });

    // No borra el registro: lo desactiva para no perder los pedidos históricos que la referencian.
    await Mesa.remove(id);
    res.json({ message: `Mesa ${mesa.numero_mesa} eliminada correctamente.` });
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// Devuelve TODOS los pedidos activos de la mesa (una mesa puede tener varios pedidos abiertos a la vez),
// cada uno con sus items, más la hora en que se abrió la cuenta (el primer pedido activo).
const getPedidosActivos = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id))
    return res.status(400).json({ error: 'El parámetro "id" debe ser un entero válido.' });

  try {
    const mesa = await Mesa.getById(id);
    if (!mesa)
      return res.status(404).json({ error: `Mesa con id ${id} no encontrada.` });

    const pedidoRows = await Pedido.getActivosConDatosByMesa(id);

    if (!pedidoRows.length)
      return res.json({ pedidos: [], hora_apertura: null, total_acumulado: 0 });

    const pedidoIds = pedidoRows.map(p => p.id);
    const items = await Pedido.getItemsByPedidoIds(pedidoIds);

    const pedidos = pedidoRows.map(p => {
      const itemsPedido = items.filter(i => i.pedido_id === p.id);
      const subtotal = itemsPedido.reduce((sum, item) => sum + Number(item.subtotal), 0);
      const entregado = itemsPedido.length > 0 && itemsPedido.every(item => item.entregado);
      return { ...p, items: itemsPedido, subtotal: Math.round(subtotal * 100) / 100, entregado };
    });
    for (const p of pedidos.filter((x) => x.cliente_id)) {
      const [[c]] = await pool.query('SELECT razon_social FROM ventas_clientes_copia WHERE cliente_id = ?', [p.cliente_id]);
      p.cliente = c?.razon_social ?? null;
    }

    const total_acumulado = pedidos.reduce((sum, p) => sum + p.subtotal, 0);

    res.json({
      pedidos,
      hora_apertura: pedidoRows[0].fecha_creacion,
      total_acumulado: Math.round(total_acumulado * 100) / 100,
    });
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const updatePosicion = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id))
    return res.status(400).json({ error: 'El parámetro "id" debe ser un entero válido.' });

  const { pos_x, pos_y } = req.body;
  if (!Number.isInteger(pos_x) || !Number.isInteger(pos_y))
    return res.status(400).json({ error: '"pos_x" y "pos_y" deben ser enteros.' });

  try {
    const mesa = await Mesa.getById(id);
    if (!mesa)
      return res.status(404).json({ error: `Mesa con id ${id} no encontrada.` });

    await Mesa.updatePosicion(id, pos_x, pos_y);
    res.json({ ...mesa, pos_x, pos_y });
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const updateColor = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id))
    return res.status(400).json({ error: 'El parámetro "id" debe ser un entero válido.' });

  const { color_libre, color_ocupado } = req.body;

  try {
    const mesa = await Mesa.getById(id);
    if (!mesa)
      return res.status(404).json({ error: `Mesa con id ${id} no encontrada.` });

    await Mesa.updateColor(id, color_libre ?? null, color_ocupado ?? null);
    res.json({ ...mesa, color_libre: color_libre ?? null, color_ocupado: color_ocupado ?? null });
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const updateTamano = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id))
    return res.status(400).json({ error: 'El parámetro "id" debe ser un entero válido.' });

  const { tamano } = req.body;
  if (!Number.isInteger(tamano) || tamano < 60 || tamano > 240)
    return res.status(400).json({ error: '"tamano" debe ser un entero entre 60 y 240.' });

  try {
    const mesa = await Mesa.getById(id);
    if (!mesa)
      return res.status(404).json({ error: `Mesa con id ${id} no encontrada.` });
    if (mesa.grupo_id !== null)
      return res.status(400).json({ error: `No se puede redimensionar la mesa ${mesa.numero_mesa}: está combinada con otra. Separalas primero.` });

    await Mesa.updateTamano(id, tamano);
    res.json({ ...mesa, tamano });
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const CODIGOS_COMBINAR = {
  MESA_NO_ENCONTRADA: 404,
  MESA_NO_LIBRE: 400,
  MESA_YA_COMBINADA: 400,
  SALON_DISTINTO: 400,
  GRUPO_NO_ENCONTRADO: 404,
  GRUPO_OCUPADO: 400,
};

const combinar = async (req, res) => {
  const { mesa_ids, numero_mesa, salon_id } = req.body;

  if (!Array.isArray(mesa_ids) || mesa_ids.length < 2 || !mesa_ids.every((id) => Number.isInteger(id)))
    return res.status(400).json({ error: '"mesa_ids" debe ser un arreglo de al menos 2 ids de mesa.' });
  if (typeof numero_mesa !== 'string' || numero_mesa.trim() === '')
    return res.status(400).json({ error: 'El campo "numero_mesa" (número combinado a mostrar) es obligatorio.' });
  if (!Number.isInteger(salon_id))
    return res.status(400).json({ error: 'El campo "salon_id" es obligatorio y debe ser un entero.' });

  try {
    const grupo = await Mesa.combinar(mesa_ids, numero_mesa.trim(), salon_id);
    res.status(201).json(grupo);
  } catch (err) {
    const status = CODIGOS_COMBINAR[err.code];
    if (status) return res.status(status).json({ error: err.message });
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const separar = async (req, res) => {
  const grupoId = parseInt(req.params.grupoId, 10);
  if (isNaN(grupoId))
    return res.status(400).json({ error: 'El parámetro "grupoId" debe ser un entero válido.' });

  try {
    await Mesa.separar(grupoId);
    res.json({ message: 'Mesas separadas correctamente.' });
  } catch (err) {
    const status = CODIGOS_COMBINAR[err.code];
    if (status) return res.status(status).json({ error: err.message });
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

module.exports = { getAll, create, cerrar, cerrarCuenta, totalCobro, todas, confirmarTicket, remove, getPedidosActivos, updatePosicion, updateColor, updateTamano, combinar, separar };
