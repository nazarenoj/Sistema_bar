// Descuento manual al cobrar: porcentaje o importe sobre lo que queda después de las promociones, repartido entre las
// líneas en proporción a su importe (queda en `importe_descuento`, como el de las promociones). Un valor negativo es un recargo:
// el mismo campo con signo negativo, así que el total, el comprobante y las devoluciones lo toman sin más.
class DescuentoInvalido extends Error {}
const invalido = (m) => new DescuentoInvalido(m);
const cts = (x) => Math.round(Number(x) * 100);

const validar = (d) => {
  if (!['porcentaje', 'importe'].includes(d?.tipo)) throw invalido('El descuento es "porcentaje" o "importe".');
  const valor = Number(d.valor);
  // Distinto de cero: positivo descuenta y negativo recarga (en porcentaje, entre −100 y 100).
  if (!Number.isFinite(valor) || valor === 0 || (d.tipo === 'porcentaje' && (valor >= 100 || valor < -100))) throw invalido('El valor debe ser distinto de cero: positivo es un descuento y negativo un recargo (un porcentaje va de −100 a 100).');
  const motivo = typeof d.motivo === 'string' ? d.motivo.trim() : '';
  if (!motivo || motivo.length > 255) throw invalido('Indicá el motivo del descuento o recargo (hasta 255 caracteres).');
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
  if (monto === 0 || monto >= total) throw invalido('El descuento tiene que ser menor que el total de la cuenta y el valor no puede quedar en cero.');
  const partes = repartir(libres, monto);
  for (const [i, l] of lineas.entries()) if (partes[i]) await conn.query('UPDATE pedido_productos SET importe_descuento = importe_descuento + ? WHERE id = ?', [partes[i] / 100, l.id]);
  return { ...d, importe: monto / 100 };
};

// Recargo (+) o descuento (−) configurado en la forma de pago, en centavos sobre `total`. No pide permiso ni motivo: ya está en la configuración.
const ajusteForma = async (conn, forma, total) => {
  if (!forma) return null;
  const [[f]] = await conn.query('SELECT nombre, ajuste_porcentaje FROM formas_pago WHERE codigo = ?', [forma]);
  const porcentaje = Number(f?.ajuste_porcentaje ?? 0);
  return porcentaje ? { nombre: f.nombre, porcentaje, centavos: Math.round(total * porcentaje / 100) } : null;
};

const aplicarForma = async (conn, pedidoIds, forma) => {
  const [lineas] = await conn.query('SELECT id, cantidad, precio_unitario, importe_descuento FROM pedido_productos WHERE pedido_id IN (?) ORDER BY id', [pedidoIds]);
  const libres = lineas.map((l) => cts(l.cantidad * l.precio_unitario) - cts(l.importe_descuento));
  const a = await ajusteForma(conn, forma, libres.reduce((s, x) => s + x, 0));
  if (!a) return;
  const partes = repartir(libres, -a.centavos); // en `importe_descuento` un recargo va negativo
  for (const [i, l] of lineas.entries()) if (partes[i]) await conn.query('UPDATE pedido_productos SET importe_descuento = importe_descuento + ? WHERE id = ?', [partes[i] / 100, l.id]);
};

module.exports = { DescuentoInvalido, validar, repartir, aplicar, ajusteForma, aplicarForma };
