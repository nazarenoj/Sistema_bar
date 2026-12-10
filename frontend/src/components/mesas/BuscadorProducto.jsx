import { useState, useRef, useEffect, useLayoutEffect } from 'react'
import { createPortal } from 'react-dom'
import * as api from '../../api'
import { sePesa, unidadDeVenta, sufijoPrecio, ordenMenu } from '../../utils/menu'

// Buscador con sugerencias en vivo para agregar un producto a un pedido (reemplaza al <select>).
// La lista de sugerencias se renderiza en un portal a document.body y se posiciona por coordenadas
// reales del input, para no quedar recortada por los contenedores con overflow-hidden/auto del modal.
export default function BuscadorProducto({ productos, onAdd, disabled }) {
  const [query, setQuery] = useState('')
  const [seleccionado, setSeleccionado] = useState(null)
  const [cantidad, setCantidad] = useState(1)
  const [peso, setPeso] = useState('') // un pesable se vende por peso, en la unidad de medida del producto
  const [serie, setSerie] = useState('')
  const [lote, setLote] = useState('')
  const [lotes, setLotes] = useState([])
  const [categoria, setCategoria] = useState(null) // menú por categorías
  const [categorias, setCategorias] = useState([])
  const [fueraDeHora, setFueraDeHora] = useState(null) // ids que hoy se ofrecen; null = sin franjas (VEN-FRANJA apagada)
  useEffect(() => {
    api.llamar('/categorias').then(c => setCategorias(c.filter(x => x.activa !== 0))).catch(() => {}) // las desactivadas no se ofrecen
    api.llamar('/franjas/menu').then(m => setFueraDeHora(new Set(m.map(p => p.id)))).catch(() => {})
  }, [])
  const seOfrece = (p) => !fueraDeHora || fueraDeHora.has(p.id)
  const codigo = (p, t) => [p.codigo_barras, p.sku].some(c => c && String(c).toLowerCase() === t)
  const serializado = seleccionado?.tipo === 'serializado'
  const pesable = sePesa(seleccionado) // por peso (pesable) o por porciones (fraccionable)
  const unidad = unidadDeVenta(seleccionado)
  const [grupos, setGrupos] = useState([])
  const [opciones, setOpciones] = useState([])
  const incompleto = grupos.some(g => g.opciones.filter(o => opciones.includes(o.id)).length < (g.minimo ?? 0))

  // Con VEN-MODIF activa el producto elegido trae sus grupos de opciones; apagada (o sin permiso) la consulta falla y no se ofrecen.
  useEffect(() => {
    setGrupos([])
    setOpciones([])
    if (!seleccionado) return
    let vigente = true
    api.llamar(`/modificadores/producto/${seleccionado.id}`).then(g => vigente && setGrupos(g)).catch(() => {})
    return () => { vigente = false }
  }, [seleccionado])

  useEffect(() => {
    setLotes([])
    setLote('')
    if (!seleccionado?.controla_lote) return
    let vigente = true
    api.llamar(`/pedidos/lotes/${seleccionado.id}`).then(l => vigente && setLotes(l)).catch(() => {})
    return () => { vigente = false }
  }, [seleccionado])

  // Un grupo de máximo 1 se comporta como "elegí una": marcar otra reemplaza la anterior.
  const marcar = (grupo, id) => setOpciones(actual => {
    if (actual.includes(id)) return actual.filter(x => x !== id)
    const delGrupo = grupo.opciones.map(o => o.id)
    if (grupo.maximo === 1) return [...actual.filter(x => !delGrupo.includes(x)), id]
    if (grupo.maximo && actual.filter(x => delGrupo.includes(x)).length >= grupo.maximo) return actual
    return [...actual, id]
  })
  const [open, setOpen] = useState(false)
  const [rect, setRect] = useState(null)
  const containerRef = useRef(null)
  const inputWrapRef = useRef(null)
  const dropdownRef = useRef(null)

  // Alérgenos en el menú y filtro «sin…» (Ventas RF31, RN42). Con VEN-ALERGENOS apagada la consulta falla y no se muestran.
  const [alergenos, setAlergenos] = useState(null) // { lista, porProducto }
  const [excluir, setExcluir] = useState([])
  const pedidos = useRef(false)
  useEffect(() => {
    if (!open || pedidos.current) return
    pedidos.current = true
    Promise.all([api.llamar('/venta-alergenos'), api.llamar('/venta-alergenos/menu')])
      .then(([lista, menu]) => setAlergenos({ lista: lista.filter(a => a.activo !== 0 && a.activo !== false), porProducto: new Map(menu.map(p => [p.id, p])) }))
      .catch(() => {})
  }, [open])
  const deProducto = (id) => alergenos?.porProducto.get(id)
  // Al filtrar, un producto sin datos de alérgenos no se ofrece: no se puede asegurar que no los tenga.
  const apto = (p) => !excluir.length || (deProducto(p.id) && !deProducto(p.id).pendientes && !deProducto(p.id).alergenos.some(a => excluir.includes(a.codigo)))

  const texto = query.trim().toLowerCase()
  const coincidencias = texto === '' && !excluir.length && !categoria
    ? []
    : ordenMenu(productos.filter(p => (p.nombre.toLowerCase().includes(texto) || codigo(p, texto)) && apto(p) && seOfrece(p) && (!categoria || p.categoria_id === categoria))).slice(0, texto ? 8 : 100)

  useEffect(() => {
    const handleClickOutside = (e) => {
      const dentroInput = containerRef.current && containerRef.current.contains(e.target)
      const dentroDropdown = dropdownRef.current && dropdownRef.current.contains(e.target)
      if (!dentroInput && !dentroDropdown) setOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useLayoutEffect(() => {
    if (!open) return
    const updateRect = () => {
      if (inputWrapRef.current) setRect(inputWrapRef.current.getBoundingClientRect())
    }
    updateRect()
    window.addEventListener('scroll', updateRect, true)
    window.addEventListener('resize', updateRect)
    return () => {
      window.removeEventListener('scroll', updateRect, true)
      window.removeEventListener('resize', updateRect)
    }
  }, [open, texto])

  const handleSelect = (producto) => {
    setSeleccionado(producto)
    setQuery(producto.nombre)
    setOpen(false)
  }

  const handleQueryChange = (e) => {
    setQuery(e.target.value)
    setSeleccionado(null)
    setOpen(true)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    // Un lector de códigos escribe el código y manda Enter: si es de un artículo, queda elegido.
    if (!seleccionado) { const p = productos.find(x => codigo(x, texto) && seOfrece(x)); if (p) handleSelect(p); return }
    // Un artículo con número de serie se agrega de a una unidad, con su serie.
    onAdd(seleccionado.id, serializado || pesable ? 1 : parseInt(cantidad, 10), serializado ? serie.trim() : undefined, opciones, seleccionado.controla_lote ? lote.trim() || undefined : undefined, pesable ? parseFloat(peso) : undefined)
    setQuery('')
    setSeleccionado(null)
    setCantidad(1)
    setPeso('')
    setSerie('')
    setLote('')
  }

  const dropdownStyle = rect
    ? { position: 'fixed', top: rect.bottom + 4, left: rect.left, width: rect.width }
    : null

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap gap-2" ref={containerRef}>
      <div className="relative flex-1" ref={inputWrapRef}>
        <input
          type="text"
          value={query}
          disabled={disabled}
          placeholder="Buscar producto…"
          onChange={handleQueryChange}
          onFocus={() => setOpen(true)}
          className="w-full border rounded-lg px-3 py-2 text-sm bg-white
            focus:outline-none focus:ring-2 focus:ring-marca-500"
        />
      </div>

      {open && dropdownStyle && coincidencias.length > 0 && createPortal(
        <ul ref={dropdownRef} style={dropdownStyle}
          className="z-[100] bg-white border rounded-lg shadow-lg max-h-52 overflow-y-auto">
          {coincidencias.map(p => (
            <li key={p.id}>
              <button type="button" onClick={() => handleSelect(p)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-marca-50 flex justify-between gap-2">
                <span className={`font-medium text-stone-800 ${p.tipo === 'variante' ? 'pl-4' : ''}`}>{p.tipo === 'variante' && <span className="text-stone-400">↳ </span>}{p.nombre}
                  {deProducto(p.id)?.alergenos.length > 0 && <span className="block text-xs font-normal text-amber-700">Contiene: {deProducto(p.id).alergenos.map(a => a.nombre).join(', ')}</span>}
                </span>
                <span className="text-stone-500 shrink-0">${Number(p.precio).toFixed(2)}{sufijoPrecio(p)}</span>
              </button>
            </li>
          ))}
        </ul>,
        document.body
      )}
      {open && dropdownStyle && (texto !== '' || excluir.length > 0 || categoria) && coincidencias.length === 0 && createPortal(
        <div ref={dropdownRef} style={dropdownStyle}
          className="z-[100] bg-white border rounded-lg shadow-lg px-3 py-2 text-sm text-stone-400">
          Sin coincidencias
        </div>,
        document.body
      )}

      {pesable ? (
        <label className="flex items-center gap-1 text-sm text-stone-600">
          <input type="number" min="0.001" step="0.001" required value={peso} placeholder={seleccionado.tipo === 'fraccionable' ? 'Porciones' : 'Peso'} aria-label={`Cantidad vendida en ${unidad}`}
            disabled={disabled}
            onChange={e => setPeso(e.target.value)}
            className="w-24 border rounded-lg px-2 py-2 text-sm text-center focus:outline-none focus:ring-2 focus:ring-marca-500" />
          {unidad}{Number(peso) > 0 && <span className="text-stone-400">= ${(Number(peso) * Number(seleccionado.precio)).toFixed(2)}</span>}
        </label>
      ) : serializado ? (
        <input type="text" required maxLength={80} value={serie} placeholder="N.º de serie"
          disabled={disabled}
          onChange={e => setSerie(e.target.value)}
          className="w-36 border rounded-lg px-2 py-2 text-sm font-mono
            focus:outline-none focus:ring-2 focus:ring-marca-500" />
      ) : (
        <input type="number" min="1" required value={cantidad}
          disabled={disabled}
          onChange={e => setCantidad(e.target.value)}
          className="w-16 border rounded-lg px-2 py-2 text-sm text-center
            focus:outline-none focus:ring-2 focus:ring-marca-500" />
      )}
      {!!seleccionado?.controla_lote && (
        <select value={lote} aria-label="Lote" disabled={disabled} onChange={e => setLote(e.target.value)}
          className="order-last basis-full border rounded-lg px-2 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-marca-500">
          <option value="">Lote: el que vence antes (automático)</option>
          {lotes.map(l => (
            <option key={l.codigo} value={l.codigo}>
              Lote {l.codigo} · quedan {l.disponible}{l.fecha_vencimiento ? ` · ${l.vencido ? 'venció' : 'vence'} el ${l.fecha_vencimiento.split('-').reverse().join('/')}` : ''}
            </option>
          ))}
        </select>
      )}
      <button type="submit" disabled={disabled || (!seleccionado && !texto) || incompleto}
        className="bg-cafe-800 text-white px-4 py-2 rounded-lg text-sm font-semibold
          hover:bg-cafe-700 transition disabled:opacity-50">
        Añadir
      </button>
      {categorias.length > 0 && (
        <div className="order-first basis-full flex flex-wrap gap-1">
          {categorias.map(c => <button type="button" key={c.id} aria-pressed={categoria === c.id} onClick={() => { setCategoria(categoria === c.id ? null : c.id); setSeleccionado(null); setQuery(''); setOpen(true) }}
            className={`px-3 py-1 text-xs rounded-full border ${categoria === c.id ? 'bg-cafe-800 text-white border-cafe-800' : 'border-stone-300 text-stone-600 hover:bg-stone-50'}`}>{c.nombre}</button>)}
        </div>
      )}
      {alergenos?.lista.length > 0 && (
        <details className="order-first basis-full text-xs text-stone-600">
          <summary className="cursor-pointer underline text-cafe-800">Filtrar por alérgeno{excluir.length ? ` (${excluir.length})` : ''}</summary>
          <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1">
            {alergenos.lista.map(a => (
              <label key={a.codigo} className="flex items-center gap-1.5">
                <input type="checkbox" checked={excluir.includes(a.codigo)} onChange={() => setExcluir(x => x.includes(a.codigo) ? x.filter(c => c !== a.codigo) : [...x, a.codigo])} />Sin {a.nombre}
              </label>
            ))}
          </div>
        </details>
      )}
      {grupos.map(g => (
        <fieldset key={g.id} className="basis-full text-sm">
          <legend className="text-xs font-bold text-stone-500">{g.nombre}{g.minimo > 0 ? ` (elegí al menos ${g.minimo})` : ''}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {g.opciones.map(o => (
              <label key={o.id} className="flex items-center gap-1.5">
                <input type="checkbox" checked={opciones.includes(o.id)} onChange={() => marcar(g, o.id)} />
                {o.nombre}{o.ajuste_precio ? ` (${o.ajuste_precio > 0 ? '+' : '−'}$${Math.abs(o.ajuste_precio).toFixed(2)})` : ''}
              </label>
            ))}
          </div>
        </fieldset>
      ))}
    </form>
  )
}
