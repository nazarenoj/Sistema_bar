export const dinero = (n) => `$${Number(n ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
// Una columna de solo fecha llega como la medianoche: ahí la hora no dice nada y no se muestra.
export const fecha = (f) => {
  if (!f) return '—'
  const d = new Date(f)
  const conHora = d.getHours() || d.getMinutes() || d.getSeconds() || d.getMilliseconds()
  return d.toLocaleString('es-AR', { dateStyle: 'short', ...(conHora && { timeStyle: 'short' }) })
}
export const dia = (f) => (f ? new Date(f).toLocaleDateString('es-AR') : '—')
// El número 0 es la mesa propia de un pedido sin salón: se nombra por su canal.
const CANALES = { mostrador: 'Mostrador', para_llevar: 'Para llevar', delivery: 'Delivery', retiro: 'Retiro' }
export const nombreMesa = (numero, canal) => (String(numero) === '0' ? (CANALES[canal] ?? 'Sin mesa') : `Mesa ${numero}`)
export const numeroComprobante = (pv, n) => (n ? `${String(pv).padStart(4, '0')}-${String(n).padStart(8, '0')}` : '—')
