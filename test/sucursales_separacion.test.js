// Protección contra mezclar sucursales: dos sucursales de dos CUIT con datos marcados. Toda ruta está verificada acá o anotada como
// pendiente en sucursales_rutas_pendientes.txt, y esa lista solo puede achicarse. Mientras no esté vacía, la aplicación no crea sucursales.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { iniciarApp } = require('./ayudas');

const TOPE = 854; // cantidad de rutas pendientes: bajarlo a medida que se verifican; nunca subirlo

// Revisadas: o solo tocan datos del cliente entero, o filtran por la sucursal de la sesión.
const VERIFICADAS = `
GET /health
GET /api
POST /api/auth/login
POST /api/auth/logout
GET /api/auth/sesion
POST /api/auth/cambiar-password
POST /api/auth/cambiar-usuario
POST /api/auth/sucursal
POST /api/terminales/ping
GET /api/terminales
POST /api/terminales
PUT /api/terminales/:id
GET /api/sesiones
POST /api/sesiones/:id/cerrar
GET /api/notificaciones
POST /api/notificaciones/:id/leida
POST /api/notificaciones/:id/resuelta
GET /api/integracion/pendientes
GET /api/integracion/documentos/:idGlobal
POST /api/integracion/pendientes/:id/reintentar
POST /api/integracion/pendientes/:id/descartar
GET /api/usuarios
POST /api/usuarios
PUT /api/usuarios/:id
POST /api/usuarios/:id/desactivar
POST /api/usuarios/:id/activar
POST /api/usuarios/:id/desbloquear
POST /api/usuarios/:id/password
GET /api/roles
GET /api/roles/permisos
POST /api/roles
PUT /api/roles/:id
DELETE /api/roles/:id
GET /api/roles/usuarios/:id
PUT /api/roles/usuarios/:id
GET /api/auditoria
GET /api/auditoria/verificar
GET /api/auditoria/exportar
`.trim().split('\n');

const ARCHIVO = path.join(__dirname, 'sucursales_rutas_pendientes.txt');
const pendientes = () => fs.readFileSync(ARCHIVO, 'utf8').split(/\r?\n/).filter(Boolean);

// Todas las rutas que atiende la aplicación (Express 4).
const rutasDe = (stack, base = '') => stack.flatMap((capa) => {
  if (capa.route) {
    if (capa.route.path instanceof RegExp) return []; // el que sirve la pantalla: no lee datos
    return [].concat(capa.route.path).flatMap((p) => Object.keys(capa.route.methods)
      .map((m) => `${m.toUpperCase()} ${(base + p).replace(/(.)\/$/, '$1')}`));
  }
  if (capa.name !== 'router') return [];
  let i = 0;
  const montaje = capa.regexp.source.replace(/^\^/, '').replace('\\/?(?=\\/|$)', '')
    .replace(/\(\?:\\\/\(\[\^\\?\/\]\+\?\)\)/g,() => `\\/:${capa.keys[i++].name}`).replace(/\\\//g, '/');
  return rutasDe(capa.handle.stack, base + montaje);
});

let api, pool, cerrar, Sucursal, uno, dos, roles;
const CLAVE = 'clave-larga-1';
const ids = {};

const crearUsuario = async (username, { global, sucursal } = {}) => {
  const [r] = await pool.query('INSERT INTO users (username, password_hash, rol) VALUES (?, ?, ?)', [username, await bcrypt.hash(CLAVE, 4), global === 'administrador' ? 'admin' : 'empleado']);
  if (global) await pool.query('INSERT INTO usuario_roles (user_id, rol_id) VALUES (?, ?)', [r.insertId, roles[global]]);
  if (sucursal) await pool.query('INSERT INTO usuario_roles_sucursal (user_id, rol_id, sucursal_id) VALUES (?, ?, ?)', [r.insertId, roles[sucursal[1]], sucursal[0]]);
  return r.insertId;
};
const login = (username, extra = {}) => api('POST', '/api/auth/login', { body: { username, password: CLAVE, ...extra } });

before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  Sucursal = require('../src/sucursales/contexto');
  roles = Object.fromEntries((await pool.query('SELECT id, codigo FROM roles'))[0].map((r) => [r.codigo, r.id]));
  // La segunda sucursal se carga a mano: la aplicación todavía no permite crearla.
  await pool.query("INSERT INTO empresas (id, razon_social, cuit) VALUES (2, 'MARCA2 SA', '30-00000000-2')");
  await pool.query("INSERT INTO sucursales (id, empresa_id, codigo, nombre) VALUES (2, 2, 'SUC02', 'MARCA2 Centro')");
  Sucursal.invalidar();
  await crearUsuario('admin', { global: 'administrador' });
  uno = (await login('admin', { sucursal_id: 1 })).json.token;
  dos = (await login('admin', { sucursal_id: 2 })).json.token;

  const t = await api('POST', '/api/terminales', { token: dos, body: { nombre: 'MARCA2 caja', tipo: 'venta' } });
  ids.terminal = t.json.id;
  ids.codigoTerminal = t.json.codigo;
  ids.sesion = (await login('admin', { terminal: ids.codigoTerminal })).json && (await pool.query('SELECT id FROM sesiones WHERE terminal_id = ? AND fin IS NULL', [ids.terminal]))[0][0].id;
  const [n] = await pool.query("INSERT INTO notificaciones (ts_ms, modulo, tipo, severidad, mensaje, roles_destinatarios, sucursal_id) VALUES (?, 'ventas', 'x', 'alta', 'MARCA2 aviso', '', 2)", [Date.now()]);
  ids.aviso = n.insertId;
  const [m] = await pool.query(
    `INSERT INTO mensajes_integracion (id_global, id_operacion, modulo_origen, modulo_destino, tipo, doc_tipo, doc_id_global, doc_version, secuencia, ts_origen_ms, contenido, estado, proximo_intento_ms, config_version, config_instantanea, sucursal_id)
     VALUES ('SUC02-M1', 'op-marca2', 'ventas', 'stock', 'MARCA2', 'venta', 'SUC02-DOC1', 1, 1, ?, '{}', 'rechazado', 0, 1, '[]', 2)`, [Date.now()]);
  const [p] = await pool.query(
    "INSERT INTO bandeja_pendientes (mensaje_id, causa, motivo, modulo_responsable, rol_responsable, ingreso_ms, limite_ms, sucursal_id) VALUES (?, 'rechazado', 'MARCA2 motivo', 'stock', 'encargado', ?, ?, 2)",
    [m.insertId, Date.now(), Date.now() + 3600000]);
  ids.pendiente = p.insertId;
});
after(async () => { await cerrar(); });

