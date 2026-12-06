// Cambio de claves del servidor comprometidas: la auditoría anterior sigue verificable y lo que dependía de la clave vieja se repone.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { iniciarApp } = require('./ayudas');

process.env.CODIGO_PEPPER = 'pepper-viejo';
delete process.env.CODIGO_PEPPER_ANTERIORES;

let pool, cerrar, api, A, R, secretos, hashCodigo;
before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  A = require('../src/models/auditoriaModel');
  R = require('../src/servicios/rotacionClaves');
  secretos = require('../src/utils/secretos');
  ({ hashCodigo } = require('../src/utils/credenciales'));
  await pool.query("INSERT INTO users (username, password_hash, rol, pin_hash) VALUES ('jefe', ?, 'admin', ?)", [await bcrypt.hash('clave-larga-1', 4), hashCodigo('4321')]);
  await pool.query('UPDATE correo_config SET password_cifrada = ? WHERE id = 1', [secretos.cifrar('correo-secreto')]);
  // Una credencial en claro (instalación anterior) y otra ya cifrada con la clave vieja.
  await pool.query('UPDATE onl_tienda SET mp_access_token = ?, mp_webhook_secret = ? WHERE id = 1', ['APP_USR-en-claro', secretos.sellar('firma-secreta')]);
  await api('POST', '/api/auth/login', { body: { username: 'jefe', password: 'clave-larga-1' } });
});
after(async () => { await cerrar(); });

const pin = async () => (await pool.query("SELECT pin_hash FROM users WHERE username = 'jefe'"))[0][0].pin_hash;
const cambiarClaves = (anterior) => Object.assign(process.env, { CODIGO_PEPPER: 'pepper-nuevo', JWT_SECRET: 'jwt-nuevo', CODIGO_PEPPER_ANTERIORES: anterior });

test('con la clave anterior mal copiada no se cambia nada', async () => {
  cambiarClaves('otra-cosa');
  await assert.rejects(R.rotar(), /no cierra/);
  assert.ok(await pin());
});

test('rotar sella la auditoría, borra los PIN, conserva el correo y no repite', async () => {
  cambiarClaves('pepper-viejo');
  assert.equal((await A.verificar()).ok, false); // todavía sin sello
  const r = await R.rotar();
  assert.deepEqual([r.instancias[0].sin_pin, r.instancias[0].correo], [['jefe'], 'cifrada con la clave nueva']);
  assert.equal((await A.verificar()).ok, true);
  assert.equal(await pin(), null);
  const [[c]] = await pool.query('SELECT password_cifrada FROM correo_config WHERE id = 1');
  assert.equal(secretos.descifrar(c.password_cifrada), 'correo-secreto');
  const [[t]] = await pool.query('SELECT mp_access_token AS t, mp_webhook_secret AS s FROM onl_tienda WHERE id = 1');
  assert.equal(r.instancias[0].pasarela, 'cifradas con la clave nueva');
  assert.ok(t.t.startsWith(secretos.MARCA) && t.s.startsWith(secretos.MARCA));
  assert.deepEqual([secretos.abrir(t.t), secretos.abrir(t.s)], ['APP_USR-en-claro', 'firma-secreta']);
  await pool.query("UPDATE users SET pin_hash = ? WHERE username = 'jefe'", [hashCodigo('8765')]);
  assert.equal((await R.rotar()).instancias[0].ya_rotada, true);
  assert.ok(await pin());
});

test('con la clave vieja filtrada no se puede agregar ni alterar sin que se note', async () => {
  process.env.CODIGO_PEPPER = 'pepper-viejo';
  delete process.env.CODIGO_PEPPER_ANTERIORES;
  const falso = await A.registrar({ modulo: 'prueba', accion: 'falso' }); // sellado con la vieja, después del sello nuevo
  cambiarClaves('pepper-viejo');
  assert.deepEqual([(await A.verificar()).ok, (await A.verificar()).primer_roto > 1], [false, true]);
  assert.ok(falso.hash);
  await pool.query('DROP TRIGGER auditoria_no_update');
  await pool.query("UPDATE auditoria SET detalle = 'alterado' ORDER BY id LIMIT 1");
  const [[primero]] = await pool.query('SELECT MIN(id) AS id FROM auditoria');
  assert.equal((await A.verificar()).primer_roto, primero.id);
});
