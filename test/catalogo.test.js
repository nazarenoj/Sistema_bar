const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { iniciarApp } = require('./ayudas');

let api, pool, cerrar, token;
before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  const [roles] = await pool.query("SELECT id FROM roles WHERE codigo = 'administrador'");
  const [r] = await pool.query("INSERT INTO users (username, password_hash, rol) VALUES ('adm', ?, 'admin')", [await bcrypt.hash('clave-larga-1', 4)]);
  await pool.query('INSERT INTO usuario_roles (user_id, rol_id) VALUES (?, ?)', [r.insertId, roles[0].id]);
  token = (await api('POST', '/api/auth/login', { body: { username: 'adm', password: 'clave-larga-1' } })).json.token;
});
after(async () => { await cerrar(); });

const crear = (body) => api('POST', '/api/productos', { token, body: { nombre: 'P', precio: 10, ...body } });
// Un combo se crea con al menos un producto: se parte de uno cualquiera y los casos de la prueba rearman sus componentes.
const combo = async (nombre) => (await crear({ nombre, tipo: 'combo', componentes: [{ componente_id: (await crear({ nombre: `base ${nombre}` })).json.id, cantidad: 1 }] })).json.id;
const componentes = (id, hijos) => api('PUT', `/api/productos/${id}/componentes`, { token, body: { componentes: hijos.map((c) => ({ componente_id: c, cantidad: 1 })) } });

test('Ventas.RN02: SKU y código de barras duplicados se bloquean; sin valor pueden repetirse', async () => {
  assert.equal((await crear({ nombre: 'A', sku: 'X1', codigo_barras: '779' })).status, 201);
  const dup = await crear({ nombre: 'B', sku: 'X1' });
  assert.equal(dup.status, 409);
  assert.equal(dup.json.codigo, 'CODIGO_DUPLICADO');
  assert.equal((await crear({ nombre: 'C', codigo_barras: '779' })).status, 409);
  assert.equal((await crear({ nombre: 'D' })).status, 201);
  assert.equal((await crear({ nombre: 'E' })).status, 201);
});

test('Ventas.RF01: tipo, IVA y pesos inválidos se rechazan; los datos del catálogo se guardan', async () => {
  assert.equal((await crear({ tipo: 'raro' })).status, 400);
  assert.equal((await crear({ alicuota_iva: 13 })).status, 400);
  assert.equal((await crear({ tipo: 'pesable', peso_minimo: 5, peso_maximo: 1 })).status, 400);
  const cat = (await api('POST', '/api/categorias', { token, body: { nombre: 'Bebidas' } })).json;
  const sec = (await api('POST', '/api/sectores', { token, body: { nombre: 'Barra' } })).json;
  const p = await crear({ nombre: 'Queso', tipo: 'pesable', unidad_medida: 'kg', alicuota_iva: 10.5, categoria_id: cat.id, sector_id: sec.id, tara: 0.05, peso_minimo: 0.1, peso_maximo: 2 });
  assert.equal(p.status, 201);
  assert.equal(p.json.tipo, 'pesable');
  assert.equal(Number(p.json.alicuota_iva), 10.5);
  assert.equal((await crear({ categoria_id: 99999 })).status, 400);
  assert.equal((await api('DELETE', `/api/categorias/${cat.id}`, { token })).status, 409); // en uso
});

test('Ventas.RN04/EX55: peso cero, inestable o fuera de rango se rechaza', () => {
  const { validarPeso } = require('../src/controllers/productoController');
  const queso = { tara: 0.05, peso_minimo: 0.1, peso_maximo: 2 };
  assert.equal(validarPeso(queso, 0.55, true), 0.5);
  assert.throws(() => validarPeso(queso, 0.55, false), /estable/);
  assert.throws(() => validarPeso(queso, 0.05, true), /mayor que cero/);
  assert.throws(() => validarPeso(queso, 0.1, true), /mínimo/);
  assert.throws(() => validarPeso(queso, 3, true), /máximo/);
});

test('Ventas.RN03: un combo con ciclo o con más de 3 niveles se rechaza y no cambia nada', async () => {
  const x = (await crear({ nombre: 'hoja' })).json.id;
  const [a, b, c, d] = [await combo('ca'), await combo('cb'), await combo('cc'), await combo('cd')]; // de a uno: guardar componentes bloquea la tabla
  assert.equal((await componentes(a, [a])).status, 400); // se contiene a sí mismo
  assert.equal((await componentes(a, [b])).status, 200);
  assert.equal((await componentes(b, [c])).status, 200);
  assert.equal((await componentes(c, [x])).status, 200); // a > b > c > x: 3 niveles
  assert.equal((await componentes(d, [x])).status, 200);
  assert.equal((await componentes(c, [d])).status, 400); // a > b > c > d > x: 4 niveles
  assert.equal((await componentes(c, [a])).status, 400); // ciclo
  assert.deepEqual((await api('GET', `/api/productos/${c}/componentes`, { token })).json.map((f) => f.componente_id), [x]); // c no cambió
  assert.equal((await componentes((await crear({ nombre: 'comun' })).json.id, [a])).status, 400); // no es combo
});

test('Ventas.RF01: un producto agotado no se puede cargar a un pedido', async () => {
  const p = (await crear({ nombre: 'Agotable', agotado: true })).json;
  assert.equal(p.agotado, 1);
  const r = await api('POST', '/api/pedidos/1/productos', { token, body: { productos: [{ producto_id: p.id, cantidad: 1 }] } });
  assert.equal(r.status, 409);
  assert.equal(r.json.codigo, 'PRODUCTO_AGOTADO');
});
