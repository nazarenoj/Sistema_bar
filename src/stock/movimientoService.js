const pool = require('../config/db');
const Deposito = require('../models/depositoModel');
const Presentacion = require('../models/presentacionModel');
const Costos = require('./costoService');
const Compromiso = require('./compromisoService');
const Lotes = require('./loteService');
const Saldo = require('./saldoSucursal');
const Sucursal = require('../sucursales/contexto');
const { exigirLibre } = require('./tomaAlcance');
const { idGlobal } = require('../utils/idGlobal');
const Claves = require('../servicios/comprobanteTerceroService');
const M = require('../mensajeria/servicio');

// Movimientos y kardex (Stock RF04, RF12, RF13, RF18, RN02). Todo cambio de existencias es un movimiento de solo
// agregar; el saldo sale de sumarlos y un error se corrige con un movimiento inverso que referencia al original.
// `insumos.stock` y `productos.stock` son un total derivado: un trigger impide tocarlos si no es desde `registrar`.
class MovimientoInvalido extends Error {}
const invalido = (m, status = 400) => Object.assign(new MovimientoInvalido(m), { status });

const TABLA = { insumo: 'insumos', producto: 'productos' };
const COL = { insumo: 'insumo_id', producto: 'producto_id' };

// `bloquear`: toma el lock exclusivo de la fila del ítem. Hace falta antes de insertar un movimiento: el INSERT toma un lock
// compartido sobre el ítem (por la clave foránea) y el UPDATE posterior pediría el exclusivo; dos ventas a la vez sobre el
// mismo ítem se bloquearían entre sí (deadlock). Con el exclusivo desde el principio, una espera a la otra.
const itemValido = async (conn, item, bloquear = false) => {
  if (!item || !TABLA[item.tipo] || !Number.isInteger(item.id)) throw invalido('Ítem inválido: indicá { tipo: "insumo" | "producto", id }.');
  const [[fila]] = await conn.query(`SELECT * FROM ${TABLA[item.tipo]} WHERE id = ?${bloquear ? ' FOR UPDATE' : ''}`, [item.id]);
  if (!fila) throw invalido(`El ${item.tipo} ${item.id} no existe.`, 404);
  return fila;
};

