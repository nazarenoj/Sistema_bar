const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciarApp } = require('./ayudas');
const { usuario, terminal, vender } = require('./ayudas_financiero');

// Alcances de datos (Usuarios RF03): turno y caja sobre ventas y turnos; depósito sobre Stock; sector sobre comandas.
process.env.AFIP_CONDICION_IVA_EMISOR = 'monotributista';

let api, pool, cerrar, adm, uno, dos, ger, caja1, caja2;
const alcances = (u, lista) => api('PUT', `/api/roles/usuarios/${u.id}`, { token: adm.token, body: { alcances: lista } });
const pedir = (u, url, o = {}) => api(o.m ?? 'GET', url, { token: u.token, body: o.body });

before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  const t1 = await terminal(pool, 'Barra', 'BARRA001'), t2 = await terminal(pool, 'Salón', 'SALON001');
  adm = await usuario(api, pool, 'adm', 'administrador');
  for (const m of ['stock', 'financiero']) assert.equal((await pedir(adm, `/api/modulos/${m}/instalar`, { m: 'POST' })).status, 200);
  uno = await usuario(api, pool, 'uno', 'gerente', 'BARRA001');
  dos = await usuario(api, pool, 'dos', 'gerente', 'SALON001');
  ger = await usuario(api, pool, 'ger', 'gerente');
  const caja = async (nombre, term) => (await pedir(adm, '/api/financiero/cuentas', { m: 'POST', body: { tipo: 'caja_efectivo', nombre, terminal_id: term } })).json;
  caja1 = await caja('Caja Barra', t1); caja2 = await caja('Caja Salón', t2);
  assert.equal((await pedir(adm, '/api/financiero/destinos', { m: 'PUT', body: { forma: 'efectivo', modo: 'caja_del_turno' } })).status, 200);
  for (const [u, c] of [[uno, caja1], [dos, caja2]]) {
    const t = await pedir(u, '/api/financiero/turnos', { m: 'POST', body: { cuenta_id: c.id, fondo_contado: 0 } });
    assert.equal(t.status, 201, JSON.stringify(t.json));
  }
});
after(async () => { await cerrar(); });

test('Usuarios.RF03: caja y turno limitan ventas, historial, turnos, cajas y movimientos', async () => {
  const a = await vender(api, pool, uno.token, { armar: adm.token, importe: 100 });
  const b = await vender(api, pool, dos.token, { armar: adm.token, importe: 200 });
  assert.deepEqual([a.status, b.status], [200, 200], JSON.stringify([a.json, b.json]));
  assert.equal((await alcances(ger, [{ tipo: 'caja', valor: 'Barra' }])).status, 400);
  assert.equal((await alcances(ger, [{ tipo: 'caja', valor: String(caja1.id) }])).status, 200);
  const ventas = async (u) => (await pedir(u, '/api/ventas')).json.ventas.map((v) => v.id_global);
  assert.deepEqual(await ventas(ger), [a.id]);
  assert.equal((await pedir(ger, `/api/ventas/${b.id}`)).status, 404);
  assert.equal((await pedir(ger, '/api/pedidos/historial')).json.total, 1);
  assert.equal(Number((await pedir(ger, '/api/ventas/por-forma-pago')).json[0].total), 100);
  assert.deepEqual((await pedir(ger, '/api/financiero/cuentas')).json.map((c) => c.id), [caja1.id]);
  assert.equal((await pedir(ger, `/api/financiero/cuentas/${caja2.id}`)).status, 403);
  assert.deepEqual((await pedir(ger, '/api/financiero/turnos')).json.map((t) => t.cuenta_id), [caja1.id]);
  assert.ok((await pedir(ger, '/api/financiero/movimientos')).json.every((m) => m.cuenta_id === caja1.id));
  assert.equal((await pedir(ger, '/api/financiero/informes/saldos')).status, 403);
  // Turno: cada uno ve lo cobrado en su turno abierto; el Administrador sigue viendo todo.
  assert.equal((await alcances(dos, [{ tipo: 'turno' }])).status, 200);
  assert.deepEqual(await ventas(dos), [b.id]);
  assert.equal((await ventas(adm)).length, 2);
});

