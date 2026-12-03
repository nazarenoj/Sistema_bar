const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const { migrar } = require('../db/migrador');
const Funciones = require('../funciones/servicio');

const PERFILES = ['cafeteria', 'produccion_alimentos', 'cafeteria_produccion_propia', 'personalizado'];

// Crea la base (si no existe), la migra, guarda los datos de la instancia y su primer Administrador, y carga las funciones del perfil.
// Repetirlo completa un alta cortada sin pisar nada. Lo usan `npm run alta` y el alta de sucursales.
const crearInstancia = async (conexion, { codigo, razonSocial, cuit = null, sucursal, perfil, adminUsuario, adminPassword }) => {
  const nuevas = await migrar(conexion);
  const conn = await mysql.createConnection({ ...conexion, port: Number(conexion.port) || 3306 });
  try {
    const [filas] = await conn.query('SELECT codigo_instancia, version_configuracion FROM configuracion_instancia WHERE id = 1');
    if (filas.length) {
      if (filas[0].codigo_instancia !== codigo)
        throw new Error(`la base "${conexion.database}" ya es la instancia ${filas[0].codigo_instancia}; el código no se puede cambiar.`);
      // Una alta que se cortó antes de cargar las funciones se completa; si no, no se toca nada.
      const completada = filas[0].version_configuracion === 0;
      if (completada) {
        const r = await Funciones.aplicarPerfil(conn, perfil, { username: 'alta' }, 'alta');
        if (!r.ok) throw new Error(r.error);
      }
      return { nuevas, existia: true, completada };
    }
    // Una sola transacción: si falla el administrador no queda la instancia a medio dar de alta.
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO configuracion_instancia (id, codigo_instancia, razon_social, cuit, sucursal, perfil_rubro)
       VALUES (1, ?, ?, ?, ?, ?)`,
      [codigo, razonSocial, cuit, sucursal, perfil]
    );
    const [admin] = await conn.query(
      `INSERT INTO users (username, password_hash, rol, nombre, debe_cambiar_password)
       VALUES (?, ?, 'admin', 'Administrador', 1)`,
      [adminUsuario, await bcrypt.hash(adminPassword, 10)]
    );
    await conn.query("INSERT INTO usuario_roles (user_id, rol_id) SELECT ?, id FROM roles WHERE codigo = 'administrador'", [admin.insertId]);
    await conn.commit();
    // El perfil de rubro pre-carga las funciones activables (Usuarios RN29): versión 1 de la configuración.
    // Va aparte porque abre su propia transacción; si se corta, volver a correr el alta lo completa.
    const r = await Funciones.aplicarPerfil(conn, perfil, { username: 'alta' }, 'alta');
    if (!r.ok) throw new Error(r.error);
    return { nuevas, existia: false };
  } finally {
    await conn.end();
  }
};

module.exports = { crearInstancia, PERFILES };