// Registra un movimiento y actualiza el total del ítem, en la transacción de `conn`. `cantidad` va con signo y en
// la unidad base. Es la única vía para cambiar existencias.
const registrar = async (conn, m) => {
  const cantidad = Number(m.cantidad);
  if (!Number.isFinite(cantidad) || cantidad === 0) throw invalido('La cantidad del movimiento no puede ser cero.');
  const fila = await itemValido(conn, m.item, true);
  const dep = m.deposito_id ? await Deposito.getById(m.deposito_id, conn) : await Deposito.getPredeterminado(conn);
  if (!dep) throw invalido(`El depósito ${m.deposito_id} no existe.`, 404); // tampoco el de otra sucursal
  if (m.lote_id && !(await Lotes.porId(conn, m.lote_id))) throw invalido('El lote no existe.', 404);
  const deposito = dep.id;
  await Saldo.aplicar(m.item.tipo, [fila], conn); // el costo promedio pondera lo que la sucursal tenía antes de este movimiento
  const id_global = await idGlobal();
  // El costo queda congelado en el movimiento (RN63). Un egreso se valoriza según el método de la instancia y consume las
  // capas de PEPS (una transferencia no cambia lo que hay: no las consume); un ingreso trae su costo.
  let costo = m.costo_unitario ?? null;
  let provisorio = m.costo_provisorio ? 1 : 0;
  if (cantidad < 0) {
    const e = await Costos.alEgresar(conn, m.item, -cantidad, { consumir: m.tipo !== 'transferencia', capa: m.capa_movimiento_id });
    if (costo === null) { costo = e.costo_unitario; provisorio = e.provisorio ? 1 : 0; }
  }
  const [r] = await conn.query(
    `INSERT INTO stock_movimientos (id_global, ${COL[m.item.tipo]}, deposito_id, tipo, motivo, cantidad, costo_unitario, presentacion_id, factor_aplicado,
       cantidad_presentacion, documento_tipo, documento, movimiento_original_id, user_id, observacion, operacion_clave, venta_no_fiscal, costo_provisorio,
       lote_id, origen_lote, lote_indicado)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [id_global, m.item.id, deposito, m.tipo, m.motivo, cantidad, costo, m.presentacion_id ?? null, m.factor_aplicado ?? null,
      m.cantidad_presentacion ?? null, m.documento_tipo ?? null, m.documento ?? null, m.movimiento_original_id ?? null, m.user_id ?? null, m.observacion ?? null, m.operacion_clave ?? null, m.venta_no_fiscal ? 1 : 0, provisorio,
      m.lote_id ?? null, m.origen_lote ?? null, m.lote_indicado ?? null]);
  if (cantidad > 0 && costo !== null && m.tipo !== 'transferencia') await Costos.alIngresar(conn, m.item, cantidad, Number(costo), r.insertId, fila.stock);
  await conn.query('SET @chepola_mov = 1');
  try {
    await conn.query(`UPDATE ${TABLA[m.item.tipo]} SET stock = stock + ? WHERE id = ?`, [cantidad, m.item.id]);
  } finally {
    await conn.query('SET @chepola_mov = 0');
  }
  await require('./agotadoService').alCambiar(conn, m.item); // RF32: avisa a Ventas si un artículo se agota o vuelve
  return { id: r.insertId, id_global, costo_unitario: costo === null ? null : Number(costo), costo_provisorio: provisorio };
};

const conTransaccion = async (fn) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const r = await fn(conn);
    await conn.commit();
    return r;
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
};

// Saldo inicial al crear un ítem con existencias (el campo stock ya no se carga a mano).
const saldoInicial = async (item, cantidad, conn, userId = null) => {
  if (!(Number(cantidad) > 0)) return null;
  const c = conn ?? pool;
  return conn
    ? registrar(c, { item, tipo: 'ajuste', motivo: 'saldo_inicial', cantidad, documento_tipo: 'inicial', user_id: userId })
    : conTransaccion((cx) => registrar(cx, { item, tipo: 'ajuste', motivo: 'saldo_inicial', cantidad, documento_tipo: 'inicial', user_id: userId }));
};

// ---- Ingreso manual (RF04) ----

const motivoDe = async (conn, codigo, tipo) => {
  const [[m]] = await conn.query('SELECT * FROM motivos_stock WHERE codigo = ? AND tipo = ? AND activo = 1', [codigo, tipo]);
  if (!m) throw invalido(`El motivo "${codigo}" no existe o no es un motivo de ${tipo}.`);
  return m;
};

// Cantidad de la línea en unidad base; con presentación, ID y factor quedan guardados (RF02).
const lineaABase = async (conn, l, uso) => {
  if (!(Number(l.cantidad) > 0)) throw invalido('La cantidad de cada línea debe ser mayor que cero.');
  if (!l.presentacion_id) return { cantidad: Number(l.cantidad) };
  if (l.item.tipo !== 'insumo') throw invalido('Solo los insumos tienen presentaciones.');
  const p = await Presentacion.getById(l.presentacion_id, conn);
  const vigente = p && (!p.vigente_hasta || new Date(p.vigente_hasta) > new Date());
  if (!p || p.insumo_id !== l.item.id || !vigente || !String(p.usos).split(',').includes(uso)) throw invalido(`La presentación debe ser una presentación vigente de uso "${uso}" de ese ítem.`);
  return { cantidad: Presentacion.aBase(p, l.cantidad), presentacion_id: p.id, factor_aplicado: p.factor, cantidad_presentacion: Number(l.cantidad) };
};

const claveComprobante = (c) => (c?.numero ? [c.cuit, c.clase, c.tipo, c.punto_venta, c.numero].map((x) => String(x ?? '').trim().toUpperCase()).join('-') : null);

// Identificación del comprobante de un tercero (Usuarios RF27): reserva la clave antes de confirmar el ingreso. Si no queda reservada, el ingreso no se hace.
const ESTADOS_CLAVE = {
  duplicado_exacto: [409, 'Ese comprobante ya fue cargado (duplicado exacto): un comprobante se registra una sola vez.'],
  en_proceso: [409, 'Otra carga de este comprobante está en proceso.'],
  casi_duplicado: [409, 'Hay un comprobante muy parecido ya cargado: revisalo y, si es distinto, confirmá con el motivo.'],
  bloqueado_cae: [409, 'Ese CAE ya pertenece a otro comprobante: corregí los datos.'],
};
const reservarClave = async (comprobante, proveedor, { userId, idSolicitud, autorizanteId }) => {
  if (!comprobante?.numero) return null;
  let r;
  try {
    r = await Claves.reservar({ ...comprobante, razon_social: comprobante.razon_social ?? proveedor }, { modulo: 'stock', userId, idSolicitud, idClave: comprobante.id_clave,
      confirmar: comprobante.confirmar_casi_duplicado ? { motivo: comprobante.confirmar_casi_duplicado.motivo, autorizante_id: autorizanteId } : null });
  } catch (err) {
    if (err instanceof Claves.ClaveInvalida) throw Object.assign(invalido(err.message, err.status), { campo: err.campo });
    throw err;
  }
  if (ESTADOS_CLAVE[r.estado]) throw Object.assign(invalido(ESTADOS_CLAVE[r.estado][1], ESTADOS_CLAVE[r.estado][0]), { clave: r });
  return r;
};

const ingresar = async ({ deposito_id, motivo, proveedor, comprobante, lineas, observacion }, { userId, idSolicitud, autorizanteId } = {}) => {
  if (!Array.isArray(lineas) || !lineas.length) throw invalido('Indicá al menos una línea.');
  const reserva = await reservarClave(comprobante, proveedor, { userId, idSolicitud, autorizanteId });
  try {
    const r = await ingresarConClave({ deposito_id, motivo, proveedor, comprobante, lineas, observacion }, { userId }, reserva);
    if (reserva) M.despertar();
    if (reserva?.estado === 'vinculable') await Claves.vincular({ id_clave: reserva.id_clave, modulo: 'stock', id_documento: r.id_global, rol: 'registro_fisico', userId });
    return r;
  } catch (err) {
    if (reserva?.id_reserva) await Claves.cancelar(reserva.id_reserva); // el ingreso no se hizo: la clave queda libre sin esperar el vencimiento
    throw err;
  }
};

const ingresarConClave = async ({ deposito_id, motivo, proveedor, comprobante, lineas, observacion }, { userId } = {}, reserva = null) => {
  return conTransaccion(async (conn) => {
    const m = await motivoDe(conn, motivo, 'ingreso');
    if (m.requiere_observacion && !String(observacion ?? '').trim()) throw invalido(`El motivo "${m.nombre}" exige una observación.`);
    const dep = deposito_id ? await Deposito.getById(deposito_id, conn) : await Deposito.getPredeterminado(conn);
    if (!dep || !dep.activo) throw invalido('El depósito no existe o está inactivo.');
    const clave = claveComprobante(comprobante);
    const id_global = await idGlobal();
    try {
      await conn.query(
        `INSERT INTO stock_ingresos (sucursal_id, id_global, deposito_id, motivo, proveedor, comprobante_cuit, comprobante_clase, comprobante_tipo, comprobante_pto, comprobante_numero, comprobante_cae, clave_comprobante, user_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [dep.sucursal_id, id_global, dep.id, m.codigo, proveedor ?? null, comprobante?.cuit ?? null, comprobante?.clase ?? null, comprobante?.tipo ?? null, comprobante?.punto_venta ?? null, comprobante?.numero ?? null, comprobante?.cae ?? null, reserva ? null : clave, userId ?? null]); // con la identificación de F6 la unicidad es de la clave de plataforma, que permite volver a cargar uno anulado
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') throw invalido('Ese comprobante de origen ya fue registrado: un ingreso físico se registra una sola vez.', 409);
      throw err;
    }
    const movs = [];
    for (const l of lineas) {
      await itemValido(conn, l.item);
      await exigirLibre(conn, l.item.tipo, l.item.id, dep.id);
      if (l.costo_unitario !== undefined && l.costo_unitario !== null && !(Number(l.costo_unitario) >= 0)) throw invalido('El costo unitario debe ser mayor o igual a cero.');
      const base = await lineaABase(conn, l, 'compra');
      const lote = await Lotes.paraIngreso(conn, l.item, l.lote); // código, elaboración y vencimiento si el ítem controla lote
      movs.push(await registrar(conn, { item: l.item, deposito_id: dep.id, tipo: 'ingreso', motivo: m.codigo, cantidad: base.cantidad, costo_unitario: l.costo_unitario, lote_id: lote?.id, presentacion_id: base.presentacion_id,
        factor_aplicado: base.factor_aplicado, cantidad_presentacion: base.cantidad_presentacion, documento_tipo: 'ingreso', documento: id_global, user_id: userId, observacion }));
    }
    if (reserva?.id_reserva) await Claves.publicarConfirmacion(conn, { idReserva: reserva.id_reserva, idDocumento: id_global, modulo: 'stock', rol: 'registro_fisico', userId, docTipo: 'ingreso' });
    return { id_global, deposito_id: dep.id, motivo: m.codigo, movimientos: movs };
  });
};

