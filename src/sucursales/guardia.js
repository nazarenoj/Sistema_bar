// Un :id de la dirección que es de otra sucursal responde como si no existiera, antes de llegar a ningún controlador.
// Uso: router.param('id', guardar(Modelo.sucursalDe, 'Mesa')). `sucursalDe(id)` da la sucursal del registro, o null si no existe.
const Sucursal = require('./contexto');

const guardar = (sucursalDe, nombre) => async (req, res, next, valor) => {
  try {
    const de = await sucursalDe(valor);
    if (de !== null && de !== await Sucursal.id()) return res.status(404).json({ error: `${nombre} con id ${valor} no encontrado.` });
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { guardar };
