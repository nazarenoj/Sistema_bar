const { Router } = require('express');
const pool = require('../config/db');
const Mov = require('../stock/movimientoService');
const { TomaBloqueada } = require('../stock/tomaAlcance');
const { LoteInvalido } = require('../stock/loteService');
const Costos = require('../stock/costoService');
const Compromiso = require('../stock/compromisoService');
const Parametro = require('../models/parametroModel');
const soloAdministrador = require('../middleware/soloAdministrador');
const { requierePermiso, validarAutorizacion, permisosDe, conSucursales } = require('../middleware/requierePermiso');
const Sucursal = require('../sucursales/contexto');
const { delRequest, exigirDepositos } = require('../middleware/requiereAlcance');
const Deposito = require('../models/depositoModel');
const { auditar } = require('../utils/auditar');
const { enviarReporte, FORMATOS_VALIDOS, FORMATO_POR_DEFECTO } = require('../servicios/reporteService');

// Movimientos, kardex y consultas de Stock (RF04, RF12, RF13, RF18, RN02). El stock solo cambia por acá.
const router = Router();
const VER = requierePermiso('stock.movimientos.ver');
const REGISTRAR = requierePermiso('stock.movimientos.registrar');

const manejar = (fn) => async (req, res, next) => {
  try { await fn(req, res); } catch (err) {
    if (err instanceof Mov.MovimientoInvalido) return res.status(err.status || 400).json({ error: err.message, codigo: err.clave ? String(err.clave.estado).toUpperCase() : 'MOVIMIENTO_INVALIDO', ...(err.clave && { clave: err.clave }), ...(err.campo && { campo: err.campo }) });
    if (err instanceof LoteInvalido) return res.status(err.status || 400).json({ error: err.message, codigo: 'LOTE_INVALIDO' });
    if (err instanceof TomaBloqueada) return res.status(err.status).json({ error: err.message, codigo: 'TOMA_EN_CURSO', detalle: err.detalle });
    next(err);
  }
};
const usuario = (req) => req.usuario?.sub ?? null;
const depositosDe = async (req) => (await delRequest(req)).depositos;
// Alcance de depósito en los movimientos: sin indicarlo se usa el predeterminado, que también tiene que estar permitido.
const EN_DEPOSITO = exigirDepositos(async (req) => [req.body.deposito_id || (await Deposito.getPredeterminado()).id]);
const EN_AMBOS = exigirDepositos((req) => [req.body.origen_id, req.body.destino_id]);
const EN_EL_DEL_MOVIMIENTO = exigirDepositos(async (req) => [(await pool.query('SELECT deposito_id FROM stock_movimientos WHERE id = ?', [req.params.id]))[0][0]?.deposito_id]);

// ---- Consultas ----

router.get('/existencias', VER, manejar(async (req, res) => {
  const filas = await Mov.existencias({ deposito_id: req.query.deposito_id, tipo: req.query.tipo }, await depositosDe(req));
  res.json(filas);
}));

// ?item_tipo=insumo|producto&item_id=N[&deposito_id][&desde][&hasta][&formato=csv|xlsx|pdf|json]
router.get('/kardex', VER, manejar(async (req, res) => {
  const item = { tipo: req.query.item_tipo, id: Number(req.query.item_id) };
  const filas = await Mov.kardex({ item, deposito_id: req.query.deposito_id, desde: req.query.desde, hasta: req.query.hasta }, await depositosDe(req));
  if (!req.query.formato) return res.json(filas);
  if (!FORMATOS_VALIDOS.includes(req.query.formato)) return res.status(400).json({ error: `"formato" debe ser uno de: ${FORMATOS_VALIDOS.join(', ')}.` });
  await enviarReporte(res, {
    titulo: 'Kardex', subtitulo: `${item.tipo} ${item.id}`, filtros: [], resumen: [{ label: 'Movimientos', valor: filas.length, tipo: 'numero' }],
    hojas: [{ nombre: 'Kardex', columnas: [
      { key: 'fecha', label: 'Fecha', tipo: 'fecha', ancho: 17 }, { key: 'tipo', label: 'Tipo', tipo: 'texto', ancho: 14 }, { key: 'motivo', label: 'Motivo', tipo: 'texto', ancho: 18 },
      { key: 'deposito', label: 'Depósito', tipo: 'texto', ancho: 18 }, { key: 'cantidad', label: 'Cantidad', tipo: 'numero', ancho: 11 }, { key: 'saldo', label: 'Saldo', tipo: 'numero', ancho: 11 },
    ], filas: filas.map((f) => ({ fecha: f.created_at, tipo: f.tipo, motivo: f.motivo, deposito: f.deposito, cantidad: f.cantidad, saldo: f.saldo })) }],
  }, req.query.formato, `kardex-${item.tipo}-${item.id}`);
}));