// ---- Egreso por motivo (RF12) ----

// El motivo pide o no autorización (la valida la ruta) y observación. Los reservados los usan otras funciones del sistema.
const motivoDeEgreso = async (codigo) => {
  const [[m]] = await pool.query("SELECT * FROM motivos_stock WHERE codigo = ? AND tipo = 'egreso' AND activo = 1", [codigo]);
  if (!m) throw invalido(`El motivo "${codigo}" no existe o no es un motivo de egreso.`);
  return m;
};

const egresar = async ({ deposito_id, motivo, observacion, lineas }, { userId, manual = true } = {}) => {
  if (!Array.isArray(lineas) || !lineas.length) throw invalido('Indicá al menos una línea.');
  return conTransaccion(async (conn) => {
    const m = await motivoDe(conn, motivo, 'egreso');
    if (manual && m.reservado) throw invalido(`El motivo "${m.nombre}" es del sistema y no se usa en un egreso manual.`);
    if (m.requiere_observacion && !String(observacion ?? '').trim()) throw invalido(`El motivo "${m.nombre}" exige una observación.`);
    const dep = deposito_id ? await Deposito.getById(deposito_id, conn) : await Deposito.getPredeterminado(conn);
    if (!dep || !dep.activo) throw invalido('El depósito no existe o está inactivo.');
    const documento = await idGlobal();
    const movs = [];
    for (const l of lineas) {
      await itemValido(conn, l.item);
      await exigirLibre(conn, l.item.tipo, l.item.id, dep.id);
      const base = await lineaABase(conn, l, 'receta');
      for (const a of await Lotes.paraEgreso(conn, l.item, dep.id, base.cantidad, l.lote)) // FEFO, o el lote que se nombra
        movs.push(await registrar(conn, { item: l.item, deposito_id: dep.id, tipo: 'egreso', motivo: m.codigo, cantidad: -a.cantidad, lote_id: a.lote?.id, origen_lote: a.origen, presentacion_id: base.presentacion_id,
          factor_aplicado: base.factor_aplicado, cantidad_presentacion: base.cantidad_presentacion, documento_tipo: 'egreso', documento, user_id: userId, observacion }));
    }
    // La merma valorizada va a una cuenta de resultado propia (Contable RF20, RN25).
    if (m.clase_contable === 'merma') {
      const [[{ v }]] = await conn.query("SELECT COALESCE(SUM(-cantidad * COALESCE(costo_unitario, 0)), 0) AS v FROM stock_movimientos WHERE documento_tipo = 'egreso' AND documento = ?", [documento]);
      const importe = Math.round(Number(v) * 100) / 100;
      if (importe > 0) await M.publicar(conn, { origen: 'stock', destino: 'contable', tipo: 'merma_produccion', docTipo: 'egreso', docIdGlobal: documento, userId,
        contenido: { documento, motivo: m.codigo, importe, fecha_ms: Date.now() } });
    } else if (m.clase_contable === 'otra' && !m.reservado) { // los motivos «otra» siguen la regla de su motivo (Contable RF20); «sin asiento» no se informa
      const [[{ v }]] = await conn.query("SELECT COALESCE(SUM(-cantidad * COALESCE(costo_unitario, 0)), 0) AS v FROM stock_movimientos WHERE documento_tipo = 'egreso' AND documento = ?", [documento]);
      const importe = Math.round(Number(v) * 100) / 100;
      if (importe > 0) await M.publicar(conn, { origen: 'stock', destino: 'contable', tipo: 'egreso_stock', docTipo: 'egreso', docIdGlobal: documento, userId, contenido: { documento, motivo: m.codigo, importe, fecha_ms: Date.now() } });
    }
    return { documento, deposito_id: dep.id, motivo: m.codigo, clase_contable: m.clase_contable, movimientos: movs };
  });
};

