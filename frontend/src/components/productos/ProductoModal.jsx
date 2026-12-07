import { useState, useEffect, useCallback } from 'react'
import useEscape from '../../hooks/useEscape'
import * as api from '../../api'
import Spinner from '../Spinner'
import BuscadorInsumo from './BuscadorInsumo'

const EMPTY = { nombre: '', precio: '', descripcion: '', stock: '', tipo: 'estandar', alicuota_iva: '21' }
const TIPOS = [['estandar', 'Estándar (se vende tal cual, con su propio stock)'], ['serializado', 'Con número de serie (cada unidad lleva su serie)'],['elaborado', 'Elaborado (descuenta los insumos de su receta)'], ['servicio', 'Servicio (sin stock)'], ['variante', 'Variante de otro artículo'], ['pesable', 'Pesable (se vende por peso)'], ['fraccionable', 'Fraccionable'], ['combo', 'Combo o kit'], ['gift_card', 'Gift card (al venderla emite un código)']]
const IVA = ['0', '2.5', '5', '10.5', '21', '27']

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

  const validate = () => {
    if (!form.nombre.trim())                                       return 'El nombre es obligatorio.'
    if (form.precio === '' || isNaN(Number(form.precio)) || Number(form.precio) < 0)
                                                                   return 'El precio debe ser un número ≥ 0.'
    if (conSucursales && precioSucursal !== '' && (isNaN(Number(precioSucursal)) || Number(precioSucursal) < 0))
                                                                   return 'El precio de esta sucursal debe ser un número ≥ 0.'
    if (!editing && form.stock !== '' && (!Number.isInteger(Number(form.stock)) || Number(form.stock) < 0))
                                                                   return 'El stock debe ser un entero ≥ 0.'
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const err = validate()
    if (err) return setError(err)
    setError('')
    setSubmitting(true)
    const payload = {
      nombre:      form.nombre.trim(),
      precio:      parseFloat(form.precio),
      descripcion: form.descripcion.trim() || null,
      tipo:        serie && (serieDisponible || yaSerializado || form.tipo === 'serializado') ? 'serializado' : form.tipo,
      alicuota_iva: Number(form.alicuota_iva),
      ...Object.fromEntries(['sku', 'codigo_barras'].map(k => [k, String(form[k] ?? '').trim() || null])),
      ...Object.fromEntries(['categoria_id', 'sector_id', 'producto_base_id'].map(k => [k, form[k] ? Number(form[k]) : null])),
      ...(form.tipo === 'pesable' && Object.fromEntries(['tara', 'peso_minimo', 'peso_maximo'].filter(k => form[k] !== '' && form[k] !== undefined).map(k => [k, Number(form[k])]))),
      // El stock solo se define al crear el producto; luego solo se descuenta
      // automáticamente al cerrar cuentas, no se edita a mano.
      ...(!editing && { stock: form.stock !== '' ? parseInt(form.stock) : 0 }),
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
              <label className="block text-sm font-medium text-stone-700 mb-1">Precio *</label>
              <input type="number" step="0.01" min="0" value={form.precio} onChange={set('precio')} required
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">Stock</label>
              <input type="number" min="0" step="1" value={form.stock} onChange={set('stock')}
                disabled={editing}
                title={editing ? 'El stock se descuenta automáticamente al cerrar cuentas.' : undefined}
                className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500
                  disabled:bg-stone-100 disabled:text-stone-400 disabled:cursor-not-allowed" />
              {editing && (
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
                {[...TIPOS, ...(TIPOS.some(([v]) => v === form.tipo) ? [] : [[form.tipo, form.tipo]])].map(([v, t]) => <option key={v} value={v}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">IVA (%)</label>
              <select value={form.alicuota_iva} onChange={set('alicuota_iva')} className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500">
                {IVA.map(v => <option key={v} value={v}>{v}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[['codigo_barras', 'Código de barras'], ['sku', 'Código interno']].map(([k, t]) => (
              <label key={k} className="text-sm text-stone-700">{t}<input value={form[k] ?? ''} onChange={set(k)} className="campo w-full mt-1" /></label>
            ))}
            {[['categoria_id', 'Categoría', cat.categorias], ['sector_id', 'Sector de comanda', cat.sectores], ...(form.tipo === 'variante' ? [['producto_base_id', 'Es variante de', cat.productos.filter(p => p.id !== producto?.id)]] : [])].map(([k, t, lista]) => (
              <label key={k} className="text-sm text-stone-700">{t}<select value={form[k] ?? ''} onChange={set(k)} className="campo w-full mt-1"><option value="">—</option>{lista.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}</select></label>
            ))}
            {form.tipo === 'pesable' && [['tara', 'Tara'], ['peso_minimo', 'Peso mínimo'], ['peso_maximo', 'Peso máximo']].map(([k, t]) => (
              <label key={k} className="text-sm text-stone-700">{t}<input type="number" step="any" min="0" value={form[k] ?? ''} onChange={set(k)} className="campo w-full mt-1" /></label>
            ))}
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-700 mb-1">Descripción</label>
            <textarea value={form.descripcion} onChange={set('descripcion')} rows={2}
              className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500 resize-none" />
          </div>

          {(serieDisponible || yaSerializado) && (
            <div>
              <label className="flex items-center gap-2 text-sm font-medium text-stone-700">
                <input type="checkbox" checked={serie} disabled={yaSerializado}
                  onChange={(e) => setSerie(e.target.checked)} />
                Controla número de serie
              </label>
              <p className="text-xs text-stone-400 mt-1">
                {yaSerializado
                  ? 'Ya está serializado. Para volver a manejarlo por cantidad, convertilo desde Stock → Series.'
                  : 'Cada unidad tiene su número de serie; se cargan en Stock → Series. Solo si el producto no tiene existencias por cantidad.'}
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
