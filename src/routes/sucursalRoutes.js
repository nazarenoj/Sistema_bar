const { Router } = require('express');
const S = require('../servicios/sucursalesService');
const { ConsolidacionInvalida } = require('../servicios/consolidacionService');
const Permiso = require('../models/permisoModel');
const { auditar } = require('../utils/auditar');

// Sucursales del servidor. No dependen de USU-CONSOL: el alta de la primera es lo que la activa. Crear y actualizar: solo Administrador.
const router = Router();
const manejar = (fn) => async (req, res, next) => {
  try {
    const p = await Permiso.efectivos(req.usuario.sub, req.usuario.rol);
    await fn(req, res, p);
  } catch (err) {
    if (err instanceof ConsolidacionInvalida) return res.status(err.status ?? 400).json({ error: err.message });
    next(err);
  }
};
const soloAdmin = (fn) => manejar(async (req, res, p) => (p.esAdmin ? fn(req, res) : res.status(403).json({ error: 'Solo un Administrador puede hacer esto.' })));

router.get('/', manejar(async (req, res, p) => {
  if (!p.esAdmin && p.niveles['usuarios.consolidacion.ver'] !== 'permitido') return res.status(403).json({ error: 'No tenés permiso para ver las sucursales.' });
  res.json(await S.listar());
}));
router.post('/', soloAdmin(async (req, res) => {
  const s = await S.crear(req.body ?? {}, { id: req.usuario.sub, username: req.usuario.username });
  await auditar(req, { modulo: 'consolidacion', accion: 'crear_sucursal', entidad: 'sucursal', entidad_id: s.codigo, detalle: s.nombre });
  res.locals.resultadoGuardable = { ...s, contrasena_temporal: undefined };
  res.status(201).json(s);
}));
router.post('/actualizar', soloAdmin(async (req, res) => res.json(await S.actualizar())));

module.exports = router;
