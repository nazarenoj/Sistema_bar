const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { iniciarApp } = require('./ayudas');
const Monedas = require('../src/servicios/monedaService');

let api, pool, cerrar, token;
before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  const [r] = await pool.query("INSERT INTO users (username, password_hash, rol) VALUES ('adm', ?, 'admin')", [await bcrypt.hash('clave-larga-1', 4)]);
  await pool.query("INSERT INTO usuario_roles (user_id, rol_id) SELECT ?, id FROM roles WHERE codigo = 'administrador'", [r.insertId]);
  token = (await api('POST', '/api/auth/login', { body: { username: 'adm', password: 'clave-larga-1' } })).json.token;
});
after(async () => { await cerrar(); });

const automatica = (moneda, activa = true) => api('PUT', `/api/monedas/${moneda}/automatica`, { token, body: { activa } });
const alertas = async () => (await pool.query("SELECT clave FROM notificaciones WHERE tipo = 'cotizacion_vencida' AND estado <> 'resuelta'"))[0].map((x) => x.clave);
// Respuesta con la forma del Banco Central.
const banco = (valores) => async (url) => {
  const codigo = url.split('/').pop();
  if (!(codigo in valores)) throw Object.assign(new Error('el Banco Central respondió 400'), { status: 400 });
  return { results: [{ detalle: [{ codigoMoneda: codigo, descripcion: codigo === 'VND' ? 'DONG VIETNAM (C/1.000 UNIDADES)' : codigo, tipoCotizacion: valores[codigo] }] }] };
};

test('Usuarios.RF22: se activa por moneda, solo con la función y solo si el Banco Central la publica', async () => {
  Monedas.usarFuente(banco({ USD: 1618, XAU: 0, VND: 61.5, MXP: 82.1 }));
  assert.equal((await automatica('USD')).status, 409); // función apagada
  assert.equal((await api('POST', '/api/funciones/cambiar', { token, body: { activar: ['USU-COTIZ-AUTO'], motivo: 'prueba' } })).status, 200);
  for (const [codigo, nombre] of [['CUP', 'Peso cubano'], ['XAU', 'Oro'], ['VND', 'Dong'], ['MXN', 'Peso mexicano']])
    assert.equal((await api('POST', '/api/monedas', { token, body: { codigo, nombre, simbolo: '$' } })).status, 201);
  for (const codigo of ['CUP', 'XAU', 'EUR']) assert.match((await automatica(codigo)).json.error, /no publica/, codigo);
  assert.equal((await automatica('ARS')).status, 409);
  const r = await automatica('USD');
  assert.deepEqual([r.status, r.json.cotizacion_automatica], [200, true]);
  const v = (await api('GET', '/api/monedas/cotizaciones/vigente?moneda=USD', { token })).json;
  assert.deepEqual([v.comprador, v.vendedor, v.origen], [1618, 1618, 'automatica']);
  for (const [codigo, valor] of [['VND', 0.0615], ['MXN', 82.1]]) {
    assert.equal((await automatica(codigo)).status, 200);
    assert.equal((await api('GET', `/api/monedas/cotizaciones/vigente?moneda=${codigo}`, { token })).json.comprador, valor);
    assert.equal((await automatica(codigo, false)).json.cotizacion_automatica, false);
  }
  const lista = (await api('GET', '/api/monedas', { token })).json;
  assert.deepEqual(lista.filter((m) => m.cotizacion_automatica).map((m) => m.codigo), ['USD']);
});

test('Usuarios.RF14: al dar de alta se sugieren los códigos que cotiza el Banco Central; sin conexión no hay sugerencias', async () => {
  Monedas.usarFuente(async () => ({ results: { detalle: [{ codigoMoneda: 'JPY', descripcion: 'YENS ', tipoCotizacion: 10 }, { codigoMoneda: 'ARS', descripcion: 'PESO', tipoCotizacion: 0 }, { codigoMoneda: 'XAU', descripcion: 'ORO', tipoCotizacion: 0 }, { codigoMoneda: 'AUD', descripcion: 'DOLAR AUSTRALIA', tipoCotizacion: 1000 }] } }));
  assert.deepEqual((await api('GET', '/api/monedas/banco', { token })).json, [{ codigo: 'AUD', nombre: 'DOLAR AUSTRALIA' }, { codigo: 'JPY', nombre: 'YENS' }]);
  Monedas.usarFuente(async () => { throw new Error('sin conexión'); });
  assert.deepEqual((await api('GET', '/api/monedas/banco', { token })).json, []);
});

test('Usuarios.RF22: se actualiza una vez por día hábil y solo las monedas activadas', async () => {
  Monedas.usarFuente(banco({ USD: 1200 }));
  assert.deepEqual(await Monedas.actualizarAutomaticas({ ahora: new Date(2026, 10, 7, 10, 0) }), []); // sábado
  assert.deepEqual(await Monedas.actualizarAutomaticas(), []); // al activarla ya quedó la de hoy
  const martes = new Date(2027, 0, 5, 10, 0);
  assert.deepEqual((await Monedas.actualizarAutomaticas({ ahora: martes })).map((x) => [x.moneda, x.ok, x.comprador, x.vendedor]), [['USD', true, 1200, 1200]]);
});

test('Usuarios.EX12: si la fuente falla se mantiene la última cotización y se alerta cuando supera la antigüedad', async () => {
  Monedas.usarFuente(async () => { throw new Error('sin conexión'); });
  const r = await api('POST', '/api/monedas/fuentes/actualizar', { token });
  assert.equal(r.json[0].ok, false);
  assert.equal(r.json[0].ultima_vigente.comprador, 1200); // se mantiene la última
  assert.deepEqual(await alertas(), []); // todavía dentro de las 24 h
  // EUR no tiene ninguna cotización: la falla alerta.
  await pool.query("INSERT INTO cotizacion_fuentes (moneda, url, ruta_comprador, ruta_vendedor) VALUES ('EUR', 'x', 'x', 'x')");
  Monedas.usarFuente(async () => { throw new Error('sin conexión'); });
  await api('POST', '/api/monedas/fuentes/actualizar', { token });
  assert.deepEqual(await alertas(), ['cotizacion-auto-EUR']);
  assert.match((await automatica('USD')).json.error, /No se pudo consultar/);
  // Vuelve la fuente: carga y resuelve la alerta; un valor en cero cuenta como falla.
  Monedas.usarFuente(banco({ USD: 0, EUR: 0 }));
  assert.equal((await api('POST', '/api/monedas/fuentes/actualizar', { token })).json.every((x) => !x.ok), true);
  Monedas.usarFuente(banco({ USD: 1500, EUR: 1700 }));
  await api('POST', '/api/monedas/fuentes/actualizar', { token });
  assert.deepEqual(await alertas(), []);
  assert.equal((await api('GET', '/api/monedas/fuentes', { token })).json.find((f) => f.moneda === 'EUR').ultimo_error, null);
});
