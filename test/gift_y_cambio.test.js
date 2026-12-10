// Gift cards (Ventas RF51, RN77) y devolución con cambio (Ventas RF50).
process.env.AFIP_CONDICION_IVA_EMISOR = 'responsable_inscripto';
process.env.AFIP_PUNTO_VENTA = '1';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciarApp, esperarMensajes } = require('./ayudas');
const { usuario, terminal } = require('./ayudas_financiero');
const { simularArca } = require('./ayudas_online');
const wsfe = require('../src/afip/wsfeClient');
const Tablero = require('../src/servicios/tableroService');
const { hashCodigo } = require('../src/utils/credenciales');

let api, pool, cerrar, token, barista, gift, cafe, torta, jugo, k = 0, mesaN = 0;

const A = (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
const sol = () => ({ 'X-ID-Solicitud': `gift-cambio-${++k}-abcdef` });
const producto = async (nombre, precio, extra = {}) => (await A('POST', '/api/productos', { nombre, precio, stock: 50, ...extra })).json;
const cuenta = async (lineas) => {
  const mesa = (await A('POST', '/api/mesas', { numero_mesa: ++mesaN, salon_id: 1 })).json;
  const pedido = (await A('POST', '/api/pedidos', { mesa_id: mesa.id })).json;
  const r = await A('POST', `/api/pedidos/${pedido.id}/productos`, { productos: lineas.map(([p, cantidad]) => ({ producto_id: p.id, cantidad })) });
  assert.ok(r.status < 300, JSON.stringify(r.json));
  return mesa;
};
const cobrar = async (lineas, body, { como = token } = {}) => {
  const mesa = await cuenta(lineas);
  const r = await api('POST', `/api/mesas/${mesa.id}/cerrar`, { token: como, body, headers: sol() });
  await esperarMensajes(pool);
  return r;
};
const venta = async (lineas, body) => {
  const r = await cobrar(lineas, body);
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json;
};
const efectivo = (importe) => ({ pagos: [{ forma: 'efectivo', importe }] });
const FACTURA = { tipo_comprobante: 6, doc_tipo: 99, doc_nro: '0', condicion_iva_receptor_id: 5 };
const devolver = async (v, body) => {
  const r = await A('POST', '/api/devoluciones', { venta_id_global: v.venta_id_global, motivo: 'prueba', ...body }, sol());
  await esperarMensajes(pool);
  return r;
};
const saldoDe = async (codigo) => (await A('GET', `/api/fidelizacion/consulta?codigo=${codigo}`)).json[0]?.saldo;
const facturas = async () => (await pool.query('SELECT tipo_comprobante, importe_total, estado FROM facturas ORDER BY id'))[0].map((f) => [f.tipo_comprobante, Number(f.importe_total), f.estado]);
const ventasHoy = async () => {
  Tablero.limpiarCache();
  const t = (await A('GET', '/api/tablero?periodo=dia')).json.indicadores;
  return { total: t.find((i) => i.id === 'ventas.total').valor, vendidos: t.find((i) => i.id === 'ventas.mas_vendidos').serie.map((x) => x.clave) };
};
const caja = async (forma) => (await pool.query('SELECT COALESCE(SUM(importe), 0) AS s FROM fin_movimientos WHERE forma_pago = ?', [forma]))[0][0].s;

before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  simularArca();
  await terminal(pool, 'Barra', 'BARRA001');
  token = (await usuario(api, pool, 'adm', 'administrador', 'BARRA001')).token;
  barista = (await usuario(api, pool, 'bea', 'barista')).token;
  const [sup] = await pool.query("INSERT INTO users (username, password_hash, rol, pin_hash) VALUES ('sup', 'x', 'admin', ?)", [hashCodigo('2222')]);
  await pool.query("INSERT INTO usuario_roles (user_id, rol_id) SELECT ?, id FROM roles WHERE codigo = 'administrador'", [sup.insertId]);
  for (const m of ['stock', 'clientes', 'financiero', 'ventas_online']) await A('POST', `/api/modulos/${m}/instalar`);
  for (const f of ['CLI-FIDEL', 'USU-TABLERO']) assert.equal((await A('POST', '/api/funciones/cambiar', { activar: [f], motivo: 'prueba' })).status, 200, f);
  const banco = (await A('POST', '/api/financiero/cuentas', { tipo: 'banco', nombre: 'Banco', saldo_inicial: 0 })).json;
  for (const forma of ['efectivo', 'transferencia']) assert.ok((await A('PUT', '/api/financiero/destinos', { forma, cuenta_id: banco.id })).status < 300);
  gift = await producto('Gift 5000', 5000, { tipo: 'gift_card' });
  cafe = await producto('Café', 1000);
  torta = await producto('Torta', 1500);
  jugo = await producto('Jugo', 600);
});
after(async () => { await cerrar(); });

