import { useState, useEffect, useCallback, useId } from 'react'
import * as api from '../../api'
import TablaAuto, { interna, legible, mostrar } from './TablaAuto'
import Modal, { Campo, Tarjeta } from './Modal'
import Spinner from '../Spinner'
import { descargarArchivo } from '../../utils/ticket'
import BuscadorCliente from '../mesas/BuscadorCliente'

// Pantalla de módulo armada con una configuración: pestañas con listado, filtros, altas, acciones por fila,
// detalle y descargas. Cada pantalla de los módulos es un archivo de configuración (ver components/modulos/).
//
// tab: { id, titulo, ruta | ruta(filtros), completo?(respuesta) (en vez de una tabla, muestra todas las listas de lo que devuelve), filtros?, filas?(respuesta), ocultar?, titulos?, formato?, crear?, acciones?, ver?, descargas?, ayuda?, permiso?, componente? }
//      `funcion` oculta la pestaña si esa función está apagada. Sin `ruta` la pestaña solo tiene botones. `componente` reemplaza todo el contenido por una pantalla propia.
// campo: { k, etiqueta, tipo?: text|number|entero|date|datetime-local|time|password|email|select|sugerencia (texto libre con opciones "valor - nombre")|multi|checkbox|textarea|archivo|filas,
//          item (insumo o producto) | opciones?: [[valor, texto]], fuente?: { ruta, valor, texto, filas? }, columnas? (de `filas`: campos de cada renglón), numerico?, requerido?, defecto?, ayuda? }
// crear: { titulo, ruta | ruta(valores), metodo?, campos, armar?(valores), permiso?, resultado? } o una lista de ellos (un botón cada uno).
//        `despues?(respuesta, valores)`: llamadas que siguen al alta (si fallan avisa y el alta queda hecha).
//        Con `componente` en vez de campos, el botón abre esa ventana propia (recibe addToast, usuario, onClose y onHecho).
// acciones: [{ titulo, ruta(fila, valores), metodo?, campos?, inicial?(fila, detalle), detalle?(fila): ruta a pedir antes de editar, cargar?(fila): lo mismo con varias llamadas, despues?(respuesta, valores), body?(fila, valores),
//              descarga?(fila): { ruta, nombre }, descargaCon?(fila, valores), hacer?(fila), confirmar?, mostrar?(fila), permiso?, estilo?, resultado? (muestra la respuesta), mensaje?(texto o función de la respuesta) }]
// `menu: true` en la pestaña junta las acciones de cada fila en un botón «Acciones».
// ver: { titulo?, ruta(fila) }   descargas: [{ titulo, ruta(filtros), nombre }]

export const primeraLista = (d) => (Array.isArray(d) ? d : Object.values(d ?? {}).find(Array.isArray) ?? [])

export const limpiar = (valores, campos) => {
  const salida = {}
  for (const c of campos) {
    const v = valores[c.k]
    if (v === '' || v === undefined || v === null || c.tipo === 'archivo') continue
    if (c.tipo === 'filas') {
      const renglones = v.map(x => limpiar(x, c.columnas.filter(k => k.tipo !== 'checkbox' || x[k.k]))).filter(x => Object.keys(x).length)
      if (renglones.length) salida[c.k] = renglones
      continue
    }
    salida[c.k] = c.tipo === 'number' || c.numerico ? (Array.isArray(v) ? v.map(Number) : Number(v)) : c.tipo === 'checkbox' ? !!v : c.tipo === 'entero' ? parseInt(v, 10) : v
  }
  for (const c of campos.filter(x => x.tipo === 'checkbox')) if (salida[c.k] === undefined) salida[c.k] = false
  return salida
}

// Campo `item`: un insumo o un producto. Su valor es "insumo:3"; `aItem` lo pasa al formato de la API.
export const aItem = (v) => { const [tipo, id] = String(v ?? '').split(':'); return id ? { tipo, id: Number(id) } : undefined }
const cargarItems = () => Promise.all([api.getInsumos(), api.getProductos()])
  .then(([i, p]) => [...i.map(x => [`insumo:${x.id}`, `${x.nombre} (insumo)`]), ...p.map(x => [`producto:${x.id}`, x.nombre])])

