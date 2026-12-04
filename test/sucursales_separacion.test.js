// Protección contra mezclar sucursales: dos sucursales de dos CUIT con datos marcados. Toda ruta está verificada acá o anotada como
// pendiente en sucursales_rutas_pendientes.txt, y esa lista solo puede achicarse. Mientras no esté vacía, la aplicación no crea sucursales.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
// La instancia es el CUIT de la empresa 1, con el punto de venta 1 para su sucursal 1.
Object.assign(process.env, { AFIP_CUIT: '20000000001', AFIP_PUNTO_VENTA: '1', AFIP_CONDICION_IVA_EMISOR: 'monotributista' });
const { iniciarApp } = require('./ayudas');

const TOPE = 692; // cantidad de rutas pendientes: bajarlo a medida que se verifican; nunca subirlo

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
GET /api/salones
POST /api/salones
PUT /api/salones/:id
DELETE /api/salones/:id
PUT /api/productos/:id/sucursal
PUT /api/listas-precio/:id/sucursal
PUT /api/promociones/:id/sucursal
PUT /api/franjas/:id/sucursal
GET /api/mesas/todas
GET /api/mesas
POST /api/mesas
POST /api/mesas/combinar
POST /api/mesas/grupos/:grupoId/separar
PATCH /api/mesas/:id/posicion
PATCH /api/mesas/:id/color
PATCH /api/mesas/:id/tamano
POST /api/mesas/:id/sillas
DELETE /api/mesas/:id
GET /api/estructuras
POST /api/estructuras
PATCH /api/estructuras/:id/posicion
PUT /api/estructuras/:id
DELETE /api/estructuras/:id
PATCH /api/sillas/:id/posicion
DELETE /api/sillas/:id
POST /api/pedidos
DELETE /api/pedidos/:id
GET /api/pedidos/:id
PUT /api/pedidos/:id/cliente
POST /api/pedidos/:id/dividir
PATCH /api/pedidos/:id/entregado
PATCH /api/pedidos/:id/mesa
POST /api/pedidos/:id/productos
DELETE /api/pedidos/:id/productos/:itemId
PATCH /api/pedidos/:id/productos/:itemId
PATCH /api/pedidos/:id/productos/:itemId/entregado
POST /api/pedidos/:id/productos/nombre
GET /api/pedidos/:id/ticket
GET /api/pedidos/abiertos
GET /api/pedidos/estadisticas
GET /api/pedidos/historial
GET /api/pedidos/reporte
GET /api/mesas/:id/comanda
GET /api/mesas/:id/pedidos-activos
GET /api/mesas/:id/ticket
GET /api/mesas/:id/total-cobro
GET /api/cocina/comandas
POST /api/cocina/comandas/:id/avanzar
POST /api/cocina/comandas/:id/retroceder
POST /api/cocina/latido
GET /api/cocina/pantallas
GET /api/cocina/tiempos
GET /api/comandas
GET /api/comandas/:id
POST /api/comandas/:id/anular
POST /api/comandas/:id/impresa
GET /api/comandas/:id/pdf
POST /api/comandas/:id/redirigir
POST /api/comandas/:id/reimprimir
POST /api/comandas/enviar
GET /api/movil/conflictos
POST /api/movil/latido
POST /api/movil/operaciones
GET /api/movil/operaciones/:id
GET /api/sectores
POST /api/sectores
DELETE /api/sectores/:id
PUT /api/sectores/:id
PUT /api/modificadores/items/:itemId
GET /api/ventas
GET /api/ventas/exportar
GET /api/ventas/margen
GET /api/ventas/por-moneda
GET /api/ventas/por-forma-pago
GET /api/ventas/no-fiscales-pendientes
GET /api/ventas/clientes/buscar
GET /api/ventas/:idGlobal
GET /api/ventas/:idGlobal/comprobante
POST /api/ventas/:idGlobal/comprobante/recuperar
POST /api/ventas/:idGlobal/reimpresiones
POST /api/ventas/:idGlobal/regularizar
GET /api/devoluciones
POST /api/devoluciones
GET /api/comisiones/liquidaciones
POST /api/comisiones/liquidaciones
GET /api/comisiones/liquidaciones/:id
POST /api/comisiones/liquidaciones/:id/pagar
GET /api/comisiones/mias
GET /api/comisiones/previa
GET /api/comisiones/reglas
POST /api/comisiones/reglas
PUT /api/comisiones/reglas/:id
PUT /api/comisiones/reglas/:id/activa
GET /api/facturas
GET /api/facturas/:id
GET /api/facturas/:id/pdf
POST /api/facturas/:id/reintentar
POST /api/facturas/caea/informar
POST /api/facturas/caea/solicitar
GET /api/facturas/caea/vigente
GET /api/facturas/claves
POST /api/facturas/claves/liberar
POST /api/facturas/claves/sincronizar
POST /api/facturas/claves/validar
GET /api/facturas/config
GET /api/facturas/control-arca
GET /api/facturas/estado-afip
GET /api/facturas/libro-iva
GET /api/facturas/reporte
POST /api/mesas/:id/cerrar
POST /api/mesas/:id/confirmar-ticket
POST /api/pedidos/:id/cerrar
GET /api/remitos
POST /api/remitos
GET /api/remitos/:id
POST /api/remitos/:id/anular
POST /api/remitos/facturar
GET /api/categorias
POST /api/categorias
DELETE /api/categorias/:id
PUT /api/categorias/:id
PUT /api/cocina/agotados/:productoId
PUT /api/cocina/configuracion
GET /api/franjas
POST /api/franjas
DELETE /api/franjas/:id
GET /api/franjas/menu
GET /api/listas-precio
POST /api/listas-precio
PUT /api/listas-precio/:id
PUT /api/listas-precio/:id/activa
GET /api/listas-precio/:id/precios
PUT /api/listas-precio/:id/precios
PUT /api/listas-precio/pedidos/:pedidoId
PUT /api/listas-precio/terminales/:terminalId
GET /api/promociones
POST /api/promociones
GET /api/promociones/:id
PUT /api/promociones/:id
PUT /api/promociones/:id/pausa
PUT /api/promociones/:id/solo-socios
GET /api/promociones/informe
GET /api/promociones/simular
GET /api/reservas
POST /api/reservas
GET /api/reservas/:id
PUT /api/reservas/:id
POST /api/reservas/:id/asignar
POST /api/reservas/:id/cancelar
POST /api/reservas/:id/confirmar
POST /api/reservas/:id/cumplir
POST /api/reservas/:id/no-presento
GET /api/reservas/especiales
POST /api/reservas/especiales
GET /api/reservas/especiales/:id
POST /api/reservas/especiales/:id/cancelar
POST /api/reservas/especiales/:id/comanda
POST /api/reservas/especiales/:id/entregar
GET /api/reservas/plano
GET /api/reservas/recordatorios
GET /api/reservas/turnos
POST /api/reservas/turnos
GET /api/reservas/turnos/:id
POST /api/reservas/turnos/:id/cancelar
POST /api/reservas/turnos/:id/inscripciones
DELETE /api/reservas/turnos/:id/inscripciones/:inscripto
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

