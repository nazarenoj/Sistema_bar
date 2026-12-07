const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { iniciarApp, esperarMensajes } = require('./ayudas');

let api, pool, cerrar, token, n = 0, k = 0;

before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  const [roles] = await pool.query("SELECT id FROM roles WHERE codigo = 'administrador'");
  const [u] = await pool.query("INSERT INTO users (username, password_hash, rol) VALUES ('adm', ?, 'admin')", [await bcrypt.hash('clave-larga-1', 4)]);
  await pool.query('INSERT INTO usuario_roles (user_id, rol_id) VALUES (?, ?)', [u.insertId, roles[0].id]);
  token = (await api('POST', '/api/auth/login', { body: { username: 'adm', password: 'clave-larga-1' } })).json.token;
});
after(async () => { await cerrar(); });

const stockDe = async (id) => Number((await pool.query('SELECT stock FROM productos WHERE id = ?', [id]))[0][0].stock);

test('Ventas.RN04: un pesable pide su unidad y su stock con decimales, se vende por peso al precio por unidad y descuenta y devuelve el peso', async () => {
  const crear = (body) => api('POST', '/api/productos', { token, body: { nombre: `Café ${++n}`, precio: 20000, ...body } });
  assert.equal((await crear({ tipo: 'pesable' })).status, 400); // sin unidad de medida
  assert.equal((await crear({ tipo: 'pesable', unidad_medida: 'libras' })).status, 400);
  assert.equal((await crear({ tipo: 'pesable', unidad_medida: 'g' })).status, 400); // el precio es siempre por kilo o por litro
  assert.equal((await crear({ tipo: 'pesable', unidad_medida: 'l', stock: 2 })).status, 201);
  assert.equal((await crear({ tipo: 'estandar', stock: 2.5 })).status, 400); // un artículo común sigue en enteros
  assert.equal((await crear({ tipo: 'pesable', unidad_medida: 'kg', stock: 1.2345 })).status, 400); // hasta 3 decimales
  const cafe = (await crear({ tipo: 'pesable', unidad_medida: 'kg', stock: 5.5, peso_minimo: 0.1, peso_maximo: 3 })).json;
  assert.equal([cafe.unidad_medida, cafe.stock].join(), 'kg,5.5');
  assert.equal((await api('GET', '/api/productos', { token })).json.find((p) => p.id === cafe.id).stock, 5.5); // número, no texto

  const mesa = (await api('POST', '/api/mesas', { token, body: { numero_mesa: 900 + ++n, salon_id: 1 } })).json;
  const pedido = (await api('POST', '/api/pedidos', { token, body: { mesa_id: mesa.id } })).json;
  const agregar = (p) => api('POST', `/api/pedidos/${pedido.id}/productos`, { token, body: { productos: [{ producto_id: cafe.id, ...p }] } });
  const sin = await agregar({ cantidad: 1 });
  assert.equal([sin.status, sin.json.codigo].join(), '400,PESO_REQUERIDO');
  assert.equal((await agregar({ peso: 0.05 })).json.codigo, 'PESO_FUERA_DE_RANGO');
  assert.equal((await agregar({ peso: 4 })).json.codigo, 'PESO_FUERA_DE_RANGO');
  assert.equal((await agregar({ peso: -1 })).status, 400);
  const ok = await agregar({ peso: 0.35 });
  assert.equal(ok.status, 201, JSON.stringify(ok.json));
  assert.equal(ok.json.productos[0].precio_unitario, 7000); // 0,35 kg x $20.000/kg
  const [[linea]] = await pool.query('SELECT cantidad, peso, unidad, precio_medida, precio_unitario FROM pedido_productos WHERE pedido_id = ?', [pedido.id]);
  assert.deepEqual([linea.cantidad, Number(linea.peso), linea.unidad, Number(linea.precio_medida), Number(linea.precio_unitario)], [1, 0.35, 'kg', 20000, 7000]);

  const comun = (await crear({ tipo: 'estandar', stock: 3 })).json;
  const peso = await api('POST', `/api/pedidos/${pedido.id}/productos`, { token, body: { productos: [{ producto_id: comun.id, cantidad: 1, peso: 1 }] } });
  assert.equal(peso.status, 400); // un artículo común no lleva peso
  const item = (await pool.query('SELECT id FROM pedido_productos WHERE pedido_id = ?', [pedido.id]))[0][0].id;
  assert.equal((await api('PATCH', `/api/pedidos/${pedido.id}/productos/${item}`, { token, body: { cantidad: 2 } })).status, 400); // el peso no se edita como cantidad

  const r = await api('POST', `/api/mesas/${mesa.id}/cerrar`, { token, headers: { 'X-ID-Solicitud': `cierre-pes-${++k}-abcdef` }, body: { metodo_pago: 'efectivo' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  await esperarMensajes(pool);
  assert.equal(await stockDe(cafe.id), 5.15); // se descontó el peso vendido (0,350), no una unidad
  const [[venta]] = await pool.query('SELECT detalle, total FROM ventas WHERE id_global = ?', [r.json.venta_id_global]);
  const det = JSON.parse(venta.detalle)[0];
  assert.deepEqual([det.peso, det.unidad, det.precio_medida, Number(venta.total)], [0.35, 'kg', 20000, 7000]);

  const dev = await api('POST', '/api/devoluciones', { token, headers: { 'X-ID-Solicitud': `devol-pes-${++k}-abcdef` }, body: { venta_id_global: r.json.venta_id_global, motivo: 'prueba', todo: true } });
  assert.equal(dev.status, 201, JSON.stringify(dev.json));
  await esperarMensajes(pool);
  assert.equal(await stockDe(cafe.id), 5.5); // el reingreso devuelve el peso
});
