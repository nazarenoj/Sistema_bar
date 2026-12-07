import { useState, useEffect, useCallback } from 'react'
import useEscape from '../../hooks/useEscape'
import * as api from '../../api'
import Spinner from '../Spinner'
import BuscadorInsumo from './BuscadorInsumo'

const EMPTY = { nombre: '', precio: '', descripcion: '', stock: '', tipo: 'estandar', alicuota_iva: '21', unidad_medida: 'kg', porciones_por_unidad: '' }
const UNIDADES = [['kg', 'kilos (kg)'], ['l', 'litros (l)']]
const TIPOS = [['estandar', 'Estándar (se vende tal cual, con su propio stock)'], ['serializado', 'Con número de serie (cada unidad lleva su serie)'],['elaborado', 'Elaborado (descuenta los insumos de su receta)'], ['servicio', 'Servicio (sin stock)'], ['variante', 'Variante de otro artículo'], ['pesable', 'Pesable (se vende por peso)'], ['fraccionable', 'Fraccionable (se vende por porciones de una unidad)'], ['combo', 'Combo o kit (sin stock propio: usa el de sus productos)'], ['gift_card', 'Gift card (al venderla emite un código)']]
const IVA = ['0', '2.5', '5', '10.5', '21', '27']

const AVISO_SERIE = 'Un artículo con número de serie no puede tener stock por cantidad. Cada unidad se carga con su número desde Calidad y trazabilidad › Series (Ingresar series).'

