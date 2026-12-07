const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { iniciarApp } = require('./ayudas');

let api, pool, cerrar, token, tokenBarista, v, n = 0, k = 0;

before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  const usuario = async (username, rolCodigo) => {
    const [r] = await pool.query("INSERT INTO users (username, password_hash, rol) VALUES (?, ?, ?)", [username, await bcrypt.hash('clave-larga-1', 4), rolCodigo === 'administrador' ? 'admin' : 'empleado']);
    await pool.query('INSERT INTO usuario_roles (user_id, rol_id) SELECT ?, id FROM roles WHERE codigo = ?', [r.insertId, rolCodigo]);
    return (await api('POST', '/api/auth/login', { body: { username, password: 'clave-larga-1' } })).json.token;
  };
  token = await usuario('adm', 'administrador');
  tokenBarista = await usuario('bea', 'barista');
  await sembrar();
});
after(async () => { await cerrar(); });

// Vende 1 producto de $100 x cantidad; devuelve el ID_Global de la venta.
const vender = async (cantidad, body) => {
  const mesa = (await api('POST', '/api/mesas', { token, body: { numero_mesa: ++n, salon_id: 1 } })).json;
  const p = (await api('POST', '/api/productos', { token, body: { nombre: `P ${n}`, precio: 100, stock: 50 } })).json;
  const pedido = (await api('POST', '/api/pedidos', { token, body: { mesa_id: mesa.id } })).json;
  await api('POST', `/api/pedidos/${pedido.id}/productos`, { token, body: { productos: [{ producto_id: p.id, cantidad }] } });
  const r = await api('POST', `/api/mesas/${mesa.id}/cerrar`, { token, headers: { 'X-ID-Solicitud': `venta-reg-${++k}-${Math.random().toString(36).slice(2, 7)}` }, body });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return { id: r.json.venta_id_global, mesa: mesa.numero_mesa };
};
const devolver = (id, body) => api('POST', '/api/devoluciones', { token, headers: { 'X-ID-Solicitud': `devol-reg-${++k}-${Math.random().toString(36).slice(2, 7)}` }, body: { venta_id_global: id, motivo: 'prueba', ...body } });
const registro = async (q = '') => (await api('GET', `/api/ventas${q}`, { token })).json;

const sembrar = async () => {
  v = {
    efectivo: await vender(2, { metodo_pago: 'efectivo' }),                                                                      // 200
    transf: await vender(3, { metodo_pago: 'transferencia' }),                                                                   // 300
    mixta: await vender(4, { pagos: [{ forma: 'efectivo', importe: 100 }, { forma: 'transferencia', importe: 300 }] }),          // 400
    anulada: await vender(1, { metodo_pago: 'efectivo' }),                                                                       // 100, se anula
    parcial: await vender(5, { metodo_pago: 'efectivo' }),                                                                       // 500, se devuelven 100
    nofiscal: await vender(1, { metodo_pago: 'efectivo', modalidad: 'no_fiscal' }),                                              // 100
  };
  await devolver(v.anulada.id, { todo: true });
  await devolver(v.parcial.id, { items: [{ linea: 0, cantidad: 1 }] });
};

test('Ventas.RF19/RF21: el registro lista las ventas con su estado, comprobante y formas de pago', async () => {
  const r = await registro();
  const por = Object.fromEntries(r.ventas.map((x) => [x.id_global, x]));
  assert.equal(por[v.efectivo.id].estado, 'cerrada');
  assert.equal(por[v.parcial.id].estado, 'devuelta_parcial');
  assert.equal(por[v.mixta.id].formas, 'efectivo,transferencia');
  assert.match(por[v.mixta.id].formas_nombres, /^Efectivo \+ Transferencia/);
  assert.ok(r.totales.por_forma_pago.every((f) => f.nombre && f.nombre !== f.forma));
  // La mesa 0 es la de un pedido sin salón: se nombra por su canal.
  const { nombreMesa } = require('../src/utils/etiquetas');
  assert.deepEqual([nombreMesa('0', 'delivery'), nombreMesa(0), nombreMesa('7', 'salon')], ['Delivery', 'Sin mesa', 'Mesa 7']);
  assert.equal(por[v.nofiscal.id].condicion_fiscal, 'no_fiscal');
  assert.equal(r.limit, 50); // 50 filas por página por defecto (RN26)
});

test('Ventas.RN24: los totales excluyen las anuladas y restan las devoluciones, con desglose por forma de pago', async () => {
  const r = await registro();
  assert.equal(r.totales.cantidad, 5); // la anulada no cuenta
  assert.equal(r.totales.total, 200 + 300 + 400 + 400 + 100); // la parcial suma 500 - 100
  const forma = Object.fromEntries(r.totales.por_forma_pago.map((f) => [f.forma, f.total]));
  assert.deepEqual(forma, { efectivo: 200 + 100 + 400 + 100, transferencia: 300 + 300 });
  const con = await registro('?incluir_anuladas=1');
  assert.equal(con.totales.cantidad, 6);
  assert.equal(con.totales.total, 1400); // la anulada suma 100 - 100 = 0
});