test('Ventas.RF51/RN77: la gift card no entra en la factura, no cuenta como venta y su código sale en la venta y en el ticket', async () => {
  const v = await venta([[gift, 1], [cafe, 1]], { ...efectivo(6000), ...FACTURA });
  assert.deepEqual(await facturas(), [[6, 1000, 'aprobada']]);
  assert.match(v.gift_cards[0].codigo, /-GC-/);
  const detalle = (await A('GET', `/api/ventas/${v.venta_id_global}`)).json;
  assert.deepEqual(detalle.gift_cards.map((g) => [g.codigo, g.estado]), [[v.gift_cards[0].codigo, 'activa']]);
  assert.equal((await A('GET', `/api/ventas/${v.venta_id_global}/gift-cards/ticket`)).status, 200);
  assert.deepEqual(await ventasHoy(), { total: 1000, vendidos: ['Café'] });
  const solo = await venta([[gift, 1]], { ...efectivo(5000), ...FACTURA }); // solo gift card: sin comprobante fiscal
  assert.equal(solo.factura, null);
  assert.equal((await facturas()).length, 1);
  assert.equal((await ventasHoy()).total, 1000);
});

test('Ventas.RN77/EX59: una gift card no se paga con otra ni se publica en la tienda', async () => {
  const v = await venta([[gift, 1]], efectivo(5000));
  const r = await cobrar([[gift, 1]], { pagos: [{ forma: 'vale', importe: 5000, instrumento: v.gift_cards[0].codigo }] });
  assert.equal(r.status, 400, JSON.stringify(r.json));
  assert.equal(await saldoDe(v.gift_cards[0].codigo), 5000);
  const pub = await A('PUT', `/api/ventas-online/catalogo/${gift.id}`, { categoria_online: 'Menu' });
  assert.equal(pub.status, 400, JSON.stringify(pub.json));
});

test('Ventas.RN77/EX59: una gift card ya usada no se devuelve; sin usar sí, y devolver otro producto no la anula', async () => {
  const usada = await venta([[gift, 1]], efectivo(5000));
  await venta([[cafe, 1]], { pagos: [{ forma: 'vale', importe: 1000, instrumento: usada.gift_cards[0].codigo }] });
  const r = await devolver(usada, { todo: true });
  assert.equal(r.status, 400, JSON.stringify(r.json));
  assert.match(r.json.error, /gift card/);
  assert.equal(await saldoDe(usada.gift_cards[0].codigo), 4000);

  const mixta = await venta([[gift, 1], [cafe, 1]], { ...efectivo(6000), ...FACTURA });
  assert.equal((await devolver(mixta, { items: [{ linea: 1, cantidad: 1 }] })).status, 201); // solo el café
  assert.equal(await saldoDe(mixta.gift_cards[0].codigo), 5000);
  const antes = (await facturas()).length;
  const g = await devolver(mixta, { items: [{ linea: 0, cantidad: 1 }] });
  assert.equal(g.status, 201, JSON.stringify(g.json));
  assert.equal(g.json.nota_credito, null); // no estaba en la factura
  assert.equal((await facturas()).length, antes);
  const [[inst]] = await pool.query('SELECT estado FROM fid_instrumentos WHERE codigo = ?', [mixta.gift_cards[0].codigo]);
  assert.equal(inst.estado, 'anulado');
});

const cambiar = (original, lleva, cambio = {}, extra = {}, como) => cobrar(lleva,
  { cambio: { venta_id_global: original.venta_id_global, motivo: 'no le gustó', items: [{ linea: 0, cantidad: 1 }], ...cambio }, pagos: [], ...extra }, como && { como });

