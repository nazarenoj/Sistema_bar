const registro = require('../instancias/registro');
const Parametro = require('../models/parametroModel');
const Alertas = require('./alertasService');
const Diferencias = require('./diferenciasService');
const Temperaturas = require('./temperaturaService');
const Agotados = require('./agotadoService');
const logger = require('../utils/logger');
const Sucursal = require('../sucursales/contexto');

// Trabajo periódico de Stock (Stock RF16, RF35): cada minuto revisa las alertas de saldo y, a la hora de la conciliación, corre
// el informe de diferencias de integración del día. Tolera cualquier falla: nunca frena la operación.
const ultimaDiaria = new Map();
let vueltas = 0;

const revisar = async (clave) => {
  try {
    await Alertas.evaluar();
    await Temperaturas.evaluar();
    await Agotados.evaluarTodos();
    const hora = (await Parametro.todos()).conciliacion_hora ?? 3;
    const hoy = new Date().toDateString();
    if (new Date().getHours() === hora && ultimaDiaria.get(clave) !== hoy) {
      ultimaDiaria.set(clave, hoy);
      await Diferencias.ejecutar({ desde: new Date(Date.now() - 2 * 86400000).toLocaleDateString('en-CA') });
    }
  } catch (err) {
    logger.error(`[stock] sucursal ${clave}: ${err.message}`); // una que falla no frena a las demás
  }
};

const vuelta = async () => {
  vueltas++;
  for (const inst of registro.listar()) {
    await registro.dentroDe(inst, async () => {
      try {
        for (const sucursal of await Sucursal.activas()) await Sucursal.dentroDe(sucursal, () => revisar(`${inst.codigo}:${sucursal.id}`));
      } catch (err) {
        logger.error(`[stock] instancia ${inst.codigo}: ${err.message}`);
      }
    });
  }
  return vueltas;
};

const iniciar = () => {
  const timer = setInterval(() => vuelta().catch((e) => logger.error(`[stock] ${e.message}`)), 60000);
  timer.unref();
  return () => clearInterval(timer);
};

module.exports = { iniciar, vuelta };
