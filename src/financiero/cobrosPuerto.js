const puertos = require('../modulos/puertos');
const pool = require('../config/db');
const Turnos = require('./turnoService');
const Destinos = require('./destinoService');

// Financiero implementa el puerto «Registro de cobros» que define Ventas (Financiero RF17). Ventas pregunta por él antes de cobrar (llamadas n.º 5 y n.º 20);
// el registro del cobro en sí llega por mensaje (cobroReceptor).
puertos.registrar('cobros', {
  registrarCobro: async () => null, // los cobros viajan por la bandeja de salida (cobro_registrado)
  turnoAbierto: ({ terminalId }) => Turnos.turnoDeTerminal(terminalId),
  // Llamada n.º 20 (RN45): el efectivo disponible de la caja de la terminal, antes de entregar una devolución en efectivo.
  saldoCaja: async ({ terminalId }) => {
    const t = await Turnos.turnoDeTerminal(terminalId);
    if (t.sinCaja) return { saldo: null, sinCaja: true };
    return { saldo: await require('./cuentaService').saldoDe(t.caja_id), caja_id: t.caja_id };
  },
  // Alcances de turno y caja sobre las ventas (Usuarios RF03, Ventas RN23): las cobradas en el turno abierto del usuario, o en esas cajas (por movimiento o por su terminal).
  condicionAlcance: ({ userId, turno, cajas }) => (v) => {
    if (cajas && !cajas.length) return { sql: '1 = 0', params: [] };
    const terminal = `SELECT 1 FROM mensajes_integracion mc WHERE mc.doc_id_global = ${v}.id_global AND mc.tipo = 'cobro_registrado' AND JSON_UNQUOTE(JSON_EXTRACT(mc.contenido, '$.terminal_id'))`;
    const partes = [], params = [];
    if (turno) {
      partes.push(`EXISTS (SELECT 1 FROM fin_turnos ft WHERE ft.user_id = ? AND ft.estado = 'abierto' AND (EXISTS (SELECT 1 FROM fin_movimientos fm WHERE fm.turno_id = ft.id AND fm.doc_id_global = ${v}.id_global)
        OR (UNIX_TIMESTAMP(${v}.created_at) * 1000 >= ft.abierto_ms - 1000 AND EXISTS (${terminal} = CAST(ft.terminal_id AS CHAR)))))`);
      params.push(userId);
    }
    if (cajas) {
      partes.push(`EXISTS (SELECT 1 FROM fin_movimientos fm WHERE fm.doc_id_global = ${v}.id_global AND fm.cuenta_id IN (?))
        OR EXISTS (SELECT 1 FROM fin_cuentas fc WHERE fc.id IN (?) AND EXISTS (${terminal} = CAST(fc.terminal_id AS CHAR)))`);
      params.push(cajas, cajas);
    }
    return { sql: partes.map((p) => `(${p})`).join(' AND '), params };
  },
  destinoDe: async (forma, terminalId) => { try { await Destinos.resolver(pool, forma, terminalId); return { asignado: true }; } catch { return { asignado: false }; } },
});
