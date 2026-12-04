const crypto = require('crypto');
const mysql = require('mysql2/promise');
const pool = require('../config/db');
const registro = require('../instancias/registro');
const { crearInstancia } = require('../instancias/alta');
const Funciones = require('../funciones/servicio');
const Modulos = require('../modulos/registro');
const Notificacion = require('../models/notificacionModel');
const C = require('./consolidacionService');
const logger = require('../utils/logger');

// Sucursales del mismo servidor (Usuarios RN79: cada cliente tiene su servidor y cada sucursal es una instancia). La Casa Central las
// da de alta y les pide los paquetes directamente: se conservan la firma, las versiones y los totales de RF20, sin archivos ni claves a mano.
const invalida = (m, status = 400) => Object.assign(new C.ConsolidacionInvalida(m), { status });
const propia = async () => (await pool.query('SELECT codigo_instancia, razon_social, cuit, sucursal, perfil_rubro FROM configuracion_instancia WHERE id = 1'))[0][0];
const iso = (d) => { const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
// Días cerrados desde `desde` hasta ayer.
const cerrados = (desde) => {
  const r = [], hoy = iso(new Date());
  for (const d = new Date(`${desde}T12:00:00`); iso(d) < hoy; d.setDate(d.getDate() + 1)) r.push(iso(d));
  return r;
};
const local = (codigo) => registro.listar().find((i) => i.codigo === codigo && i !== registro.actual());
const importados = async (codigo) => new Set((await pool.query("SELECT modulo, periodo, version FROM paquetes_recibidos WHERE sucursal = ? AND estado = 'importado'", [codigo]))[0]
  .flatMap((r) => [`${r.modulo}|${iso(new Date(r.periodo))}`, `${r.modulo}|${iso(new Date(r.periodo))}|${r.version}`]));

// La red como la lleva la Casa Central: ella primero y sus sucursales.
const red = async () => {
  const p = await propia();
  const filas = [{ codigo: p?.codigo_instancia, nombre: p?.sucursal, estado: 'Casa Central', central: true, activa: true }];
  for (const s of (await C.sucursales()).filter((x) => x.codigo !== p?.codigo_instancia)) {
    const tengo = await importados(s.codigo);
    const faltan = cerrados(iso(new Date(s.desde))).filter((d) => s.modulos.some((m) => !tengo.has(`${m}|${d}`))).length;
    filas.push({ codigo: s.codigo, nombre: s.nombre, estado: !s.activa ? 'dada de baja' : faltan ? `faltan ${faltan} día(s)` : 'al día', central: false, activa: s.activa, en_este_servidor: !!local(s.codigo) });
  }
  return filas;
};

// Una sucursal ve la misma red, sin el estado de las demás; `esta` marca desde dónde se mira.
const listar = async () => {
  const p = await propia();
  const central = registro.listar().find((i) => i.principal);
  if (central && central !== registro.actual()) {
    return (await registro.dentroDe(central, red)).map((f) => ({
      codigo: f.codigo, nombre: f.nombre, estado: f.central ? 'Casa Central' : f.activa ? 'Sucursal' : 'dada de baja', central: f.central, activa: f.activa, esta: f.codigo === p?.codigo_instancia,
    }));
  }
  const [[cfg]] = await pool.query('SELECT es_sucursal, es_casa_central FROM consolidacion_config WHERE id = 1');
  // Sucursal de una Casa Central en otro servidor: desde acá no se conoce la red.
  if (cfg?.es_sucursal && !cfg.es_casa_central) return [{ codigo: p?.codigo_instancia, nombre: p?.sucursal, estado: 'Sucursal', central: false, activa: true, esta: true }];
  return (await red()).map((f) => ({ ...f, esta: !!f.central }));
};

const crear = async ({ nombre, codigo, admin_usuario }, actor) => {
  const central = registro.actual();
  const p = await propia();
  if (!p) throw invalida('La instancia todavía no tiene código: hacé el alta primero.', 409);
  if (registro.listar().length > 1 && !central.principal) throw invalida('Las sucursales se dan de alta desde la Casa Central (en instancias.json, "principal": true).', 409);
  const [[cfg]] = await pool.query('SELECT es_sucursal, es_casa_central, destino_url FROM consolidacion_config WHERE id = 1');
  if (cfg.es_sucursal && !cfg.es_casa_central) throw invalida('Esta instancia es una sucursal: las sucursales se dan de alta desde la Casa Central.', 409);
  if (typeof nombre !== 'string' || !nombre.trim() || nombre.trim().length > 60) throw invalida('El nombre de la sucursal es obligatorio (hasta 60 letras).');
  const usuario = String(admin_usuario || 'admin').trim();
  if (!/^[A-Za-z0-9._-]{3,30}$/.test(usuario)) throw invalida('El usuario administrador son de 3 a 30 letras, números, punto o guion.');

  const admin = await mysql.createConnection(central.conexion);
  try {
    const baseDe = (c) => `${central.db.slice(0, 63 - c.length)}_${c.toLowerCase()}`;
    const hayBase = async (c) => (await admin.query('SELECT COUNT(*) AS n FROM information_schema.schemata WHERE schema_name = ?', [baseDe(c)]))[0][0].n > 0;
    const usados = new Set([p.codigo_instancia, ...registro.listar().map((i) => i.codigo), ...(await C.sucursales()).map((s) => s.codigo)]);
    let cod = String(codigo || '').trim().toUpperCase();
    if (cod) {
      if (!/^[A-Z0-9]{2,10}$/.test(cod)) throw invalida('El código son 2 a 10 letras mayúsculas o números.');
      if (usados.has(cod) || (await hayBase(cod))) throw invalida('Ese código ya está en uso.', 409);
    } else {
      for (let n = 2; !cod; n++) { const c = `SUC${String(n).padStart(2, '0')}`; if (!usados.has(c) && !(await hayBase(c))) cod = c; }
    }

    const db = baseDe(cod);
    const entrada = { codigo: cod, db, nombre: nombre.trim(), hosts: [], afip: { cuit: '', certPath: '', keyPath: '' } }; // sin ARCA: no puede heredar el punto de venta de la Casa Central
    const nueva = registro.preparar(entrada);
    const password = crypto.randomBytes(9).toString('base64url');
    try {
      await crearInstancia({ ...nueva.conexion, database: db }, { codigo: cod, razonSocial: p.razon_social, cuit: p.cuit, sucursal: entrada.nombre, perfil: p.perfil_rubro, adminUsuario: usuario, adminPassword: password });

      const on = await Funciones.cambiar(pool, { activar: ['USU-CONSOL'] }, actor);
      if (!on.ok) throw invalida(on.error, on.status);
      const modulos = (await pool.query("SELECT codigo FROM modulos_instalados WHERE estado = 'instalado'"))[0].map((m) => [m.codigo]);
      const funciones = await Funciones.deseado(pool);
      const suya = await registro.dentroDe(nueva, async () => {
        await pool.query('INSERT IGNORE INTO modulos_instalados (codigo) VALUES ?', [modulos]);
        Modulos.invalidar();
        await Funciones.replicar(pool, funciones, actor);
        const e = await C.configurar({ sucursal: true, casa_central: false });
        return { clave_publica: e.clave_publica, modulos: await C.modulosPublicables() };
      });
      await C.configurar({ sucursal: !!cfg.es_sucursal, casa_central: true, destino_url: cfg.destino_url });
      registro.agregar(central, nueva, entrada);
      await C.registrarSucursal({ codigo: cod, nombre: entrada.nombre, ...suya, desde: iso(new Date()) });
    } catch (err) {
      // La base a medio crear no se toca (la app nunca borra bases); el próximo intento usa otro código.
      logger.error(`[sucursales] alta de ${cod} (base ${db}) incompleta: ${err.message}`);
      if (nueva.pool && !registro.listar().includes(nueva)) await nueva.pool.end().catch(() => {});
      if (['ER_DBACCESS_DENIED_ERROR', 'ER_ACCESS_DENIED_ERROR'].includes(err.code)) throw invalida('El usuario de la base de datos no tiene permiso para crear bases. Pedile a tu proveedor que lo habilite.', 409);
      throw err;
    }
    return {
      codigo: cod, nombre: entrada.nombre, usuario, contrasena_temporal: password,
      importante: 'Anotá la contraseña: no se vuelve a mostrar. En la sucursal faltan configurar las copias de seguridad y la facturación electrónica.',
    };
  } finally {
    await admin.end();
  }
};
// Un alta a la vez: dos juntas podrían elegir el mismo código.
let turno = Promise.resolve();
const crearEnTurno = (...a) => { const r = turno.then(() => crear(...a)); turno = r.catch(() => {}); return r; };

// Pide a una sucursal los días cerrados que faltan y los importa. Al revisar, recalcula además todos los anteriores: una devolución o una
// corrección cambia un día viejo, y publicar solo saca versión nueva de los que quedaron distintos.
const traer = async (s, inst, revisar) => {
  const suya = await registro.dentroDe(inst, async () => {
    let e = await C.estado();
    if (!e.sucursal) return null;
    if (!e.clave_legible) e = await C.regenerarClave();
    return { clave_publica: e.clave_publica, modulos: await C.modulosPublicables() };
  });
  if (!suya?.modulos.length) throw new Error('la sucursal no está preparada para consolidar');
  await C.actualizarSucursal(s.codigo, suya);

  const tengo = await importados(s.codigo);
  const rechazados = new Set((await pool.query("SELECT modulo, periodo, version FROM paquetes_recibidos WHERE sucursal = ? AND estado = 'rechazado' AND periodo IS NOT NULL", [s.codigo]))[0]
    .map((r) => `${r.modulo}|${iso(new Date(r.periodo))}|${r.version}`));
  const todos = cerrados(iso(new Date(s.desde)));
  // shortcut: se revisa hasta un año atrás (lo que abarca un informe) y se atrasan de a 62 días por vuelta. Si la revisión diaria pesa
  // demasiado, que cada módulo informe qué días cambiaron en vez de recalcularlos.
  const dias = new Set([...todos.filter((d) => suya.modulos.some((m) => !tengo.has(`${m}|${d}`))).slice(0, 62), ...(revisar ? todos.slice(-366) : [])]);
  let nuevos = 0;
  const problemas = [];
  for (const periodo of [...dias].sort()) {
    const sobres = await registro.dentroDe(inst, async () => {
      const r = [];
      for (const h of await C.publicar({ periodo })) {
        const [[p]] = await pool.query('SELECT sobre FROM paquetes_publicados WHERE modulo = ? AND periodo = ? AND version = ?', [h.modulo, periodo, h.version]);
        r.push(JSON.parse(p.sobre));
      }
      return r;
    });
    for (const sobre of sobres) {
      const clave = `${sobre.modulo}|${periodo}|${sobre.version}`;
      if (tengo.has(clave) || (!revisar && rechazados.has(clave))) continue; // un rechazo se reintenta al revisar, no en cada vuelta
      await C.prepararImportacion(sobre);
      const r = await C.importar(sobre);
      if (r.importado) nuevos++;
      else if (r.rechazado) problemas.push(`${sobre.modulo} ${periodo}: ${r.motivo}`);
    }
  }
  if (problemas.length) throw new Error(problemas[0]);
  return nuevos;
};

const traerTodas = async ({ revisar = true } = {}) => {
  const resultado = [];
  for (const s of await C.sucursales()) {
    const inst = local(s.codigo); // las de otro servidor siguen entrando por archivo o por envío
    if (!s.activa || !inst) continue;
    const clave = `consol-sucursal-${s.codigo}`;
    try {
      const nuevos = await traer(s, inst, revisar);
      await Notificacion.resolverPorClave(clave, 'La sucursal se actualizó');
      resultado.push({ sucursal: s.nombre, resultado: nuevos ? `${nuevos} paquete(s) nuevos` : 'sin novedades' });
    } catch (err) {
      logger.error(`[sucursales] ${s.codigo}: ${err.message}`);
      await Notificacion.crear({ modulo: 'usuarios', tipo: 'consolidacion_sucursal', severidad: 'alta', roles: ['administrador'], clave, mensaje: `No se pudo actualizar la sucursal ${s.nombre}: ${err.message}` });
      resultado.push({ sucursal: s.nombre, resultado: `no se pudo: ${err.message}` });
    }
  }
  return resultado;
};

// De a una: la revisión automática y «Actualizar ahora» juntas publicarían dos veces la misma versión.
let revision = Promise.resolve();
const actualizar = (opciones) => { const r = revision.then(() => traerTodas(opciones)); revision = r.catch(() => {}); return r; };

// La corre el trabajador: una vez por hora trae lo que falta y una vez por día (al cambiar la fecha) revisa todo.
const ultima = new Map(); // Casa Central -> { hora, dia }
const automatico = async (ahora = Date.now()) => {
  const [[c]] = await pool.query('SELECT es_casa_central FROM consolidacion_config WHERE id = 1');
  if (!c?.es_casa_central) return null;
  const k = registro.actual().codigo, u = ultima.get(k) ?? {};
  if (u.hora && ahora - u.hora < 3600000) return null;
  const dia = iso(new Date(ahora));
  ultima.set(k, { hora: ahora, dia });
  return actualizar({ revisar: u.dia !== dia });
};

// Para elegir la sucursal en la pantalla de ingreso. Solo cuando las sucursales se crearon desde la aplicación (hay una principal).
const paraIngresar = () => {
  const l = registro.listar();
  const central = l.find((i) => i.principal);
  return central ? [central, ...l.filter((i) => i !== central)].map((i) => ({ codigo: i.codigo, nombre: i === central ? 'Casa Central' : i.nombre ?? i.codigo })) : [];
};

module.exports = { listar, crear: crearEnTurno, actualizar, automatico, paraIngresar };
