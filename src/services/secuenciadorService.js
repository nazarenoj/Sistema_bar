const crypto = require('crypto');
const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');

// Candado por clave "punto de venta : tipo : modalidad" con arrendamiento renovable (Ventas RN49, RN50).
// Una sola solicitud en vuelo por clave; las demás esperan hasta ESPERA_MS y, vencida la espera, se
// rechaza con CLAVE_OCUPADA (la pantalla ofrece CAEA o no fiscal, B8).
// shortcut: la espera es por sondeo (no FIFO estricto) y al vencer un arrendamiento ajeno no se consulta
// a ARCA antes de seguir (eso es B7); subir cuando haya intentos indeterminados.
const ARRENDAMIENTO_MS = 60000;
const RENOVAR_MS = 20000;
const ESPERA_MS = 10000;
const SONDEO_MS = 50;

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const claveDe = ({ puntoVenta, tipo, modalidad = 'CAE' }) => `${puntoVenta}:${tipo}:${modalidad}`;

const conClave = async (k, trabajo, { esperaMs = ESPERA_MS, arrendamientoMs = ARRENDAMIENTO_MS, renovarMs = RENOVAR_MS } = {}) => {
  const clave = claveDe(k);
  const [[bloqueo]] = await pool.query("SELECT valor FROM parametros WHERE clave = 'sincronizacion_fiscal_pendiente'");
  if (bloqueo?.valor === '1') {
    const err = new Error('Se restauró una copia: la emisión fiscal está bloqueada hasta validar la numeración con ARCA.');
    err.codigo = 'CLAVE_RESOLVIENDO';
    throw err;
  }
  const yo = crypto.randomUUID();
  const sucursal = await Sucursal.id();
  await pool.query("INSERT IGNORE INTO secuenciador_claves (sucursal_id, clave, estado, vence_ms) VALUES (?, ?, 'libre', 0)", [sucursal, clave]);

  const limite = Date.now() + esperaMs;
  for (;;) {
    const ahora = Date.now();
    const [r] = await pool.query(
      "UPDATE secuenciador_claves SET propietario = ?, estado = 'ocupada', vence_ms = ? WHERE sucursal_id = ? AND clave = ? AND (estado = 'libre' OR (estado = 'ocupada' AND vence_ms < ?))",
      [yo, ahora + arrendamientoMs, sucursal, clave, ahora]
    );
    if (r.affectedRows) break;
    // Una clave "resolviendo" (intento indeterminado) no se espera: se ofrece CAEA, otro punto de venta o no fiscal.
    const [[actual]] = await pool.query('SELECT estado FROM secuenciador_claves WHERE sucursal_id = ? AND clave = ?', [sucursal, clave]);
    if (actual?.estado === 'resolviendo') {
      const err = new Error('Esta clave está resolviendo un comprobante pendiente con ARCA: no se puede emitir con ella hasta resolverlo.');
      err.codigo = 'CLAVE_RESOLVIENDO';
      throw err;
    }
    if (ahora >= limite) {
      const err = new Error('Hay otra emisión en curso para este punto de venta y tipo de comprobante. Reintentá en unos segundos.');
      err.codigo = 'CLAVE_OCUPADA';
      throw err;
    }
    await dormir(SONDEO_MS);
  }

  // Mientras la solicitud sigue en curso se renueva el arrendamiento (RN50).
  const renovador = setInterval(() => {
    pool.query('UPDATE secuenciador_claves SET vence_ms = ? WHERE sucursal_id = ? AND clave = ? AND propietario = ?', [Date.now() + arrendamientoMs, sucursal, clave, yo]).catch(() => {});
  }, renovarMs);
  try {
    return await trabajo();
  } finally {
    clearInterval(renovador);
    await pool.query("UPDATE secuenciador_claves SET estado = 'libre', propietario = NULL WHERE sucursal_id = ? AND clave = ? AND propietario = ?", [sucursal, clave, yo]).catch(() => {});
  }
};

// Estado de las claves (para la pantalla de claves en "Resolviendo", RF47).
const listar = async () => (await pool.query('SELECT * FROM secuenciador_claves WHERE sucursal_id = ? ORDER BY clave', [await Sucursal.id()]))[0];

module.exports = { conClave, claveDe, listar, ARRENDAMIENTO_MS };