function useFuente(campo) {
  const [opciones, setOpciones] = useState(campo.opciones ?? null)
  useEffect(() => {
    if (campo.tipo === 'item') cargarItems().then(setOpciones).catch(() => setOpciones([]))
    if (!campo.fuente) return
    api.llamar(campo.fuente.ruta).then(d => {
      const filas = campo.fuente.filas ? campo.fuente.filas(d) : primeraLista(d)
      setOpciones(filas.map(f => [f[campo.fuente.valor ?? 'id'], typeof campo.fuente.texto === 'function' ? campo.fuente.texto(f) : f[campo.fuente.texto ?? 'nombre']]))
    }).catch(() => setOpciones([]))
  }, [campo])
  return opciones ?? []
}

// Elegir un cliente buscándolo por nombre o documento, en vez de saber su número.
function CampoCliente({ campo, valor, onChange }) {
  const [cliente, setCliente] = useState(valor ? { id: valor } : null)
  return <Campo etiqueta={campo.etiqueta}><BuscadorCliente cliente={cliente} onElegir={c => { setCliente(c); onChange(c?.id ?? '') }} /></Campo>
}

function Entrada({ campo, valor, onChange }) {
  const opciones = useFuente(campo)
  if (campo.tipo === 'cliente') return <CampoCliente campo={campo} valor={valor} onChange={onChange} />
  const comun = { required: campo.requerido, className: 'campo w-full' }
  if (campo.tipo === 'filas') return <Renglones campo={campo} valor={valor} onChange={onChange} />
  if (campo.tipo === 'multi') {
    const elegidos = valor ?? []
    const esta = (v) => elegidos.map(String).includes(String(v))
    return (
      <fieldset className="text-sm text-stone-700">
        <legend className="text-stone-600 mb-1">{campo.etiqueta}</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1 max-h-40 overflow-y-auto">
          {opciones.map(([v, t]) => (
            <label key={v} className="flex items-center gap-1.5"><input type="checkbox" className="accent-cafe-800" checked={esta(v)}
              onChange={() => onChange(esta(v) ? elegidos.filter(x => String(x) !== String(v)) : [...elegidos, v])} />{t}</label>
          ))}
          {!opciones.length && <span className="text-stone-400">Sin opciones.</span>}
        </div>
        {campo.ayuda && <span className="block text-xs text-stone-400 mt-0.5">{campo.ayuda}</span>}
      </fieldset>
    )
  }
  if (campo.tipo === 'archivo')
    return <Campo etiqueta={campo.etiqueta}><input type="file" required={campo.requerido} accept={campo.acepta ?? 'image/*,application/pdf'} onChange={e => onChange(e.target.files[0])} className="block w-full text-sm" /></Campo>
  if (campo.tipo === 'checkbox')
    return <label className="flex items-center gap-2 text-sm text-stone-700"><input type="checkbox" checked={!!valor} onChange={e => onChange(e.target.checked)} className="accent-cafe-800" /> {campo.etiqueta}</label>
  return (
    <Campo etiqueta={campo.etiqueta}>
      {campo.tipo === 'select' || campo.tipo === 'item' ? (
        <select {...comun} value={valor ?? ''} onChange={e => onChange(e.target.value)}>
          <option value="">{campo.requerido ? 'Elegí…' : '—'}</option>
          {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      ) : campo.tipo === 'sugerencia' ? (
        <>
          <input {...comun} type="text" list={`sug-${campo.k}`} autoComplete="off" value={valor ?? ''} onChange={e => onChange(e.target.value.split(' - ')[0])} />
          <datalist id={`sug-${campo.k}`}>{opciones.map(([v, t]) => <option key={v} value={t} />)}</datalist>
        </>
      ) : campo.tipo === 'textarea' ? (
        <textarea {...comun} rows={3} value={valor ?? ''} onChange={e => onChange(e.target.value)} />
      ) : (
        <input {...comun} type={campo.tipo === 'entero' ? 'number' : (campo.tipo ?? 'text')} step={campo.tipo === 'number' ? 'any' : undefined} value={valor ?? ''} onChange={e => onChange(e.target.value)} />
      )}
      {campo.ayuda && <span className="block text-xs text-stone-400 mt-0.5">{campo.ayuda}</span>}
    </Campo>
  )
}

function Renglones({ campo, valor, onChange }) {
  const filas = valor ?? (campo.requerido ? [{}] : [])
  const poner = (i, k, x) => onChange(filas.map((f, j) => (j === i ? { ...f, [k]: x } : f)))
  return (
    <fieldset className="border border-stone-200 rounded-xl p-3">
      <legend className="text-sm text-stone-600 px-1">{campo.etiqueta}</legend>
      {campo.ayuda && <p className="text-xs text-stone-400 mb-2">{campo.ayuda}</p>}
      {filas.map((f, i) => (
        <div key={i} className="flex flex-wrap items-end gap-2 mb-2">
          {campo.columnas.map(c => <div key={c.k} className={`flex-1 ${c.tipo === 'filas' ? 'basis-full' : 'min-w-[7rem]'}`}><Entrada campo={c} valor={f[c.k]} onChange={x => poner(i, c.k, x)} /></div>)}
          {(!campo.requerido || filas.length > 1) && <button type="button" aria-label="Quitar renglón" onClick={() => onChange(filas.filter((_, j) => j !== i))} className="btn btn-rojo btn-chico">×</button>}
        </div>
      ))}
      <button type="button" onClick={() => onChange([...filas, {}])} className="btn bg-marca-600 hover:bg-marca-700 btn-chico">+ Agregar renglón</button>
    </fieldset>
  )
}

export function Formulario({ titulo, campos, inicial = {}, onClose, onEnviar, boton = 'Guardar' }) {
  const [v, setV] = useState(() => ({ ...Object.fromEntries(campos.filter(c => c.defecto !== undefined).map(c => [c.k, c.defecto])), ...inicial }))
  const [enviando, setEnviando] = useState(false)
  const enviar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    try { await onEnviar(v) } finally { setEnviando(false) }
  }
  return (
    <Modal titulo={titulo} onClose={onClose} ancho="max-w-xl">
      <form onSubmit={enviar} className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {campos.map(c => (
          <div key={c.k} className={['textarea', 'filas', 'multi'].includes(c.tipo) || c.ancho === 'completo' ? 'sm:col-span-2' : ''}>
            <Entrada campo={c} valor={v[c.k]} onChange={x => setV(p => ({ ...p, [c.k]: x }))} />
          </div>
        ))}
        <div className="sm:col-span-2 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn bg-stone-400 hover:bg-stone-500">{boton === 'Cancelar' ? 'Volver' : 'Cancelar'}</button>
          <button disabled={enviando} className="btn btn-azul">{enviando ? 'Enviando…' : boton === 'Cancelar' ? 'Sí, cancelar' : boton}</button>
        </div>
      </form>
    </Modal>
  )
}

