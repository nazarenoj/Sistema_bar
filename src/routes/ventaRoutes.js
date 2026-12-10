const { Router } = require('express');
const Venta = require('../services/ventaService');
const puertos = require('../modulos/puertos');
const Registro = require('../services/registroVentasService');
const Parametro = require('../models/parametroModel');
const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');
const { auditar } = require('../utils/auditar');
const { enviarReporte, FORMATOS_VALIDOS, FORMATO_POR_DEFECTO } = require('../servicios/reporteService');
const { TIPO_COMPROBANTE_LABEL, etiqueta, nombreMesa } = require('../utils/etiquetas');
const Factura = require('../models/facturaModel');
const { generarFacturaPDF } = require('../services/facturaPdfService');
const { generarTicketVenta, generarTicketGift } = require('../services/ticketService');
const { recuperarDesdeArca } = require('../services/recuperarComprobanteService');
const { requierePermiso, conSucursales } = require('../middleware/requierePermiso');
const { alcanceVentas, ventaVisible } = require('../middleware/requiereAlcance');

const router = Router();

// Alcance de ventas (RN23): lo fija la ruta, no el cliente.
const consulta = async (req) => ({ ...req.query, alcance: await alcanceVentas(req) });

// Registro de ventas (RF19 a RF21): filtros combinables, orden, paginación (50 por página) y totales que
// excluyen las anuladas y restan las devoluciones (RN24). Un filtro sin resultados no es un error (EX18).
// Búsqueda de clientes por el puerto de crédito y maestro de clientes (Clientes RF19): sin Clientes instalado el puerto es nulo y no hay resultados.
router.get('/clientes/buscar', requierePermiso('ventas.cuenta.cobrar'), async (req, res, next) => {
  try { res.json(await (await puertos.obtener('credito')).buscarCliente(req.query.q)); } catch (err) { next(err); }
});

router.get('/', requierePermiso('ventas.historial.ver'), conSucursales('ventas.historial.ver', 'ventas.historial.ver_todas'), async (req, res, next) => {
  try {
    res.json(await Registro.listar(await consulta(req), req.sucursales));
  } catch (err) {
    if (err instanceof Registro.FiltroInvalido) return res.status(400).json({ error: err.message });
    next(err);
  }
});

const COLUMNAS_EXPORTAR = [
  { key: 'fecha', label: 'Fecha', tipo: 'fecha', ancho: 17 },
  { key: 'mesa', label: 'Mesa', tipo: 'texto', ancho: 10 },
  { key: 'apertura_mesa', label: 'Apertura mesa', tipo: 'fecha', ancho: 17 },
  { key: 'cierre_mesa', label: 'Cierre mesa', tipo: 'fecha', ancho: 17 },
  { key: 'estado', label: 'Estado', tipo: 'texto', ancho: 14 },
  { key: 'comprobante', label: 'Comprobante', tipo: 'texto', ancho: 16 },
  { key: 'numero', label: 'Número', tipo: 'texto', ancho: 14 },
  { key: 'formas', label: 'Formas de pago', tipo: 'texto', ancho: 20 },
  { key: 'usuario', label: 'Usuario', tipo: 'texto', ancho: 12 },
  { key: 'total', label: 'Total', tipo: 'moneda', ancho: 11 },
  { key: 'devuelto', label: 'Devuelto', tipo: 'moneda', ancho: 11 },
];
const ETIQUETA_MODALIDAD = { no_fiscal: 'No fiscal' };
const COLUMNAS_ITEMS = [
  { key: 'fecha', label: 'Fecha', tipo: 'fecha', ancho: 17 },
  { key: 'mesa', label: 'Mesa', tipo: 'texto', ancho: 10 },
  { key: 'numero', label: 'Número', tipo: 'texto', ancho: 14 },
  { key: 'producto', label: 'Producto', tipo: 'texto', ancho: 28 },
  { key: 'cantidad', label: 'Cantidad', tipo: 'numero', ancho: 10 },
  { key: 'precio_unitario', label: 'Precio unitario', tipo: 'moneda', ancho: 13 },
  { key: 'subtotal', label: 'Subtotal', tipo: 'moneda', ancho: 11 },
];

