// Instala y desinstala módulos desde el servidor:
//   npm run modulo -- listar [--instancia COD]
//   npm run modulo -- instalar|desinstalar|completar|cancelar <modulo> [--instancia COD]
// Aplica las mismas reglas que la API. El cambio rige en la app en marcha en unos segundos, sin reiniciar.
require('dotenv').config();
// Se carga la app completa (cada módulo registra ahí sus controles de desinstalación) sin ponerla a escuchar.
process.env.NODE_ENV = 'test';
require('../src/server');
const instancias = require('../src/instancias/registro');
const Modulos = require('../src/modulos/registro');
const Desinstalacion = require('../src/modulos/desinstalacion');
const { auditar } = require('../src/utils/auditar');

const args = process.argv.slice(2);
const i = args.indexOf('--instancia');
const codigoInstancia = i > -1 ? String(args.splice(i, 2)[1] || '').toUpperCase() : '';
const [comando, modulo] = args;
const ACTOR = { id: null, username: 'servidor', rol: 'proveedor' };
const registrar = (accion, resultado = 'ok', detalle = '') =>
  auditar({}, { modulo: 'modulos', accion, resultado, entidad: 'modulo', entidad_id: modulo, detalle }, ACTOR);

const COMANDOS = {
  listar: async () => {
    for (const m of await Modulos.listar()) {
      const estado = m.en_desinstalacion ? 'en desinstalación' : m.instalado ? 'instalado' : '-';
      console.log(`${m.codigo.padEnd(15)} ${estado}${m.obligatorio ? ' (obligatorio)' : ''}`);
    }
  },
  instalar: async () => {
    const r = await Modulos.instalar(modulo, undefined, ACTOR);
    await registrar('instalar', r.ok ? 'ok' : 'denegado', r.problemas.join(' '));
    if (!r.ok) throw new Error(r.problemas.join(' '));
    console.log(`Módulo ${modulo} instalado.`);
  },
  desinstalar: async () => {
    await Desinstalacion.iniciar(modulo, ACTOR);
    await registrar('desinstalar_iniciar');
    await COMANDOS.completar();
  },
  completar: async () => {
    await Desinstalacion.completar(modulo, ACTOR);
    await registrar('desinstalar');
    console.log(`Módulo ${modulo} desinstalado. Sus datos y permisos se conservan.`);
  },
  cancelar: async () => {
    await Desinstalacion.cancelar(modulo);
    await registrar('desinstalar_cancelar');
    console.log(`Desinstalación de ${modulo} cancelada.`);
  },
};

const principal = async () => {
  if (!COMANDOS[comando] || (comando !== 'listar' && !modulo))
    throw new Error('Uso: npm run modulo -- listar | instalar|desinstalar|completar|cancelar <modulo> [--instancia COD]');
  const todas = instancias.listar();
  const inst = codigoInstancia ? todas.find((x) => x.codigo === codigoInstancia) : todas.length === 1 && todas[0];
  if (!inst) throw new Error(`Indicá --instancia con uno de estos códigos: ${todas.map((x) => x.codigo).join(', ')}.`);
  await instancias.dentroDe(inst, COMANDOS[comando]);
};

principal()
  .then(() => 0)
  .catch((err) => { console.error([err.message, ...[].concat(err.problemas || []).map((p) => (typeof p === 'string' ? p : JSON.stringify(p)))].join('\n')); return 1; })
  .then(async (salida) => { await instancias.cerrarTodas(); process.exit(salida); });