test('Ventas.RF20: los filtros se combinan; sin resultados no es un error', async () => {
  assert.deepEqual((await registro('?estado=anulada')).ventas.map((x) => x.id_global), [v.anulada.id]);
  assert.deepEqual((await registro('?modalidad=no_fiscal')).ventas.map((x) => x.id_global), [v.nofiscal.id]);
  assert.equal((await registro('?forma_pago=transferencia')).ventas.length, 2);
  assert.equal((await registro('?forma_pago=transferencia&importe_min=350')).ventas.length, 1);
  assert.deepEqual((await registro(`?mesa=${v.transf.mesa}`)).ventas.map((x) => x.id_global), [v.transf.id]);
  assert.equal((await registro('?pendiente_facturacion=1')).ventas.length, 1);
  assert.equal((await registro('?modalidad=sin_comprobante')).ventas.length, 4); // sin la anulada ni la no fiscal
  const vacio = await api('GET', '/api/ventas?importe_min=99999', { token });
  assert.equal(vacio.status, 200);
  assert.deepEqual([vacio.json.ventas.length, vacio.json.totales.cantidad], [0, 0]);
  assert.equal((await api('GET', '/api/ventas?desde=ayer', { token })).status, 400);
  assert.equal((await api('GET', '/api/ventas?estado=rara', { token })).status, 400);
});

test('Ventas.RF21: se puede ordenar por cualquier columna', async () => {
  const asc = (await registro('?sort=total&order=asc')).ventas.map((x) => Number(x.total));
  assert.deepEqual(asc, [...asc].sort((a, b) => a - b));
  const desc = (await registro('?sort=total&order=desc')).ventas.map((x) => Number(x.total));
  assert.deepEqual(desc, [...desc].sort((a, b) => b - a));
});

test('Ventas.RF21/EX17: exporta lo filtrado y, si supera el límite, avisa en vez de truncar', async () => {
  const r = await api('GET', '/api/ventas/exportar?formato=json&estado=cerrada', { token });
  assert.equal(r.status, 200);
  await pool.query("UPDATE parametros SET valor = '2' WHERE clave = 'exportar_max_filas'");
  require('../src/models/parametroModel').invalidar();
  const largo = await api('GET', '/api/ventas/exportar?formato=json', { token });
  assert.equal(largo.status, 400);
  assert.match(largo.json.error, /supera el límite de 2 filas/);
  assert.equal(largo.json.limite, 2);
  const corto = await api('GET', '/api/ventas/exportar?formato=json&modalidad=no_fiscal', { token });
  assert.equal(corto.status, 200);
});

test('Ventas.RN22/RN20: la reimpresión se registra con usuario, formato y motivo, y se ve en el detalle', async () => {
  const id = v.efectivo.id;
  assert.equal((await api('POST', `/api/ventas/${id}/reimpresiones`, { token, body: { formato: 'carta' } })).status, 400);
  assert.equal((await api('POST', `/api/ventas/${id}/reimpresiones`, { token, body: { formato: 'ticket', motivo: 'se perdió el ticket' } })).status, 201);
  assert.equal((await api('POST', `/api/ventas/${id}/reimpresiones`, { token, body: { formato: 'pdf' } })).status, 201);
  const d = (await api('GET', `/api/ventas/${id}`, { token })).json;
  assert.deepEqual(d.reimpresiones.map((r) => [r.username, r.formato, r.motivo]), [['adm', 'ticket', 'se perdió el ticket'], ['adm', 'pdf', null]]);
  assert.equal((await registro()).ventas.find((x) => x.id_global === id).reimpresiones, 2);
  assert.equal(Number(d.total), 200); // la venta no cambió
  await assert.rejects(pool.query('DELETE FROM reimpresiones'), /solo agregar/);
  // Con el parámetro activo, el motivo es obligatorio.
  await pool.query("UPDATE parametros SET valor = '1' WHERE clave = 'reimpresion_motivo_obligatorio'");
  require('../src/models/parametroModel').invalidar();
  assert.equal((await api('POST', `/api/ventas/${id}/reimpresiones`, { token, body: { formato: 'a4' } })).status, 400);
});

test('Ventas.EX15/RN23: sin permiso de reimprimir se bloquea y queda registrado el intento', async () => {
  const r = await api('POST', `/api/ventas/${v.efectivo.id}/reimpresiones`, { token: tokenBarista, body: { formato: 'ticket', motivo: 'x' } });
  assert.equal(r.status, 403);
  assert.ok((await pool.query("SELECT COUNT(*) n FROM auditoria WHERE accion = 'acceso_denegado' AND entidad_id = 'ventas.reimprimir'"))[0][0].n >= 1);
});

