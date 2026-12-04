// Cambio de CODIGO_PEPPER y JWT_SECRET cuando se comprometen (se corre con la aplicación detenida: scripts/rotar-claves.js).
// La clave vieja va en CODIGO_PEPPER_ANTERIORES y queda solo para verificar la auditoría anterior.
const pool = require('../config/db');
const registro = require('../instancias/registro');
const Auditoria = require('../models/auditoriaModel');
const { cifrar, descifrar } = require('../utils/secretos');
const C = require('./consolidacionService');

class RotacionInvalida extends Error {}

const revisarEntorno = () => {
  const { CODIGO_PEPPER: pepper, JWT_SECRET: jwt } = process.env;
  const viejas = Auditoria.anteriores();
  if (!pepper || !jwt) throw new RotacionInvalida('Definí CODIGO_PEPPER y JWT_SECRET con las claves nuevas.');
  if (pepper === jwt) throw new RotacionInvalida('CODIGO_PEPPER y JWT_SECRET tienen que ser distintas.');
  if (!viejas.length) throw new RotacionInvalida('Falta CODIGO_PEPPER_ANTERIORES: el CODIGO_PEPPER anterior (o el JWT_SECRET anterior, si no había).');
  if (viejas.includes(pepper) || viejas.includes(jwt)) throw new RotacionInvalida('Una clave anterior no se puede volver a usar.');
};

const rotarInstancia = async () => {
  const [usuarios] = await pool.query('SELECT username FROM users WHERE pin_hash IS NOT NULL OR tarjeta_hash IS NOT NULL ORDER BY username');
  await pool.query('UPDATE users SET pin_hash = NULL, tarjeta_hash = NULL');

  let correo = 'sin contraseña guardada';
  const [[c]] = await pool.query('SELECT password_cifrada FROM correo_config WHERE id = 1');
  if (c?.password_cifrada) {
    correo = 'volvé a cargar la contraseña';
    for (const base of [undefined, ...Auditoria.anteriores().reverse()]) {
      let texto;
      try { texto = descifrar(c.password_cifrada, base); } catch { continue; }
      if (base) await pool.query('UPDATE correo_config SET password_cifrada = ? WHERE id = 1', [cifrar(texto)]);
      correo = 'cifrada con la clave nueva';
      break;
    }
  }

  const firma = (await C.estado()).sucursal ? 'clave de firma nueva' : 'no es sucursal';
  if (firma === 'clave de firma nueva') await C.regenerarClave();

  // Va al final: sella la cadena con la clave nueva y marca la instancia como hecha.
  await Auditoria.registrar({ modulo: 'seguridad', accion: 'rotar_claves', entidad: 'instancia', entidad_id: '1', actor: { username: 'sistema' },
    detalle: `PIN y tarjetas borrados: ${usuarios.length}; correo: ${correo}; consolidación: ${firma}` });
  return { sin_pin: usuarios.map((u) => u.username), correo, firma };
};

const rotar = async ({ forzar = false } = {}) => {
  revisarEntorno();
  const instancias = registro.listar();
  // Primero se controlan todas: una clave anterior mal copiada no tiene que dejar nada a medias.
  const rotas = [];
  for (const i of instancias) {
    const v = await registro.dentroDe(i, () => Auditoria.verificar({ sellada: false }));
    if (!v.ok) rotas.push(`${i.codigo} (evento ${v.primer_roto})`);
  }
  if (rotas.length && !forzar) throw new RotacionInvalida(`La auditoría no cierra en: ${rotas.join(', ')}. La clave anterior está mal copiada o la auditoría fue alterada. No se cambió nada (con --forzar se rota igual).`);
  const resultado = [];
  for (const i of instancias) {
    const r = await registro.dentroDe(i, async () => ((await Auditoria.rotada()) ? { ya_rotada: true } : rotarInstancia()));
    resultado.push({ instancia: i.codigo, ...r });
  }
  return { rotas, instancias: resultado };
};

module.exports = { rotar, RotacionInvalida };