// ---- Transferencia entre depósitos (RF13): un solo documento, egreso del origen e ingreso en el destino ----

const transferir = async ({ origen_id, destino_id, lineas, observacion }, { userId } = {}) => {
  if (!Array.isArray(lineas) || !lineas.length) throw invalido('Indicá al menos una línea.');
  if (!Number.isInteger(origen_id) || !Number.isInteger(destino_id) || origen_id === destino_id) throw invalido('El origen y el destino deben ser dos depósitos distintos.');
  return conTransaccion(async (conn) => {
    for (const id of [origen_id, destino_id]) {
      const d = await Deposito.getById(id, conn);
      if (!d || !d.activo) throw invalido(`El depósito ${id} no existe o está inactivo.`);
    }
    const documento = await idGlobal();
    const movs = [];
    for (const l of lineas) {
      await itemValido(conn, l.item);
      await exigirLibre(conn, l.item.tipo, l.item.id, origen_id);
      await exigirLibre(conn, l.item.tipo, l.item.id, destino_id);
      const base = await lineaABase(conn, l, 'fraccionamiento').catch(() => lineaABase(conn, l, 'receta'));
      const comun = { item: l.item, tipo: 'transferencia', motivo: 'transferencia', documento_tipo: 'transferencia', documento, user_id: userId, observacion, costo_unitario: l.costo_unitario };
      // FEFO en el origen (o el lote que se nombra); lo que entra al destino conserva el lote y el costo con que salió (RF13).
      for (const a of await Lotes.paraEgreso(conn, l.item, origen_id, base.cantidad, l.lote)) {
        const salida = await registrar(conn, { ...comun, deposito_id: origen_id, cantidad: -a.cantidad, lote_id: a.lote?.id, origen_lote: a.origen });
        movs.push(salida);
        movs.push(await registrar(conn, { ...comun, deposito_id: destino_id, cantidad: a.cantidad, lote_id: a.lote?.id, costo_unitario: salida.costo_unitario, costo_provisorio: salida.costo_provisorio }));
      }
    }
    return { documento, origen_id, destino_id, movimientos: movs };
  });
};