// Exporta lo filtrado (csv, xlsx, pdf o json). Si supera el límite configurado se rechaza en vez de truncar (EX17).
router.get('/exportar', requierePermiso('ventas.historial.exportar'), conSucursales('ventas.historial.exportar', 'ventas.historial.ver_todas'), async (req, res, next) => {
  const formato = req.query.formato || FORMATO_POR_DEFECTO;
  if (!FORMATOS_VALIDOS.includes(formato)) return res.status(400).json({ error: `"formato" debe ser uno de: ${FORMATOS_VALIDOS.join(', ')}.` });
  try {
    const { ventas, totales } = await Registro.paraExportar(await consulta(req), req.sucursales);
    const filas = ventas.map((v) => ({
      sucursal: v.sucursal, fecha: v.created_at, mesa: nombreMesa(v.numero_mesa, v.canal), estado: v.estado,
      comprobante: v.condicion_fiscal === 'no_fiscal' ? ETIQUETA_MODALIDAD.no_fiscal : v.factura_id ? etiqueta(TIPO_COMPROBANTE_LABEL, v.tipo_comprobante) : 'Sin comprobante',
      numero: v.numero ? `${String(v.punto_venta).padStart(4, '0')}-${String(v.numero).padStart(8, '0')}` : v.numero_no_fiscal ? `NF ${v.numero_no_fiscal}` : '',
      formas: v.formas_nombres || '', usuario: v.usuario || '', total: v.total, devuelto: v.devuelto,
      apertura_mesa: v.apertura_mesa, cierre_mesa: v.cierre_mesa,
    }));
    const columnas = req.query.sucursal ? [{ key: 'sucursal', label: 'Sucursal', tipo: 'texto', ancho: 16 }, ...COLUMNAS_EXPORTAR] : COLUMNAS_EXPORTAR;
    const hojas = [{ nombre: 'Ventas', columnas, filas }];
    if (req.query.items === '1' && ventas.length) {
      const detalles = ventas.map((v) => JSON.parse(v.detalle));
      // En Excel la pestaña «Ítems» pasa desapercibida: el detalle va además al lado de cada venta.
      if (formato === 'xlsx') {
        hojas[0].columnas = [...columnas, { key: 'detalle', label: 'Detalle de ítems', tipo: 'texto', ancho: 45 }];
        filas.forEach((fila, i) => { fila.detalle = detalles[i].map((l) => `${l.cantidad} × ${l.nombre}`).join(', '); });
      }
      hojas.push({
        nombre: 'Ítems', columnas: COLUMNAS_ITEMS,
        filas: detalles.flatMap((lineas, i) => lineas.map((l) => ({
          fecha: filas[i].fecha, mesa: filas[i].mesa, numero: filas[i].numero, producto: l.nombre, cantidad: l.cantidad,
          precio_unitario: l.precio_unitario, subtotal: l.cantidad * l.precio_unitario - (l.importe_descuento ?? 0),
        }))),
      });
    }
    await enviarReporte(res, {
      titulo: 'Registro de ventas', subtitulo: `${req.query.desde || 'inicio'} a ${req.query.hasta || 'hoy'}`,
      filtros: Object.entries(req.query).filter(([k, v]) => v !== '' && !['formato', 'items'].includes(k)).map(([label, valor]) => ({ label, valor: String(valor) })),
      resumen: [{ label: 'Ventas', valor: totales.cantidad, tipo: 'numero' }, { label: 'Total vendido (neto de devoluciones)', valor: totales.total, tipo: 'moneda' },
        ...totales.por_forma_pago.map((p) => ({ label: `Por forma de pago: ${p.nombre}`, valor: p.total, tipo: 'moneda' }))],
      hojas,
    }, formato, `registro-ventas-${req.query.desde || 'inicio'}_a_${req.query.hasta || 'hoy'}`);
  } catch (err) {
    if (err instanceof Registro.FiltroInvalido) return res.status(400).json({ error: err.message, limite: err.limite });
    if (res.headersSent) return res.end();
    next(err);
  }
});