export default function ProductoModal({ producto, insumos, onClose, onSaved, addToast, confirm }) {
  useEscape(onClose)
  const editing = !!producto
  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  // Con más de una sucursal, cada una puede tener su precio; vacío = vale el de la ficha.
  const usuario = api.getUsuario()
  const conSucursales = editing && usuario?.sucursales?.length > 1
  const [precioSucursal, setPrecioSucursal] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [recetaInsumos, setRecetaInsumos] = useState([])
  const [cat, setCat] = useState({ categorias: [], sectores: [], productos: [] })
  // Combo: los productos que lo forman. Un combo no se crea sin al menos uno.
  const [componentes, setComponentes] = useState([{ componente_id: '', cantidad: 1 }])
  // Variante: por omisión hereda del artículo base su categoría, sector, IVA y descripción.
  const [heredar, setHeredar] = useState(true)
  // Una gift card necesita la función CLI-FIDEL: si se sabe que está apagada, el tipo no se ofrece.
  const [fidelApagada, setFidelApagada] = useState(false)
  useEffect(() => { api.getFunciones().then(r => setFidelApagada(!r.funciones.some(f => f.id === 'CLI-FIDEL' && f.activa))).catch(() => {}) }, [])
  useEffect(() => {
    if (!producto || producto.tipo !== 'combo') return
    api.llamar(`/productos/${producto.id}/componentes`).then(c => c.length && setComponentes(c.map(x => ({ componente_id: x.componente_id, cantidad: Number(x.cantidad) })))).catch(() => {})
  }, [producto])
  useEffect(() => {
    const o = (p) => p.catch(() => [])
    Promise.all([o(api.llamar('/categorias')), o(api.llamar('/sectores')), o(api.getProductos())]).then(([categorias, sectores, productos]) => setCat({ categorias, sectores, productos }))
  }, [])
  // Control de número de serie: solo si la función está activa y el usuario puede gestionarlo.
  const [serieDisponible, setSerieDisponible] = useState(false)
  // Ventas pide la serie según el tipo "serializado" y Stock controla las series según controla_serie: el interruptor mantiene las dos cosas juntas.
  const [serie, setSerie] = useState(!!producto?.controla_serie || producto?.tipo === 'serializado')
  const yaSerializado = !!producto?.controla_serie && producto?.tipo === 'serializado'

  useEffect(() => {
    if (!api.can(api.getUsuario(), 'stock.series.gestionar')) return
    api.getFunciones()
      .then(r => setSerieDisponible(r.funciones.some(f => f.id === 'STK-SERIE' && f.activa)))
      .catch(() => {})
  }, [])

  useEffect(() => {
    if (producto) {
      setForm({
        nombre:      producto.nombre      ?? '',
        precio:      producto.precio_base ?? producto.precio ?? '', // se edita la ficha, no el precio propio de la sucursal
        descripcion: producto.descripcion ?? '',
        stock:       producto.stock       ?? '',
        tipo:        producto.tipo        ?? 'estandar',
        alicuota_iva: String(Number(producto.alicuota_iva ?? 21)),
        unidad_medida: producto.unidad_medida ?? 'kg',
        porciones_por_unidad: producto.porciones_por_unidad ?? '',
        ...Object.fromEntries(['sku', 'codigo_barras', 'categoria_id', 'sector_id', 'producto_base_id', 'tara', 'peso_minimo', 'peso_maximo'].map(k => [k, producto[k] ?? ''])),
        ...('sector_base' in producto && { sector_id: producto.sector_base ?? '' }),
      })
    }
    setPrecioSucursal(producto?.precio_base !== undefined ? String(producto.precio) : '')
  }, [producto])

  const fetchReceta = useCallback(async () => {
    if (!producto) return
    try {
      setRecetaInsumos(await api.getInsumosDeProducto(producto.id))
    } catch (err) {
      addToast(err.message, 'error')
    }
  }, [producto, addToast])

  useEffect(() => { fetchReceta() }, [fetchReceta])

  // Si el producto ya existe (editando), cada alta/baja de insumo pega directo contra la API.
  // Si todavía no existe (creando), se junta localmente y recién se manda al servidor cuando
  // el producto se crea y tiene id (ver handleSubmit).
  const handleAddInsumo = async (insumo_id, cantidad_consumida) => {
    if (editing) {
      try {
        await api.addInsumoAProducto(producto.id, insumo_id, cantidad_consumida)
        fetchReceta()
      } catch (err) {
        addToast(err.message, 'error')
      }
      return
    }
    if (recetaInsumos.some(r => r.insumo_id === insumo_id)) {
      addToast('Ese insumo ya está en la receta.', 'error')
      return
    }
    const info = insumos.find(i => i.id === insumo_id)
    setRecetaInsumos(r => [...r, { id: insumo_id, insumo_id, cantidad_consumida, nombre: info?.nombre, unidad: info?.unidad }])
  }

  const handleRemoveInsumo = async (linea) => {
    if (editing) {
      if (!(await confirm(`¿Quitar "${linea.nombre}" de la receta?`, { title: 'Quitar insumo' }))) return
      try {
        await api.eliminarInsumoDeProducto(producto.id, linea.id)
        fetchReceta()
      } catch (err) {
        addToast(err.message, 'error')
      }
      return
    }
    setRecetaInsumos(r => r.filter(x => x.insumo_id !== linea.insumo_id))
  }

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }))
  // Un servicio y un elaborado que se produce al vender no tienen stock propio (del elaborado la lista muestra un estimado según sus insumos).
  // Un pesable se vende por peso: su precio y su stock son por unidad de medida (kg o l).
  const pesable = form.tipo === 'pesable'
  // Un fraccionable se vende por porciones (con decimales): el precio es por porción y el stock, en unidades enteras de la pieza o con decimales.
  const fraccionable = form.tipo === 'fraccionable'
  const porMedida = pesable || fraccionable
  const unidad = pesable ? (form.unidad_medida || 'kg') : 'unidades'
  const sinStock = form.tipo === 'servicio' || form.tipo === 'combo' || (form.tipo === 'elaborado' && producto?.modo_produccion !== 'previa')
  const base = form.tipo === 'variante' ? cat.productos.find(p => p.id === Number(form.producto_base_id)) : null
  const hereda = form.tipo === 'variante' && !editing && heredar && !!base
  // Con la herencia activa los datos del artículo base se muestran y no se editan.
  useEffect(() => {
    if (!hereda) return
    setForm(f => ({ ...f, categoria_id: base.categoria_id ?? '', sector_id: base.sector_id ?? '', alicuota_iva: String(Number(base.alicuota_iva ?? 21)), descripcion: base.descripcion ?? '' }))
  }, [hereda, base])
  const setComp = (i, k, v) => setComponentes(l => l.map((c, j) => (j === i ? { ...c, [k]: v } : c)))
  const compsValidos = componentes.filter(c => c.componente_id && Number(c.cantidad) > 0)

  const validate = () => {
    if (!form.nombre.trim())                                       return 'El nombre es obligatorio.'
    if (form.precio === '' || isNaN(Number(form.precio)) || Number(form.precio) < 0)
                                                                   return 'El precio debe ser un número ≥ 0.'
    if (conSucursales && precioSucursal !== '' && (isNaN(Number(precioSucursal)) || Number(precioSucursal) < 0))
                                                                   return 'El precio de esta sucursal debe ser un número ≥ 0.'
    if (fraccionable && !(Number(form.porciones_por_unidad) > 0))
                                                                   return 'Indicá cuántas porciones tiene cada unidad (un número mayor a cero).'
    if (form.tipo === 'variante' && !form.producto_base_id)        return 'Elegí el artículo del que deriva la variante.'
    if (form.tipo === 'combo' && !compsValidos.length)             return 'Un combo necesita al menos un producto: agregá uno con su cantidad.'
    if (!editing && porMedida && (form.stock === '' || isNaN(Number(form.stock)) || Number(form.stock) < 0 || Math.abs(Number(form.stock) * 1000 - Math.round(Number(form.stock) * 1000)) > 1e-6))
                                                                   return `Indicá el stock inicial en ${unidad}: un número ≥ 0 con hasta 3 decimales.`
    if (!editing && !sinStock && !porMedida && form.stock !== '' && (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0))
                                                                   return 'El stock debe ser un entero ≥ 0.'
    if (!editing && serie && serieDisponible && Number(form.stock) > 0)
                                                                   return 'Un artículo con número de serie no puede tener stock: dejalo en 0 y cargá cada unidad desde Calidad y trazabilidad › Series.'
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const err = validate()
    if (err) return setError(err)
    setError('')
    if (serieDisponible && serie && !producto?.controla_serie && !(await confirm(AVISO_SERIE, { title: 'Artículo con número de serie', confirmLabel: 'Entendido, guardar' }))) return
    setSubmitting(true)
    const payload = {
      nombre:      form.nombre.trim(),
      precio:      parseFloat(form.precio),
      descripcion: form.descripcion.trim() || null,
      tipo:        serie && (serieDisponible || yaSerializado || form.tipo === 'serializado') ? 'serializado' : form.tipo,
      alicuota_iva: Number(form.alicuota_iva),
      ...Object.fromEntries(['sku', 'codigo_barras'].map(k => [k, String(form[k] ?? '').trim() || null])),
      ...Object.fromEntries(['categoria_id', 'sector_id', 'producto_base_id'].map(k => [k, form[k] ? Number(form[k]) : null])),
      ...(pesable && { unidad_medida: unidad }),
      ...(fraccionable && { porciones_por_unidad: Number(form.porciones_por_unidad) }),
      ...(form.tipo === 'combo' && { componentes: compsValidos.map(c => ({ componente_id: Number(c.componente_id), cantidad: Number(c.cantidad) })) }),
      ...(form.tipo === 'pesable' && Object.fromEntries(['tara', 'peso_minimo', 'peso_maximo'].filter(k => form[k] !== '' && form[k] !== undefined).map(k => [k, Number(form[k])]))),
      // El stock solo se define al crear el producto; luego solo se descuenta
      // automáticamente al cerrar cuentas, no se edita a mano.
      ...(!editing && { stock: form.stock !== '' && !sinStock ? (porMedida ? parseFloat(form.stock) : parseInt(form.stock)) : 0 }),
    }
    const serializar = serieDisponible && serie && !producto?.controla_serie
    try {
      if (editing) {
        if (serializar) await api.activarSerie(producto.id) // primero: si el servidor lo rechaza (hay existencias), no se guarda nada
        await api.updateProducto(producto.id, payload)
        if (conSucursales) await api.llamar(`/productos/${producto.id}/sucursal`, { method: 'PUT', body: { precio: precioSucursal === '' ? null : Number(precioSucursal) } })
        addToast('Producto actualizado.')
      } else {
        const nuevo = await api.createProducto(payload)
        if (serializar) {
          try { await api.activarSerie(nuevo.id) } catch (err) { addToast(`Producto creado, pero no se pudo activar el número de serie: ${err.message}`, 'error') }
        }
        for (const linea of recetaInsumos) {
          try {
            await api.addInsumoAProducto(nuevo.id, linea.insumo_id, linea.cantidad_consumida)
          } catch (err) {
            addToast(`No se pudo agregar "${linea.nombre}" a la receta: ${err.message}`, 'error')
          }
        }
        addToast('Producto creado.')
      }
      onSaved()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="animate-fade-in bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="bg-cafe-800 px-6 py-5 text-white flex justify-between items-center">
          <h2 className="font-bold text-lg">{editing ? 'Editar Producto' : 'Nuevo Producto'}</h2>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-white/20 transition text-xl leading-none">✕</button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 text-sm px-4 py-2.5 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Nombre *</label>
            <input value={form.nombre} onChange={set('nombre')} required
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">{pesable ? `Precio por ${unidad} *` : fraccionable ? 'Precio por porción *' : 'Precio *'}</label>
              <input type="number" step="0.01" min="0" value={form.precio} onChange={set('precio')} required
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">{porMedida ? `Stock inicial (en ${unidad})${editing ? '' : ' *'}` : 'Stock'}</label>
              <input type="number" min="0" step={porMedida ? '0.001' : '1'} value={sinStock ? '' : form.stock} onChange={set('stock')}
                disabled={editing || sinStock} required={porMedida && !editing} placeholder={sinStock ? 'Sin stock propio' : undefined}
                title={editing ? 'El stock se descuenta automáticamente al cerrar cuentas.' : undefined}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500
                  disabled:bg-stone-100 disabled:text-stone-400 disabled:cursor-not-allowed" />
              {sinStock ? (
                <p className="text-xs text-stone-400 mt-1">{form.tipo === 'servicio' ? 'Un servicio no tiene stock.' : form.tipo === 'combo' ? 'Un combo no tiene stock propio: la lista de productos muestra un estimado según el stock de sus productos.' : 'Un elaborado no tiene stock propio: la lista de productos muestra un estimado según los insumos de su receta.'}</p>
              ) : editing && (
                <p className="text-xs text-stone-400 mt-1">Se actualiza solo al cerrar cuentas.</p>
              )}
            </div>
          </div>

          {conSucursales && (
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Precio en {usuario.sucursal?.nombre ?? 'esta sucursal'}</label>
              <input type="number" step="0.01" min="0" value={precioSucursal} onChange={e => setPrecioSucursal(e.target.value)} placeholder="Vacío: el precio de la ficha"
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500" />
              <p className="text-xs text-stone-400 mt-1">Solo vale en esta sucursal. Las otras siguen con el precio de la ficha.</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Tipo</label>
              <select value={serie && serieDisponible ? 'serializado' : form.tipo} onChange={set('tipo')} disabled={serie && serieDisponible} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500">
                {[...TIPOS.filter(([v]) => v !== 'gift_card' || !fidelApagada || form.tipo === 'gift_card'), ...(TIPOS.some(([v]) => v === form.tipo) ? [] : [[form.tipo, form.tipo]])].map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">IVA (%)</label>
              <select value={form.alicuota_iva} onChange={set('alicuota_iva')} disabled={hereda} className="w-full disabled:bg-stone-100 disabled:text-stone-400 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500">
                {IVA.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[['codigo_barras', 'Código de barras'], ['sku', 'Código interno']].map(([k, t]) => (
              <label key={k} className="text-sm text-stone-700">{t}<input value={form[k] ?? ''} onChange={set(k)} className="campo w-full mt-1" /></label>
            ))}
            {[['categoria_id', 'Categoría', cat.categorias], ['sector_id', 'Sector de comanda', cat.sectores], ...(form.tipo === 'variante' ? [['producto_base_id', 'Es variante de', cat.productos.filter(p => p.id !== producto?.id && p.tipo !== 'variante')]] : [])].map(([k, t, lista]) => (
              <label key={k} className="text-sm text-stone-700">{t}<select value={form[k] ?? ''} onChange={set(k)} disabled={hereda && k !== 'producto_base_id'} required={k === 'producto_base_id'} className="campo w-full mt-1 disabled:bg-stone-100 disabled:text-stone-400"><option value="">—</option>{lista.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
            ))}
            {fraccionable && (
              <label className="text-sm text-stone-700">Porciones por unidad *<input type="number" step="0.001" min="0.001" required value={form.porciones_por_unidad ?? ''} onChange={set('porciones_por_unidad')} className="campo w-full mt-1" /></label>
            )}
            {pesable && (
              <label className="text-sm text-stone-700">Unidad de medida *<select value={unidad} onChange={set('unidad_medida')} className="campo w-full mt-1">{UNIDADES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
            )}
            {pesable && [['tara', `Tara (${unidad})`], ['peso_minimo', `Peso mínimo (${unidad})`], ['peso_maximo', `Peso máximo (${unidad})`]].map(([k, t]) => (
              <label key={k} className="text-sm text-stone-700">{t}<input type="number" step="any" min="0" value={form[k] ?? ''} onChange={set(k)} className="campo w-full mt-1" /></label>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Descripción</label>
            <textarea value={form.descripcion} onChange={set('descripcion')} rows={2} disabled={hereda}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500 resize-none" />
          </div>

          {form.tipo === 'variante' && !editing && (
            <label className="flex items-start gap-2 text-sm text-stone-700">
              <input type="checkbox" checked={heredar} onChange={(e) => setHeredar(e.target.checked)} className="mt-1" />
              <span>Heredar las características del artículo base (categoría, sector, IVA y descripción)
                <span className="block text-xs text-stone-400">Se completan solas; desmarcá para cargarlas a mano. En el menú la variante aparece agrupada bajo su artículo base.</span></span>
            </label>
          )}

          {form.tipo === 'combo' && (
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Productos que lo forman *</label>
              <div className="space-y-2">
                {componentes.map((c, i) => (
                  <div key={i} className="flex gap-2 items-center">
                    <select value={c.componente_id} onChange={e => setComp(i, 'componente_id', e.target.value)} className="campo flex-1">
                      <option value="">Elegí un producto…</option>
                      {cat.productos.filter(p => p.id !== producto?.id && !componentes.some((o, j) => j !== i && Number(o.componente_id) === p.id)).map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
                    </select>
                    <input type="number" min="0.001" step="any" value={c.cantidad} onChange={e => setComp(i, 'cantidad', e.target.value)} className="campo w-20" aria-label="Cantidad" />
                    <button type="button" onClick={() => setComponentes(l => (l.length > 1 ? l.filter((_, j) => j !== i) : l))} title="Quitar" className="text-stone-300 hover:text-rose-600 transition">✕</button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => setComponentes(l => [...l, { componente_id: '', cantidad: 1 }])} className="text-sm text-marca-700 mt-2">+ Agregar producto</button>
            </div>
          )}

          {(serieDisponible || yaSerializado) && (
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-stone-700">
                <input type="checkbox" checked={serie} disabled={yaSerializado}
                  onChange={(e) => setSerie(e.target.checked)} />
                Controla número de serie
              </label>
              <p className="text-xs text-stone-400 mt-1">
                {yaSerializado
                  ? 'Ya está serializado. Para volver a manejarlo por cantidad, convertilo desde Configuración de stock → Artículos (Quitar series).'
                  : 'Cada unidad tiene su número de serie; no puede tener stock por cantidad y se cargan en Calidad y trazabilidad → Series. Solo si el producto no tiene existencias por cantidad.'}
              </p>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="flex-1 border border-stone-300 text-stone-700 py-2 rounded-lg font-medium text-sm hover:bg-stone-50 transition">
              Cancelar
            </button>
            <button type="submit" disabled={submitting}
              className="flex-1 bg-cafe-800 text-white py-2 rounded-lg font-medium text-sm hover:bg-cafe-700 transition disabled:opacity-50 flex items-center justify-center gap-2">
              {submitting && <Spinner size="sm" />}
              {editing ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>

        <div className="px-6 pb-6 pt-2 border-t">
            <h3 className="text-sm font-semibold text-stone-700 mb-3">Insumos que consume</h3>

            {recetaInsumos.length === 0 ? (
              <p className="text-xs text-stone-400 mb-3">
                {editing ? 'Este producto todavía no tiene insumos asociados.' : 'Todavía no agregaste insumos a la receta.'}
              </p>
            ) : (
              <div className="mb-3 rounded-lg border overflow-hidden">
                <table className="w-full text-sm">
                  <tbody className="divide-y">
                    {recetaInsumos.map(linea => (
                      <tr key={linea.id} className="hover:bg-stone-50">
                        <td className="px-3 py-2 font-medium text-stone-800">{linea.nombre}</td>
                        <td className="px-3 py-2 text-right text-stone-500">
                          {Number(linea.cantidad_consumida)} {linea.unidad}
                        </td>
                        <td className="text-center pr-2 w-8">
                          <button
                            type="button"
                            onClick={() => handleRemoveInsumo(linea)}
                            title="Quitar insumo"
                            className="text-stone-300 hover:text-rose-600 transition">
                            ✕
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <BuscadorInsumo
              insumos={insumos.filter(i => !recetaInsumos.some(r => r.insumo_id === i.id))}
              onAdd={handleAddInsumo}
            />
        </div>
      </div>
    </div>
  )
}
