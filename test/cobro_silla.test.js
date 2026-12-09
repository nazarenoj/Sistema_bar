const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { iniciarApp, esperarMensajes } = require('./ayudas');

let api, pool, cerrar, token, n = 0, k = 0;
before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  const [roles] = await pool.query("SELECT id FROM roles WHERE codigo = 'administrador'");
  const [r] = await pool.query("INSERT INTO users (username, password_hash, rol) VALUES ('adm', ?, 'admin')", [await bcrypt.hash('clave-larga-1', 4)]);
  await pool.query('INSERT INTO usuario_roles (user_id, rol_id) VALUES (?, ?)', [r.insertId, roles[0].id]);
  token = (await api('POST', '/api/auth/login', { body: { username: 'adm', password: 'clave-larga-1' } })).json.token;
});
after(async () => { await cerrar(); });

const clave = () => ({ 'X-ID-Solicitud': `silla-${++k}-abcdefgh` });
const mesaCon = async (...cantidades) => {
  const mesa = (await api('POST', '/api/mesas', { token, body: { numero_mesa: ++n, salon_id: 1 } })).json;
  const producto = (await api('POST', '/api/productos', { token, body: { nombre: `Café ${n}`, precio: 100 } })).json;
  const sillas = [];
  for (const cantidad of cantidades) {
    const p = (await api('POST', '/api/pedidos', { token, body: { mesa_id: mesa.id } })).json;
    await api('POST', `/api/pedidos/${p.id}/productos`, { token, body: { productos: [{ producto_id: producto.id, cantidad }] } });
    sillas.push(p);
  }
  return { mesa, producto, sillas };
};
const cobrarSilla = (p, body = { metodo_pago: 'efectivo' }) => api('POST', `/api/pedidos/${p.id}/cerrar`, { token, headers: clave(), body });
const cobrarMesa = (m, body = { metodo_pago: 'efectivo' }) => api('POST', `/api/mesas/${m.id}/cerrar`, { token, headers: clave(), body });
const ventas = async (mesaId) => (await pool.query('SELECT v.*, (SELECT SUM(importe) FROM pago_venta p WHERE p.venta_id = v.id) AS pagado FROM ventas v WHERE mesa_id = ? ORDER BY id', [mesaId]))[0];
const itemsDe = async (mesa) => (await api('GET', `/api/mesas/${mesa.id}/pedidos-activos`, { token })).json.pedidos;

test('cobrar una silla registra su venta y su pago; el resto de la mesa se cobra aparte y no la incluye', async () => {
  const { mesa, sillas } = await mesaCon(1, 2, 3);
  const r = await cobrarSilla(sillas[0]);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual([r.json.total, r.json.ticket_pendiente], [100, false]);
  assert.equal((await cobrarSilla(sillas[1], { pagos: [{ forma: 'tarjeta_debito', importe: 200, referencia: 'CUP-1' }] })).status, 200);
  assert.equal((await cobrarMesa(mesa)).status, 200);
  await esperarMensajes(pool);
  assert.deepEqual((await ventas(mesa.id)).map((v) => [Number(v.total), Number(v.pagado)]), [[100, 100], [200, 200], [300, 300]]);
});

test('cobrar la última silla deja el ticket pendiente, y sin forma de pago no se cobra', async () => {
  const { mesa, sillas } = await mesaCon(1);
  assert.equal((await cobrarSilla(sillas[0], {})).status, 400);
  assert.equal((await cobrarSilla(sillas[0])).json.ticket_pendiente, true);
  assert.equal((await ventas(mesa.id)).length, 1);
});