// Registra una reimpresión ya completada (RN22, EX14): el cliente la confirma cuando la salida terminó. No genera
// numeración ni toca ARCA (RN20): la copia sale de los datos congelados de la venta y de su comprobante.
router.post('/:idGlobal/reimpresiones', requierePermiso('ventas.reimprimir'), async (req, res, next) => {
  const formato = req.body.formato;
  if (!['ticket', 'a4', 'pdf'].includes(formato)) return res.status(400).json({ error: '"formato" debe ser ticket, a4 o pdf.' });
  const motivo = typeof req.body.motivo === 'string' ? req.body.motivo.trim() : '';
  try {
    if (!motivo && (await Parametro.todos()).reimpresion_motivo_obligatorio) return res.status(400).json({ error: 'El motivo de la reimpresión es obligatorio.' });
    const [[v]] = await pool.query('SELECT id FROM ventas WHERE id_global = ? AND sucursal_id = ?', [req.params.idGlobal, await Sucursal.id()]);
    if (!v) return res.status(404).json({ error: 'Venta no encontrada.' });
    await pool.query('INSERT INTO reimpresiones (venta_id, user_id, username, formato, motivo) VALUES (?, ?, ?, ?, ?)', [v.id, req.usuario?.sub ?? null, req.usuario?.username ?? null, formato, motivo || null]);
    await auditar(req, { modulo: 'ventas', accion: 'reimpresion', entidad: 'venta', entidad_id: req.params.idGlobal, detalle: `${formato}${motivo ? `: ${motivo}` : ''}` });
    res.status(201).json({ message: 'Reimpresión registrada.' });
  } catch (err) { next(err); }
});

// La venta y su comprobante fiscal, respetando el alcance (RN23). `incompleta`: aprobada pero sin los datos de emisión (EX16).
const paraReimprimir = async (req) => {
  const venta = await Venta.obtener(req.params.idGlobal);
  if (!venta || !(await ventaVisible(req, req.params.idGlobal))) return null;
  const factura = venta.condicion_fiscal === 'no_fiscal' ? null : await Factura.getBySesion(venta.mesa_id, venta.sesion_apertura);
  return { venta, factura, incompleta: factura?.estado === 'aprobada' && (!factura.cae || !factura.numero) };
};

// Documento a reimprimir (RF22, ?formato=ticket|a4): sale de los datos congelados de la venta; el fiscal, con su número, CAE y QR.
router.get('/:idGlobal/comprobante', requierePermiso('ventas.reimprimir'), async (req, res, next) => {
  const formato = req.query.formato ?? 'ticket';
  if (!['ticket', 'a4'].includes(formato)) return res.status(400).json({ error: '"formato" debe ser ticket o a4.' });
  try {
    const r = await paraReimprimir(req);
    if (!r) return res.status(404).json({ error: 'Venta no encontrada.' });
    const { venta, factura, incompleta } = r;
    // Un comprobante fiscal incompleto no se reimprime (EX16).
    if (incompleta) return res.status(409).json({ error: 'El comprobante fiscal no tiene los datos de emisión completos.', codigo: 'COMPROBANTE_INCOMPLETO' });
    if (factura && factura.estado !== 'aprobada') return res.status(409).json({ error: 'El comprobante fiscal todavía no está autorizado: revisalo en Facturación.', codigo: 'COMPROBANTE_SIN_AUTORIZAR' });
    const items = venta.detalle.map((l) => ({ ...l, subtotal: l.cantidad * l.precio_unitario - (l.importe_descuento ?? 0) }));
    if (factura) return await generarFacturaPDF(res, factura, { items, copia: 'DUPLICADO', formato });
    const [[m]] = await pool.query('SELECT numero_mesa FROM mesas WHERE id = ?', [venta.mesa_id]);
    generarTicketVenta(res, { venta, numeroMesa: m?.numero_mesa ?? '—', formato });
  } catch (err) { next(err); }
});

// Ticket de emisión de las gift cards de una venta (RF51): se imprime al cobrar y se puede reimprimir desde el registro.
router.get('/:idGlobal/gift-cards/ticket', requierePermiso('ventas.cuenta.cobrar'), async (req, res, next) => {
  try {
    const venta = await Venta.obtener(req.params.idGlobal);
    if (!venta || !(await ventaVisible(req, req.params.idGlobal))) return res.status(404).json({ error: 'Venta no encontrada.' });
    const giftCards = venta.gift_cards.filter((g) => g.estado !== 'anulada');
    if (!giftCards.length) return res.status(404).json({ error: 'Esta venta no tiene gift cards.' });
    generarTicketGift(res, { venta, giftCards });
  } catch (err) { next(err); }
});