// ---- Corrección: un movimiento inverso que referencia al original (RN02) ----

const corregir = async (movimientoId, observacion, { userId } = {}) => {
  if (!String(observacion ?? '').trim()) throw invalido('El motivo de la corrección es obligatorio.');
  return conTransaccion(async (conn) => {
    const [[o]] = await conn.query(`SELECT * FROM stock_movimientos WHERE id = ? AND ${Saldo.deSucursal()} FOR UPDATE`, [movimientoId, await Sucursal.id()]);
    if (!o) throw invalido('Movimiento no encontrado.', 404);
    if (o.movimiento_original_id) throw invalido('Una corrección no se vuelve a corregir: registrá un movimiento nuevo.');
    const [[ya]] = await conn.query('SELECT id FROM stock_movimientos WHERE movimiento_original_id = ?', [o.id]);
    if (ya) throw invalido('Ese movimiento ya fue corregido.', 409);
    const item = o.insumo_id ? { tipo: 'insumo', id: o.insumo_id } : { tipo: 'producto', id: o.producto_id };
    await exigirLibre(conn, item.tipo, item.id, o.deposito_id);
    return registrar(conn, { item, deposito_id: o.deposito_id, tipo: 'correccion', motivo: 'correccion', cantidad: -Number(o.cantidad), costo_unitario: o.costo_unitario,
      presentacion_id: o.presentacion_id, factor_aplicado: o.factor_aplicado, cantidad_presentacion: o.cantidad_presentacion ? -Number(o.cantidad_presentacion) : null, costo_provisorio: o.costo_provisorio, lote_id: o.lote_id,
      documento_tipo: o.documento_tipo, documento: o.documento, movimiento_original_id: o.id, user_id: userId, observacion });
  });
};

// ---- Consultas (RF18) ----

const colItem = (tipo) => COL[tipo] ?? null;

// Saldo de un ítem, sumando movimientos (en un depósito, o en todos).
const saldo = async (item, deposito_id, conn = pool) => {
  const [[r]] = await conn.query(`SELECT COALESCE(SUM(cantidad), 0) AS saldo FROM stock_movimientos WHERE ${COL[item.tipo]} = ? AND ${Saldo.deSucursal()} ${deposito_id ? 'AND deposito_id = ?' : ''}`,
    deposito_id ? [item.id, await Sucursal.id(), deposito_id] : [item.id, await Sucursal.id()]);
  return Number(r.saldo);
};

// Existencias por ítem y depósito: físico, comprometido por ventas en curso y disponible = físico − comprometido (RF18).
// El reservado de Ventas Online no existe sin ese módulo.
// `depositos` (alcance): null = todos.
const enDepositos = async (donde, params, depositos) => {
  donde.push(Saldo.deSucursal('m.deposito_id')); params.push(await Sucursal.id());
  if (depositos) { donde.push('m.deposito_id IN (?)'); params.push(depositos.length ? depositos : [0]); }
};

