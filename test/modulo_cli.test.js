const { borrarBase, migrarBase, iniciarApp } = require('./ayudas');
const { test, after } = require('node:test');
const assert = require('node:assert');
const { execFileSync } = require('child_process');
const path = require('path');

const correr = (...args) => execFileSync(process.execPath, [path.join(__dirname, '..', 'scripts', 'modulo.js'), ...args], { encoding: 'utf8' });

after(() => borrarBase());

test('el script instala y desinstala un módulo', async () => {
  await migrarBase();
  correr('instalar', 'financiero');
  assert.match(correr('listar'), /financiero\s+instalado/);
  correr('desinstalar', 'financiero');
  assert.match(correr('listar'), /financiero\s+-/);
  assert.throws(() => correr('desinstalar', 'usuarios'));
});
