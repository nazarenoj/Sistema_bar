import { useState, useEffect, useCallback } from 'react'
import * as api from '../../api'
import Spinner from '../Spinner'
import ModalPedido from '../mesas/ModalPedido'
import { dinero, fecha } from '../../utils/formato'

import SelectorMozo from '../mesas/SelectorMozo'

const MODALIDADES = { mostrador: 'Mostrador', para_llevar: 'Para llevar', delivery: 'Delivery', retiro: 'Retiro' }
const comoMesa = (p) => ({ id: p.mesa_id, numero_mesa: p.referencia || MODALIDADES[p.modalidad], estado: 'ocupado', ticket_pendiente: p.ticket_pendiente, virtual: true })

// Venta sin mesa: mostrador, para llevar, delivery y retiro. Funciona también con el Modo Salón apagado.
export default function Mostrador({ addToast, confirm }) {
  const [abiertos, setAbiertos] = useState(null)
  const [productos, setProductos] = useState([])
  const [activa, setActiva] = useState(null)
  const [modalidad, setModalidad] = useState('mostrador')
  const [referencia, setReferencia] = useState('')
  const [mozo, setMozo] = useState('')
  const [creando, setCreando] = useState(false)

  const cargar = useCallback(async () => {
    try { setAbiertos(await api.llamar('/pedidos/abiertos')) } catch (err) { setAbiertos([]); addToast(err.message, 'error') }
  }, [addToast])
  useEffect(() => { cargar() }, [cargar])
  useEffect(() => { api.getProductos().then(setProductos).catch(err => addToast(err.message, 'error')) }, [addToast])

  const nueva = async (e) => {
    e.preventDefault()
    setCreando(true)
    try {
      const p = await api.llamar('/pedidos', { method: 'POST', body: { modalidad, ...(referencia.trim() && { referencia: referencia.trim() }), ...(mozo && { mozo_id: Number(mozo) }) } })
      setReferencia('')
      setActiva(comoMesa({ ...p, ticket_pendiente: false }))
      cargar()
    } catch (err) { addToast(err.message, 'error') } finally { setCreando(false) }
  }

  return (
    <div>
      <form onSubmit={nueva} className="flex flex-wrap gap-2 mb-4">
        <select value={modalidad} onChange={e => setModalidad(e.target.value)} aria-label="Modalidad" className="campo">
          {Object.entries(MODALIDADES).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        <input value={referencia} maxLength={255} onChange={e => setReferencia(e.target.value)} placeholder="Nombre o referencia (opcional)" aria-label="Referencia" className="campo w-72 max-w-full" />
        <SelectorMozo valor={mozo} onChange={setMozo} />
        <button disabled={creando} className="btn btn-azul">+ Nueva venta</button>
      </form>

      {!abiertos ? <div className="flex justify-center py-16"><Spinner size="lg" /></div>
        : abiertos.length === 0 ? <p className="text-sm text-stone-500">No hay ventas abiertas.</p>
        : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {abiertos.map(p => (
              <button key={p.mesa_id} onClick={() => setActiva(comoMesa(p))} className="text-left rounded-xl border border-stone-200 bg-crema px-4 py-3 hover:shadow">
                <p className="font-semibold text-cafe-800">{p.referencia || MODALIDADES[p.modalidad]}</p>
                <p className="text-xs text-stone-500">{MODALIDADES[p.modalidad]} · {fecha(p.fecha_creacion)}</p>
                <p className="text-lg font-semibold">{p.ticket_pendiente ? 'Ticket pendiente' : dinero(p.total)}</p>
              </button>
            ))}
          </div>
        )}

      {activa && <ModalPedido mesa={activa} productos={productos} onClose={() => { setActiva(null); cargar() }} onMesaUpdate={cargar} addToast={addToast} confirm={confirm} />}
    </div>
  )
}
