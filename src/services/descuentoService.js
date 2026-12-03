// Descuento manual al cobrar: porcentaje o importe sobre lo que queda después de las promociones, repartido entre las
// líneas en proporción a su importe (queda en `importe_descuento`, como el de las promociones).
class DescuentoInvalido extends Error {}
const invalido = (m) => new DescuentoInvalido(m);
const cts = (x) => Math.round(Number(x) * 100);

const validar = (d) => {
  if (!['porcentaje', 'importe'].includes(d?.tipo)) throw invalido('El descuento es "porcentaje" o "importe".');
  const valor = Number(d.valor);
  if (!(valor > 0) || (d.tipo === 'porcentaje' && valor >= 100)) throw invalido('El descuento debe ser mayor que cero (y un porcentaje, menor que 100).');
  const motivo = typeof d.motivo === 'string' ? d.motivo.trim() : '';
  if (!motivo || motivo.length > 255) throw invalido('Indicá el motivo del descuento (hasta 255 caracteres).');
  return { tipo: d.tipo, valor, motivo };
};

// Centavos de cada línea: el redondeo acumulado hace que la suma sea exacta y ninguna línea quede en negativo.
const repartir = (libres, monto) => {
  const total = libres.reduce((a, x) => a + x, 0);
  if (!total) return libres.map(() => 0);
  let acumulado = 0;
  return libres.map((x) => {
    const antes = Math.round(monto * acumulado / total);
    acumulado += x;
    return Math.round(monto * acumulado / total) - antes;
  });
};

const aplicar = async (conn, pedidoIds, descuento) => {
  const d = validar(descuento);
  const [lineas] = await conn.query('SELECT id, cantidad, precio_unitario, importe_descuento FROM pedido_productos WHERE pedido_id IN (?) ORDER BY id', [pedidoIds]);
  const libres = lineas.map((l) => cts(l.cantidad * l.precio_unitario) - cts(l.importe_descuento));
  const total = libres.reduce((a, x) => a + x, 0);
  const monto = d.tipo === 'porcentaje' ? Math.round(total * d.valor / 100) : cts(d.valor);
  if (monto <= 0 || monto >= total) throw invalido('El descuento tiene que ser mayor que cero y menor que el total de la cuenta.');
  const partes = repartir(libres, monto);
  for (const [i, l] of lineas.entries()) if (partes[i]) await conn.query('UPDATE pedido_productos SET importe_descuento = importe_descuento + ? WHERE id = ?', [partes[i] / 100, l.id]);
  return { ...d, importe: monto / 100 };
};

module.exports = { DescuentoInvalido, validar, repartir, aplicar };