// Inventario valorizado a una fecha (RF18): cantidad y valor con el costo congelado de cada movimiento.
router.get('/valorizado', VER, conSucursales('stock.movimientos.ver'), manejar(async (req, res) => {
  const partes = [];
  for (const s of req.sucursales) partes.push(await Sucursal.dentroDe(s, async () => ({ s, v: await Costos.valorizado({ fecha: req.query.fecha, deposito_id: req.query.deposito_id }, await depositosDe(req)) })));
  if (!req.query.sucursal) return res.json(partes[0].v);
  res.json({ ...partes[0].v, total: Costos.redondear(partes.reduce((a, p) => a + p.v.total, 0)), items: partes.flatMap((p) => p.v.items.map((i) => ({ sucursal: p.s.nombre, ...i }))) });
}));

// Costo vigente de un ítem (insumo o producto) con su origen; para un artículo, CI o CP según cómo se descuenta (RN62).
router.get('/costos/:tipo/:id', VER, manejar(async (req, res) => {
  const { tipo } = req.params;
  const id = Number(req.params.id);
  if (!['insumo', 'producto'].includes(tipo) || !Number.isInteger(id)) return res.status(400).json({ error: 'Indicá tipo (insumo | producto) e id.' });
  res.json(tipo === 'producto' ? await Costos.costoArticulo(id) : { ...(await Costos.costoActual({ tipo, id })), tipo: 'CI' });
}));

// Método de valuación de la instancia: 1 promedio ponderado, 2 PEPS, 3 último costo (RF17). Cambiarlo es del Administrador y
// no modifica los costos ya congelados en los movimientos (RN63).
router.get('/valuacion', VER, manejar(async (req, res) => res.json({ metodo: await Costos.metodo() })));
router.put('/valuacion', soloAdministrador, manejar(async (req, res) => {
  const codigo = Object.entries(Costos.METODOS).find(([, nombre]) => nombre === req.body.metodo)?.[0];
  if (!codigo) return res.status(400).json({ error: `"metodo" debe ser uno de: ${Object.values(Costos.METODOS).join(', ')}.` });
  const anterior = await Costos.metodo();
  await pool.query("INSERT INTO parametros (clave, valor) VALUES ('metodo_valuacion', ?) ON DUPLICATE KEY UPDATE valor = VALUES(valor)", [codigo]);
  Parametro.invalidar();
  await auditar(req, { modulo: 'stock', accion: 'cambio_metodo_valuacion', entidad: 'parametro', entidad_id: 'metodo_valuacion', detalle: `${anterior} -> ${req.body.metodo}` });
  res.json({ metodo: req.body.metodo, anterior });
}));

// Si un artículo del catálogo controla stock y si admite negativo (RF01). Por defecto se vende igual; el control estricto
// (que bloquea con "Sin disponible", RN63) se activa por artículo.
router.get('/configuracion/producto/:id', VER, manejar(async (req, res) => {
  const [[p]] = await pool.query('SELECT id, nombre, tipo, controla_stock, permite_negativo FROM productos WHERE id = ?', [req.params.id]);
  return p ? res.json(p) : res.status(404).json({ error: 'Artículo no encontrado.' });
}));
router.put('/configuracion/producto/:id', REGISTRAR, manejar(async (req, res) => {
  for (const c of ['controla_stock', 'permite_negativo']) if (req.body[c] !== undefined && typeof req.body[c] !== 'boolean') return res.status(400).json({ error: `"${c}" debe ser true o false.` });
  const [[p]] = await pool.query('SELECT id FROM productos WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Artículo no encontrado.' });
  for (const c of ['controla_stock', 'permite_negativo']) if (req.body[c] !== undefined) await pool.query(`UPDATE productos SET ${c} = ? WHERE id = ?`, [req.body[c] ? 1 : 0, p.id]);
  res.json((await pool.query('SELECT id, nombre, tipo, controla_stock, permite_negativo FROM productos WHERE id = ?', [p.id]))[0][0]);
}));