test('Ventas.RN26: la primera página con 100.000 ventas sale en menos de 3 segundos', async () => {
  const [[{ id: mesaId }]] = await pool.query('SELECT id FROM mesas LIMIT 1');
  const conn = await pool.getConnection();
  await conn.query('SET SESSION cte_max_recursion_depth = 200000');
  await conn.query(
    `INSERT INTO ventas (id_global, mesa_id, sesion_apertura, total, detalle, created_at)
     WITH RECURSIVE s(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM s WHERE i < 100000)
     SELECT CONCAT('TST01-CARGA', LPAD(i, 10, '0')), ?, DATE_ADD('2020-01-01', INTERVAL i MINUTE), (i % 500) + 10, '[]', DATE_ADD('2020-01-01', INTERVAL i MINUTE) FROM s`, [mesaId]);
  conn.release();
  const t0 = Date.now();
  const r = await api('GET', '/api/ventas?limit=50', { token });
  const ms = Date.now() - t0;
  assert.equal(r.status, 200);
  assert.ok(r.json.totales.cantidad >= 100000);
  assert.equal(r.json.ventas.length, 50);
  assert.ok(ms < 3000, `tardó ${ms} ms`);
  const t1 = Date.now();
  assert.equal((await api('GET', '/api/ventas?desde=2020-01-02&hasta=2020-01-03&forma_pago=efectivo', { token })).status, 200);
  assert.ok(Date.now() - t1 < 3000);
});

test('Ventas.RF20: filtros por artículo, número, tipo, salón, mozo, origen, turno, hora y receptor combinables', async () => {
  const solo = async (q) => (await api('GET', `/api/ventas?incluir_anuladas=1&${q}`, { token }));
  const [[nf]] = await pool.query('SELECT numero_no_fiscal AS n, tipo_no_fiscal AS t, m.numero_mesa FROM ventas v JOIN mesas m ON m.id = v.mesa_id WHERE v.id_global = ?', [v.nofiscal.id]);
  const articulo = await solo(`producto=${encodeURIComponent('P 2')}`);
  assert.deepEqual(articulo.json.ventas.map((x) => x.id_global), [v.transf.id]);
  const numero = await solo(`numero=NF%20${nf.n}&tipo_comprobante=${nf.t}`);
  assert.deepEqual(numero.json.ventas.map((x) => x.id_global), [v.nofiscal.id]);
  const todas = (await solo('')).json.totales.cantidad;
  assert.equal((await solo('salon_id=1&origen=local&mozo=adm&hora_desde=00:00&hora_hasta=23:59')).json.totales.cantidad, Object.keys(v).length); // solo las que tienen pedidos
  assert.equal((await solo('turno=manana')).json.totales.cantidad + (await solo('turno=tarde')).json.totales.cantidad, todas);
  for (const q of ['categoria_id=999', 'promocion_id=999', 'silla_id=999', 'receptor=nadie', 'pendiente_caea=1', 'origen=plataforma']) {
    const r = await solo(q);
    assert.equal(r.status, 200, `${q} ${JSON.stringify(r.json)}`);
    assert.equal(r.json.totales.cantidad, 0, q);
  }
  assert.equal((await solo('hora_desde=99')).status, 400);
});

test('Ventas.RF22/EX15: la copia sale de la venta guardada y pide el permiso de reimprimir', async () => {
  const ruta = (id) => `/api/ventas/${id}/comprobante`;
  const r = await api('GET', ruta(v.nofiscal.id), { token });
  assert.equal(r.status, 200);
  assert.equal((await api('GET', ruta(v.efectivo.id), { token })).status, 200); // fiscal sin factura: copia del comprobante interno
  assert.equal((await api('GET', ruta(v.efectivo.id), { token: tokenBarista })).status, 403);
  assert.equal((await api('GET', ruta('NO-EXISTE'), { token })).status, 404);
});

test('Ventas.RF49/RN76: se elige otra forma de reintegro; sin vale ni cuenta corriente indebidos', async () => {
  const x = await vender(2, { metodo_pago: 'efectivo' });
  assert.equal((await devolver(x.id, { todo: true, reintegro: [{ forma: 'transferencia' }] })).json.codigo, 'REQUIERE_AUTORIZACION');
  await pool.query("INSERT INTO parametros (clave, valor) VALUES ('reintegro_otra_forma_requiere_supervisor', '0') ON DUPLICATE KEY UPDATE valor = '0'");
  await new Promise((r) => setTimeout(r, 10500)); // los parámetros quedan 10 s en memoria
  for (const forma of ['vale', 'cuenta_corriente']) assert.equal((await devolver(x.id, { todo: true, reintegro: [{ forma }] })).status, 400, forma);
  const r = await devolver(x.id, { todo: true, reintegro: [{ forma: 'transferencia' }] });
  assert.equal(r.status, 201, JSON.stringify(r.json));
  assert.deepEqual(r.json.reintegros, [{ forma: 'transferencia', importe: 200 }]);
});

