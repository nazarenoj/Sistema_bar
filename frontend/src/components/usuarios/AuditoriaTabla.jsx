import { useState, useEffect, useCallback } from 'react'
import * as api from '../../api'
import Spinner from '../Spinner'
import { descargarArchivo } from '../../utils/ticket'

const hora = (ms) => new Date(Number(ms)).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'medium' })
const campo = 'border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500'

// Las fechas del filtro van a la API en milisegundos, de punta a punta del día.
const consulta = ({ desde, hasta, ...resto }) => Object.fromEntries(Object.entries({ ...resto, desde: desde && new Date(`${desde}T00:00:00`).getTime(), hasta: hasta && new Date(`${hasta}T23:59:59.999`).getTime() }).filter(([, v]) => v !== '' && v !== undefined))
const MODULOS = ['sesiones', 'usuarios', 'permisos', 'terminales', 'copias', 'ventas', 'stock', 'clientes', 'financiero', 'compras', 'ventas_online', 'contable']

export default function AuditoriaTabla({ addToast, usuario }) {
  const [usuarios, setUsuarios] = useState([])
  useEffect(() => { api.getUsuarios().then(setUsuarios).catch(() => {}) }, [])
  const [filas, setFilas] = useState([])
  const [filtros, setFiltros] = useState({ modulo: '', resultado: '', user_id: '', desde: '', hasta: '', entidad: '', entidad_id: '' })
  const [loading, setLoading] = useState(true)
  const [hayMas, setHayMas] = useState(false)
  const [integridad, setIntegridad] = useState(null)

  const cargar = useCallback(async (mas = false) => {
    try {
      const q = consulta({ ...filtros, limite: 50 })
      if (mas && filas.length) q.antes_de = filas[filas.length - 1].id
      const r = await api.getAuditoria(q)
      setFilas(mas ? [...filas, ...r] : r)
      setHayMas(r.length === 50)
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [filtros, filas, addToast])
  useEffect(() => { setLoading(true); cargar() }, [filtros]) // eslint-disable-line react-hooks/exhaustive-deps

  const verificar = async () => {
    try { setIntegridad(await api.verificarAuditoria()) } catch (err) { addToast(err.message, 'error') }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-3 items-center mb-4">
        <select value={filtros.modulo} onChange={(e) => setFiltros(f => ({ ...f, modulo: e.target.value }))} className={campo}>
          <option value="">Todos los módulos</option>
          {MODULOS.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <select aria-label="Usuario" value={filtros.user_id} onChange={(e) => setFiltros(f => ({ ...f, user_id: e.target.value }))} className={campo}>
          <option value="">Todos los usuarios</option>{usuarios.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
        </select>
        <input type="date" aria-label="Desde" value={filtros.desde} onChange={(e) => setFiltros(f => ({ ...f, desde: e.target.value }))} className={campo} />
        <input type="date" aria-label="Hasta" value={filtros.hasta} onChange={(e) => setFiltros(f => ({ ...f, hasta: e.target.value }))} className={campo} />
        {api.can(usuario, 'auditoria.exportar') && ['csv'].map(x => <button key={x} onClick={() => descargarArchivo(`/api/auditoria/exportar?${new URLSearchParams(consulta({ ...filtros, formato: x }))}`, `auditoria.${x}`).catch(e => addToast(e.message, 'error'))} className="px-3 py-1.5 rounded-lg border border-arena-300 text-cafe-800 text-sm font-semibold uppercase">{x}</button>)}
        {filtros.entidad && <button onClick={() => setFiltros(f => ({ ...f, entidad: '', entidad_id: '' }))} className="px-3 py-1.5 rounded-full bg-marca-100 text-cafe-800 text-sm">Historial de {filtros.entidad} {filtros.entidad_id} ✕</button>}
        <select value={filtros.resultado} onChange={(e) => setFiltros(f => ({ ...f, resultado: e.target.value }))} className={campo}>
          <option value="">Todos los resultados</option>
          <option value="ok">Correctos</option><option value="denegado">Denegados</option><option value="error">Con error</option>
        </select>
        <button onClick={verificar} className="px-3 py-1.5 rounded-lg border border-arena-300 text-cafe-800 text-sm font-semibold hover:bg-marca-50">Verificar integridad</button>
        {integridad && (
          <span className={`text-sm font-semibold ${integridad.ok ? 'text-emerald-600' : 'text-rose-600'}`}>
            {integridad.ok ? `Cadena íntegra (${integridad.total} eventos)` : `Cadena rota en el evento ${integridad.primer_roto}`}
          </span>
        )}
      </div>
      <div className="bg-white rounded-2xl shadow-sm border overflow-x-auto">
        {loading ? <div className="flex justify-center py-16"><Spinner size="lg" /></div> : (
          <table className="w-full text-sm">
            <thead><tr className="bg-stone-50 border-b text-stone-500 text-xs uppercase tracking-wider">
              <th className="text-left px-4 py-3">Fecha</th><th className="text-left px-4 py-3">Usuario</th>
              <th className="text-left px-4 py-3">Acción</th><th className="text-left px-4 py-3">Detalle</th>
            </tr></thead>
            <tbody className="divide-y">
              {filas.map(f => (
                <tr key={f.id} className="hover:bg-stone-50 align-top">
                  <td className="px-4 py-2.5 text-stone-500 whitespace-nowrap">{hora(f.ts_ms)}</td>
                  <td className="px-4 py-2.5 text-stone-700">{f.username || '—'}</td>
                  <td className="px-4 py-2.5">
                    <span className={f.resultado === 'ok' ? 'text-stone-800' : 'text-rose-600 font-semibold'}>{f.modulo}.{f.accion}</span>
                    {f.entidad && <button title="Ver el historial de este registro" onClick={() => setFiltros(x => ({ ...x, entidad: f.entidad, entidad_id: f.entidad_id ?? '' }))} className="block text-xs text-stone-400 underline">{f.entidad} {f.entidad_id}</button>}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-stone-500 max-w-md break-words">
                    {f.detalle}{f.valor_anterior && <div>Antes: {f.valor_anterior}</div>}{f.valor_nuevo && <div>Después: {f.valor_nuevo}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {hayMas && <button onClick={() => cargar(true)} className="mt-4 text-sm text-cafe-800 font-semibold">Ver más</button>}
    </div>
  )
}
