import { useState, useEffect } from 'react'
import * as api from '../../api'
import Modal, { Campo } from '../layout/Modal'
import BuscadorCliente from './BuscadorCliente'

// Lo que se hace con la cuenta de una silla además de cobrarla: pasarla a otra mesa, separar productos, identificar al cliente
// y elegir la lista de precios.
function Mover({ mesa, pedido, sillas, onClose, onListo, addToast }) {
  const [mesas, setMesas] = useState(null)
  const [destino, setDestino] = useState('')
  useEffect(() => { api.llamar('/mesas/todas').then(m => setMesas(m.filter(x => x.id !== mesa.id && !x.ticket_pendiente))).catch(err => { setMesas([]); addToast(err.message, 'error') }) }, [mesa.id, addToast])
  const [todas, setTodas] = useState(false)
  const mover = async (e) => {
    e.preventDefault()
    try {
      // shortcut: unir la mesa mueve silla por silla; si una falla, las ya movidas quedan en el destino y se reintenta.
      for (const s of todas ? sillas : [pedido]) await api.llamar(`/pedidos/${s.id}/mesa`, { method: 'PATCH', body: { mesa_id: Number(destino) } })
      addToast(todas ? 'Mesas unidas en una sola cuenta.' : 'Cuenta movida.')
      onListo()
    } catch (err) { addToast(err.message, 'error'); onListo(false) }
  }
  return (
    <form onSubmit={mover} className="space-y-3">
      <Campo etiqueta="Mesa de destino">
        <select required value={destino} onChange={e => setDestino(e.target.value)} className="campo w-full">
          <option value="">{mesas ? 'Elegí…' : 'Cargando…'}</option>
          {mesas?.map(m => <option key={m.id} value={m.id}>{m.salon} · mesa {m.numero_mesa} ({m.estado})</option>)}
        </select>
      </Campo>
      {sillas.length > 1 && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={todas} onChange={e => setTodas(e.target.checked)} /> Pasar todas las sillas (unir con esa mesa)</label>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="btn bg-stone-400 hover:bg-stone-500">Cancelar</button><button className="btn btn-azul">Mover</button></div>
    </form>
  )
}

function Dividir({ pedido, sillas, virtual, onClose, onListo, addToast }) {
  const [cantidades, setCantidades] = useState({})
  const [destino, setDestino] = useState('')
  const dividir = async (e) => {
    e.preventDefault()
    const items = Object.entries(cantidades).filter(([, c]) => Number(c) > 0).map(([id, c]) => ({ item_id: Number(id), cantidad: Number(c) }))
    if (!items.length) return addToast('Indicá cuántas unidades pasar de al menos un producto.', 'error')
    try {
      await api.llamar(`/pedidos/${pedido.id}/dividir`, { method: 'POST', body: { items, ...(destino && { destino_pedido_id: Number(destino) }) } })
      addToast('Cuenta dividida.')
      onListo()
    } catch (err) { addToast(err.message, 'error') }
  }
  return (
    <form onSubmit={dividir} className="space-y-3">
      <p className="text-sm text-stone-600">¿Cuántas unidades de cada producto pasan a la otra cuenta?</p>
      {pedido.items.map(i => (
        <label key={i.id} className="flex items-center justify-between gap-3 text-sm">
          <span>{i.nombre} <span className="text-stone-400">(hay {i.cantidad})</span></span>
          <input type="number" min="0" max={i.cantidad} step="1" value={cantidades[i.id] ?? ''} onChange={e => setCantidades({ ...cantidades, [i.id]: e.target.value })} className="campo w-24" />
        </label>
      ))}
      <Campo etiqueta="Destino">
        <select value={destino} onChange={e => setDestino(e.target.value)} className="campo w-full">
          {!virtual && <option value="">Una silla nueva</option>}
          {virtual && <option value="">Una cuenta nueva</option>}
          {sillas.map((s, i) => s.id !== pedido.id && <option key={s.id} value={s.id}>Silla {i + 1}</option>)}
        </select>
      </Campo>
      <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="btn bg-stone-400 hover:bg-stone-500">Cancelar</button><button className="btn btn-azul">Dividir</button></div>
    </form>
  )
}

function ClienteYLista({ pedido, onClose, onListo, addToast }) {
  const [listas, setListas] = useState([])
  const [cliente, setCliente] = useState(pedido.cliente_id ? { id: pedido.cliente_id, razon_social: pedido.cliente } : null)
  // Con VEN-LISTAS apagada la consulta falla y no se ofrece elegir lista.
  useEffect(() => { api.llamar('/listas-precio').then(l => setListas(l.filter(x => x.activa))).catch(() => {}) }, [])
  const elegirCliente = async (c) => {
    try {
      await api.llamar(`/pedidos/${pedido.id}/cliente`, { method: 'PUT', body: { cliente_id: c?.id ?? null } })
      setCliente(c)
      addToast(c ? 'Cliente identificado.' : 'Cliente quitado.')
      onListo(false)
    } catch (err) { addToast(err.message, 'error') }
  }
  const elegirLista = async (id) => {
    try {
      const r = await api.llamar(`/listas-precio/pedidos/${pedido.id}`, { method: 'PUT', body: { lista_precio_id: Number(id) } })
      addToast(`Lista "${r.lista}": vale para lo que se agregue desde ahora.`)
      onListo()
    } catch (err) { addToast(err.message, 'error') }
  }
  return (
    <div className="space-y-4">
      <div><p className="text-sm text-stone-600 mb-1">Cliente</p><BuscadorCliente cliente={cliente} onElegir={elegirCliente} /></div>
      {listas.length > 0 && (
        <Campo etiqueta="Lista de precios">
          <select value={pedido.lista_precio_id ?? ''} onChange={e => e.target.value && elegirLista(e.target.value)} className="campo w-full">
            <option value="">La que corresponda</option>
            {listas.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
          </select>
        </Campo>
      )}
      <div className="flex justify-end"><button type="button" onClick={onClose} className="btn bg-stone-400 hover:bg-stone-500">Cerrar</button></div>
    </div>
  )
}

const TITULOS = { mover: 'Mover a otra mesa', dividir: 'Dividir la cuenta', cliente: 'Cliente y precios' }

export default function AccionesSilla({ mesa, pedido, sillas, disabled, addToast, onCambio }) {
  const [abierta, setAbierta] = useState(null)
  const cerrar = () => setAbierta(null)
  const listo = (salir = true) => { if (salir) cerrar(); onCambio() }
  const props = { mesa, pedido, sillas, virtual: mesa.virtual, onClose: cerrar, onListo: listo, addToast }
  const boton = (id, texto, apagado) => <button type="button" disabled={disabled || apagado} onClick={() => setAbierta(id)} className="underline text-cafe-800 disabled:opacity-40 disabled:no-underline">{texto}</button>
  return (
    <div className="px-3 pb-3 flex flex-wrap gap-4 text-xs">
      {!mesa.virtual && boton('mover', 'Mover de mesa')}
      {boton('dividir', 'Dividir', pedido.items.length === 0)}
      {boton('cliente', pedido.cliente ? `Cliente: ${pedido.cliente}` : 'Cliente / precios')}
      {abierta && (
        <div className="relative z-[80]">
          <Modal titulo={TITULOS[abierta]} onClose={cerrar} ancho="max-w-md">
            {abierta === 'mover' ? <Mover {...props} /> : abierta === 'dividir' ? <Dividir {...props} /> : <ClienteYLista {...props} />}
          </Modal>
        </div>
      )}
    </div>
  )
}
