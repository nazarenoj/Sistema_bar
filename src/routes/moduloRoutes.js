const { Router } = require('express');
const c = require('../controllers/moduloController');
const soloAdministrador = require('../middleware/soloAdministrador');

const router = Router();
router.use(soloAdministrador);

// Instalar y desinstalar módulos es del proveedor, desde el servidor (npm run modulo): el administrador del cliente solo consulta.
// MODULOS_POR_API=1 reabre la API (lo usan las pruebas).
const soloServidor = (req, res, next) => (process.env.MODULOS_POR_API === '1' ? next()
  : res.status(403).json({ error: 'Los módulos los instala y desinstala el proveedor del sistema.', codigo: 'SOLO_PROVEEDOR' }));

router.get('/', c.listar);
router.post('/:codigo/instalar', soloServidor, c.instalar);
router.post('/:codigo/desinstalar', soloServidor, c.desinstalar);
router.get('/:codigo/desinstalacion', c.estadoDesinstalacion);
router.post('/:codigo/desinstalacion/completar', soloServidor, c.completarDesinstalacion);
router.post('/:codigo/desinstalacion/cancelar', soloServidor, c.cancelarDesinstalacion);

module.exports = router;
