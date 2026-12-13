import { useState, useEffect } from 'react'
import * as api from '../../api'
import Modal, { Campo } from '../layout/Modal'
import { dinero } from '../../utils/formato'

const Botones = ({ onClose, texto = 'Guardar' }) => (
  <div className="flex justify-end gap-2">
    <button type="button" onClick={onClose} className="btn bg-stone-400 hover:bg-stone-500">Cancelar</button>
    <button className="btn btn-azul">{texto}</button>
  </div>
)

// La lista mayorista es la que toma por defecto un cliente mayorista (Clientes RF21).
const TIPOS_LISTA = [['otra', 'Otra'], ['mayorista', 'Mayorista'], ['minorista', 'Minorista'], ['personal', 'Personal'], ['online', 'Tienda online']]

export function Lista({ onClose, onGuardado, addToast }) {
  const [f, setF] = useState({ nombre: '', tipo: 'otra', vigente_desde: '', vigente_hasta: '' })
  const guardar = async (e) => {
    e.preventDefault()
    try {
      await api.llamar('/listas-precio', { method: 'POST', body: { nombre: f.nombre, tipo: f.tipo, ...(f.vigente_desde && { vigente_desde: f.vigente_desde }), ...(f.vigente_hasta && { vigente_hasta: f.vigente_hasta }) } })
      addToast('Lista creada.')
      onGuardado()
    } catch (err) { addToast(err.message, 'error') }
  }
  const campo = (k, t, tipo = 'text', requerido) => <Campo etiqueta={t}><input type={tipo} required={requerido} value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} className="campo w-full" /></Campo>
  return (
    <Modal titulo="Nueva lista de precios" onClose={onClose} ancho="max-w-md">
      <form onSubmit={guardar} className="space-y-3">
        {campo('nombre', 'Nombre', 'text', true)}
        <Campo etiqueta="Tipo"><select value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })} className="campo w-full">{TIPOS_LISTA.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Campo>
        <div className="grid grid-cols-2 gap-3">{campo('vigente_desde', 'Vigente desde', 'date')}{campo('vigente_hasta', 'Vigente hasta', 'date')}</div>
        <Botones onClose={onClose} />
      </form>
    </Modal>
  )
}