export function Detalle({ datos }) {
  if (datos === null || datos === undefined) return <p className="text-stone-400">—</p>
  if (Array.isArray(datos)) return datos.length && typeof datos[0] === 'object' ? <TablaAuto filas={datos} vacio="Sin datos." /> : <p>{datos.join(', ') || '—'}</p>
  if (typeof datos !== 'object') return <span>{String(datos)}</span>
  const escalares = Object.entries(datos).filter(([k, v]) => !interna(k) && (v === null || typeof v !== 'object'))
  const otros = Object.entries(datos).filter(([, v]) => v !== null && typeof v === 'object')
  return (
    <div className="space-y-3 text-sm">
      {escalares.length > 0 && (
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
          {escalares.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-stone-100 py-1"><dt className="text-stone-500">{legible(k)}</dt><dd className="text-stone-800 text-right break-all">{mostrar(v, k)}</dd></div>)}
        </dl>
      )}
      {otros.map(([k, v]) => <div key={k}><p className="font-semibold text-stone-700 mb-1">{legible(k)}</p><Detalle datos={v} /></div>)}
    </div>
  )
}

// El popover del navegador se dibuja por encima de la tabla (que recorta lo que sobresale) y se cierra solo al tocar fuera o con Escape.
function MenuAcciones({ opciones }) {
  const id = useId()
  const [lugar, setLugar] = useState({})
  // Se abre hacia donde haya más pantalla, con desplazamiento propio si no entra entero.
  const ubicar = (e) => {
    const r = e.currentTarget.getBoundingClientRect()
    const arriba = r.top > window.innerHeight - r.bottom
    setLugar({ right: window.innerWidth - r.right, left: 'auto', ...(arriba ? { bottom: window.innerHeight - r.top + 4, top: 'auto' } : { top: r.bottom + 4, bottom: 'auto' }), maxHeight: (arriba ? r.top : window.innerHeight - r.bottom) - 12 })
  }
  return (
    <>
      <button type="button" popoverTarget={id} onClick={ubicar} className="btn btn-azul btn-chico">Acciones ▾</button>
      <div id={id} popover="auto" style={lugar} className="fixed m-0 min-w-44 overflow-y-auto rounded-xl border border-stone-200 bg-white p-1 shadow-xl text-left">
        {opciones.map(o => (
          <button key={o.titulo} type="button" popoverTarget={id} popoverTargetAction="hide" onClick={o.hacer}
            className={`block w-full text-left px-3 py-1.5 text-sm rounded-lg hover:bg-stone-100 ${o.rojo ? 'text-rose-600' : 'text-stone-700'}`}>{o.titulo}</button>
        ))}
      </div>
    </>
  )
}

function Pestana({ tab, addToast, usuario, confirm }) {
  const [filtros, setFiltros] = useState(() => Object.fromEntries((tab.filtros ?? []).filter(f => f.defecto !== undefined).map(f => [f.k, f.defecto])))
  const [aplicados, setAplicados] = useState(filtros)
  const [datos, setDatos] = useState(null)
  const [modal, setModal] = useState(null) // { tipo: 'crear' | 'accion' | 'ver', ... }
  const faltan = (tab.filtros ?? []).some(f => f.requerido && !aplicados[f.k])

  const cargar = useCallback(async () => {
    if (faltan) { setDatos([]); return }
    if (!tab.ruta) { setDatos([]); return }
    setDatos(null)
    try { setDatos(await api.llamar(typeof tab.ruta === "function" ? tab.ruta(aplicados) : `${tab.ruta}${api.qs(aplicados)}`)) }
    catch (err) { setDatos([]); addToast(err.message, 'error') }
  }, [tab, aplicados, faltan, addToast])
  useEffect(() => { cargar() }, [cargar])

  const filas = tab.filas ? tab.filas(datos ?? []) : primeraLista(datos)
  const resumen = datos && !Array.isArray(datos) && typeof datos === 'object' ? Object.entries(datos).filter(([, v]) => v !== null && typeof v !== 'object') : []
  const puede = (p) => !p || api.can(usuario, p)

  const ejecutar = async (a, f, valores) => {
    try {
      if (a.descargaCon) { const d = a.descargaCon(f, valores); await descargarArchivo(d.ruta, d.nombre); setModal(null); return }
      if (a.confirmar && !(await confirm(typeof a.confirmar === 'function' ? a.confirmar(f) : a.confirmar, { title: a.titulo, ...(a.titulo === 'Cancelar' && { cancelLabel: 'Volver', confirmLabel: 'Sí, cancelar' }) }))) return
      const metodo = a.metodo ?? 'POST'
      const archivo = a.campos?.find(c => c.tipo === 'archivo')
      const body = metodo === 'GET' ? undefined : a.body ? a.body(f, valores) : (a.campos ? limpiar(valores, a.campos) : undefined)
      const r = await api.llamar(a.ruta(f, valores), { method: metodo, ...(archivo ? { archivo: valores[archivo.k] } : body !== undefined && { body }) })
      if (a.despues) await a.despues(r, valores).catch(err => addToast(err.message, 'error')) // lo que sigue a la acción; si falla, ya quedó hecha y se avisa
      if (metodo !== 'GET') addToast(typeof a.mensaje === 'function' ? a.mensaje(r) : (a.mensaje ?? 'Listo.'))
      setModal(a.resultado || metodo === 'GET' ? { tipo: 'ver', datos: r, titulo: a.titulo } : null)
      if (metodo !== 'GET') cargar()
    } catch (err) { addToast(err.message, 'error') }
  }
  const abrirAccion = async (a, f) => {
    if (a.hacer) return Promise.resolve(a.hacer(f)).catch(e => addToast(e.message, 'error'))
    if (a.descarga) return descargarArchivo(a.descarga(f).ruta, a.descarga(f).nombre).catch(e => addToast(e.message, 'error'))
    if (!a.campos) return ejecutar(a, f, {})
    try {
      const detalle = a.cargar ? await a.cargar(f) : a.detalle ? await api.llamar(a.detalle(f)) : undefined
      setModal({ tipo: 'accion', a, f, inicial: a.inicial?.(f, detalle) })
    } catch (err) { addToast(err.message, 'error') }
  }
  const enviarAlta = async (c, v) => {
    try {
      const metodo = c.metodo ?? 'POST'
      const archivo = c.campos.find(x => x.tipo === 'archivo')
      const body = metodo === 'GET' ? undefined : c.armar ? c.armar(v) : limpiar(v, c.campos)
      const r = await api.llamar(typeof c.ruta === 'function' ? c.ruta(v) : c.ruta, { method: metodo, ...(archivo ? { archivo: v[archivo.k] } : body !== undefined && { body }) })
      if (c.despues) await c.despues(r, v).catch(err => addToast(err.message, 'error')) // lo que sigue al alta; si falla, el alta ya está hecha y se avisa
      if (metodo !== 'GET') addToast(typeof c.mensaje === 'function' ? c.mensaje(r) : (c.mensaje ?? 'Guardado.'))
      setModal(c.resultado || metodo === 'GET' ? { tipo: 'ver', datos: r, titulo: c.titulo } : null)
      if (metodo !== 'GET') cargar()
    } catch (err) { addToast(err.message, 'error') }
  }
  const ver = async (f) => {
    try { setModal({ tipo: 'ver', datos: await api.llamar(tab.ver.ruta(f)), titulo: tab.ver.titulo ?? 'Detalle' }) } catch (err) { addToast(err.message, 'error') }
  }

  const acciones = (tab.acciones ?? []).filter(a => puede(a.permiso))
  const hayFilaAcciones = acciones.length > 0 || tab.ver

  return (
    <div>
      {tab.ayuda && <p className="text-sm text-stone-500 mb-3">{tab.ayuda}</p>}
      <div className="flex flex-wrap items-end gap-3 mb-4">
        {(tab.filtros ?? []).map(f => (f.tipo === 'select' || f.tipo === 'item' || f.tipo === 'cliente'
          ? <Entrada key={f.k} campo={f} valor={filtros[f.k]} onChange={x => { const nuevo = { ...filtros, [f.k]: x }; setFiltros(nuevo); if (f.tipo === 'cliente') setAplicados(nuevo) }} /> // al elegir un cliente se busca solo
          : (
            <Campo key={f.k} etiqueta={f.etiqueta}>
              <input type={f.tipo ?? 'text'} value={filtros[f.k] ?? ''} onChange={e => setFiltros(x => ({ ...x, [f.k]: e.target.value }))} className="campo w-40" />
            </Campo>
          )))}
        {(tab.filtros ?? []).some(f => f.tipo !== 'cliente') && <button onClick={() => setAplicados(filtros)} className="btn btn-azul">Buscar</button>}
        <div className="ml-auto flex flex-wrap gap-2">
          {(tab.descargas ?? []).map(d => (
            <button key={d.titulo} onClick={() => descargarArchivo(d.ruta(aplicados), d.nombre).catch(e => addToast(e.message, 'error'))} className="btn bg-marca-600 hover:bg-marca-700 btn-chico">{d.titulo}</button>
          ))}
          {[].concat(tab.crear ?? []).filter(c => puede(c.permiso)).map(c => (
            <button key={c.titulo} onClick={() => (c.componente ? setModal({ tipo: 'componente', c }) : c.campos.length ? setModal({ tipo: 'crear', c }) : enviarAlta(c, {}))} className="btn btn-azul">+ {c.titulo}</button>
          ))}
        </div>
      </div>

      {resumen.length > 0 && !tab.completo && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {resumen.map(([k, v]) => <Tarjeta key={k} titulo={legible(k)} valor={typeof v === 'boolean' ? (v ? 'Sí' : 'No') : String(v)} />)}
        </div>
      )}

      {!tab.ruta ? null
        : faltan ? <p className="text-sm text-stone-500">Completá los filtros obligatorios y tocá Buscar.</p>
        : !datos ? <div className="flex justify-center py-12"><Spinner size="lg" /></div>
        : tab.completo ? <Detalle datos={tab.completo(datos)} />
        : (
          <TablaAuto
            filas={filas} ocultar={['created_at', 'updated_at', ...(tab.ocultar ?? [])]} titulos={tab.titulos} formato={tab.formato} vacio={tab.vacio ?? 'No hay registros.'}
            acciones={hayFilaAcciones ? (f => (tab.menu ? (
              <MenuAcciones opciones={[
                ...(tab.ver ? [{ titulo: 'Ver', hacer: () => ver(f) }] : []),
                ...acciones.filter(a => !a.mostrar || a.mostrar(f)).map(a => ({ titulo: a.titulo, rojo: a.estilo === 'rojo', hacer: () => abrirAccion(a, f) })),
              ]} />
            ) : (
              <>
                {tab.ver && <button onClick={() => ver(f)} className="btn btn-azul btn-chico mr-1">Ver</button>}
                {acciones.filter(a => !a.mostrar || a.mostrar(f)).map(a => (
                  <button key={a.titulo} onClick={() => abrirAccion(a, f)} className={`btn btn-chico mr-1 ${a.estilo === 'rojo' ? 'btn-rojo' : 'bg-marca-600 hover:bg-marca-700'}`}>{a.titulo}</button>
                ))}
              </>
            ))) : undefined}
          />
        )}

      {modal?.tipo === 'componente' && <modal.c.componente addToast={addToast} usuario={usuario} onClose={() => setModal(null)} onHecho={() => { setModal(null); cargar() }} />}
      {modal?.tipo === 'crear' && <Formulario titulo={modal.c.titulo} campos={modal.c.campos} onClose={() => setModal(null)} onEnviar={(v) => enviarAlta(modal.c, v)} />}
      {modal?.tipo === 'accion' && <Formulario titulo={modal.a.titulo} campos={modal.a.campos} inicial={modal.inicial} boton={modal.a.titulo} onClose={() => setModal(null)} onEnviar={(v) => ejecutar(modal.a, modal.f, v)} />}
      {modal?.tipo === 'ver' && <Modal titulo={modal.titulo} onClose={() => setModal(null)} ancho="max-w-3xl"><Detalle datos={modal.datos} /></Modal>}
    </div>
  )
}

