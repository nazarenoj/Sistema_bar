const { Router } = require('express');
const S = require('../models/sucursalModel');
const { permisosEnTodas } = require('../middleware/requierePermiso');
const { auditar } = require('../utils/auditar');

// Empresas (CUIT) y sucursales del cliente. Cambiarlas es de un Administrador; verlas, además, de quien gestiona usuarios (les asigna roles por sucursal).
const router = Router();
const manejar = (fn) => async (req, res, next) => {
  try { await fn(req, res); } catch (err) {
    if (err instanceof S.SucursalInvalida) return res.status(err.status).json({ error: err.message });
    next(err);
  }
};
const exigir = (puede, mensaje) => async (req, res, next) => {
  try { if (puede(await permisosEnTodas(req))) return next(); res.status(403).json({ error: mensaje, codigo: 'SIN_PERMISO' }); } catch (err) { next(err); }
};
const VER = exigir((p) => p.esAdmin || p.niveles['usuarios.gestionar'] === 'permitido', 'No tenés permiso para ver las sucursales.');
const ADMIN = exigir((p) => p.esAdmin, 'Solo un Administrador puede hacer esto.');
const anotar = (req, accion, entidad, id, detalle) => auditar(req, { modulo: 'usuarios', accion, entidad, entidad_id: String(id), detalle });

router.get('/empresas', VER, manejar(async (req, res) => res.json(await S.empresas())));
router.post('/empresas', ADMIN, manejar(async (req, res) => {
  const e = await S.guardarEmpresa(null, req.body ?? {});
  await anotar(req, 'crear_empresa', 'empresa', e.id, `${e.razon_social} (${e.cuit})`);
  res.status(201).json(e);
}));
router.put('/empresas/:id', ADMIN, manejar(async (req, res) => {
  const e = await S.guardarEmpresa(Number(req.params.id), req.body ?? {});
  await anotar(req, 'editar_empresa', 'empresa', e.id, `${e.razon_social} (${e.cuit}), ARCA ${e.entorno ?? 'sin cambios'}`);
  res.json(e);
}));
router.get('/sucursales', VER, manejar(async (req, res) => res.json(await S.sucursales())));
router.post('/sucursales', ADMIN, manejar(async (req, res) => {
  const s = await S.crear(req.body ?? {});
  await anotar(req, 'crear_sucursal', 'sucursal', s.id, `${s.codigo} ${s.nombre}`);
  res.status(201).json(s);
}));
router.put('/sucursales/:id', ADMIN, manejar(async (req, res) => {
  const s = await S.editar(Number(req.params.id), req.body ?? {});
  await anotar(req, 'editar_sucursal', 'sucursal', s.id, `${s.nombre}, punto de venta ${s.punto_venta ?? '-'}, ${s.activa ? 'activa' : 'de baja'}`);
  res.json(s);
}));

module.exports = router;