// Compromiso de venta (RF36) para quien lo pida sin pasar por el cierre (por ejemplo, la comanda). Cuerpo: id_solicitud,
// lineas [{ producto_id, cantidad }], reemplaza_a (el compromiso anterior, si cambió la cantidad o venció).
router.post('/compromisos', requierePermiso('ventas.pedidos.operar'), manejar(async (req, res) => {
  const { id_solicitud: idSolicitud, lineas, reemplaza_a: reemplazaA } = req.body;
  if (typeof idSolicitud !== 'string' || !idSolicitud || !Array.isArray(lineas) || !lineas.length || lineas.some((l) => !Number.isInteger(l.producto_id) || !(l.cantidad > 0)))
    return res.status(400).json({ error: 'Indicá id_solicitud y lineas [{ producto_id, cantidad > 0 }].' });
  const r = await Compromiso.comprometer({ idSolicitud, lineas, reemplazaA, userId: usuario(req) });
  res.status(r.ok ? 201 : 409).json(r);
}));
router.post('/compromisos/:id/renovar', requierePermiso('ventas.pedidos.operar'), async (req, res, next) => {
  try { res.json(await Compromiso.renovar(req.params.id)); } catch (err) {
    if (err.codigo) return res.status(409).json({ error: err.message, codigo: err.codigo });
    next(err);
  }
});
router.delete('/compromisos/:id', requierePermiso('ventas.pedidos.operar'), manejar(async (req, res) => res.json({ liberados: await Compromiso.liberar(req.params.id) })));

router.get('/mermas', VER, manejar(async (req, res) => res.json(await Mov.mermas(req.query, await depositosDe(req)))));

// ---- Movimientos ----

router.post('/ingresos', REGISTRAR, EN_DEPOSITO, manejar(async (req, res) => {
  // Seguir con un casi duplicado exige el permiso de confirmarlo (Usuarios RN65); si solo requiere autorización, la da un supervisor.
  let autorizanteId = null;
  if (req.body.comprobante?.confirmar_casi_duplicado) {
    const nivel = (await permisosDe(req));
    const n = nivel.esAdmin ? 'permitido' : nivel.niveles['usuarios.comprobantes.confirmar_casi_duplicado'];
    if (n === 'requiere_autorizacion') {
      const a = await validarAutorizacion(req, 'usuarios.comprobantes.confirmar_casi_duplicado');
      if (!a.ok) return res.status(a.status).json({ error: 'Confirmar un casi duplicado necesita la autorización de un supervisor.', codigo: a.codigo });
      autorizanteId = a.supervisor.id;
    } else if (n !== 'permitido') return res.status(403).json({ error: 'No tenés permiso para confirmar un casi duplicado.', codigo: 'PERMISO' });
  }
  const r = await Mov.ingresar(req.body, { userId: usuario(req), idSolicitud: req.get('X-ID-Solicitud') || undefined, autorizanteId });
  await auditar(req, { modulo: 'stock', accion: 'ingreso', entidad: 'ingreso', entidad_id: r.id_global, detalle: `${r.movimientos.length} línea(s), motivo ${r.motivo}` });
  res.status(201).json(r);
}));

// El motivo define si exige la autorización de un supervisor (RF12).
router.post('/egresos', REGISTRAR, EN_DEPOSITO, manejar(async (req, res) => {
  const m = await Mov.motivoDeEgreso(req.body.motivo);
  let autorizo = null;
  if (m.requiere_autorizacion) {
    const a = await validarAutorizacion(req, 'stock.movimientos.registrar');
    if (!a.ok) return res.status(a.status).json({ error: `El motivo "${m.nombre}" necesita la autorización de un supervisor.`, codigo: a.codigo });
    autorizo = a.supervisor.username;
  }
  const r = await Mov.egresar(req.body, { userId: usuario(req) });
  await auditar(req, { modulo: 'stock', accion: 'egreso', entidad: 'egreso', entidad_id: r.documento, detalle: `motivo ${r.motivo}${autorizo ? `, autorizó ${autorizo}` : ''}` });
  res.status(201).json(r);
}));