export default function Modulo({ tabs, addToast, usuario, confirm }) {
  // Una pestaña de una función apagada no se ofrece (el servidor la rechazaría).
  const [activas, setActivas] = useState(null)
  useEffect(() => {
    if (tabs.some(t => t.funcion)) api.getFunciones().then(r => setActivas(new Set(r.funciones.filter(f => f.activa).map(f => f.id)))).catch(() => setActivas(new Set()))
  }, [tabs])
  const visibles = tabs.filter(t => (!t.permiso || api.can(usuario, t.permiso)) && (!t.funcion || activas?.has(t.funcion)))
  const [id, setId] = useState(visibles[0]?.id)
  const tab = visibles.find(t => t.id === id) ?? visibles[0]
  if (!tab) return <p className="text-stone-500 text-sm">No tenés permiso para nada de esta sección.</p>
  return (
    <div>
      {visibles.length > 1 && (
        <div className="flex flex-wrap gap-1 border-b border-stone-200 mb-4">
          {visibles.map(t => (
            <button key={t.id} onClick={() => setId(t.id)}
              className={`px-4 py-2 text-sm -mb-px border-b-2 ${tab.id === t.id ? 'border-cafe-800 text-cafe-800 font-semibold' : 'border-transparent text-stone-500 hover:text-stone-800'}`}>{t.titulo}</button>
          ))}
        </div>
      )}
      {tab.componente ? <tab.componente key={tab.id} addToast={addToast} usuario={usuario} confirm={confirm} /> : <Pestana key={tab.id} tab={tab} addToast={addToast} usuario={usuario} confirm={confirm} />}
    </div>
  )
}