test('Usuarios.RF03: el alcance de depósito limita existencias y movimientos de Stock', async () => {
  const principal = (await pedir(adm, '/api/depositos')).json[0];
  const obrador = (await pedir(adm, '/api/depositos', { m: 'POST', body: { nombre: 'Obrador' } })).json;
  const harina = (await pedir(adm, '/api/insumos', { m: 'POST', body: { nombre: 'Harina', unidad: 'kg', stock: 0 } })).json;
  const ingreso = (u, deposito_id) => pedir(u, '/api/stock/ingresos', { m: 'POST', body: { deposito_id, motivo: 'compra', lineas: [{ item: { tipo: 'insumo', id: harina.id }, cantidad: 5, costo_unitario: 1 }] } });
  for (const d of [principal, obrador]) assert.equal((await ingreso(adm, d.id)).status, 201);
  assert.equal((await alcances(ger, [{ tipo: 'deposito', valor: String(obrador.id) }])).status, 200);
  assert.deepEqual((await pedir(ger, '/api/depositos')).json.map((d) => d.id), [obrador.id]);
  assert.deepEqual([...new Set((await pedir(ger, '/api/stock/existencias')).json.map((f) => f.deposito_id))], [obrador.id]);
  assert.ok((await pedir(ger, `/api/stock/kardex?item_tipo=insumo&item_id=${harina.id}`)).json.every((f) => f.deposito_id === obrador.id));
  assert.equal((await ingreso(ger, principal.id)).status, 403);
  assert.equal((await ingreso(ger, undefined)).status, 403); // sin indicarlo iría al predeterminado
  assert.equal((await ingreso(ger, obrador.id)).status, 201);
  assert.equal((await pedir(ger, '/api/stock/transferencias', { m: 'POST', body: { origen_id: obrador.id, destino_id: principal.id, lineas: [] } })).status, 403);
});

test('Usuarios.RF03: el alcance de sector limita las comandas', async () => {
  const sector = async (nombre) => (await pedir(adm, '/api/sectores', { m: 'POST', body: { nombre } })).json;
  const barra = await sector('Barra de prueba'), cocina = await sector('Cocina de prueba');
  const mesa = (await pedir(adm, '/api/mesas', { m: 'POST', body: { numero_mesa: 50, salon_id: 1 } })).json;
  const pedido = (await pedir(adm, '/api/pedidos', { m: 'POST', body: { mesa_id: mesa.id } })).json;
  for (const [i, s] of [barra, cocina].entries()) {
    const p = (await pedir(adm, '/api/productos', { m: 'POST', body: { nombre: `Sectorial ${i}`, precio: 10, stock: 5, sector_id: s.id } })).json;
    assert.equal((await pedir(adm, `/api/pedidos/${pedido.id}/productos`, { m: 'POST', body: { productos: [{ producto_id: p.id, cantidad: 1 }] } })).status, 201);
  }
  const env = await pedir(adm, '/api/comandas/enviar', { m: 'POST', body: { mesa_id: mesa.id } });
  assert.equal(env.json.comandas.length, 2, JSON.stringify(env.json));
  assert.equal((await alcances(ger, [{ tipo: 'sector', valor: String(barra.id) }])).status, 200);
  const lista = (await pedir(ger, `/api/comandas?mesa_id=${mesa.id}`)).json;
  assert.deepEqual(lista.map((c) => c.sector_id), [barra.id]);
  const ajena = env.json.comandas.find((c) => c.sector_id === cocina.id);
  assert.equal((await pedir(ger, `/api/comandas/${ajena.id}`)).status, 404);
  assert.equal((await pedir(ger, `/api/comandas/${lista[0].id}`)).status, 200);
});
