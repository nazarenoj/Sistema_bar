const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { iniciarApp } = require('./ayudas');
const { preparar } = require('./ayudas_contable');
const Libros = require('../src/contable/libroService');

let api, pool, cerrar, c;
before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  c = await preparar(api, pool);
});
after(async () => { await cerrar(); });

const medir = async (fn) => { const t = Date.now(); const r = await fn(); return { r, ms: Date.now() - t }; };

test('Contable.RN16: el balance y el diario de un plan de 2.000 cuentas salen en menos de 10 segundos', async () => {
  const [[padre]] = await pool.query("SELECT id FROM con_cuentas WHERE codigo = '1.1'");
  const filas = Array.from({ length: 2000 }, (_, i) => [`9.${String(i).padStart(4, '0')}`, `Cuenta de prueba ${i}`, 'activo', padre.id, 1]);
  await pool.query('INSERT INTO con_cuentas (codigo, nombre, tipo, padre_id, imputable) VALUES ?', [filas]);
  const [cuentas] = await pool.query("SELECT id FROM con_cuentas WHERE codigo LIKE '9.%' ORDER BY codigo");
  // Un asiento por cuenta contra Capital, en lotes.
  const [[per]] = await pool.query('SELECT id, ejercicio_id FROM con_periodos ORDER BY anio, mes LIMIT 1');
  const [[capital]] = await pool.query("SELECT id FROM con_cuentas WHERE clave = 'capital'");
  const ahora = new Date(); const hoy = c.hoy;
  const asientos = cuentas.map((x, i) => [i + 1, per.ejercicio_id, per.id, hoy, 'manual', `Asiento ${i}`, 'registrado', Date.now()]);
  await pool.query('INSERT INTO con_asientos (numero, ejercicio_id, periodo_id, fecha, tipo, leyenda, estado, creado_ms) VALUES ?', [asientos]);
  const [ids] = await pool.query("SELECT id FROM con_asientos WHERE leyenda LIKE 'Asiento %' ORDER BY id");
  const lineas = [];
  ids.forEach((a, i) => { lineas.push([a.id, cuentas[i].id, 10, 0], [a.id, capital.id, 0, 10]); });
  await pool.query('INSERT INTO con_asiento_lineas (asiento_id, cuenta_id, debe, haber) VALUES ?', [lineas]);
  assert.ok(ahora);
  const bal = await medir(() => Libros.balance({ periodo: hoy.slice(0, 7) }));
  assert.equal(bal.r.cuadra, true);
  assert.ok(bal.ms < 10000, `balance: ${bal.ms} ms`);
  const dia = await medir(() => Libros.diario({ periodo: hoy.slice(0, 7) }));
  assert.ok(dia.r.asientos.length >= 2000);
  assert.ok(dia.ms < 10000, `diario: ${dia.ms} ms`);
});