// Un INSERT que se olvida de la sucursal caería callado en la 1 (las columnas tienen DEFAULT 1 por ahora).
test('todo alta en una tabla con sucursal la indica', async () => {
  const [filas] = await pool.query("SELECT table_name AS t FROM information_schema.columns WHERE table_schema = DATABASE() AND column_name = 'sucursal_id'");
  const tablas = filas.map((f) => f.t).filter((t) => t !== 'auditoria').join('|');
  const sin = [];
  const src = path.join(__dirname, '..', 'src');
  for (const f of fs.readdirSync(src, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    const texto = fs.readFileSync(path.join(src, f), 'utf8');
    for (const m of texto.matchAll(new RegExp(String.raw`INSERT\s+(?:IGNORE\s+)?INTO\s+(${tablas})\b\s*(\([^)]*\))?`, 'g'))) {
      if (!m[2]?.includes('sucursal_id')) sin.push(`${f.split(path.sep).join('/')} ${m[1]}`);
    }
  }
  assert.deepEqual(sin, ['modulos/desinstalacion.js bandeja_pendientes']); // pendiente del cliente entero, sin sucursal a propósito
});

test('salón: salones, mesas, sillas y estructuras de otra sucursal no se ven ni se tocan', async () => {
  const como = (token) => (metodo, ruta, body) => api(metodo, ruta, { token, body });
  const [en1, en2] = [como(uno), como(dos)];
  const salon = (await en2('POST', '/api/salones', { nombre: 'MARCA2 salón' })).json;
  const [m1, m2] = [(await en2('POST', '/api/mesas', { numero_mesa: 71, salon_id: salon.id })).json, (await en2('POST', '/api/mesas', { numero_mesa: 72, salon_id: salon.id })).json];
  const silla = (await en2('POST', `/api/mesas/${m1.id}/sillas`)).json;
  const estructura = (await en2('POST', '/api/estructuras', { salon_id: salon.id, tipo: 'puerta' })).json;
  assert.ok(salon.id && m1.id && m2.id && silla.id && estructura.id);
  const grupo = (await en2('POST', '/api/mesas/combinar', { mesa_ids: [m1.id, m2.id], numero_mesa: '71-72', salon_id: salon.id })).json;

  assert.doesNotMatch(JSON.stringify((await en1('GET', '/api/salones')).json), /MARCA2/);
  assert.doesNotMatch(JSON.stringify((await en1('GET', '/api/mesas/todas')).json), /MARCA2/);
  for (const ruta of [`/api/mesas?salon_id=${salon.id}`, `/api/estructuras?salon_id=${salon.id}`]) {
    assert.deepEqual((await en1('GET', ruta)).json, [], ruta);
    assert.ok((await en2('GET', ruta)).json.length, `${ruta} en la sucursal propia`);
  }
  const ajenas = [
    ['PUT', `/api/salones/${salon.id}`, { nombre: 'pisado' }], ['DELETE', `/api/salones/${salon.id}`],
    ['POST', '/api/mesas', { numero_mesa: 73, salon_id: salon.id }], ['POST', '/api/estructuras', { salon_id: salon.id, tipo: 'puerta' }],
    ['PATCH', `/api/mesas/${m1.id}/posicion`, { pos_x: 1, pos_y: 1 }], ['PATCH', `/api/mesas/${m1.id}/color`, { color_libre: '#000000' }],
    ['PATCH', `/api/mesas/${m1.id}/tamano`, { tamano: 100 }], ['POST', `/api/mesas/${m1.id}/sillas`], ['DELETE', `/api/mesas/${m1.id}`],
    ['POST', '/api/mesas/combinar', { mesa_ids: [m1.id, m2.id], numero_mesa: 'x', salon_id: salon.id }],
    ['POST', `/api/mesas/grupos/${grupo.id}/separar`],
    ['PATCH', `/api/estructuras/${estructura.id}/posicion`, { pos_x: 1, pos_y: 1 }], ['PUT', `/api/estructuras/${estructura.id}`, { ancho: 1, alto: 1, rotacion: 0 }],
    ['DELETE', `/api/estructuras/${estructura.id}`], ['PATCH', `/api/sillas/${silla.id}/posicion`, { pos_x: 1, pos_y: 1 }], ['DELETE', `/api/sillas/${silla.id}`],
  ];
  for (const [metodo, ruta, body] of ajenas) assert.equal((await en1(metodo, ruta, body)).status, 404, `${metodo} ${ruta}`);
  const [[intacto]] = await pool.query('SELECT s.nombre, s.sucursal_id, (SELECT COUNT(*) FROM mesas WHERE salon_id = s.id AND activa = 1 AND grupo_id IS NOT NULL) AS mesas FROM salones s WHERE s.id = ?', [salon.id]);
  assert.deepEqual(intacto, { nombre: 'MARCA2 salón', sucursal_id: 2, mesas: 2 });

  const propio = (await en1('POST', '/api/salones', { nombre: 'Salón uno' })).json;
  assert.equal((await en1('POST', '/api/mesas', { numero_mesa: 71, salon_id: propio.id })).status, 201, 'el número de mesa se repite entre sucursales');
  assert.equal((await en2('POST', `/api/mesas/grupos/${grupo.id}/separar`)).status, 200);
});

test('pedidos y cocina: pedidos, comandas, sectores y operaciones móviles de otra sucursal no se ven ni se tocan', async () => {
  const como = (token) => (metodo, ruta, body) => api(metodo, ruta, { token, body });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-KDS', 'VEN-MOVIL', 'VEN-MODIF'], motivo: 'prueba' }));
  const producto = await bien(en1('POST', '/api/productos', { nombre: 'Café común', precio: 100 }), 201);
  const movil = async (como_, nombre) => {
    const t = await bien(como_('POST', '/api/terminales', { nombre, tipo: 'dispositivo_movil' }), 201);
    return como((await login('admin', { terminal: t.codigo })).json.token);
  };
  const [movil1, movil2] = [await movil(en1, 'Tablet uno'), await movil(en2, 'MARCA2 tablet')];

  const salon = await bien(en2('POST', '/api/salones', { nombre: 'MARCA2 patio' }), 201);
  const mesa = await bien(en2('POST', '/api/mesas', { numero_mesa: 81, salon_id: salon.id }), 201);
  const sector = await bien(en2('POST', '/api/sectores', { nombre: 'MARCA2 cocina' }), 201);
  const pedido = await bien(en2('POST', '/api/pedidos', { mesa_id: mesa.id, referencia: 'MARCA2 ref' }), 201);
  await bien(en2('POST', `/api/pedidos/${pedido.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 2, observaciones: 'MARCA2 sin azúcar' }] }), 201);
  const comanda = (await bien(en2('POST', '/api/comandas/enviar', { mesa_id: mesa.id }), 201)).comandas[0];
  await bien(en2('POST', `/api/comandas/${comanda.id}/redirigir`, { sector_id: sector.id, motivo: 'prueba' }));
  const item = (await pool.query('SELECT id FROM pedido_productos WHERE pedido_id = ?', [pedido.id]))[0][0].id;
  await bien(en2('POST', '/api/pedidos', { modalidad: 'mostrador', referencia: 'MARCA2 mostrador' }), 201);
  const conflicto = await bien(movil2('POST', '/api/movil/operaciones', { id_operacion: 'MARCA2-op-0001', tipo: 'anular_item', pedido_id: pedido.id, item_id: item, version_item: 999 }));
  assert.equal(conflicto.estado, 'rechazada');

  const hoy = new Date().toLocaleDateString('en-CA');
  for (const ruta of ['/api/pedidos/abiertos', '/api/comandas', '/api/cocina/comandas', '/api/cocina/tiempos', '/api/sectores', '/api/movil/conflictos']) {
    assert.doesNotMatch(JSON.stringify((await bien(en1('GET', ruta)))), /MARCA2/, ruta);
  }
  assert.match(JSON.stringify(await bien(en2('GET', '/api/comandas'))), /MARCA2/);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/movil/conflictos'))), /MARCA2/);
  assert.equal((await bien(movil1('GET', '/api/movil/operaciones/MARCA2-op-0001'))).estado, 'desconocida');
  assert.equal((await movil1('POST', '/api/movil/operaciones', { id_operacion: 'MARCA2-op-0001', tipo: 'anular_item', pedido_id: pedido.id, item_id: item, version_item: 999 })).status, 409);
  const ajeno = await bien(movil1('POST', '/api/movil/operaciones', { id_operacion: 'uno-op-00001', tipo: 'agregar_item', pedido_id: pedido.id, datos: { productos: [{ producto_id: producto.id, cantidad: 1 }] } }));
  assert.equal(ajeno.estado, 'rechazada');
  await bien(movil1('POST', '/api/movil/latido'));
  await bien(en2('POST', '/api/terminales', { nombre: 'MARCA2 pantalla', tipo: 'pantalla_cocina' }), 201);
  assert.doesNotMatch(JSON.stringify(await bien(en1('GET', '/api/cocina/pantallas'))), /MARCA2/);
  assert.equal((await en1('POST', '/api/cocina/latido')).status, 404, 'una sesión sin pantalla no da latido');

  const salon1 = await bien(en1('POST', '/api/salones', { nombre: 'Salón de la uno' }), 201);
  const mesa1 = await bien(en1('POST', '/api/mesas', { numero_mesa: 81, salon_id: salon1.id }), 201);
  const propio = await bien(en1('POST', '/api/pedidos', { mesa_id: mesa1.id }), 201);
  await bien(en1('POST', '/api/sectores', { nombre: 'MARCA2 cocina' }), 201); // el nombre se repite entre sucursales
  const ajenas = [
    ['POST', '/api/pedidos', { mesa_id: mesa.id }], ['GET', `/api/pedidos/${pedido.id}`], ['GET', `/api/pedidos/${pedido.id}/ticket`],
    ['POST', `/api/pedidos/${pedido.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 1 }] }],
    ['POST', `/api/pedidos/${pedido.id}/productos/nombre`, { productos: [{ nombre: 'Café común', cantidad: 1 }] }],
    ['PATCH', `/api/pedidos/${pedido.id}/mesa`, { mesa_id: mesa1.id }], ['PATCH', `/api/pedidos/${propio.id}/mesa`, { mesa_id: mesa.id }],
    ['POST', `/api/pedidos/${pedido.id}/dividir`, { items: [{ item_id: item, cantidad: 1 }] }], ['PATCH', `/api/pedidos/${pedido.id}/entregado`, { entregado: true }],
    ['PUT', `/api/pedidos/${pedido.id}/cliente`, { cliente_id: null }], ['PATCH', `/api/pedidos/${pedido.id}/productos/${item}`, { cantidad: 1 }],
    ['PATCH', `/api/pedidos/${propio.id}/productos/${item}`, { cantidad: 1 }], ['PATCH', `/api/pedidos/${pedido.id}/productos/${item}/entregado`, { entregado: true }],
    ['DELETE', `/api/pedidos/${pedido.id}/productos/${item}`, { motivo: 'x' }], ['DELETE', `/api/pedidos/${propio.id}/productos/${item}`, { motivo: 'x' }],
    ['DELETE', `/api/pedidos/${pedido.id}`, { motivo: 'x' }], ['PUT', `/api/modificadores/items/${item}`, { opciones: [] }],
    ['GET', `/api/mesas/${mesa.id}/pedidos-activos`], ['GET', `/api/mesas/${mesa.id}/comanda`], ['GET', `/api/mesas/${mesa.id}/ticket`], ['GET', `/api/mesas/${mesa.id}/total-cobro`],
    ['POST', '/api/comandas/enviar', { mesa_id: mesa.id }], ['GET', `/api/comandas/${comanda.id}`], ['GET', `/api/comandas/${comanda.id}/pdf`],
    ['POST', `/api/comandas/${comanda.id}/impresa`], ['POST', `/api/comandas/${comanda.id}/reimprimir`, { motivo: 'x' }],
    ['POST', `/api/comandas/${comanda.id}/redirigir`, { sector_id: sector.id, motivo: 'x' }], ['POST', `/api/comandas/${comanda.id}/anular`, { motivo: 'x' }],
    ['POST', `/api/cocina/comandas/${comanda.id}/avanzar`], ['POST', `/api/cocina/comandas/${comanda.id}/retroceder`, { motivo: 'x' }],
    ['PUT', `/api/sectores/${sector.id}`, { nombre: 'pisado' }], ['DELETE', `/api/sectores/${sector.id}`],
  ];
  for (const [metodo, ruta, body] of ajenas) {
    const r = await en1(metodo, ruta, body);
    assert.equal(r.status, 404, `${metodo} ${ruta} ${JSON.stringify(r.json)}`);
  }
  const [[intacto]] = await pool.query('SELECT p.estado, p.sucursal_id, (SELECT COUNT(*) FROM pedido_productos WHERE pedido_id = p.id) AS items, c.estado AS comanda, c.impresa_at, c.avance FROM pedidos p, comandas c WHERE p.id = ? AND c.id = ?', [pedido.id, comanda.id]);
  assert.deepEqual(intacto, { estado: 'activo', sucursal_id: 2, items: 1, comanda: 'emitida', impresa_at: null, avance: 'pendiente' });

  await pool.query("UPDATE pedidos SET estado = 'finalizado', fecha_cierre = NOW(), total = 987654 WHERE id = ?", [pedido.id]);
  for (const ruta of ['/api/pedidos/historial', `/api/pedidos/estadisticas?tipo=dia&fecha=${hoy}`, '/api/pedidos/reporte?formato=json']) {
    assert.doesNotMatch(JSON.stringify(await bien(en1('GET', ruta))), /987654/, ruta);
    assert.match(JSON.stringify(await bien(en2('GET', ruta))), /987654/, ruta);
  }
});

