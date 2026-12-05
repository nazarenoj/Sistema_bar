const pool = require('../config/db');
const Tablero = require('../servicios/tableroService');
const Proyeccion = require('./proyeccionService');
const { r2, enCuentaVisible } = require('./comun');

// Indicadores de Financiero para el tablero (RF25): saldo de cajas y cuentas, flujo proyectado a 7 y 30 días, diferencias de caja del día y acreditaciones pendientes. Se calculan con
// los datos de la instancia, sin servicios externos, y se muestran solo a quien tiene permiso sobre los saldos.
const hoyMs = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); };

Tablero.registrar([
  { id: 'financiero.saldos', nombre: 'Saldo de cajas y cuentas', modulo: 'financiero', permiso: 'financiero.saldos.ver', unidad: '$', calcular: async () => ({ valor: await Proyeccion.saldoActual() }) },
  { id: 'financiero.flujo7', nombre: 'Flujo de fondos proyectado a 7 días', modulo: 'financiero', permiso: 'financiero.saldos.ver', unidad: '$', calcular: async () => ({ valor: await Proyeccion.saldoProyectado(7) }) },
  { id: 'financiero.flujo30', nombre: 'Flujo de fondos proyectado a 30 días', modulo: 'financiero', permiso: 'financiero.saldos.ver', unidad: '$', calcular: async () => ({ valor: await Proyeccion.saldoProyectado(30) }) },
  { id: 'financiero.diferencias', nombre: 'Diferencias de caja del día', modulo: 'financiero', permiso: 'financiero.saldos.ver', unidad: '$',
    calcular: async () => {
      const v = await enCuentaVisible('t.cuenta_id');
      const [[r]] = await pool.query(`SELECT COALESCE(SUM(c.diferencia), 0) AS neto, COALESCE(SUM(ABS(c.diferencia)), 0) AS absoluto, COUNT(*) AS cierres FROM fin_cierres c JOIN fin_turnos t ON t.id = c.turno_id WHERE c.cerrado_ms >= ? AND ${v.sql}`, [hoyMs(), ...v.params]);
      return { valor: r2(r.neto), detalle: { diferencia_absoluta: r2(r.absoluto), cierres: Number(r.cierres) } };
    } },
  { id: 'financiero.acreditaciones', nombre: 'Acreditaciones pendientes', modulo: 'financiero', permiso: 'financiero.saldos.ver', unidad: '$',
    calcular: async () => {
      const v = await enCuentaVisible('cuenta_id');
      const [[r]] = await pool.query(`SELECT COALESCE(SUM(bruto), 0) AS total, COUNT(*) AS cantidad FROM fin_acreditaciones WHERE estado = 'pendiente' AND ${v.sql}`, v.params);
      return { valor: r2(r.total), detalle: { cantidad: Number(r.cantidad) } };
    } },
]);

