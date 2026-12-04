const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { borrarBase, migrarBase, conectar } = require('./ayudas');
const T = require('../src/sucursales/tablas');

let conexion;
before(async () => { await migrarBase(); conexion = await conectar(); });
after(async () => { await conexion?.end(); await borrarBase(); });

const declaradas = [...T.CLIENTE, ...T.EMPRESA, ...T.SUCURSAL, ...T.EXCEPCION, ...Object.keys(T.HIJAS)];

test('cada tabla de la base tiene exactamente un alcance declarado', async () => {
  const [filas] = await conexion.query('SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()');
  const reales = filas.map((f) => f.t);
  assert.deepEqual(declaradas.filter((t, i) => declaradas.indexOf(t) !== i), [], 'declaradas dos veces');
  assert.deepEqual(reales.filter((t) => !declaradas.includes(t)), [], 'sin declarar en src/sucursales/tablas.js');
  assert.deepEqual(declaradas.filter((t) => !reales.includes(t)), [], 'declaradas pero inexistentes');
});

test('cada tabla hija llega a su madre por una clave foránea', async () => {
  const [filas] = await conexion.query(
    'SELECT table_name AS t, referenced_table_name AS r FROM information_schema.key_column_usage WHERE table_schema = DATABASE() AND referenced_table_name IS NOT NULL');
  const claves = new Set(filas.map((f) => `${f.t}>${f.r}`));
  for (const [hija, madre] of Object.entries(T.HIJAS)) {
    assert.ok(claves.has(`${hija}>${madre}`), `${hija} no tiene clave foránea a ${madre}`);
    const vistas = new Set([hija]);
    for (let t = madre; T.HIJAS[t]; t = T.HIJAS[t]) {
      assert.ok(!vistas.has(t), `ciclo en ${hija}`);
      vistas.add(t);
    }
  }
});