test('ventas: el registro, los totales, las devoluciones y las comisiones son de cada sucursal', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-COMISIONES'], motivo: 'prueba' }));
  const producto = await bien(en1('POST', '/api/productos', { nombre: 'MARCA2 torta', precio: 76543 }), 201);
  const salon = await bien(en2('POST', '/api/salones', { nombre: 'Salón de ventas' }), 201);
  let numero = 90;
  const vender = async () => { // una mesa por venta: dos cuentas de la misma mesa en el mismo segundo comparten sesión
    const mesa = await bien(en2('POST', '/api/mesas', { numero_mesa: ++numero, salon_id: salon.id }), 201);
    const p = await bien(en2('POST', '/api/pedidos', { mesa_id: mesa.id }), 201);
    await bien(en2('POST', `/api/pedidos/${p.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 1 }] }), 201);
    const c = await bien(en2('POST', `/api/mesas/${mesa.id}/cerrar`, { metodo_pago: 'efectivo', modalidad: 'no_fiscal' }, { 'X-ID-Solicitud': `cierre-suc2-${p.id}-abcdefgh` }));
    await bien(en2('POST', `/api/mesas/${mesa.id}/confirmar-ticket`));
    return c.venta_id_global;
  };
  const venta = await vender();
  assert.match(venta, /^SUC02-/);
  assert.equal((await pool.query('SELECT sucursal_id FROM ventas WHERE id_global = ?', [venta]))[0][0].sucursal_id, 2);

  const hoy = new Date().toLocaleDateString('en-CA');
  const informes = ['/api/ventas', '/api/ventas/exportar?formato=json', '/api/ventas/margen', '/api/ventas/por-forma-pago', '/api/ventas/no-fiscales-pendientes',
    `/api/comisiones/previa?desde=${hoy}&hasta=${hoy}`, `/api/comisiones/mias?desde=${hoy}&hasta=${hoy}`, '/api/comisiones/liquidaciones'];
  await bien(en1('POST', '/api/comisiones/reglas', { nombre: 'Comisión general', tipo: 'porcentaje', porcentaje: 10 }), 201); // las reglas son compartidas
  const liquidacion = await bien(en2('POST', '/api/comisiones/liquidaciones', { tipo: 'semanal', desde: hoy, hasta: hoy }), 201);
  const otra = await vender(); // queda sin liquidar
  for (const ruta of informes) assert.doesNotMatch(JSON.stringify(await bien(en1('GET', ruta))), /76543|MARCA2 torta|SUC02-/, ruta);
  assert.deepEqual(await bien(en1('GET', '/api/ventas/por-moneda')), []);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/ventas'))), /76543/);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/comisiones/liquidaciones'))), /SUC02-/);
  assert.equal((await en1('POST', '/api/comisiones/liquidaciones', { tipo: 'semanal', desde: hoy, hasta: hoy })).status, 409, 'la sucursal 1 no liquida ventas de la 2');

  const ajenas = [
    ['GET', `/api/ventas/${venta}`], ['GET', `/api/ventas/${venta}/comprobante`], ['POST', `/api/ventas/${venta}/comprobante/recuperar`],
    ['POST', `/api/ventas/${venta}/reimpresiones`, { formato: 'ticket', motivo: 'x' }],
    ['POST', `/api/ventas/${venta}/regularizar`, { tipo_comprobante: 11, doc_tipo: 99, doc_nro: '0', condicion_iva_receptor_id: 5 }],
    ['GET', `/api/comisiones/liquidaciones/${liquidacion.id}`], ['POST', `/api/comisiones/liquidaciones/${liquidacion.id}/pagar`, {}],
    // La venta es de otro CUIT: tampoco se puede devolver.
    ['POST', '/api/devoluciones', { venta_id_global: otra, motivo: 'x', todo: true }],
  ];
  for (const [metodo, ruta, body] of ajenas) {
    const r = await en1(metodo, ruta, body, { 'X-ID-Solicitud': `ajena-${ruta.length}-abcdefgh` });
    assert.equal(r.status, 404, `${metodo} ${ruta} ${JSON.stringify(r.json)}`);
  }
  assert.deepEqual(await bien(en1('GET', `/api/devoluciones?venta=${venta}`)), []);
  await bien(en1('GET', '/api/ventas/clientes/buscar?q=x')); // la ficha de clientes es compartida

  // En otra sucursal del mismo CUIT sí se devuelve: la devolución queda en la sucursal que la hizo.
  await pool.query("INSERT INTO sucursales (id, empresa_id, codigo, nombre) VALUES (3, 2, 'SUC03', 'MARCA2 Norte')");
  Sucursal.invalidar();
  const en3 = como((await login('admin', { sucursal_id: 3 })).json.token);
  const dev = await bien(en3('POST', '/api/devoluciones', { venta_id_global: venta, motivo: 'en el otro local', todo: true }, { 'X-ID-Solicitud': 'devol-suc3-abcdefgh' }), 201);
  assert.match(dev.devolucion.id_global, /^SUC03-/);
  assert.equal((await pool.query('SELECT sucursal_id FROM devoluciones WHERE id = ?', [dev.devolucion.id]))[0][0].sucursal_id, 3);
  for (const propia of [en2, en3]) assert.equal((await bien(propia('GET', `/api/devoluciones?venta=${venta}`))).length, 1);
  assert.deepEqual(await bien(en1('GET', `/api/devoluciones?venta=${venta}`)), []);
  assert.equal((await en3('GET', `/api/ventas/${venta}`)).status, 404, 'devolver no abre el registro de la otra sucursal');
});

test('facturación: cada empresa emite con su CUIT y cada sucursal con su punto de venta, sin ver los comprobantes ni los remitos de otra', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  const wsfe = require('../src/afip/wsfeClient');
  const afipConfig = require('../src/config/afipConfig');
  const ultimos = {}, emitidas = [];
  let cortar = false;
  wsfe.compUltimoAutorizado = async (pv) => ultimos[pv] ?? 0;
  wsfe.compConsultar = async () => null;
  wsfe.dummy = async () => ({ AppServer: 'OK' });
  wsfe.solicitarCAEA = async () => ({ caea: '12345678901234', desde: '2000-01-01', hasta: '2099-12-31', tope: '2099-12-31' });
  wsfe.solicitarCAE = async ({ PtoVta, item }) => {
    if (cortar) throw new Error('timeout');
    ultimos[PtoVta] = item.CbteDesde;
    emitidas.push([PtoVta, item.CbteDesde]);
    return { FeDetResp: { FECAEDetResponse: [{ Resultado: 'A', CAE: '70000000000001', CAEFchVto: '20991231' }] } };
  };

  const producto = await bien(en1('POST', '/api/productos', { nombre: 'MARCA2 alfajor', precio: 65432 }), 201);
  let n = 0;
  const cuenta = async (en) => {
    const salon = await bien(en('POST', '/api/salones', { nombre: `Salón fiscal ${++n}` }), 201);
    const mesa = await bien(en('POST', '/api/mesas', { numero_mesa: 700 + n, salon_id: salon.id }), 201);
    const pedido = await bien(en('POST', '/api/pedidos', { mesa_id: mesa.id }), 201);
    await bien(en('POST', `/api/pedidos/${pedido.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 1 }] }), 201);
    return { mesa, pedido };
  };
  const factura = { metodo_pago: 'efectivo', tipo_comprobante: 11, doc_tipo: 99, doc_nro: '0', condicion_iva_receptor_id: 5 };
  const cobrar = (en, c, extra) => en('POST', `/api/mesas/${c.mesa.id}/cerrar`, { ...factura, ...extra }, { 'X-ID-Solicitud': `fisc-${++n}-abcdefgh` });

  // Sin punto de venta ni datos de su empresa, la sucursal 2 no emite (ni con los de la 1) y la cuenta sigue abierta.
  const primera = await cuenta(en2);
  const sinArca = await cobrar(en2, primera);
  assert.equal(sinArca.status, 409, JSON.stringify(sinArca.json));
  assert.equal(sinArca.json.codigo, 'ARCA_SIN_CONFIGURAR');
  assert.equal((await en2('GET', '/api/facturas/caea/vigente')).status, 409);
  assert.equal((await pool.query('SELECT COUNT(*) AS n FROM ventas WHERE mesa_id = ?', [primera.mesa.id]))[0][0].n, 0);

  await pool.query('UPDATE empresas SET arca = ? WHERE id = 2', [JSON.stringify({ cuit: '30700000002', razonSocial: 'MARCA2 SRL' })]);
  await pool.query('UPDATE sucursales SET punto_venta = 7 WHERE id = 2');
  Sucursal.invalidar();
  const [s1, s2] = await Sucursal.activas();
  assert.equal(Sucursal.dentroDe(s1, () => afipConfig.cuit), '20000000001');
  assert.equal(Sucursal.dentroDe(s2, () => afipConfig.cuit), '30700000002');
  assert.throws(() => afipConfig.puntoVenta, /sucursal en contexto/);

  const deLa2 = (await bien(cobrar(en2, primera))).factura;
  assert.deepEqual([deLa2.punto_venta, deLa2.numero, deLa2.sucursal_id], [7, 1, 2]);
  const deLa1 = (await bien(cobrar(en1, await cuenta(en1)))).factura;
  assert.deepEqual([deLa1.punto_venta, deLa1.numero, deLa1.sucursal_id], [1, 1, 1]);
  assert.deepEqual(emitidas, [[7, 1], [1, 1]]);

  const periodo = new Date().toLocaleDateString('en-CA').slice(0, 7).replace('-', '');
  assert.deepEqual((await bien(en1('GET', '/api/facturas'))).facturas.map((f) => f.id), [deLa1.id]);
  assert.deepEqual((await bien(en2('GET', '/api/facturas'))).facturas.map((f) => f.id), [deLa2.id]);
  assert.equal((await bien(en1('GET', '/api/facturas/reporte?formato=json'))).hojas?.[0]?.filas.length ?? 1, 1);
  assert.equal((await bien(en1('GET', `/api/facturas/libro-iva?periodo=${periodo}`))).cantidad, 1);
  assert.deepEqual((await bien(en1('GET', `/api/facturas/control-arca?periodo=${periodo}`))).claves.map((c) => c.punto_venta), [1]);
  for (const [metodo, ruta] of [['GET', `/api/facturas/${deLa2.id}`], ['GET', `/api/facturas/${deLa2.id}/pdf`], ['POST', `/api/facturas/${deLa2.id}/reintentar`]])
    assert.equal((await en1(metodo, ruta, metodo === 'GET' ? undefined : {}, { 'X-ID-Solicitud': `no-${++n}-abcdefgh` })).status, 404, `${metodo} ${ruta}`);
  await bien(en1('GET', '/api/facturas/config'));
  await bien(en1('GET', `/api/facturas/${deLa1.id}`));

  // Una clave trabada es de su sucursal: la otra no la ve, no la libera y sigue emitiendo.
  const cortada = await cuenta(en2);
  cortar = true;
  await cobrar(en2, cortada);
  cortar = false;
  const claves = async (en) => (await bien(en('GET', '/api/facturas/claves'))).map((c) => `${c.clave} ${c.estado}`);
  assert.ok((await claves(en2)).includes('7:11:CAE resolviendo'));
  assert.ok((await claves(en1)).every((c) => c.startsWith('1:')));
  assert.equal((await bien(en1('POST', '/api/facturas/claves/liberar', { clave: '7:11:CAE', motivo: 'ajena' }))).intentos_liberados, 0);
  assert.ok((await claves(en2)).includes('7:11:CAE resolviendo'));
  await bien(en1('POST', '/api/facturas/claves/validar', { tipo_comprobante: 11 }));
  await bien(en1('POST', '/api/facturas/claves/sincronizar', {}));
  await bien(en1('GET', '/api/facturas/estado-afip'));

  const caea = await bien(en2('POST', '/api/facturas/caea/solicitar', {}), 201);
  assert.equal(caea.punto_venta, 7);
  assert.equal((await bien(en1('GET', '/api/facturas/caea/vigente'))).vigente, null);
  assert.equal((await bien(en2('GET', '/api/facturas/caea/vigente'))).vigente.caea, '12345678901234');
  assert.equal((await bien(en1('POST', '/api/facturas/caea/informar', {}))).informados, 0);

  // Lo que ya es de otra sucursal no se cierra desde acá.
  const ajena = await cuenta(en2);
  for (const ruta of [`/api/mesas/${ajena.mesa.id}/cerrar`, `/api/mesas/${ajena.mesa.id}/confirmar-ticket`, `/api/pedidos/${ajena.pedido.id}/cerrar`])
    assert.equal((await en1('POST', ruta, factura, { 'X-ID-Solicitud': `no-${++n}-abcdefgh` })).status, 404, ruta);

  // Remitos: numeración y lista por sucursal.
  const remitir = (en) => bien(en('POST', '/api/remitos', { items: [{ producto_id: producto.id, cantidad: 1 }] }, { 'X-ID-Solicitud': `rm-${++n}-abcdefgh` }), 201);
  const r2 = await remitir(en2);
  const r1 = await remitir(en1);
  assert.deepEqual([r1.numero, r2.numero], [1, 1]);
  assert.deepEqual((await bien(en1('GET', '/api/remitos'))).map((r) => r.id_global), [r1.id_global]);
  assert.equal((await en1('GET', `/api/remitos/${r2.id_global}`)).status, 404);
  assert.equal((await en1('POST', `/api/remitos/${r2.id_global}/anular`, {})).status, 404);
  await bien(en1('POST', '/api/modulos/clientes/instalar', {}));
  const cliente = await bien(en1('POST', '/api/clientes', { tipo_documento: 'CUIT', nro_documento: '30711111111', razon_social: 'Cliente de remitos', consultar_arca: false }), 201);
  const agrupada = await en1('POST', '/api/remitos/facturar', { cliente_id: cliente.id, remitos: [r2.id_global] });
  assert.equal(agrupada.status, 409, JSON.stringify(agrupada.json));
  assert.deepEqual(agrupada.json.invalidos, [{ remito: r2.id_global, motivo: 'no existe' }]);
});