test('descuento manual: baja el total, se reparte sin perder centavos y queda registrado con su motivo', async () => {
  const { mesa } = await mesaCon(1, 2);
  assert.equal((await cobrarMesa(mesa, { metodo_pago: 'efectivo', descuento: { tipo: 'porcentaje', valor: 10 } })).status, 400); // sin motivo
  assert.equal((await cobrarMesa(mesa, { metodo_pago: 'efectivo', descuento: { tipo: 'importe', valor: 300, motivo: 'todo' } })).status, 400);
  const r = await cobrarMesa(mesa, { metodo_pago: 'efectivo', descuento: { tipo: 'importe', valor: 100.01, motivo: 'demora' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual([r.json.total, r.json.descuento], [199.99, 100.01]);
  const [d] = (await pool.query('SELECT * FROM descuentos_manuales WHERE venta_id_global = ?', [r.json.venta_id_global]))[0];
  assert.deepEqual([Number(d.importe), d.motivo], [100.01, 'demora']);
});

test('recargo manual: un descuento negativo sube el total, queda registrado como recargo', async () => {
  const { mesa } = await mesaCon(1, 2);
  assert.equal((await cobrarMesa(mesa, { metodo_pago: 'efectivo', descuento: { tipo: 'importe', valor: 0, motivo: 'x' } })).status, 400); // cero no es nada
  assert.equal((await cobrarMesa(mesa, { metodo_pago: 'efectivo', descuento: { tipo: 'porcentaje', valor: -101, motivo: 'x' } })).status, 400); // hasta −100 %
  assert.equal((await cobrarMesa(mesa, { metodo_pago: 'efectivo', descuento: { tipo: 'importe', valor: -10 } })).status, 400); // sin motivo
  const r = await cobrarMesa(mesa, { metodo_pago: 'efectivo', descuento: { tipo: 'porcentaje', valor: -10, motivo: 'servicio de mesa' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual([r.json.total, r.json.recargo, r.json.descuento], [330, 30, undefined]); // 10 % sobre $300
  const [d] = (await pool.query('SELECT * FROM descuentos_manuales WHERE venta_id_global = ?', [r.json.venta_id_global]))[0];
  assert.deepEqual([Number(d.valor), Number(d.importe), d.motivo], [-10, -30, 'servicio de mesa']);
  const [[v]] = await pool.query('SELECT total, detalle FROM ventas WHERE id_global = ?', [r.json.venta_id_global]);
  assert.equal(Number(v.total), 330);
  assert.equal(JSON.parse(v.detalle).reduce((a, l) => a + (l.importe_descuento ?? 0), 0), -30); // el recargo queda en las líneas
});

test('descuento manual sin el permiso: rechazado y la cuenta sigue abierta', async () => {
  const [[rol]] = await pool.query("SELECT id FROM roles WHERE codigo = 'administrador'");
  const [nuevo] = await pool.query("INSERT INTO roles (codigo, nombre) VALUES ('solo_cobra', 'Solo cobra')");
  await pool.query("INSERT INTO rol_permisos (rol_id, permiso, nivel) VALUES (?, 'ventas.cuenta.cobrar', 'permitido')", [nuevo.insertId]);
  assert.ok(rol);
  const [u] = await pool.query("INSERT INTO users (username, password_hash, rol) VALUES ('caja', ?, 'empleado')", [await bcrypt.hash('clave-larga-2', 4)]);
  await pool.query('INSERT INTO usuario_roles (user_id, rol_id) VALUES (?, ?)', [u.insertId, nuevo.insertId]);
  const caja = (await api('POST', '/api/auth/login', { body: { username: 'caja', password: 'clave-larga-2' } })).json.token;
  const { mesa } = await mesaCon(1);
  const r = await api('POST', `/api/mesas/${mesa.id}/cerrar`, { token: caja, headers: clave(), body: { metodo_pago: 'efectivo', descuento: { tipo: 'porcentaje', valor: 5, motivo: 'x' } } });
  assert.equal(r.status, 403, JSON.stringify(r.json));
  assert.equal((await ventas(mesa.id)).length, 0);
});

test('lo enviado a cocina se quita solo con motivo, queda registrado y cocina se entera', async () => {
  const { mesa, sillas } = await mesaCon(1, 2);
  assert.equal((await api('POST', '/api/comandas/enviar', { token, body: { mesa_id: mesa.id } })).status, 201);
  const [s1, s2] = await itemsDe(mesa);
  assert.ok(s1.items[0].enviado_at);
  const sinMotivo = await api('DELETE', `/api/pedidos/${sillas[0].id}`, { token });
  assert.equal(sinMotivo.json.codigo, 'MOTIVO_OBLIGATORIO');
  assert.equal((await api('DELETE', `/api/pedidos/${sillas[0].id}`, { token, body: { motivo: 'se fue' } })).status, 200);
  assert.equal((await api('DELETE', `/api/pedidos/${s2.id}/productos/${s2.items[0].id}`, { token, body: { motivo: 'error' } })).status, 200);
  const [anulados] = await pool.query('SELECT motivo FROM item_anulaciones WHERE pedido_id IN (?) ORDER BY id', [[s1.id, s2.id]]);
  assert.deepEqual(anulados.map((a) => a.motivo), ['se fue', 'error']);
  assert.equal((await pool.query("SELECT COUNT(*) AS n FROM auditoria WHERE accion = 'pedido_eliminado'"))[0][0].n, 1);
  const [comandas] = await pool.query('SELECT estado FROM comandas WHERE mesa_id = ?', [mesa.id]);
  assert.deepEqual(comandas.map((c) => c.estado), ['anulada']);
});

test('dividir una cuenta ya enviada no vuelve a mandar nada a cocina', async () => {
  const { mesa, sillas } = await mesaCon(3);
  await api('POST', '/api/comandas/enviar', { token, body: { mesa_id: mesa.id } });
  const [s] = await itemsDe(mesa);
  assert.equal((await api('POST', `/api/pedidos/${sillas[0].id}/dividir`, { token, body: { items: [{ item_id: s.items[0].id, cantidad: 1 }] } })).status, 200);
  const r = await api('POST', '/api/comandas/enviar', { token, body: { mesa_id: mesa.id } });
  assert.match(r.json.error, /No hay ítems nuevos/);
});

test('la vista previa del cobro y la lista de pedidos sin salón', async () => {
  const { mesa, sillas } = await mesaCon(1, 2);
  assert.equal((await api('GET', `/api/mesas/${mesa.id}/total-cobro`, { token })).json.total, 300);
  assert.equal((await api('GET', `/api/mesas/${mesa.id}/total-cobro?pedido_id=${sillas[1].id}`, { token })).json.total, 200);
  const m = (await api('POST', '/api/pedidos', { token, body: { modalidad: 'mostrador', referencia: 'Ana' } })).json;
  assert.ok((await api('GET', '/api/mesas/todas', { token })).json.every((x) => x.salon && x.id !== m.mesa_id));
  const abiertos = (await api('GET', '/api/pedidos/abiertos', { token })).json;
  assert.deepEqual(abiertos.map((a) => [a.mesa_id, a.referencia]), [[m.mesa_id, 'Ana']]);
});

test('Ventas.RF06/RN11: un ítem sin enviar cambia de cantidad y observación; enviado ya no se modifica', async () => {
  const { mesa, sillas } = await mesaCon(3);
  const [s] = await itemsDe(mesa);
  const ruta = `/api/pedidos/${sillas[0].id}/productos/${s.items[0].id}`;
  assert.equal((await api('PATCH', ruta, { token, body: { cantidad: 1, observaciones: 'sin azúcar' } })).status, 200);
  const [d] = await itemsDe(mesa);
  assert.deepEqual([d.items[0].cantidad, d.items[0].observaciones, d.subtotal], [1, 'sin azúcar', 100]);
  assert.equal((await pool.query('SELECT cantidad FROM item_anulaciones WHERE pedido_id = ?', [sillas[0].id]))[0][0].cantidad, 2);
  assert.equal((await api('PATCH', ruta, { token, body: { cantidad: 0 } })).status, 400);
  await api('POST', '/api/comandas/enviar', { token, body: { mesa_id: mesa.id } });
  assert.equal((await api('PATCH', ruta, { token, body: { cantidad: 2 } })).json.codigo, 'ITEM_ENVIADO');
});
