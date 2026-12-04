// Usuarios RF20 / RN79: alta de sucursales desde la Casa Central y consolidación automática.
const os = require('os');
const fs = require('fs');
const path = require('path');
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { DB_NAME, borrarBase, iniciarApp } = require('./ayudas');

const archivo = path.join(os.tmpdir(), `sucursales_${process.pid}.json`);
process.env.INSTANCIAS_FILE = archivo;
const BASE_SUC = `${DB_NAME}_suc02`;
const dia = (hace) => { const d = new Date(Date.now() - hace * 86400000); const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };

let api, pool, cerrar, token, S, registro;

before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  const bcrypt = require('bcryptjs');
  const [u] = await pool.query("INSERT INTO users (username, password_hash, rol, nombre) VALUES ('jefe', ?, 'admin', 'Jefe')", [await bcrypt.hash('clave-jefe-1', 4)]);
  await pool.query("INSERT INTO usuario_roles (user_id, rol_id) SELECT ?, id FROM roles WHERE codigo = 'administrador'", [u.insertId]);
  const r = await api('POST', '/api/auth/login', { body: { username: 'jefe', password: 'clave-jefe-1' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  token = r.json.token;
  S = require('../src/servicios/sucursalesService');
  registro = require('../src/instancias/registro');
});
after(async () => { await cerrar(); await borrarBase(BASE_SUC); fs.rmSync(archivo, { force: true }); });

test('crear una sucursal la deja operativa y vinculada, sin guardar la contraseña', async () => {
  assert.deepEqual((await api('GET', '/api/sucursales-ingreso')).json, []);
  assert.equal((await api('POST', '/api/sucursales', { token, body: { nombre: '' } })).status, 400);
  const r = await api('POST', '/api/sucursales', { token, body: { nombre: 'Norte' }, headers: { 'X-ID-Solicitud': 'alta-sucursal-0001' } });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  assert.equal(r.json.codigo, 'SUC02');
  const [[g]] = await pool.query("SELECT resultado FROM solicitudes_procesadas WHERE id_solicitud = 'alta-sucursal-0001'");
  assert.ok(!g.resultado.includes(r.json.contrasena_temporal));

  assert.deepEqual((await api('GET', '/api/sucursales-ingreso')).json.map((s) => s.nombre), ['Casa Central', 'Norte']);
  // Sin indicar sucursal se sigue entrando a la Casa Central.
  assert.equal((await api('POST', '/api/auth/login', { body: { username: 'jefe', password: 'clave-jefe-1' } })).status, 200);
  const suya = await api('POST', '/api/auth/login', { headers: { 'X-Instancia': 'SUC02' }, body: { username: 'admin', password: r.json.contrasena_temporal } });
  assert.equal(suya.status, 200, JSON.stringify(suya.json));
  const guardado = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  assert.deepEqual(guardado.map((i) => [i.codigo, !!i.principal]), [['DEFAULT', true], ['SUC02', false]]);
  assert.equal(guardado[1].afip.cuit, ''); // no hereda ARCA

  const lista = (await api('GET', '/api/sucursales', { token })).json;
  assert.deepEqual(lista.map((s) => s.estado), ['Casa Central', 'al día']);
});

test('los días cerrados llegan solos, sin duplicarse, y una clave perdida se repone', async () => {
  await pool.query('UPDATE consolidacion_sucursales SET desde = ?', [dia(3)]);
  assert.equal((await api('GET', '/api/sucursales', { token })).json[1].estado, 'faltan 3 día(s)');
  const sucursal = registro.listar().find((i) => i.codigo === 'SUC02');
  await registro.dentroDe(sucursal, () => pool.query("UPDATE consolidacion_config SET clave_privada = 'cifrada-con-otra-clave'"));

  const r = await S.automatico();
  assert.match(r[0].resultado, /paquete\(s\) nuevos/, JSON.stringify(r));
  assert.equal((await api('GET', '/api/sucursales', { token })).json[1].estado, 'al día');
  assert.equal(await S.automatico(), null); // no repite antes de una hora

  const cuantos = async () => (await pool.query("SELECT COUNT(*) AS n FROM paquetes_recibidos"))[0][0].n;
  const antes = await cuantos();
  const otra = await api('POST', '/api/sucursales/actualizar', { token });
  assert.equal(otra.json[0].resultado, 'sin novedades', JSON.stringify(otra.json));
  assert.equal(await cuantos(), antes);

  const inf = await api('GET', `/api/consolidacion/informes/ventas?desde=${dia(3)}&hasta=${dia(1)}&sucursal=SUC02&formato=json`, { token });
  assert.equal(inf.status, 200, JSON.stringify(inf.json));
  assert.deepEqual([inf.json.totales[0].sucursal, inf.json.incompleto], ['SUC02', []]);
});

test('un cambio en un día de hace semanas llega a la Casa Central al revisar', async () => {
  await pool.query('UPDATE consolidacion_sucursales SET desde = ?', [dia(20)]);
  await S.actualizar();
  const importe = async () => (await api('GET', `/api/consolidacion/informes/ventas?desde=${dia(15)}&hasta=${dia(15)}&sucursal=SUC02&formato=json`, { token })).json.totales[0].importe;
  assert.equal(await importe(), 0);
  const sucursal = registro.listar().find((i) => i.codigo === 'SUC02');
  await registro.dentroDe(sucursal, async () => {
    const c = await pool.getConnection();
    try {
      await c.query('SET FOREIGN_KEY_CHECKS = 0');
      await c.query("INSERT INTO ventas (id_global, mesa_id, sesion_apertura, total, detalle, created_at) VALUES ('SUC02-PRUEBA', 1, NOW(), 500, '[]', ?)", [`${dia(15)} 12:00:00`]);
      await c.query('SET FOREIGN_KEY_CHECKS = 1');
    } finally { c.release(); }
  });
  assert.equal((await S.actualizar())[0].resultado, '1 paquete(s) nuevos'); // solo el día que cambió
  assert.equal(await importe(), 500);
});

test('ventas consolidadas: con una devolución parcial suman lo mismo totales, productos y formas de pago; nada propio se cuenta dos veces', async () => {
  const ayer = dia(1);
  const c = await pool.getConnection();
  try {
    await c.query('SET FOREIGN_KEY_CHECKS = 0');
    const detalle = JSON.stringify([{ nombre: 'Cafe', cantidad: 2, precio_unitario: 300 }]);
    const [v] = await c.query("INSERT INTO ventas (id_global, mesa_id, sesion_apertura, total, detalle, created_at) VALUES ('TST01-PRUEBA', 1, NOW(), 600, ?, ?)", [detalle, `${ayer} 10:00:00`]);
    await c.query("INSERT INTO pago_venta (venta_id, metodo_pago, importe) VALUES (?, 'efectivo', 600)", [v.insertId]);
    const [d] = await c.query("INSERT INTO devoluciones (id_global, venta_id, tipo, total, motivo, reingreso, created_at) VALUES ('TST01-DEV', ?, 'parcial', 300, 'x', 'merma', ?)", [v.insertId, `${ayer} 11:00:00`]);
    await c.query("INSERT INTO devolucion_items (devolucion_id, linea, producto_id, nombre, cantidad, precio_unitario) VALUES (?, 0, 1, 'Cafe', 1, 300)", [d.insertId]);
    await c.query("INSERT INTO devolucion_reintegros (devolucion_id, metodo_pago, importe) VALUES (?, 'efectivo', 300)", [d.insertId]);
    // Un paquete propio importado en una versión anterior de la instalación.
    await c.query("INSERT INTO paquetes_recibidos (id_paquete, sucursal, modulo, periodo, version, estado, contenido) VALUES ('viejo', 'TST01', 'ventas', ?, 1, 'importado', ?)",
      [ayer, JSON.stringify({ ventas: 1, importe: 999, anulaciones: 0, devoluciones: 0, por_producto: [], por_forma_pago: [] })]);
    await c.query('SET FOREIGN_KEY_CHECKS = 1');
  } finally { c.release(); }
  const r = (await api('GET', `/api/consolidacion/informes/ventas?desde=${ayer}&hasta=${ayer}&sucursal=TST01&formato=json`, { token })).json;
  assert.deepEqual([r.totales[0].importe, r.por_producto[0].importe, r.por_producto[0].cantidad, r.por_forma_pago[0].importe], [300, 300, 1, 300]);
});

test('solo un Administrador crea sucursales y desde una sucursal no se crean otras', async () => {
  await pool.query("INSERT INTO users (username, password_hash, rol, nombre) VALUES ('mozo', ?, 'empleado', 'Mozo')", [await require('bcryptjs').hash('clave-mozo-1', 4)]);
  const m = (await api('POST', '/api/auth/login', { body: { username: 'mozo', password: 'clave-mozo-1' } })).json.token;
  assert.equal((await api('POST', '/api/sucursales', { token: m, body: { nombre: 'Sur' } })).status, 403);
  const sucursal = registro.listar().find((i) => i.codigo === 'SUC02');
  await assert.rejects(registro.dentroDe(sucursal, () => S.crear({ nombre: 'Sur' }, { username: 'x' })), /Casa Central/);
  // La sucursal ve la misma red y no se toma por Casa Central.
  const vista = await registro.dentroDe(sucursal, () => S.listar());
  assert.deepEqual(vista.map((s) => [s.codigo, s.estado, s.central, s.esta]), [['TST01', 'Casa Central', true, false], ['SUC02', 'Sucursal', false, true]]);
  assert.deepEqual((await api('GET', '/api/sucursales', { token })).json.map((s) => s.esta), [true, false]);
});