test('carta: cada sucursal tiene su precio, sus agotados y las listas, promociones y franjas que usa', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-KDS', 'VEN-LISTAS', 'VEN-PROMOS', 'VEN-FRANJA'], motivo: 'prueba' }));
  const categoria = await bien(en1('POST', '/api/categorias', { nombre: 'Carta compartida' }), 201);
  await bien(en2('PUT', `/api/categorias/${categoria.id}`, { nombre: 'Carta de todos' }));
  assert.match(JSON.stringify(await bien(en1('GET', '/api/categorias'))), /Carta de todos/);
  await bien(en2('DELETE', `/api/categorias/${categoria.id}`));
  const producto = await bien(en1('POST', '/api/productos', { nombre: 'Medialuna de todos', precio: 100 }), 201);
  let n = 0;
  const cuenta = async (en) => {
    const salon = await bien(en('POST', '/api/salones', { nombre: `Salón carta ${++n}` }), 201);
    const mesa = await bien(en('POST', '/api/mesas', { numero_mesa: 800 + n, salon_id: salon.id }), 201);
    const pedido = await bien(en('POST', '/api/pedidos', { mesa_id: mesa.id }), 201);
    return { salon, mesa, pedido };
  };
  const [c1, c2] = [await cuenta(en1), await cuenta(en2)];
  const agregar = (en, c) => en('POST', `/api/pedidos/${c.pedido.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 1 }] });
  const precios = async (c) => (await pool.query('SELECT precio_unitario FROM pedido_productos WHERE pedido_id = ? ORDER BY id', [c.pedido.id]))[0].map((r) => Number(r.precio_unitario));

  // Precio propio: la ficha sigue siendo una y la otra sucursal no se entera.
  const propio = await bien(en2('PUT', `/api/productos/${producto.id}/sucursal`, { precio: 150 }));
  assert.deepEqual([Number(propio.precio), Number(propio.precio_base)], [150, 100]);
  await bien(en1('PUT', `/api/productos/${producto.id}`, { nombre: producto.nombre, precio: 120 }));
  await bien(agregar(en1, c1), 201);
  await bien(agregar(en2, c2), 201);
  assert.deepEqual([await precios(c1), await precios(c2)], [[120], [150]]);
  const sectorAjeno = await bien(en2('POST', '/api/sectores', { nombre: 'Horno 2' }), 201);
  assert.equal((await en1('PUT', `/api/productos/${producto.id}/sucursal`, { sector_id: sectorAjeno.id })).status, 404);
  const conSector = await bien(en2('PUT', `/api/productos/${producto.id}/sucursal`, { sector_id: sectorAjeno.id }));
  assert.deepEqual([conSector.sector_id, conSector.sector_base], [sectorAjeno.id, null], 'la ficha conserva su sector');

  // Agotado.
  await bien(en2('PUT', `/api/cocina/agotados/${producto.id}`, {}));
  assert.equal((await agregar(en2, c2)).json.codigo, 'PRODUCTO_AGOTADO');
  await bien(agregar(en1, c1), 201);
  await bien(en2('PUT', `/api/cocina/agotados/${producto.id}`, { agotado: false }));
  await bien(en1('PUT', '/api/cocina/configuracion', { demora_min: 12 }));

  // Listas: son compartidas, cada sucursal saca la que no usa.
  const lista = await bien(en1('POST', '/api/listas-precio', { nombre: 'Mayorista de todos' }), 201);
  await bien(en1('PUT', `/api/listas-precio/${lista.id}`, { nombre: 'Mayorista', tipo: 'mayorista' }));
  await bien(en1('PUT', `/api/listas-precio/${lista.id}/activa`, { activa: true }));
  await bien(en1('PUT', `/api/listas-precio/${lista.id}/precios`, { precios: [{ producto_id: producto.id, precio: 90 }] }));
  await bien(en1('GET', `/api/listas-precio/${lista.id}/precios`));
  assert.equal((await bien(en2('PUT', `/api/listas-precio/${lista.id}/sucursal`, { aplica: false }))).aplica, false);
  assert.equal((await bien(en1('GET', '/api/listas-precio'))).find((l) => l.id === lista.id).aplica, true);
  assert.equal((await en2('PUT', `/api/listas-precio/pedidos/${c2.pedido.id}`, { lista_precio_id: lista.id })).status, 409);
  assert.equal((await en1('PUT', `/api/listas-precio/pedidos/${c2.pedido.id}`, { lista_precio_id: lista.id })).status, 404);
  const terminal2 = (await pool.query('SELECT id FROM terminales WHERE sucursal_id = 2 LIMIT 1'))[0][0];
  assert.ok(terminal2, 'hay una terminal en la sucursal 2');
  assert.equal((await en1('PUT', `/api/listas-precio/terminales/${terminal2.id}`, { lista_precio_id: lista.id })).status, 404);

  // Promociones: la sucursal 2 la saca; el informe de uso es de cada una.
  const promo = await bien(en1('POST', '/api/promociones', { nombre: 'Mitad de precio', tipo: 'horario', porcentaje: 50, dias_semana: '0,1,2,3,4,5,6' }), 201);
  await bien(en1('PUT', `/api/promociones/${promo.id}`, { nombre: 'Mitad', tipo: 'horario', porcentaje: 50, dias_semana: '0,1,2,3,4,5,6' }));
  await bien(en1('PUT', `/api/promociones/${promo.id}/pausa`, { pausada: false }));
  await bien(en1('PUT', `/api/promociones/${promo.id}/solo-socios`, { solo_socios: false }));
  assert.equal((await bien(en2('PUT', `/api/promociones/${promo.id}/sucursal`, { aplica: false }))).aplica, false);
  assert.equal((await bien(en1('GET', `/api/promociones/${promo.id}`))).aplica, true);
  await bien(en2('GET', '/api/promociones'));
  assert.equal((await bien(en1('GET', `/api/promociones/simular?mesa_id=${c1.mesa.id}`))).descuento, 120);
  assert.equal((await bien(en2('GET', `/api/promociones/simular?mesa_id=${c2.mesa.id}`))).descuento, 0);
  assert.equal((await en1('GET', `/api/promociones/simular?mesa_id=${c2.mesa.id}`)).status, 404);
  await bien(en1('POST', `/api/mesas/${c1.mesa.id}/cerrar`, { metodo_pago: 'efectivo', modalidad: 'no_fiscal' }, { 'X-ID-Solicitud': 'carta-cierre-abcdefgh' }));
  assert.equal((await bien(en1('GET', '/api/promociones/informe'))).length, 1);
  assert.deepEqual(await bien(en2('GET', '/api/promociones/informe')), []);

  // Franjas: la que saca una sucursal no rige ahí.
  const hora = (d) => `${String((new Date().getHours() + d) % 24).padStart(2, '0')}:00`;
  const franja = await bien(en1('POST', '/api/franjas', { nombre: 'Fuera de hora', producto_id: producto.id, hora_desde: hora(2), hora_hasta: hora(3) }), 201);
  assert.equal((await agregar(en2, c2)).json.codigo, 'FUERA_DE_FRANJA');
  assert.equal((await bien(en2('PUT', `/api/franjas/${franja.id}/sucursal`, { aplica: false }))).aplica, false);
  await bien(agregar(en2, c2), 201);
  assert.equal((await bien(en1('GET', '/api/franjas'))).find((f) => f.id === franja.id).aplica, true);
  assert.equal((await bien(en2('GET', '/api/franjas/menu'))).find((p) => p.id === producto.id).precio, 150);
  assert.equal((await bien(en1('GET', '/api/franjas/menu'))).find((p) => p.id === producto.id), undefined);
  await bien(en1('DELETE', `/api/franjas/${franja.id}`), 204);
});

test('reservas: reservas, turnos y pedidos especiales de otra sucursal no se ven ni se tocan', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-RESERVAS'], motivo: 'prueba' }));
  const salon = await bien(en2('POST', '/api/salones', { nombre: 'Salón reservado' }), 201);
  const mesa = await bien(en2('POST', '/api/mesas', { numero_mesa: 901, salon_id: salon.id }), 201);
  const en = (horas) => { const f = new Date(Date.now() + horas * 3600000); return `${f.toLocaleDateString('en-CA')} ${f.toTimeString().slice(0, 5)}`; };
  const reserva = await bien(en2('POST', '/api/reservas', { cliente_nombre: 'MARCA2 familia', cliente_email: 'marca2@ejemplo.com', personas: 2, fecha_hora: en(1), mesa_id: mesa.id }), 201);
  const espera = await bien(en2('POST', '/api/reservas', { cliente_nombre: 'MARCA2 espera', personas: 2, en_espera: true }), 201);
  const turno = await bien(en2('POST', '/api/reservas/turnos', { nombre: 'MARCA2 cata', tipo: 'cata', cupo: 4, fecha_hora: en(48) }), 201);
  const inscripto = (await bien(en2('POST', `/api/reservas/turnos/${turno.id}/inscripciones`, { nombre: 'Ana' }), 201)).inscriptos[0];
  const producto = await bien(en1('POST', '/api/productos', { nombre: 'Torta encargada', precio: 200 }), 201);
  await bien(en2('PUT', `/api/productos/${producto.id}/sucursal`, { precio: 250 }));
  const especial = await bien(en2('POST', '/api/reservas/especiales', { cliente_nombre: 'MARCA2 encargo', fecha_entrega: en(1), items: [{ producto_id: producto.id, cantidad: 1 }] }), 201);

  const listados = ['/api/reservas', '/api/reservas/plano', '/api/reservas/recordatorios', '/api/reservas/turnos', '/api/reservas/especiales'];
  for (const ruta of listados) assert.doesNotMatch(JSON.stringify(await bien(en1('GET', ruta))), /MARCA2/, ruta);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/reservas'))), /MARCA2/);

  const ajenas = [
    ['GET', `/api/reservas/${reserva.id}`], ['PUT', `/api/reservas/${reserva.id}`, { personas: 3 }], ['POST', `/api/reservas/${reserva.id}/confirmar`],
    ['POST', `/api/reservas/${reserva.id}/cancelar`, { motivo: 'x' }], ['POST', `/api/reservas/${reserva.id}/cumplir`], ['POST', `/api/reservas/${reserva.id}/no-presento`],
    ['POST', `/api/reservas/${espera.id}/asignar`, { mesa_id: mesa.id }],
    ['GET', `/api/reservas/turnos/${turno.id}`], ['POST', `/api/reservas/turnos/${turno.id}/cancelar`], ['POST', `/api/reservas/turnos/${turno.id}/inscripciones`, { nombre: 'Intruso' }],
    ['DELETE', `/api/reservas/turnos/${turno.id}/inscripciones/${inscripto.id}`],
    ['GET', `/api/reservas/especiales/${especial.id}`], ['POST', `/api/reservas/especiales/${especial.id}/cancelar`], ['POST', `/api/reservas/especiales/${especial.id}/comanda`], ['POST', `/api/reservas/especiales/${especial.id}/entregar`],
    ['POST', '/api/reservas', { cliente_nombre: 'Intruso', personas: 2, fecha_hora: en(5), mesa_id: mesa.id }],
    ['POST', '/api/reservas', { cliente_nombre: 'Intruso', personas: 2, fecha_hora: en(5), salon_id: salon.id }],
  ];
  for (const [metodo, ruta, body] of ajenas) {
    const r = await en1(metodo, ruta, metodo === 'GET' ? undefined : body ?? {});
    assert.ok([404, 409].includes(r.status) && !/MARCA2/.test(JSON.stringify(r.json)), `${metodo} ${ruta} ${r.status} ${JSON.stringify(r.json)}`);
  }
  assert.deepEqual((await pool.query('SELECT estado, personas FROM reservas_mesa WHERE id = ?', [reserva.id]))[0][0], { estado: 'pendiente', personas: 2 });
  assert.equal((await bien(en2('GET', `/api/reservas/turnos/${turno.id}`))).inscriptos.length, 1);

  // El trabajo periódico corre sin sucursal en contexto: cada encargo sale en la suya, con su precio.
  assert.equal(await require('../src/services/reservaService').generarVencidos(), 1);
  const generado = await bien(en2('GET', `/api/reservas/especiales/${especial.id}`));
  const [[linea]] = await pool.query('SELECT p.sucursal_id, pp.precio_unitario FROM pedidos p JOIN pedido_productos pp ON pp.pedido_id = p.id WHERE p.id = ?', [generado.pedido_id]);
  assert.deepEqual([linea.sucursal_id, Number(linea.precio_unitario)], [2, 250]);
});

test('una copia anterior a las sucursales no pisa la tabla nueva con el registro de consolidación', () => {
  const { adaptar } = require('../src/servicios/copiaService');
  const filas = [{ id: 7 }];
  assert.deepEqual(adaptar({ sucursales: filas, users: [] }, '118'), { consolidacion_sucursales: filas, users: [] });
  assert.deepEqual(adaptar({ sucursales: filas }, '119'), { sucursales: filas });
});