const existencias = async ({ deposito_id, tipo } = {}, depositos = null) => {
  const donde = [];
  const params = [];
  await enDepositos(donde, params, depositos);
  if (deposito_id) { donde.push('m.deposito_id = ?'); params.push(deposito_id); }
  const filtro = `WHERE ${donde.join(' AND ')}`;
  const filas = [];
  const tomados = await Compromiso.comprometidos();
  for (const t of tipo ? [tipo] : ['insumo', 'producto']) {
    const [rows] = await pool.query(
      `SELECT '${t}' AS tipo, x.id AS item_id, x.nombre, ${t === 'insumo' ? 'x.unidad' : "'unidad'"} AS unidad, d.id AS deposito_id, d.nombre AS deposito, SUM(m.cantidad) AS fisico
       FROM stock_movimientos m JOIN ${TABLA[t]} x ON x.id = m.${COL[t]} JOIN depositos d ON d.id = m.deposito_id ${filtro} AND m.${COL[t]} IS NOT NULL
       GROUP BY x.id, x.nombre, d.id, d.nombre ${t === 'insumo' ? ', x.unidad' : ''} ORDER BY x.nombre, d.nombre`, params);
    filas.push(...rows.map((r) => {
      const fisico = Number(r.fisico);
      const comprometido = tomados.get(Compromiso.recursoDe(t, r.item_id, r.deposito_id)) ?? 0;
      return { ...r, fisico, comprometido, disponible: fisico - comprometido };
    }));
  }
  return filas;
};

// Kardex de un ítem: sus movimientos con el saldo corrido (RF18).
const kardex = async ({ item, deposito_id, desde, hasta }, depositos = null) => {
  await itemValido(pool, item);
  const donde = [`m.${COL[item.tipo]} = ?`];
  const params = [item.id];
  if (deposito_id) { donde.push('m.deposito_id = ?'); params.push(deposito_id); }
  await enDepositos(donde, params, depositos);
  const [filas] = await pool.query(
    `SELECT m.id, m.id_global, m.created_at, m.tipo, m.motivo, m.cantidad, m.costo_unitario, m.deposito_id, d.nombre AS deposito, m.documento_tipo, m.documento,
            m.movimiento_original_id, m.user_id, m.observacion, SUM(m.cantidad) OVER (ORDER BY m.id) AS saldo
     FROM stock_movimientos m JOIN depositos d ON d.id = m.deposito_id WHERE ${donde.join(' AND ')} ORDER BY m.id`, params);
  const dentro = filas.filter((f) => (!desde || new Date(f.created_at) >= new Date(`${desde} 00:00:00`)) && (!hasta || new Date(f.created_at) <= new Date(`${hasta} 23:59:59`)));
  return dentro.map((f) => ({ ...f, cantidad: Number(f.cantidad), saldo: Number(f.saldo) }));
};

// Egresos por motivo de clase "merma" (incluye la merma de fin de día), RF18.
const mermas = async ({ desde, hasta } = {}, depositos = null) => {
  const donde = ["m.tipo = 'egreso'", "ms.clase_contable = 'merma'"];
  const params = [];
  if (desde) { donde.push('m.created_at >= ?'); params.push(`${desde} 00:00:00`); }
  if (hasta) { donde.push('m.created_at <= ?'); params.push(`${hasta} 23:59:59`); }
  await enDepositos(donde, params, depositos);
  const [rows] = await pool.query(
    `SELECT m.motivo, ms.nombre AS motivo_nombre, COUNT(*) AS movimientos, -SUM(m.cantidad) AS cantidad FROM stock_movimientos m JOIN motivos_stock ms ON ms.codigo = m.motivo
     WHERE ${donde.join(' AND ')} GROUP BY m.motivo, ms.nombre ORDER BY cantidad DESC`, params);
  return rows.map((r) => ({ ...r, cantidad: Number(r.cantidad) }));
};

// Una presentación con movimientos no se edita (RN61): se crea una versión nueva.
Presentacion.registrarDetectorUso(async (id) => (await pool.query('SELECT 1 FROM stock_movimientos WHERE presentacion_id = ? LIMIT 1', [id]))[0].length > 0);

module.exports = { MovimientoInvalido, registrar, saldoInicial, ingresar, reservarClave, egresar, transferir, corregir, saldo, existencias, kardex, mermas, motivoDeEgreso, colItem, claveComprobante };
