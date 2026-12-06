// Cambio de CODIGO_PEPPER y JWT_SECRET cuando se comprometen (se corre con la aplicación detenida: scripts/rotar-claves.js).
// La clave vieja va en CODIGO_PEPPER_ANTERIORES y queda solo para verificar la auditoría anterior.
const pool = require('../config/db');
const registro = require('../instancias/registro');
const Auditoria = require('../models/auditoriaModel');
const { cifrar, descifrar, sellar, abrir, MARCA } = require('../utils/secretos');

class RotacionInvalida extends Error {}

const revisarEntorno = () => {
  const { CODIGO_PEPPER: pepper, JWT_SECRET: jwt } = process.env;
  const viejas = Auditoria.anteriores();
  if (!pepper || !jwt) throw new RotacionInvalida('Definí CODIGO_PEPPER y JWT_SECRET con las claves nuevas.');
  if (pepper === jwt) throw new RotacionInvalida('CODIGO_PEPPER y JWT_SECRET tienen que ser distintas.');
  if (!viejas.length) throw new RotacionInvalida('Falta CODIGO_PEPPER_ANTERIORES: el CODIGO_PEPPER anterior (o el JWT_SECRET anterior, si no había).');
  if (viejas.includes(pepper) || viejas.includes(jwt)) throw new RotacionInvalida('Una clave anterior no se puede volver a usar.');
};

const PASARELA = ['mp_access_token', 'mp_webhook_secret'];

// Cifra las credenciales de Mercado Pago que quedaron en claro: instalaciones anteriores y copias restauradas.
const cifrarEnClaro = async (db = pool) => {
  for (const campo of PASARELA) {
    const [filas] = await db.query(`SELECT id, ${campo} AS valor FROM onl_tienda WHERE ${campo} IS NOT NULL AND ${campo} NOT LIKE ?`, [`${MARCA}%`]);
    for (const f of filas) await db.query(`UPDATE onl_tienda SET ${campo} = ? WHERE id = ?`, [sellar(f.valor), f.id]);
  }
};
const cifrarEnClaroTodas = async () => { for (const i of registro.listar()) await registro.dentroDe(i, () => cifrarEnClaro()); };

// Con la clave nueva o con alguna anterior; null si ninguna lo abre.
const reabrir = (leer) => {
  for (const base of [undefined, ...Auditoria.anteriores().reverse()]) {
    try { return { texto: leer(base), anterior: !!base }; } catch { /* con la siguiente */ }
  }
  return null;
};

const rotarPasarela = async () => {
  await cifrarEnClaro();
  const [filas] = await pool.query(`SELECT id, ${PASARELA.join(', ')} FROM onl_tienda`);
  let estado = 'sin credenciales guardadas';
  for (const f of filas) for (const campo of PASARELA) {
    if (!f[campo]) continue;
    const r = reabrir((base) => abrir(f[campo], base));
    if (r?.anterior) await pool.query(`UPDATE onl_tienda SET ${campo} = ? WHERE id = ?`, [sellar(r.texto), f.id]);
    if (!r) estado = 'volvé a cargar las credenciales';
    else if (estado === 'sin credenciales guardadas') estado = 'cifradas con la clave nueva';
  }
  return estado;
};

const rotarInstancia = async () => {
  const [usuarios] = await pool.query('SELECT username FROM users WHERE pin_hash IS NOT NULL OR tarjeta_hash IS NOT NULL ORDER BY username');
  await pool.query('UPDATE users SET pin_hash = NULL, tarjeta_hash = NULL');

  let correo = 'sin contraseña guardada';
  const [[c]] = await pool.query('SELECT password_cifrada FROM correo_config WHERE id = 1');
  if (c?.password_cifrada) {
    const r = reabrir((base) => descifrar(c.password_cifrada, base));
    if (r?.anterior) await pool.query('UPDATE correo_config SET password_cifrada = ? WHERE id = 1', [cifrar(r.texto)]);
    correo = r ? 'cifrada con la clave nueva' : 'volvé a cargar la contraseña';
  }
  const pasarela = await rotarPasarela();

  // Va al final: sella la cadena con la clave nueva y marca la instancia como hecha.
  await Auditoria.registrar({ modulo: 'seguridad', accion: 'rotar_claves', entidad: 'instancia', entidad_id: '1', actor: { username: 'sistema' },
    detalle: `PIN y tarjetas borrados: ${usuarios.length}; correo: ${correo}; Mercado Pago: ${pasarela}` });
  return { sin_pin: usuarios.map((u) => u.username), correo, pasarela };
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

module.exports = { rotar, cifrarEnClaro, cifrarEnClaroTodas, RotacionInvalida };