export function Precios({ lista, onClose, addToast }) {
  const [precios, setPrecios] = useState([])
  const [productos, setProductos] = useState([])
  const [f, setF] = useState({ producto_id: '', precio: '' })
  useEffect(() => {
    api.llamar(`/listas-precio/${lista.id}/precios`).then(setPrecios).catch(err => addToast(err.message, 'error'))
    api.getProductos().then(setProductos).catch(() => {})
  }, [lista.id, addToast])
  const fijar = async (producto_id, precio) => {
    try {
      setPrecios(await api.llamar(`/listas-precio/${lista.id}/precios`, { method: 'PUT', body: { precios: [{ producto_id, precio }] } }))
      addToast(precio === null ? 'Precio quitado.' : 'Precio guardado.')
      setF({ producto_id: '', precio: '' })
    } catch (err) { addToast(err.message, 'error') }
  }
  return (
    <Modal titulo={`Precios · ${lista.nombre}`} onClose={onClose}>
      <form onSubmit={e => { e.preventDefault(); fijar(Number(f.producto_id), Number(f.precio)) }} className="flex flex-wrap gap-2 mb-4">
        <select required value={f.producto_id} onChange={e => setF({ ...f, producto_id: e.target.value })} aria-label="Producto" className="campo flex-1">
          <option value="">Elegí un producto…</option>
          {productos.map(p => <option key={p.id} value={p.id}>{p.nombre} (base {dinero(p.precio)})</option>)}
        </select>
        <input required type="number" min="0" step="0.01" value={f.precio} onChange={e => setF({ ...f, precio: e.target.value })} placeholder="Precio" aria-label="Precio" className="campo w-28" />
        <button className="btn btn-azul">Fijar</button>
      </form>
      {precios.length === 0 ? <p className="text-sm text-stone-500">Sin precios propios: se usa el precio base.</p> : (
        <ul className="divide-y text-sm">
          {precios.map(p => (
            <li key={p.producto_id} className="flex justify-between gap-3 py-2">
              <span>{p.nombre} <span className="text-stone-400">base {dinero(p.precio_base)}</span></span>
              <span><b>{dinero(p.precio)}</b> <button type="button" onClick={() => fijar(p.producto_id, null)} className="ml-3 text-rose-500 underline">Quitar</button></span>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}

const DIAS = [['1', 'Lun'], ['2', 'Mar'], ['3', 'Mié'], ['4', 'Jue'], ['5', 'Vie'], ['6', 'Sáb'], ['0', 'Dom']] // el número es el día de la semana del servidor (0 = domingo)
const TIPOS = [['2x1', '2x1'], ['combo_precio', 'Combo a precio cerrado'], ['cantidad', 'Descuento por cantidad'], ['forma_pago', 'Descuento por forma de pago'], ['horario', 'Descuento por día u horario'], ['categoria', 'Descuento por categoría']]

// Con `promo` edita esa promoción (el tipo no se cambia); sin ella crea una nueva.
const desdePromo = (p) => ({ nombre: p.nombre, tipo: p.tipo, items: (p.items ?? []).map(i => i.categoria_id ?? i.producto_id), porcentaje: p.porcentaje ?? '', precio_cerrado: p.precio_cerrado ?? '', cantidad_minima: p.cantidad_minima ?? 2, forma_pago: p.forma_pago ?? '',
  vigente_desde: p.vigente_desde?.slice(0, 10) ?? '', vigente_hasta: p.vigente_hasta?.slice(0, 10) ?? '', dias_semana: p.dias_semana ?? '', hora_desde: p.hora_desde?.slice(0, 5) ?? '', hora_hasta: p.hora_hasta?.slice(0, 5) ?? '', prioridad: p.prioridad ?? 100, acumulable: !!p.acumulable, solo_socios: !!p.solo_socios })

export function Promocion({ promo, onClose, onGuardado, addToast, confirm }) {
  const [f, setF] = useState(promo ? desdePromo(promo) : { nombre: '', tipo: '2x1', items: [], porcentaje: '', precio_cerrado: '', cantidad_minima: 2, forma_pago: '', vigente_desde: '', vigente_hasta: '', dias_semana: '', hora_desde: '', hora_hasta: '', prioridad: 100, acumulable: false, solo_socios: false })
  const [opciones, setOpciones] = useState([])
  const [formas, setFormas] = useState([])
  const porCategoria = f.tipo === 'categoria'
  useEffect(() => { api.llamar(porCategoria ? '/categorias' : '/productos').then(setOpciones).catch(() => setOpciones([])) }, [porCategoria])
  useEffect(() => { api.llamar('/formas-pago').then(setFormas).catch(() => {}) }, [])
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  const marcar = (id) => setF(x => ({ ...x, items: x.items.includes(id) ? x.items.filter(i => i !== id) : [...x.items, id] }))
  const conPorcentaje = !['2x1', 'combo_precio'].includes(f.tipo)

  const guardar = async (e) => {
    e.preventDefault()
    const body = {
      nombre: f.nombre, tipo: f.tipo, prioridad: parseInt(f.prioridad, 10) || 100, acumulable: f.acumulable,
      items: f.items.map(id => (porCategoria ? { categoria_id: id } : { producto_id: id })),
      ...(conPorcentaje && { porcentaje: Number(f.porcentaje) }),
      ...(f.tipo === 'combo_precio' && { precio_cerrado: Number(f.precio_cerrado) }),
      ...(f.tipo === 'cantidad' && { cantidad_minima: parseInt(f.cantidad_minima, 10) }),
      ...(f.tipo === 'forma_pago' && { forma_pago: f.forma_pago }),
      ...Object.fromEntries(['vigente_desde', 'vigente_hasta', 'dias_semana', 'hora_desde', 'hora_hasta'].filter(k => f[k]).map(k => [k, f[k].replace(/\s/g, '')])),
    }
    const [url, method] = promo ? [`/promociones/${promo.id}`, 'PUT'] : ['/promociones', 'POST']
    try {
      let guardada
      try {
        guardada = await api.llamar(url, { method, body })
      } catch (err) {
        if (err.codigo !== 'BAJO_COSTO' || !(await confirm('La promoción deja artículos por debajo del costo. ¿Guardarla igual?', { title: 'Bajo costo' }))) throw err
        guardada = await api.llamar(url, { method, body: { ...body, confirmar_bajo_costo: true } })
      }
      // «Solo socios» tiene su propia ruta: se llama solo si cambió.
      if (f.solo_socios !== !!promo?.solo_socios) await api.llamar(`/promociones/${guardada?.id ?? promo.id}/solo-socios`, { method: 'PUT', body: { solo_socios: f.solo_socios } })
      addToast(promo ? 'Promoción actualizada.' : 'Promoción creada.')
      onGuardado()
    } catch (err) { addToast(err.message, 'error') }
  }
  const entrada = (k, t, props = {}) => <Campo etiqueta={t}><input value={f[k]} onChange={set(k)} className="campo w-full" {...props} /></Campo>

  return (
    <Modal titulo={promo ? 'Editar promoción' : 'Nueva promoción'} onClose={onClose} ancho="max-w-xl">
      <form onSubmit={guardar} className="space-y-3">
        {entrada('nombre', 'Nombre', { required: true })}
        <Campo etiqueta="Tipo"><select disabled={!!promo} value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value, items: [] })} className="campo w-full">{TIPOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></Campo>
        <fieldset>
          <legend className="text-sm text-stone-600 mb-1">{porCategoria ? 'Categorías' : 'Productos'} alcanzados</legend>
          <div className="max-h-32 overflow-y-auto border border-stone-200 rounded-lg p-2 grid sm:grid-cols-2 gap-1 text-sm">
            {opciones.length === 0 && <span className="text-stone-400">No hay para elegir.</span>}
            {opciones.map(o => <label key={o.id} className="flex items-center gap-2"><input type="checkbox" checked={f.items.includes(o.id)} onChange={() => marcar(o.id)} />{o.nombre}</label>)}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          {conPorcentaje && entrada('porcentaje', 'Porcentaje', { type: 'number', min: 0, max: 100, step: 'any', required: true })}
          {f.tipo === 'combo_precio' && entrada('precio_cerrado', 'Precio del combo', { type: 'number', min: 0, step: '0.01', required: true })}
          {f.tipo === 'cantidad' && entrada('cantidad_minima', 'Cantidad mínima', { type: 'number', min: 2, required: true })}
          {f.tipo === 'forma_pago' && <Campo etiqueta="Forma de pago"><select required value={f.forma_pago} onChange={set('forma_pago')} className="campo w-full"><option value="">Elegí…</option>{formas.map(x => <option key={x.codigo} value={x.codigo}>{x.nombre}</option>)}</select></Campo>}
          {entrada('vigente_desde', 'Vigente desde', { type: 'date' })}
          {entrada('vigente_hasta', 'Vigente hasta', { type: 'date' })}
          {entrada('hora_desde', 'Desde la hora', { type: 'time' })}
          {entrada('hora_hasta', 'Hasta la hora', { type: 'time' })}
          <div className="col-span-2">
            <span className="text-sm text-stone-600">Días (ninguno = todos)</span>
            <div className="flex flex-wrap gap-1 mt-1">
              {DIAS.map(([n, t]) => {
                const activo = f.dias_semana.split(',').includes(n)
                return <button type="button" key={n} aria-pressed={activo} onClick={() => setF(x => ({ ...x, dias_semana: DIAS.map(d => d[0]).filter(d => (d === n ? !activo : x.dias_semana.split(',').includes(d))).join(',') }))}
                  className={`px-3 py-1 rounded-full text-sm border ${activo ? 'bg-cafe-800 text-white border-cafe-800' : 'bg-white text-stone-600 border-stone-300 hover:border-stone-500'}`}>{t}</button>
              })}
            </div>
          </div>
          {entrada('prioridad', 'Prioridad (menor va primero)', { type: 'number' })}
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.acumulable} onChange={e => setF({ ...f, acumulable: e.target.checked })} /> Se puede sumar a otras promociones</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.solo_socios} onChange={e => setF({ ...f, solo_socios: e.target.checked })} /> Solo para clientes socios</label>
        <Botones onClose={onClose} />
      </form>
    </Modal>
  )
}
