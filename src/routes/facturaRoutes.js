const { Router } = require('express');
const {
  getConfig, getHistorial, getOne, getPdf, reintentar, getEstadoAfip, getReporte, getClaves, liberarClave, validarNumeracion, sincronizarNumeracion, getCaeaVigente, solicitarCaea, informarCaea, getLibroIva, controlArca,
} = require('../controllers/facturaController');

const { requierePermiso, permisosEnTodas } = require('../middleware/requierePermiso');
const { guardar } = require('../sucursales/guardia');
const { alcanceVentas, sinAlcanceVentas } = require('../middleware/requiereAlcance');
const Factura = require('../models/facturaModel');

// Una factura fuera del alcance no existe para el usuario.
const dentroDelAlcance = async (req, res, next) => {
  try {
    const cond = await alcanceVentas(req);
    const id = Number(req.params.id);
    if (cond && Number.isInteger(id) && !(await Factura.facturaEnAlcance(id, cond))) return res.status(404).json({ error: `Factura con id ${id} no encontrada.` });
    next();
  } catch (err) { next(err); }
};
// El libro IVA y su control son de la empresa entera: no alcanza con tener la acción en una sola sucursal.
const enTodas = (permiso) => async (req, res, next) => {
  try {
    if (((await permisosEnTodas(req)).niveles[permiso] ?? 'denegado') !== 'denegado') return next();
    res.status(403).json({ error: 'Esto abarca todas las sucursales: hace falta tener el permiso en todas.', codigo: 'SIN_PERMISO', permiso });
  } catch (err) { next(err); }
};
const router = Router();
router.param('id', guardar(Factura.sucursalDe, 'Comprobante'));

router.get('/config', requierePermiso('facturacion.ver'), getConfig);
router.get('/estado-afip', requierePermiso('facturacion.ver'), getEstadoAfip);
router.get('/reporte', requierePermiso('ventas.historial.exportar'), getReporte);
// Claves del secuenciador: las "Resolviendo", su liberación (con autorización de supervisor) y la validación contra ARCA.
router.get('/claves', requierePermiso('facturacion.claves.ver'), getClaves);
router.post('/claves/liberar', requierePermiso('facturacion.claves.resolver'), liberarClave);
router.post('/claves/validar', requierePermiso('facturacion.claves.resolver'), validarNumeracion);
router.post('/claves/sincronizar', requierePermiso('facturacion.claves.resolver'), sincronizarNumeracion);
router.get('/libro-iva', requierePermiso('ventas.historial.exportar'), enTodas('ventas.historial.exportar'), sinAlcanceVentas, getLibroIva);
router.get('/control-arca', requierePermiso('facturacion.ver'), enTodas('facturacion.ver'), sinAlcanceVentas, controlArca);
router.get('/caea/vigente', requierePermiso('facturacion.ver'), getCaeaVigente);
router.post('/caea/solicitar', requierePermiso('facturacion.reintentar'), solicitarCaea);
router.post('/caea/informar', requierePermiso('facturacion.reintentar'), informarCaea);
router.get('/', requierePermiso('facturacion.ver'), getHistorial);
router.get('/:id', requierePermiso('facturacion.ver'), dentroDelAlcance, getOne);
router.get('/:id/pdf', requierePermiso('facturacion.ver'), dentroDelAlcance, getPdf);
router.post('/:id/reintentar', requierePermiso('facturacion.reintentar'), reintentar);

module.exports = router;
