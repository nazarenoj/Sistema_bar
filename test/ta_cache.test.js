const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciarApp } = require('./ayudas');

let cerrar;
before(async () => { ({ cerrar } = await iniciarApp()); });
after(async () => { await cerrar(); });

test('el TA se guarda por servicio, también con nombres largos como el del padrón', async (t) => {
  const wsaa = require('../src/afip/wsaaClient');
  const { getTA } = require('../src/afip/taCache');
  const login = t.mock.method(wsaa, 'login', async (servicio) => ({ token: `t-${servicio}`, sign: 's', expirationTime: new Date(Date.now() + 3600e3).toISOString() }));
  const padron = 'ws_sr_constancia_inscripcion';
  // Pedidos simultáneos: cada servicio recibe su propio pase.
  const [a, b] = await Promise.all([getTA('wsfe'), getTA(padron)]);
  assert.equal(a.token, 't-wsfe');
  assert.equal(b.token, `t-${padron}`);
  assert.equal((await getTA(padron)).token, `t-${padron}`);
  assert.equal(login.mock.callCount(), 2);
});
