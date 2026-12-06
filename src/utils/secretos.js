const crypto = require('crypto');

// Secretos de una instancia que hay que poder volver a leer (la contraseña del correo, las credenciales de Mercado Pago): AES-256-GCM con una clave derivada de la del
// servidor, así la base o su copia solas no alcanzan. Si esa clave cambia, el secreto hay que volver a cargarlo.
const clave = (base = process.env.CODIGO_PEPPER || process.env.JWT_SECRET) => {
  if (!base) throw new Error('Falta JWT_SECRET (o CODIGO_PEPPER) en el entorno.');
  return crypto.createHash('sha256').update(`secretos:${base}`).digest();
};

const cifrar = (texto, base) => {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', clave(base), iv);
  const datos = Buffer.concat([c.update(texto, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), datos]).toString('base64');
};

const descifrar = (cifrado, base) => {
  const b = Buffer.from(cifrado, 'base64');
  const d = crypto.createDecipheriv('aes-256-gcm', clave(base), b.subarray(0, 12), { authTagLength: 16 });
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
};

// Lo que antes se guardaba en claro lleva marca al cifrarlo, para distinguir lo que todavía no lo está.
const MARCA = 'cif:';
const sellar = (texto) => MARCA + cifrar(texto);
const abrir = (valor, base) => (valor?.startsWith(MARCA) ? descifrar(valor.slice(MARCA.length), base) : valor);

module.exports = { cifrar, descifrar, sellar, abrir, MARCA };
