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

const crear = (body) => api('POST', '/api/productos', { token, body: { nombre: `Art ${++n}`, precio: 1000, ...body } });
const stockDe = async (id) => Number((await pool.query('SELECT stock FROM productos WHERE id = ?', [id]))[0][0].stock);

test('Ventas.RF01: un fraccionable pide sus porciones por unidad, se vende por porciones decimales y descuenta la fracción de la unidad', async () => {
  assert.equal((await crear({ tipo: 'fraccionable' })).status, 400); // sin porciones por unidad
  assert.equal((await crear({ tipo: 'fraccionable', porciones_por_unidad: 0 })).status, 400);
  const torta = (await crear({ tipo: 'fraccionable', porciones_por_unidad: 8, stock: 10 })).json;
  assert.equal(torta.porciones_por_unidad, 8);

  const mesa = (await api('POST', '/api/mesas', { token, body: { numero_mesa: 900 + ++n, salon_id: 1 } })).json;
  const pedido = (await api('POST', '/api/pedidos', { token, body: { mesa_id: mesa.id } })).json;
  const agregar = (p) => api('POST', `/api/pedidos/${pedido.id}/productos`, { token, body: { productos: [{ producto_id: torta.id, ...p }] } });
  assert.equal((await agregar({ cantidad: 1 })).json.codigo, 'PESO_REQUERIDO'); // pide las porciones
  const ok = await agregar({ peso: 2.5 });
  assert.equal(ok.status, 201, JSON.stringify(ok.json));
  assert.equal(ok.json.productos[0].precio_unitario, 2500); // 2,5 porciones x $1.000
  const [[linea]] = await pool.query('SELECT peso, unidad, porciones_por_unidad FROM pedido_productos WHERE pedido_id = ?', [pedido.id]);
  assert.deepEqual([Number(linea.peso), linea.unidad, Number(linea.porciones_por_unidad)], [2.5, 'porciones', 8]); // las porciones quedan como decimal

  const r = await api('POST', `/api/mesas/${mesa.id}/cerrar`, { token, headers: { 'X-ID-Solicitud': `cierre-frac-${++k}-abcdef` }, body: { metodo_pago: 'efectivo' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  await esperarMensajes(pool);
  assert.equal(await stockDe(torta.id), 9.687); // 2,5 / 8 = 0,3125 de unidad, que se descuenta como 0,313 (3 decimales)
  const dev = await api('POST', '/api/devoluciones', { token, headers: { 'X-ID-Solicitud': `devol-frac-${++k}-abcdef` }, body: { venta_id_global: r.json.venta_id_global, motivo: 'prueba', todo: true } });
  assert.equal(dev.status, 201, JSON.stringify(dev.json));
  await esperarMensajes(pool);
  assert.equal(await stockDe(torta.id), 10);
});

test('Ventas.RF01: un combo necesita al menos un producto y se crea junto con ellos; su stock es un estimado', async () => {
  const a = (await crear({ stock: 10 })).json, b = (await crear({ stock: 3 })).json;
  for (const p of [a, b]) await api('PUT', `/api/stock/configuracion/producto/${p.id}`, { token, body: { permite_negativo: false } }); // con tope, el stock limita
  assert.equal((await crear({ tipo: 'combo' })).status, 400); // sin componentes
  assert.equal((await crear({ tipo: 'combo', componentes: [] })).status, 400);
  assert.equal((await crear({ tipo: 'combo', componentes: [{ componente_id: 999999, cantidad: 1 }] })).status, 400); // el componente no existe: no se crea
  const nombre = `Combo ${++n}`;
  assert.equal((await api('GET', '/api/productos', { token })).json.some((p) => p.nombre === nombre), false);
  const combo = await crear({ nombre, tipo: 'combo', componentes: [{ componente_id: a.id, cantidad: 2 }, { componente_id: b.id, cantidad: 1 }] });
  assert.equal(combo.status, 201, JSON.stringify(combo.json));
  assert.equal((await api('GET', `/api/productos/${combo.json.id}/componentes`, { token })).json.length, 2);
  const fila = (await api('GET', '/api/productos?estimado=1', { token })).json.find((p) => p.id === combo.json.id);
  assert.deepEqual([fila.stock, fila.stock_estimado], [3, true]); // lo que rinde el componente más escaso: min(10/2, 3/1)
  assert.equal((await api('PUT', `/api/productos/${combo.json.id}/componentes`, { token, body: { componentes: [] } })).status, 400); // no se puede dejar vacío
});

test('Ventas.RF01: una variante pide su artículo base y hereda de él lo que no se indica', async () => {
  const cat = (await api('POST', '/api/categorias', { token, body: { nombre: `Cat ${++n}` } })).json;
  const base = (await crear({ nombre: `Remera ${++n}`, descripcion: 'Algodón', alicuota_iva: 10.5, categoria_id: cat.id })).json;
  assert.equal((await crear({ tipo: 'variante' })).status, 400);
  assert.equal((await crear({ tipo: 'variante', producto_base_id: 999999 })).status, 400);
  const v = await crear({ tipo: 'variante', producto_base_id: base.id });
  assert.equal(v.status, 201, JSON.stringify(v.json));
  assert.deepEqual([v.json.categoria_id, Number(v.json.alicuota_iva), v.json.descripcion], [cat.id, 10.5, 'Algodón']);
  const propia = (await crear({ tipo: 'variante', producto_base_id: base.id, alicuota_iva: 21 })).json;
  assert.equal(Number(propia.alicuota_iva), 21); // lo indicado se respeta
  assert.equal((await crear({ tipo: 'variante', producto_base_id: v.json.id })).status, 400); // una variante no es base de otra
});

test('Ventas.RF01: una gift card solo se crea con CLI-FIDEL y esta no se apaga mientras haya gift cards por cobrar', async () => {
  const sin = await crear({ tipo: 'gift_card' });
  assert.equal([sin.status, sin.json.codigo].join(), '409,FUNCION_DESACTIVADA');
  await api('POST', '/api/modulos/clientes/instalar', { token });
  const cambiar = (c) => api('POST', '/api/funciones/cambiar', { token, body: { ...c, motivo: 'prueba' } });
  const act = await cambiar({ activar: ['CLI-FIDEL'] });
  assert.equal(act.status, 200, JSON.stringify(act.json));
  assert.equal((await crear({ tipo: 'gift_card' })).status, 201);

  const [r] = await pool.query("INSERT INTO fid_instrumentos (empresa_id, codigo, tipo, importe_inicial, instancia, ultima_actividad) VALUES (1, 'T-GC-1', 'gift_card', 5000, 'T', CURDATE())");
  await pool.query("INSERT INTO fid_instrumento_movs (instrumento_id, movimiento, importe) VALUES (?, 'emision', 5000)", [r.insertId]);
  const bloqueo = await cambiar({ desactivar: ['CLI-FIDEL'] });
  assert.equal([bloqueo.status, bloqueo.json.codigo].join(), '409,DATOS_VIGENTES');
  await pool.query("INSERT INTO fid_instrumento_movs (instrumento_id, movimiento, importe) VALUES (?, 'canje', -5000)", [r.insertId]); // se cobró todo
  const libre = await cambiar({ desactivar: ['CLI-FIDEL'], confirmar: { pendientes: true } });
  assert.equal(libre.status, 200, JSON.stringify(libre.json));
});