router.post('/transferencias', REGISTRAR, EN_AMBOS, manejar(async (req, res) => {
  const r = await Mov.transferir(req.body, { userId: usuario(req) });
  await auditar(req, { modulo: 'stock', accion: 'transferencia', entidad: 'transferencia', entidad_id: r.documento, detalle: `${r.origen_id} -> ${r.destino_id}` });
  res.status(201).json(r);
}));

router.post('/movimientos/:id/corregir', REGISTRAR, EN_EL_DEL_MOVIMIENTO, manejar(async (req, res) => {
  const r = await Mov.corregir(Number(req.params.id), req.body.observacion, { userId: usuario(req) });
  await auditar(req, { modulo: 'stock', accion: 'correccion', entidad: 'movimiento', entidad_id: String(req.params.id), detalle: req.body.observacion });
  res.status(201).json(r);
}));

// ---- Motivos de ingreso y de egreso (RF12) ----

router.get('/motivos', VER, manejar(async (req, res) => res.json((await pool.query('SELECT * FROM motivos_stock ORDER BY tipo, reservado DESC, nombre'))[0])));

const CLASES = ['merma', 'sin_asiento', 'otra'];
router.post('/motivos', REGISTRAR, manejar(async (req, res) => {
  const b = req.body;
  if (!/^[a-z0-9_]{2,50}$/.test(b.codigo ?? '') || typeof b.nombre !== 'string' || !b.nombre.trim()) return res.status(400).json({ error: 'Indicá "codigo" (minúsculas, números y guion bajo) y "nombre".' });
  if (!['ingreso', 'egreso'].includes(b.tipo)) return res.status(400).json({ error: '"tipo" debe ser ingreso o egreso.' });
  if (b.clase_contable !== undefined && !CLASES.includes(b.clase_contable)) return res.status(400).json({ error: `"clase_contable" debe ser una de: ${CLASES.join(', ')}.` });
  try {
    const [r] = await pool.query('INSERT INTO motivos_stock (codigo, nombre, tipo, requiere_autorizacion, requiere_observacion, clase_contable) VALUES (?, ?, ?, ?, ?, ?)',
      [b.codigo, b.nombre.trim(), b.tipo, b.requiere_autorizacion ? 1 : 0, b.requiere_observacion ? 1 : 0, b.clase_contable ?? 'otra']);
    res.status(201).json((await pool.query('SELECT * FROM motivos_stock WHERE id = ?', [r.insertId]))[0][0]);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya existe un motivo con ese código.' });
    throw err;
  }
}));

// Un motivo reservado del sistema no se desactiva y conserva su clase contable (RF12).
router.put('/motivos/:id', REGISTRAR, manejar(async (req, res) => {
  const [[m]] = await pool.query('SELECT * FROM motivos_stock WHERE id = ?', [req.params.id]);
  if (!m) return res.status(404).json({ error: 'Motivo no encontrado.' });
  const b = req.body;
  if (m.reservado && (b.activo === false || (b.clase_contable !== undefined && b.clase_contable !== m.clase_contable)))
    return res.status(409).json({ error: 'Es un motivo reservado del sistema: no se desactiva ni cambia de clase contable.' });
  if (b.clase_contable !== undefined && !CLASES.includes(b.clase_contable)) return res.status(400).json({ error: `"clase_contable" debe ser una de: ${CLASES.join(', ')}.` });
  await pool.query('UPDATE motivos_stock SET nombre = ?, requiere_autorizacion = ?, requiere_observacion = ?, clase_contable = ?, activo = ? WHERE id = ?',
    [b.nombre?.trim() || m.nombre, (b.requiere_autorizacion ?? m.requiere_autorizacion) ? 1 : 0, (b.requiere_observacion ?? m.requiere_observacion) ? 1 : 0, b.clase_contable ?? m.clase_contable, b.activo === false ? 0 : 1, m.id]);
  res.json((await pool.query('SELECT * FROM motivos_stock WHERE id = ?', [m.id]))[0][0]);
}));

module.exports = router;
