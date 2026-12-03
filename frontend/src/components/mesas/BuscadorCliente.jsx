import { useState } from 'react'
import * as api from '../../api'

// Busca un cliente por nombre, documento, teléfono o código de socio y lo deja elegido.
export default function BuscadorCliente({ cliente, onElegir }) {
  const [q, setQ] = useState('')
  const [resultados, setResultados] = useState(null)
  const [error, setError] = useState('')

  const buscar = async () => {
    if (!q.trim()) return
    setError('')
    try { setResultados(await api.llamar(`/ventas/clientes/buscar${api.qs({ q })}`)) }
    catch (err) { setError(err.message) }
  }

  if (cliente) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-crema px-3 py-2 text-sm">
        <span className="font-semibold text-stone-800">{cliente.razon_social ?? `Cliente #${cliente.id}`}</span>
        <button type="button" onClick={() => onElegir(null)} className="text-stone-500 underline">Quitar</button>
      </div>
    )
  }
  return (
    <div>
      <div className="flex gap-2">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Nombre, documento o teléfono" aria-label="Buscar cliente"
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); buscar() } }} className="campo flex-1" />
        <button type="button" onClick={buscar} className="btn btn-azul">Buscar</button>
      </div>
      {error && <p className="text-rose-600 text-xs mt-1">{error}</p>}
      {resultados && (
        <ul className="mt-1 max-h-32 overflow-y-auto border border-stone-200 rounded-lg divide-y">
          {resultados.length === 0 && <li className="px-3 py-2 text-sm text-stone-400">Sin coincidencias.</li>}
          {resultados.map(c => (
            <li key={c.id}>
              <button type="button" onClick={() => { onElegir(c); setResultados(null); setQ('') }} className="w-full text-left px-3 py-2 text-sm hover:bg-marca-50">
                {c.razon_social} <span className="text-stone-400">{c.nro_documento}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
