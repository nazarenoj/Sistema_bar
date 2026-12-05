export const dinero = (v) => `$${Number(v ?? 0).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const clave = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`

// API de una tienda: el carrito y la sesión del cliente se guardan por código, aparte de la sesión del personal.
export const crearApi = (codigo) => {
  const k = (n) => `tienda_${codigo}_${n}`
  const guardado = (n) => localStorage.getItem(k(n))
  const guardar = (n, v) => (v ? localStorage.setItem(k(n), v) : localStorage.removeItem(k(n)))
  const api = async (ruta, { method = 'GET', body, solicitud } = {}) => {
    const token = guardado('cuenta')
    const sucursal = ruta && guardado('sucursal') // la portada se pide sin sucursal: es la que dice cuáles hay
    const r = await fetch(`/tienda/${codigo}${ruta}`, {
      method,
      headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }), ...(solicitud && { 'X-ID-Solicitud': solicitud }), ...(sucursal && { 'X-Sucursal': sucursal }) },
      ...(body && { body: JSON.stringify(body) }),
    })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) {
      if (d.codigo === 'SIN_SESION') guardar('cuenta', null)
      throw Object.assign(new Error(d.error ?? 'No se pudo completar la operación. Probá de nuevo.'), d, { status: r.status })
    }
    return d
  }
  return Object.assign(api, { guardado, guardar })
}

export function Aviso({ error, ok, children }) {
  if (error) return <p role="alert" className="text-sm text-rose-600">{error}</p>
  if (ok) return <p role="status" className="text-sm text-marca-700">{ok}</p>
  return children ? <p className="text-sm text-stone-500">{children}</p> : null
}

export function Texto({ etiqueta, valor, onChange, ...resto }) {
  return <label className="block text-sm">{etiqueta}<input value={valor ?? ''} onChange={e => onChange(e.target.value)} className="campo block w-full mt-1" {...resto} /></label>
}
