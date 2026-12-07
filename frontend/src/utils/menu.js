// Artículos que se venden por peso o por porción (el ítem lleva cuánto se vendió, con decimales) y en qué unidad.
export const sePesa = (p) => p?.tipo === 'pesable' || p?.tipo === 'fraccionable'
export const unidadDeVenta = (p) => (p?.tipo === 'fraccionable' ? 'porciones' : p?.unidad_medida ?? 'kg')
export const sufijoPrecio = (p) => (p?.tipo === 'pesable' ? `/${unidadDeVenta(p)}` : p?.tipo === 'fraccionable' ? '/porción' : '')

// Orden del menú: una variante va justo debajo de su artículo base (agrupada), y el resto alfabético.
export const ordenMenu = (lista) => {
  const nombre = new Map(lista.map(p => [p.id, p.nombre]))
  const grupo = (p) => (p.tipo === 'variante' && nombre.get(p.producto_base_id)) || p.nombre
  return [...lista].sort((a, b) => grupo(a).localeCompare(grupo(b), 'es') || (a.tipo === 'variante') - (b.tipo === 'variante') || a.nombre.localeCompare(b.nombre, 'es'))
}
