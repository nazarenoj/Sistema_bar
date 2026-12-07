// Lo que Stock compromete, descuenta o repone por una línea de pedido. Un pesable o un fraccionable es una línea de cantidad 1 con su `peso`
// (kilos, litros... o porciones): para un fraccionable las porciones se pasan a unidades con `porciones_por_unidad`. `c` son las unidades de la línea
// que se toman (por omisión todas), por ejemplo en una devolución parcial.
const aStock = (l, c = l.cantidad) => (l.peso ? Math.round((Number(l.peso) * c / l.cantidad / (Number(l.porciones_por_unidad) || 1)) * 1000) / 1000 : c);

module.exports = { aStock };