test('toda ruta está verificada o anotada como pendiente, y las pendientes solo se achican', () => {
  const todas = [...new Set(rutasDe(require('../src/server')._router.stack))];
  const lista = pendientes();
  assert.deepEqual(todas.filter((r) => !VERIFICADAS.includes(r) && !lista.includes(r)), [], 'rutas nuevas: verificarlas contra dos sucursales y sumarlas a VERIFICADAS');
  assert.deepEqual([...VERIFICADAS, ...lista].filter((r) => !todas.includes(r)), [], 'rutas anotadas que ya no existen');
  assert.deepEqual(lista.filter((r) => VERIFICADAS.includes(r)), []);
  assert.ok(lista.length <= TOPE, `hay ${lista.length} pendientes y el tope es ${TOPE}`);
});

test('mientras queden rutas pendientes, la aplicación no crea sucursales', () => {
  if (!pendientes().length) return;
  const src = path.join(__dirname, '..', 'src');
  const crean = fs.readdirSync(src, { recursive: true }).filter((f) => f.endsWith('.js'))
    .flatMap((f) => fs.readFileSync(path.join(src, f), 'utf8').match(/INSERT (IGNORE )?INTO sucursales\b[^'`"]*/g) ?? []);
  assert.deepEqual(crean.map((s) => s.trim()), ['INSERT IGNORE INTO sucursales (id, empresa_id) VALUES (1, 1)']); // la que repone una copia vieja
});

test('lo de la otra sucursal no aparece ni se puede leer o tocar por número', async () => {
  for (const ruta of ['/api/terminales', '/api/sesiones', '/api/notificaciones', '/api/integracion/pendientes', '/api/integracion/documentos/SUC02-DOC1']) {
    const r = await api('GET', ruta, { token: uno });
    assert.equal(r.status, 200, ruta);
    assert.doesNotMatch(JSON.stringify(r.json), /MARCA2|SUC02/, ruta);
    if (!ruta.includes('documentos')) assert.match(JSON.stringify((await api('GET', ruta, { token: dos })).json), /MARCA2/, `${ruta} en la sucursal propia`);
  }
  assert.equal((await api('PUT', `/api/terminales/${ids.terminal}`, { token: uno, body: { activa: false } })).status, 404);
  assert.equal((await api('POST', `/api/sesiones/${ids.sesion}/cerrar`, { token: uno })).status, 404);
  for (const accion of ['leida', 'resuelta']) assert.equal((await api('POST', `/api/notificaciones/${ids.aviso}/${accion}`, { token: uno })).status, 404);
  for (const accion of ['reintentar', 'descartar']) assert.equal((await api('POST', `/api/integracion/pendientes/${ids.pendiente}/${accion}`, { token: uno, body: { motivo: 'prueba de separación' } })).status, 404, accion);
  const [[estado]] = await pool.query(
    `SELECT (SELECT activa FROM terminales WHERE id = ?) AS activa, (SELECT fin FROM sesiones WHERE id = ?) AS fin,
            (SELECT estado FROM notificaciones WHERE id = ?) AS aviso, (SELECT estado FROM bandeja_pendientes WHERE id = ?) AS pendiente`,
    [ids.terminal, ids.sesion, ids.aviso, ids.pendiente]);
  assert.deepEqual(estado, { activa: 1, fin: null, aviso: 'nueva', pendiente: 'abierto' });
  assert.equal((await api('POST', '/api/terminales', { token: uno, body: { nombre: 'MARCA2 caja', tipo: 'venta' } })).status, 201, 'el nombre se repite entre sucursales');
});

test('ingreso: se elige la sucursal, la terminal la fija y un rol de una sucursal no entra a otra', async () => {
  const sin = await login('admin');
  assert.equal(sin.status, 409);
  assert.deepEqual(sin.json.sucursales.map((s) => s.id), [1, 2]);
  assert.equal((await login('admin', { terminal: ids.codigoTerminal })).json.usuario.sucursal.id, 2);

  await crearUsuario('local2', { sucursal: [2, 'encargado'] });
  const r = await login('local2');
  assert.equal(r.status, 200);
  assert.equal(r.json.usuario.sucursal.id, 2);
  assert.equal((await login('local2', { sucursal_id: 1 })).status, 403);
  assert.equal((await api('POST', '/api/auth/sucursal', { token: r.json.token, body: { sucursal_id: 1 } })).status, 403);

  // El rol de una sucursal solo aporta acciones de sucursal.
  const { DE_SUCURSAL } = require('../src/permisos/catalogo');
  const dados = Object.entries(r.json.usuario.permisos).filter(([, n]) => n !== 'denegado').map(([p]) => p);
  assert.ok(dados.includes('ventas.cuenta.cobrar'));
  assert.deepEqual(dados.filter((p) => !DE_SUCURSAL.has(p)), []);

  // Al perder el rol se pierde la sesión abierta.
  await pool.query("DELETE us FROM usuario_roles_sucursal us JOIN users u ON u.id = us.user_id WHERE u.username = 'local2'");
  await pool.query("INSERT INTO usuario_roles_sucursal SELECT id, ?, 1 FROM users WHERE username = 'local2'", [roles.mozo]);
  assert.equal((await api('GET', '/api/auth/sesion', { token: r.json.token })).status, 401);
});

test('roles: global más el de la sucursal; sin roles en una sucursal no hay nada ahí; el de Administrador no es de sucursal', async () => {
  const Permiso = require('../src/models/permisoModel');
  const id = await crearUsuario('mixto', { global: 'mozo', sucursal: [2, 'encargado'] });
  const [en1, en2] = [await Permiso.efectivos(id, 'empleado', 1), await Permiso.efectivos(id, 'empleado', 2)];
  assert.deepEqual([en1.roles, en2.roles], [['mozo'], ['mozo', 'encargado']]);
  const solo = await crearUsuario('solo2', { sucursal: [2, 'encargado'] });
  assert.deepEqual((await Permiso.efectivos(solo, 'admin', 1)).roles, [], 'tener un rol de sucursal anula el rol de reserva');
  const r = await api('PUT', `/api/roles/usuarios/${solo}`, { token: uno, body: { rolesSucursal: [{ rol_id: roles.administrador, sucursal_id: 2 }] } });
  assert.equal(r.status, 400);
  assert.equal((await api('PUT', `/api/roles/usuarios/${solo}`, { token: uno, body: { rolIds: [], rolesSucursal: [{ rol_id: roles.mozo, sucursal_id: 2 }] } })).status, 200);
  assert.deepEqual((await api('GET', `/api/roles/usuarios/${solo}`, { token: uno })).json.rolesSucursal, [{ rol_id: roles.mozo, sucursal_id: 2 }]);
});

test('cambiar de sucursal cierra la sesión anterior y abre otra', async () => {
  const token = (await login('admin', { sucursal_id: 1 })).json.token;
  const r = await api('POST', '/api/auth/sucursal', { token, body: { sucursal_id: 2 } });
  assert.equal(r.status, 200);
  assert.equal(r.json.usuario.sucursal.id, 2);
  assert.equal((await api('GET', '/api/auth/sesion', { token })).status, 401);
  assert.match(JSON.stringify((await api('GET', '/api/terminales', { token: r.json.token })).json), /MARCA2/);
});

test('sin sucursal en contexto falla; parámetros, ID_Global, auditoría y avisos llevan la sucursal', async () => {
  await assert.rejects(() => Sucursal.id(), /No hay sucursal en contexto/);
  const [s1, s2] = await Sucursal.todas();
  assert.deepEqual([s1.codigo, s2.codigo, s1.nombre], ['TST01', 'SUC02', 'Central']);

  const Parametro = require('../src/models/parametroModel');
  const [[{ clave, valor }]] = await pool.query('SELECT clave, valor FROM parametros LIMIT 1');
  await pool.query('INSERT INTO parametros_sucursal (sucursal_id, clave, valor) VALUES (2, ?, ?)', [clave, String(Number(valor) + 7)]);
  Parametro.invalidar();
  assert.equal((await Sucursal.dentroDe(s2, () => Parametro.todos()))[clave], Number(valor) + 7);
  assert.equal((await Sucursal.dentroDe(s1, () => Parametro.todos()))[clave], Number(valor));

  const [[evento]] = await pool.query("SELECT id_global, sucursal_id FROM auditoria WHERE accion = 'crear' AND entidad = 'terminal' ORDER BY id LIMIT 1");
  assert.equal(evento.sucursal_id, 2);
  assert.match(evento.id_global, /^SUC02-/);
  const verificada = await api('GET', '/api/auditoria/verificar', { token: uno });
  assert.equal(verificada.json.ok, true, JSON.stringify(verificada.json));

  const Notificacion = require('../src/models/notificacionModel');
  await Sucursal.dentroDe(s2, () => Notificacion.crear({ modulo: 'usuarios', tipo: 'x', severidad: 'alta', mensaje: 'aviso general', roles: [] }));
  assert.match(JSON.stringify((await api('GET', '/api/notificaciones', { token: uno })).json), /aviso general/);
});

test('un mensaje se publica con la sucursal y su receptor corre en ella, aunque lo entregue otra', async () => {
  const M = require('../src/mensajeria/servicio');
  const vistas = [];
  M.registrarReceptor('stock', 'prueba_sucursal', async () => { vistas.push((await Sucursal.actual())?.id); return {}; });
  const [s1, s2] = await Sucursal.todas();
  await require('../src/modulos/registro').instalar('stock', { id: null, username: 'prueba' }).catch(() => {});
  const conn = await pool.getConnection();
  try {
    await Sucursal.dentroDe(s2, () => M.publicar(conn, { origen: 'ventas', destino: 'stock', tipo: 'prueba_sucursal', docTipo: 'venta', docIdGlobal: 'SUC02-DOC9', contenido: {} }));
  } finally { conn.release(); }
  await Sucursal.dentroDe(s1, () => M.procesarPendientes());
  assert.deepEqual(vistas, [2]);
});

test('un aviso que quedó abierto sin sucursal no se duplica al repetirse en una', async () => {
  const Notificacion = require('../src/models/notificacionModel');
  const [s1] = await Sucursal.todas();
  const aviso = { modulo: 'ventas', tipo: 'x', severidad: 'media', roles: [], clave: 'abierto-antes' };
  const viejo = await Notificacion.crear({ ...aviso, mensaje: 'antes', deSucursal: false });
  assert.equal(await Sucursal.dentroDe(s1, () => Notificacion.crear({ ...aviso, mensaje: 'ahora' })), viejo);
  const [filas] = await pool.query("SELECT mensaje FROM notificaciones WHERE clave = 'abierto-antes'");
  assert.deepEqual(filas.map((f) => f.mensaje), ['ahora']);
});

test('una copia anterior a las sucursales no pisa la tabla nueva con el registro de consolidación', () => {
  const { adaptar } = require('../src/servicios/copiaService');
  const filas = [{ id: 7 }];
  assert.deepEqual(adaptar({ sucursales: filas, users: [] }, '118'), { consolidacion_sucursales: filas, users: [] });
  assert.deepEqual(adaptar({ sucursales: filas }, '119'), { sucursales: filas });
});
