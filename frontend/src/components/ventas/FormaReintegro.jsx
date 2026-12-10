import { useState, useEffect } from 'react'
import * as api from '../../api'
import { Campo } from '../layout/Modal'
import { dinero } from '../../utils/formato'

// Forma de reintegro de una devolución (Ventas RF49, RN76): la original, otra o repartida. Otra forma pide supervisor en el servidor.
export const reintegroDe = ({ forma, reparto }) => {
  if (!forma) return {}
  if (forma !== 'repartir') return { reintegro: [{ forma }] }
  return { reintegro: Object.entries(reparto ?? {}).filter(([, v]) => Number(v) > 0).map(([f, v]) => ({ forma: f, importe: Number(v) })) }
}

export default function FormaReintegro({ pagos: todos, devolucion, onChange }) {
  const pagos = todos.filter(p => p.metodo_pago !== 'compensacion_cambio') // lo pagado con un cambio no es una forma a la que volver
  const [formas, setFormas] = useState([])
  const originales = pagos.map(p => p.metodo_pago)
  const porPasarela = originales.some(f => ['cobro_online', 'cobro_plataforma'].includes(f))
  useEffect(() => { api.llamar('/formas-pago').then(setFormas).catch(() => {}) }, [])
  if (porPasarela) return <p className="col-span-2 text-sm text-stone-600">Se reintegra por la pasarela o la plataforma donde se cobró.</p>
  const opciones = formas.filter(f => f.activa && f.disponible !== false && (f.moneda ?? 'ARS') === 'ARS' && (originales.includes(f.codigo) || !['cuenta_corriente', 'cobro_online', 'cobro_plataforma'].includes(f.codigo)))
  return (
    <>
      <Campo etiqueta="Forma de reintegro" className="col-span-2">
        <select value={devolucion.forma ?? ''} onChange={e => onChange({ ...devolucion, forma: e.target.value })} className="campo w-full">
          <option value="">Igual que se pagó ({pagos.map(p => `${p.nombre} ${dinero(p.importe)}`).join(' + ')})</option>
          {opciones.map(f => <option key={f.codigo} value={f.codigo}>Todo en {f.nombre}</option>)}
          <option value="repartir">Repartir entre varias formas…</option>
        </select>
      </Campo>
      {devolucion.forma === 'repartir' && (
        <div className="col-span-2 grid grid-cols-2 gap-2">
          {opciones.map(f => (
            <Campo key={f.codigo} etiqueta={f.nombre}>
              <input type="number" min="0" step="0.01" value={devolucion.reparto?.[f.codigo] ?? ''} onChange={e => onChange({ ...devolucion, reparto: { ...devolucion.reparto, [f.codigo]: e.target.value } })} className="campo w-full" />
            </Campo>
          ))}
          <p className="col-span-2 text-xs text-stone-500">La suma tiene que ser igual a lo devuelto.</p>
        </div>
      )}
    </>
  )
}