test('Ventas.RF50: lleva algo más caro y paga solo la diferencia; cada venta con su comprobante', async () => {
  const original = await venta([[cafe, 1]], { ...efectivo(1000), ...FACTURA });
  const efectivoAntes = Number(await caja('efectivo'));
  const previas = (await facturas()).length;
  const r = await cambiar(original, [[torta, 1]], {}, { ...efectivo(500), ...FACTURA });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(Number(await caja('efectivo')) - efectivoAntes, 500);
  assert.equal(Number(await caja('compensacion_cambio')), 0);
  assert.deepEqual((await facturas()).slice(previas), [[6, 1500, 'aprobada'], [8, 1000, 'aprobada']]);
  assert.equal(r.json.cambio.nota_credito.estado, 'aprobada');
  assert.deepEqual(r.json.cambio.reintegros, [{ forma: 'compensacion_cambio', importe: 1000 }]);
  const [[d]] = await pool.query('SELECT venta_cambio_id_global FROM devoluciones WHERE id = ?', [r.json.cambio.devolucion.id]);
  assert.equal(d.venta_cambio_id_global, r.json.venta_id_global);
});

test('Ventas.RF50: lleva algo más barato y se le devuelve la diferencia; por el mismo precio no se mueve plata', async () => {
  const original = await venta([[cafe, 2]], efectivo(2000));
  const antes = Number(await caja('efectivo'));
  const barato = await cambiar(original, [[jugo, 1]]);
  assert.equal(barato.status, 200, JSON.stringify(barato.json));
  assert.equal(Number(await caja('efectivo')) - antes, -400);
  const igual = await cambiar(original, [[cafe, 1]]);
  assert.equal(igual.status, 200, JSON.stringify(igual.json));
  assert.equal(Number(await caja('efectivo')) - antes, -400);
});

test('Ventas.RF50/RF49: devolver la diferencia por otra forma pide supervisor', async () => {
  const original = await venta([[cafe, 1]], efectivo(1000));
  const sin = await cambiar(original, [[jugo, 1]], { reintegro: [{ forma: 'transferencia' }] });
  assert.equal(sin.status, 403, JSON.stringify(sin.json));
  const con = await cambiar(original, [[jugo, 1]], { reintegro: [{ forma: 'transferencia' }] }, { autorizacion: { credencial: '2222' } });
  assert.equal(con.status, 200, JSON.stringify(con.json));
});

test('Ventas.RF50: si no se puede devolver, no queda la venta nueva; la compensación no se puede elegir a mano; sin permiso de devolver no hay cambio', async () => {
  const original = await venta([[cafe, 1]], efectivo(1000));
  const contar = async () => (await pool.query('SELECT (SELECT COUNT(*) FROM ventas) AS v, (SELECT COUNT(*) FROM devoluciones) AS d'))[0][0];
  const antes = await contar();
  const demas = await cambiar(original, [[torta, 2]], { items: [{ linea: 0, cantidad: 2 }] }, efectivo(1000));
  assert.equal(demas.status, 400, JSON.stringify(demas.json));
  assert.equal((await cambiar(original, [[torta, 1]], { motivo: '' }, efectivo(500))).status, 400);
  assert.equal((await cobrar([[cafe, 1]], { pagos: [{ forma: 'compensacion_cambio', importe: 1000 }] })).status, 400);
  assert.equal((await cambiar(original, [[torta, 1]], {}, efectivo(500), barista)).status, 403);
  assert.deepEqual(await contar(), antes);
});

test('Ventas.RF50/EX61: si ARCA falla, el cambio queda hecho y la nota de crédito pendiente', async () => {
  const original = await venta([[cafe, 1]], { ...efectivo(1000), ...FACTURA });
  const bien = wsfe.solicitarCAE;
  wsfe.solicitarCAE = async () => ({ FeDetResp: { FECAEDetResponse: [{ Resultado: 'R', Observaciones: { Obs: [{ Code: 1, Msg: 'no' }] } }] } });
  try {
    const r = await cambiar(original, [[torta, 1]], {}, { ...efectivo(500), ...FACTURA });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    assert.equal(r.json.cambio.nota_credito.estado, 'error');
    assert.match(r.json.cambio.nota_credito.observaciones, /pendiente/);
  } finally { wsfe.solicitarCAE = bien; }
});
