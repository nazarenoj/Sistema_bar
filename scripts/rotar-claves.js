// Rota las claves del servidor después de cambiarlas en el .env, con la aplicación detenida: npm run rotar-claves [-- --forzar]
require('dotenv').config();
const registro = require('../src/instancias/registro');
const { rotar } = require('../src/servicios/rotacionClaves');

rotar({ forzar: process.argv.includes('--forzar') }).then(({ rotas, instancias }) => {
  if (rotas.length) console.log(`ATENCIÓN: la auditoría no cerraba en ${rotas.join(', ')}.`);
  for (const i of instancias) {
    if (i.ya_rotada) { console.log(`${i.instancia}: ya estaba rotada.`); continue; }
    console.log(`${i.instancia}: correo ${i.correo}; consolidación: ${i.firma}.`);
    console.log(`  Asignar PIN o tarjeta de nuevo a: ${i.sin_pin.join(', ') || 'nadie'}.`);
  }
  console.log(`
Si se filtró el .env o la base, cambiá además: DB_PASSWORD, la contraseña del correo en el proveedor, el certificado ARCA,
las credenciales de Mercado Pago, COPIAS_CLAVE y restablecé el segundo factor de los usuarios.
Conservá CODIGO_PEPPER_ANTERIORES: sin esas claves no se puede verificar la auditoría anterior.`);
}).catch((err) => { console.error(`No se rotó: ${err.message}`); process.exitCode = 1; })
  .finally(() => registro.cerrarTodas());
