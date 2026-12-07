import { useState, useEffect } from 'react'
import * as api from '../../api'
import { Campo } from '../layout/Modal'
import Modulo from '../layout/Modulo'
import { sePesa, unidadDeVenta, ordenMenu } from '../../utils/menu'

const idOperacion = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`

// Toma de pedidos desde un celular o tablet (Ventas RF39). El equipo tiene que estar registrado como terminal «Tablet / celular».
function Tomar({ addToast }) {
  const [mesas, setMesas] = useState([])
  const [productos, setProductos] = useState([])
  const [mesa, setMesa] = useState('')
  const [pedidos, setPedidos] = useState([])
  const [pedido, setPedido] = useState('')
  const [f, setF] = useState({ producto: '', cantidad: 1 })
  const pesable = productos.find(p => String(p.id) === f.producto && sePesa(p)) // se vende por peso o por porciones
  const [enviando, setEnviando] = useState(false)
  const [enLinea, setEnLinea] = useState(navigator.onLine)
  useEffect(() => {
    const cambia = () => setEnLinea(navigator.onLine)
    window.addEventListener('online', cambia); window.addEventListener('offline', cambia)
    api.llamar('/salones').then(async s => setMesas((await Promise.all(s.map(x => api.llamar(`/mesas?salon_id=${x.id}`).then(m => m.map(y => ({ ...y, salon: x.nombre })))))).flat())).catch(e => addToast(e.message, 'error'))
    api.getProductos().then(setProductos).catch(() => {})
    return () => { window.removeEventListener('online', cambia); window.removeEventListener('offline', cambia) }
  }, [addToast])
  const traer = async (id) => {
    if (!id) return setPedidos([])
    try { const d = await api.getPedidosActivosMesa(id); setPedidos(d.pedidos ?? []); setPedido(d.pedidos?.[0]?.id ?? '') } catch (e) { addToast(e.message, 'error') }
  }
  useEffect(() => { traer(mesa) }, [mesa]) // eslint-disable-line react-hooks/exhaustive-deps
  const operar = async (op, ok) => {
    setEnviando(true)
    try {
      const r = await api.llamar('/movil/operaciones', { method: 'POST', body: { id_operacion: idOperacion(), id_dispositivo: api.getTerminal(), ...op } })
      if (r.estado && r.estado !== 'aplicada') addToast(r.motivo ?? 'La operación quedó en conflicto.', 'error')
      else addToast(r.ya_enviado ? 'Ya estaba enviado a cocina.' : ok)
      await traer(mesa)
    } catch (e) { addToast(e.message, 'error') } finally { setEnviando(false) }
  }
  const actual = pedidos.find(p => p.id === Number(pedido))
  const listo = enLinea && !enviando
  return (
    <div className="max-w-md space-y-3">
      {!enLinea && <p role="alert" className="text-sm text-rose-600">Sin conexión: esperá a que vuelva para cargar el pedido.</p>}
      <Campo etiqueta="Mesa"><select value={mesa} onChange={e => setMesa(e.target.value)} className="campo w-full"><option value="">Elegí…</option>{mesas.map(m => <option key={m.id} value={m.id}>{m.salon} · Mesa {m.numero_mesa} ({m.estado})</option>)}</select></Campo>
      {mesa && !pedidos.length && <button disabled={!listo} onClick={() => operar({ tipo: 'abrir_pedido', datos: { mesa_id: Number(mesa) } }, 'Pedido abierto.')} className="btn btn-azul w-full">Abrir pedido</button>}
      {pedidos.length > 1 && <Campo etiqueta="Silla"><select value={pedido} onChange={e => setPedido(e.target.value)} className="campo w-full">{pedidos.map((p, n) => <option key={p.id} value={p.id}>Silla {n + 1}</option>)}</select></Campo>}
      {actual && (
        <>
          <ul className="border border-stone-200 rounded-xl divide-y text-sm">
            {actual.items.length === 0 && <li className="p-3 text-stone-400">Sin productos.</li>}
            {actual.items.map(i => <li key={i.id} className="p-3 flex justify-between"><span>{i.peso ? `${Number(i.peso)} ${i.unidad ?? 'kg'}` : `${i.cantidad} ×`} {i.nombre}</span><span className="text-stone-400">{i.enviado_at ? 'En cocina' : 'Sin enviar'}</span></li>)}
          </ul>
          <div className="flex gap-2">
            <select aria-label="Producto" value={f.producto} onChange={e => setF({ ...f, producto: e.target.value })} className="campo flex-1"><option value="">Producto…</option>{ordenMenu(productos).map(p => <option key={p.id} value={p.id}>{p.tipo === 'variante' ? '↳ ' : ''}{p.nombre}</option>)}</select>
            {pesable
              ? <input aria-label={`Cantidad en ${unidadDeVenta(pesable)}`} placeholder={unidadDeVenta(pesable)} type="number" inputMode="decimal" min="0.001" step="0.001" value={f.peso ?? ''} onChange={e => setF({ ...f, peso: e.target.value })} className="campo w-24" />
              : <input aria-label="Cantidad" type="number" inputMode="numeric" min="1" value={f.cantidad} onChange={e => setF({ ...f, cantidad: e.target.value })} className="campo w-16" />}
          </div>
          <button disabled={!listo || !f.producto || (pesable && !(parseFloat(f.peso) > 0))} onClick={() => operar({ tipo: 'agregar_item', pedido_id: actual.id, datos: { productos: [{ producto_id: Number(f.producto), ...(pesable ? { cantidad: 1, peso: parseFloat(f.peso) } : { cantidad: parseInt(f.cantidad, 10) }) }] } }, 'Producto agregado.')} className="btn btn-azul w-full">Agregar</button>
          <button disabled={!listo} onClick={() => operar({ tipo: 'enviar_comanda', pedido_id: actual.id }, 'Enviado a cocina.')} className="btn bg-marca-600 hover:bg-marca-700 w-full">Enviar a cocina</button>
        </>
      )}
    </div>
  )
}

export default function PedidoMovil(p) {
  return <Modulo {...p} tabs={[
    { id: 'tomar', titulo: 'Tomar pedido', componente: Tomar },
    { id: 'conflictos', titulo: 'Conflictos', ruta: '/movil/conflictos', ayuda: 'Operaciones de dos equipos que chocaron.' },
  ]} />
}