router.post('/:idGlobal/comprobante/recuperar', requierePermiso('ventas.reimprimir'), async (req, res, next) => {
  try {
    const r = await paraReimprimir(req);
    if (!r) return res.status(404).json({ error: 'Venta no encontrada.' });
    if (!r.incompleta) return res.status(409).json({ error: 'El comprobante no necesita recuperarse.' });
    const x = await recuperarDesdeArca(r.factura);
    if (!x.ok) return res.status(x.status).json({ error: `${x.motivo} Se avisó al administrador.`, codigo: 'NO_RECUPERADO' });
    await auditar(req, { modulo: 'ventas', accion: 'comprobante_recuperado', entidad: 'venta', entidad_id: req.params.idGlobal, detalle: `factura ${r.factura.id}, CAE ${x.cae}` });
    res.json({ message: 'Datos recuperados desde ARCA.' });
  } catch (err) { next(err); }
});

// Margen realizado por producto (?desde&hasta), con la marca "parcial" y su motivo.
router.get('/margen', requierePermiso('ventas.historial.ver'), async (req, res, next) => {
  try { res.json(await Venta.margen({ ...req.query, alcance: await alcanceVentas(req) })); } catch (err) { next(err); }
});

// Total cobrado por forma de pago (?desde=YYYY-MM-DD&hasta=YYYY-MM-DD); va antes de /:idGlobal.
router.get('/por-moneda', requierePermiso('ventas.historial.ver'), async (req, res, next) => {
  try { res.json(await Venta.porMoneda({ ...req.query, alcance: await alcanceVentas(req) })); } catch (err) { next(err); }
});
router.get('/por-forma-pago', requierePermiso('ventas.historial.ver'), async (req, res, next) => {
  try {
    res.json(await Venta.porFormaPago({ ...req.query, alcance: await alcanceVentas(req) }));
  } catch (err) { next(err); }
});

// Ventas no fiscales sin factura aprobada (?dias=N: solo las de más de N días), RN84.
router.get('/no-fiscales-pendientes', requierePermiso('ventas.historial.ver'), async (req, res, next) => {
  try {
    res.json(await require('../services/caeaService').noFiscalesPendientes(Number(req.query.dias) || 0, await alcanceVentas(req)));
  } catch (err) { next(err); }
});

// Factura la venta no fiscal (regulariza). Cuerpo: tipo_comprobante, doc_tipo, doc_nro, condicion_iva_receptor_id.
router.post('/:idGlobal/regularizar', requierePermiso('ventas.cuenta.cobrar'), async (req, res, next) => {
  const b = req.body;
  if (![b.tipo_comprobante, b.doc_tipo, b.condicion_iva_receptor_id].every(Number.isInteger) || b.doc_nro === undefined || b.doc_nro === '')
    return res.status(400).json({ error: 'Faltan tipo_comprobante, doc_tipo, doc_nro y condicion_iva_receptor_id.' });
  try {
    const factura = await Venta.regularizar(req.params.idGlobal, b, { idIntento: req.get('X-ID-Solicitud'), userId: req.usuario?.sub });
    res.json({ message: factura.estado === 'aprobada' ? 'Venta regularizada.' : 'ARCA no aprobó la factura: reintentá desde la factura.', factura });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message, codigo: err.codigo, factura_id: err.factura_id });
    if (err.factura_id) return res.status(502).json({ error: 'No se pudo emitir la factura ante ARCA.', detail: err.message, factura_id: err.factura_id });
    next(err);
  }
});

// Con `otra_sucursal=1` se busca también entre las de las otras sucursales del mismo CUIT, para devolver en este local una venta de otro.
router.get('/:idGlobal', requierePermiso('ventas.historial.ver'), async (req, res, next) => {
  try {
    const venta = await Venta.obtener(req.params.idGlobal, { deLaEmpresa: req.query.otra_sucursal === '1' });
    if (!venta || !(await ventaVisible(req, req.params.idGlobal))) return res.status(404).json({ error: 'Venta no encontrada.' });
    res.json(venta);
  } catch (err) { next(err); }
});

module.exports = router;
