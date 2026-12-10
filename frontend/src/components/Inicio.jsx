import { useState, useEffect } from 'react'
import * as api from '../api'
import Spinner from './Spinner'
import AvisoVentas from './ventas/AvisoVentas'
import { Formulario } from './layout/Modulo'
import { dinero } from '../utils/formato'

const PERIODOS = [['dia', 'Hoy'], ['semana', 'Semana'], ['mes', 'Mes']]
const MODULOS = { ventas: 'Ventas', stock: 'Stock', clientes: 'Clientes', usuarios: 'Usuarios' }
const valor = (i) => {
  if (i.disponible === false) return '—'
  if (i.unidad === '$') return dinero(i.valor)
  const n = Number(i.valor).toLocaleString('es-AR', { maximumFractionDigits: 2 })
  return i.unidad ? `${n} ${i.unidad === '%' ? '%' : i.unidad}` : n
}

// Pantalla de inicio: los indicadores que el usuario puede ver (los resuelve el servidor según sus permisos).
export default function Inicio({ addToast }) {
  const [periodo, setPeriodo] = useState(null) // null = el guardado por el usuario
  const [version, setVersion] = useState(0)
  const [personalizar, setPersonalizar] = useState(null)
  const [datos, setDatos] = useState(null)
  useEffect(() => {
    setDatos(null)
    api.llamar(`/tablero${periodo ? api.qs({ periodo }) : ''}`).then(setDatos).catch(e => {
      const apagado = e.codigo === 'FUNCION_DESACTIVADA' // no es un error: el negocio no usa el tablero
      if (!apagado) addToast(e.message, 'error')
      setDatos({ indicadores: [], apagado })
    })
  }, [periodo, version, addToast])
  const abrir = async () => {
    try {
      const todos = await api.llamar('/tablero/indicadores')
      setPersonalizar({ campos: [
        { k: 'indicadores', etiqueta: 'Indicadores (se muestran en el orden en que los marcás; ninguno = todos)', tipo: 'multi', opciones: todos.map(i => [i.id, i.nombre]) },
        { k: 'periodo', etiqueta: 'Período al abrir', tipo: 'select', opciones: PERIODOS },
      ], inicial: { indicadores: datos?.indicadores.map(i => i.id) ?? [], periodo: datos?.periodo ?? 'dia' } })
    } catch (err) { addToast(err.message, 'error') }
  }
  const guardar = async (v) => {
    try {
      await api.llamar('/tablero', { method: 'PUT', body: { indicadores: v.indicadores ?? [], ...(v.periodo && { periodo: v.periodo }) } })
      setPersonalizar(null); setPeriodo(null); setVersion(x => x + 1)
    } catch (err) { addToast(err.message, 'error') }
  }

  return (
    <div>
      {datos?.apagado ? <p className="text-stone-500 text-sm">El tablero de indicadores está apagado. Se activa en Usuarios y accesos › Funciones.</p> : <>
      <div className="flex gap-1 mb-4">
        {PERIODOS.map(([id, t]) => (
          <button key={id} onClick={() => setPeriodo(id)} className={`px-4 py-1.5 text-sm rounded-full border ${(periodo ?? datos?.periodo) === id ? 'bg-cafe-800 text-white border-cafe-800' : 'bg-white text-stone-600 border-stone-300 hover:bg-stone-50'}`}>{t}</button>
        ))}
        <button onClick={abrir} className="ml-auto btn bg-marca-600 hover:bg-marca-700 btn-chico">Personalizar</button>
      </div>
      {personalizar && <Formulario titulo="Personalizar el inicio" campos={personalizar.campos} inicial={personalizar.inicial} onClose={() => setPersonalizar(null)} onEnviar={guardar} />}
      {datos?.indicadores.some(i => i.modulo === 'ventas') && <AvisoVentas />}
      {!datos ? <div className="flex justify-center py-12"><Spinner size="lg" /></div> : datos.indicadores.length === 0 ? (
        <p className="text-stone-500 text-sm">No hay indicadores para mostrar con tus permisos.</p>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {datos.indicadores.map(i => (
            <div key={i.id} className="rounded-xl border border-stone-200 bg-crema p-4">
              <p className="text-xs uppercase tracking-wide text-stone-500">{MODULOS[i.modulo] ?? i.modulo}</p>
              <p className="text-sm text-stone-700 mb-1">{i.nombre}</p>
              <p className="text-2xl font-semibold text-cafe-800">{valor(i)}</p>
              {i.serie?.length > 0 && (
                <ul className="mt-2 max-h-40 overflow-y-auto text-sm text-stone-700 divide-y divide-stone-200">
                  {i.serie.map(x => (
                    <li key={x.clave} className="flex justify-between gap-2 py-0.5">
                      <span className="truncate">{i.id === 'ventas.por_hora' ? `${x.clave}:00` : x.clave}</span><span className="shrink-0">{valor({ ...i, disponible: true, valor: x.valor })}</span>
                    </li>
                  ))}
                </ul>
              )}
              {i.comparacion && !i.comparacion.sin_base && (
                <p className={`text-xs mt-1 ${i.comparacion.diferencia >= 0 ? 'text-marca-700' : 'text-rose-500'}`}>
                  {i.comparacion.diferencia >= 0 ? '▲' : '▼'} {Math.abs(i.comparacion.porcentaje)}% vs. período anterior
                </p>
              )}
              {i.atrasado && <p className="text-xs text-amber-600 mt-1">Dato atrasado</p>}
            </div>
          ))}
        </div>
      )}
      </>}
    </div>
  )
}
