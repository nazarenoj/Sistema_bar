const { Router } = require('express');
const pool = require('../config/db');
const registro = require('../instancias/registro');
const Sucursal = require('../sucursales/contexto');
const Modulos = require('../modulos/registro');
const Tienda = require('../ventas_online/tiendaService');
const Catalogo = require('../ventas_online/catalogoService');

// La parte pública de la tienda (Ventas Online RF01, RN01): rutas SIN sesión bajo /tienda/<codigo>. El código identifica la instancia y la empresa; todo lo que sigue corre dentro de ellas y en la
// sucursal que eligió el comprador (cabecera X-Sucursal), así que una ruta pública no puede leer datos de otra. Sin la tienda activa (o sin el módulo) todo responde 404.
const router = Router({ mergeParams: true });

const { general, pedidos, limitePedidos } = require('../ventas_online/limites');

// El navegador que entra a la dirección de la tienda (o al enlace de un correo) recibe su pantalla; los pedidos de datos no aceptan HTML.
const PANTALLA = require('path').join(__dirname, '..', '..', 'frontend', 'dist', 'index.html');
router.use((req, res, next) => (req.method === 'GET' && String(req.headers.accept ?? '').includes('text/html')
  ? res.sendFile(PANTALLA, (err) => { if (err && !res.headersSent) next(); })
  : next()));

router.use(general.middleware());
router.use(async (req, res, next) => {
  try {
    const inst = await Tienda.resolverCodigo(req.params.codigo, req.instancia);
    if (!inst) return res.status(404).json({ error: 'Tienda no encontrada.', codigo: 'TIENDA_NO_ENCONTRADA' });
    req.instancia = inst;
    registro.dentroDe(inst, async () => {
      try {
        const empresa = await Tienda.empresaDe(req.params.codigo);
        const locales = empresa ? (await Sucursal.activas()).filter((s) => s.empresa_id === empresa) : [];
        if (!locales.length || !(await Modulos.estaInstalado('ventas_online')))
          return res.status(404).json({ error: 'Tienda no encontrada.', codigo: 'TIENDA_NO_ENCONTRADA' });
        const pedida = String(req.get('X-Sucursal') ?? req.query.sucursal ?? '');
        const elegida = pedida ? locales.find((s) => s.codigo === pedida) : locales.length === 1 ? locales[0] : null;
        if (pedida && !elegida) return res.status(404).json({ error: 'Esa sucursal no atiende en esta tienda.', codigo: 'SUCURSAL_NO_ENCONTRADA' });
        req.locales = locales;
        req.sinSucursal = !elegida;
        Sucursal.dentroDe(elegida ?? locales[0], next); // sin elegir solo se llega a lo que es de la empresa
      } catch (err) { next(err); }
    });
  } catch (err) { next(err); }
});

// Un pedido, una reserva o un conector ya tienen sucursal: se atienden en la suya, se haya elegido la que se haya elegido.
const enLaDe = (sql, parametro) => async (req, res, next) => {
  try {
    const [[x]] = await pool.query(sql, [req.params[parametro]]);
    const s = x && req.locales.find((y) => y.id === x.sucursal_id);
    if (!s) return next(); // no es de esta tienda: la consulta de la ruta no lo va a encontrar
    req.sinSucursal = false;
    Sucursal.dentroDe(s, next);
  } catch (err) { next(err); }
};
router.use('/pedidos/:idGlobal', enLaDe('SELECT sucursal_id FROM onl_pedidos WHERE id_global = ?', 'idGlobal'));
router.use('/reservas/:token', enLaDe('SELECT sucursal_id FROM onl_reservas WHERE token = ?', 'token'));
router.use('/plataformas/:conector', enLaDe('SELECT sucursal_id FROM onl_conectores WHERE codigo = ?', 'conector'));

// Lo que depende del local (precios, disponibilidad, envíos, cupos) necesita que el comprador haya elegido uno.
router.use(['/catalogo', '/categorias', '/carrito', '/checkout', '/entrega', '/reservas/cupos', '/reservas/mesa', '/reservas/turnos', '/reservas/encargos'], (req, res, next) => (req.sinSucursal
  ? res.status(409).json({ error: 'Elegí la sucursal en la que querés comprar.', codigo: 'SUCURSAL_REQUERIDA', sucursales: req.locales.map((s) => ({ codigo: s.codigo, nombre: s.nombre })) })
  : next()));

router.get('/', async (req, res, next) => { try { await require('../ventas_online/informeService').registrarVisita(req).catch(() => {}); res.json(await Tienda.publica()); } catch (err) { next(err); } });
router.get('/paginas/:slug', async (req, res, next) => {
  try {
    const p = await Tienda.paginaPublica(req.params.slug);
    if (!p) return res.status(404).json({ error: 'Página no encontrada.', codigo: 'PAGINA_NO_ENCONTRADA' });
    res.json(p);
  } catch (err) { next(err); }
});

router.get('/catalogo', async (req, res, next) => {
  try { res.json(await Catalogo.publicados({ q: req.query.q, categoria: req.query.categoria, orden: req.query.orden, sinAlergenos: String(req.query.sin_alergenos ?? '').split(',').filter(Boolean) })); } catch (err) { next(err); }
});
router.get('/catalogo/:id', async (req, res, next) => {
  try {
    const d = await Catalogo.detalle(Number(req.params.id));
    if (!d) return res.status(404).json({ error: 'Artículo no encontrado.', codigo: 'ARTICULO_NO_ENCONTRADO' });
    res.json(d);
  } catch (err) { next(err); }
});
router.post('/catalogo/:id/seleccion', async (req, res, next) => {
  try { res.json(await Catalogo.seleccion(Number(req.params.id), req.body?.opciones ?? [])); } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message, ...(err.codigo && { codigo: err.codigo }), ...(err.grupo && { grupo: err.grupo }) });
    next(err);
  }
});
router.get('/categorias', async (req, res, next) => { try { res.json(await Catalogo.categoriasPublicas()); } catch (err) { next(err); } });

router.use(require('./onlCarritoRoutes'));
router.use(require('./onlCheckoutRoutes'));
router.use(require('./onlPlataformaRoutes').publico);
router.use(require('./onlReservaRoutes').publico);

module.exports = router;
module.exports.limitePedidos = limitePedidos;
module.exports.limitadores = { general, pedidos };