test('Ventas.RF20: filtros por silla, caja (terminal del cobro) y cliente', async () => {
  const mesa = (await api('POST', '/api/mesas', { token, body: { numero_mesa: ++n, salon_id: 1 } })).json;
  const p = (await api('POST', '/api/productos', { token, body: { nombre: `Silla ${n}`, precio: 100 } })).json;
  const sillas = [];
  for (let i = 0; i < 2; i++) {
    const s = (await api('POST', '/api/pedidos', { token, body: { mesa_id: mesa.id } })).json;
    await api('POST', `/api/pedidos/${s.id}/productos`, { token, body: { productos: [{ producto_id: p.id, cantidad: 1 }] } });
    sillas.push(s);
  }
  await api('POST', '/api/modulos/financiero/instalar', { token });
  const r = await api('POST', `/api/pedidos/${sillas[1].id}/cerrar`, { token, headers: { 'X-ID-Solicitud': 'silla-dos-filtro-001' }, body: { metodo_pago: 'efectivo' } });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  const porSilla = async (s) => (await api('GET', `/api/ventas?mesa=${mesa.numero_mesa}&silla=${s}`, { token })).json.ventas.length;
  assert.deepEqual([await porSilla(2), await porSilla(1)], [1, 0]);
  // La caja se reconoce por la terminal que Ventas informó con el cobro.
  const [u] = await pool.query("UPDATE mensajes_integracion SET contenido = JSON_SET(contenido, '$.terminal_id', 5) WHERE doc_id_global = ? AND tipo = 'cobro_registrado'", [r.json.venta_id_global]);
  assert.equal(u.affectedRows, 1);
  assert.equal((await api('GET', '/api/ventas?caja_terminal=5', { token })).json.totales.cantidad, 1);
  for (const q of ['caja_terminal=999', 'cliente_id=999']) assert.equal((await api('GET', `/api/ventas?${q}`, { token })).json.totales.cantidad, 0, q);
  assert.equal((await api('GET', '/api/ventas?silla=x', { token })).status, 400);
});

test('Ventas.RF22/EX16: A4; un comprobante incompleto no se reimprime, se recupera de ARCA o se alerta', async () => {
  const wsfe = require('../src/afip/wsfeClient');
  const ruta = (x) => `/api/ventas/${x}/comprobante`;
  assert.equal((await api('GET', `${ruta(v.efectivo.id)}?formato=a4`, { token })).status, 200);
  assert.equal((await api('GET', `${ruta(v.efectivo.id)}?formato=carta`, { token })).status, 400);
  const [[venta]] = await pool.query('SELECT mesa_id, sesion_apertura, total FROM ventas WHERE id_global = ?', [v.transf.id]);
  await pool.query(`INSERT INTO facturas (mesa_id, sesion_apertura, metodo_pago, tipo_comprobante, punto_venta, numero, condicion_iva_receptor_id, importe_total, estado, entorno)
    VALUES (?, ?, 'transferencia', 11, 1, 7, 5, ?, 'aprobada', 'homologacion')`, [venta.mesa_id, venta.sesion_apertura, venta.total]);
  assert.equal((await api('GET', ruta(v.transf.id), { token })).json.codigo, 'COMPROBANTE_INCOMPLETO');
  wsfe.compConsultar = async () => { throw new Error('sin conexión'); };
  assert.equal((await api('POST', `${ruta(v.transf.id)}/recuperar`, { token })).status, 502);
  assert.equal((await pool.query("SELECT COUNT(*) AS n FROM notificaciones WHERE tipo = 'comprobante_incompleto'"))[0][0].n, 1);
  wsfe.compConsultar = async () => ({ resultado: 'A', cae: '12345678901234', importe: 1, caeVencimiento: '2026-12-31' });
  assert.equal((await api('POST', `${ruta(v.transf.id)}/recuperar`, { token })).status, 409); // otro importe
  wsfe.compConsultar = async () => ({ resultado: 'A', cae: '12345678901234', importe: Number(venta.total), caeVencimiento: '2026-12-31' });
  assert.equal((await api('POST', `${ruta(v.transf.id)}/recuperar`, { token })).status, 200);
  for (const f of ['ticket', 'a4']) assert.equal((await api('GET', `${ruta(v.transf.id)}?formato=${f}`, { token })).status, 200, f);
});
