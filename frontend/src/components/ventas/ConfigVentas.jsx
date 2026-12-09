import { useState, useEffect, useCallback } from 'react'
import * as api from '../../api'
import TablaAuto from '../layout/TablaAuto'
import Modal, { Campo } from '../layout/Modal'
import Spinner from '../Spinner'
import { dinero, dia } from '../../utils/formato'
import { Lista, Precios, Promocion } from './ListasPromos'

const PESTANAS = [['formas', 'Formas de pago', '/formas-pago'], ['listas', 'Listas de precio', '/listas-precio'], ['promos', 'Promociones', '/promociones'], ['uso', 'Uso de promociones', '/promociones/informe']]
const OCULTAR = ['created_at', 'updated_at', 'config_version', 'items', 'promocion_id']

function FormaPago({ forma, onClose, onGuardado, addToast }) {
  const [f, setF] = useState({ codigo: '', nombre: '', requiere_referencia: false, admite_vuelto: false, orden: 0, moneda: 'ARS', activa: true, ...forma })
  const [monedas, setMonedas] = useState([])
  useEffect(() => { api.llamar('/monedas').then(m => setMonedas(m.filter(x => x.activa || x.es_local || x.codigo === forma?.moneda))).catch(() => setMonedas([])) }, [forma])
  const inicial = Number(forma?.ajuste_porcentaje ?? 0)
  const [ajuste, setAjuste] = useState({ tipo: inicial > 0 ? 'recargo' : inicial < 0 ? 'descuento' : '', valor: inicial ? Math.abs(inicial) : '' })
  const guardar = async (e) => {
    e.preventDefault()
    const body = { nombre: f.nombre, requiere_referencia: !!f.requiere_referencia, admite_vuelto: !!f.admite_vuelto, orden: Number(f.orden) || 0, moneda: f.moneda, activa: !!f.activa,
      ajuste_porcentaje: ajuste.tipo ? (ajuste.tipo === 'descuento' ? -1 : 1) * Number(ajuste.valor) : 0 }
    const enviar = (b) => api.llamar(forma ? `/formas-pago/${forma.id}` : '/formas-pago', { method: forma ? 'PUT' : 'POST', body: forma ? b : { ...b, codigo: f.codigo } })
    try {
      try { await enviar(body); addToast('Forma de pago guardada.') } catch (err) {
        // En divisa, la caja de destino se asigna después de crear la forma: se guarda desactivada y se activa al asignarla.
        if (forma || err.codigo !== 'SIN_DESTINO_EN_MONEDA') throw err
        await enviar({ ...body, activa: false })
        addToast(`Forma creada desactivada: asigná su caja en ${f.moneda} en Finanzas › Destinos de cobro y activala acá.`, 'info')
      }
      onGuardado()
    } catch (err) { addToast(err.message, 'error') }
  }
  const marca = (k, t) => <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!f[k]} onChange={e => setF({ ...f, [k]: e.target.checked })} className="accent-cafe-800" /> {t}</label>
  return (
    <Modal titulo={forma ? 'Editar forma de pago' : 'Nueva forma de pago'} onClose={onClose} ancho="max-w-md">
      <form onSubmit={guardar} className="space-y-3">
        {!forma && <Campo etiqueta="Código (minúsculas, sin espacios)"><input required pattern="[a-z0-9_]{2,50}" value={f.codigo} onChange={e => setF({ ...f, codigo: e.target.value })} className="campo w-full" /></Campo>}
        <Campo etiqueta="Nombre"><input required value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} className="campo w-full" /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Moneda">
            <select value={f.moneda} onChange={e => setF({ ...f, moneda: e.target.value })} className="campo w-full">
              {(monedas.length ? monedas : [{ codigo: f.moneda, nombre: f.moneda }]).map(m => <option key={m.codigo} value={m.codigo}>{m.codigo} - {m.nombre}</option>)}
            </select>
          </Campo>
          {forma && <Campo etiqueta="Posición al cobrar (menor va primero)"><input type="number" value={f.orden} onChange={e => setF({ ...f, orden: e.target.value })} className="campo w-full" /></Campo>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Al cobrar con esta forma">
            <select value={ajuste.tipo} onChange={e => setAjuste({ ...ajuste, tipo: e.target.value })} className="campo w-full">
              <option value="">Sin recargo ni descuento</option><option value="recargo">Recargo</option><option value="descuento">Descuento</option>
            </select>
          </Campo>
          {ajuste.tipo && <Campo etiqueta="Porcentaje (%)"><input type="number" required min="0.01" max={ajuste.tipo === 'descuento' ? 99.99 : 100} step="0.01" value={ajuste.valor} onChange={e => setAjuste({ ...ajuste, valor: e.target.value })} className="campo w-full" /></Campo>}
        </div>
        {marca('requiere_referencia', 'Pide referencia (ej. número de operación)')}
        {marca('admite_vuelto', 'Admite vuelto')}
        {forma && marca('activa', 'Activa')}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn bg-stone-400 hover:bg-stone-500">Cancelar</button>
          <button className="btn btn-azul">Guardar</button>
        </div>
      </form>
    </Modal>
  )
}

export default function ConfigVentas({ addToast, usuario, confirm }) {
  const [pestana, setPestana] = useState('formas')
  const [datos, setDatos] = useState(null)
  const [modal, setModal] = useState(null)
  const puedeEditar = api.can(usuario, 'ventas.catalogo.editar')
  const puedePromos = api.can(usuario, 'ventas.promociones.gestionar')
  const [fechas, setFechas] = useState({ desde: '', hasta: '' }) // filtro del informe de uso
  const consulta = new URLSearchParams(Object.entries(fechas).filter(([, v]) => v)).toString()
  const ruta = PESTANAS.find(p => p[0] === pestana)[2] + (pestana === 'uso' && consulta ? `?${consulta}` : '')

  const cargar = useCallback(async () => {
    setDatos(null)
    try { setDatos(await api.llamar(ruta)) } catch (err) { setDatos([]); addToast(err.message, 'error') }
  }, [ruta, addToast])
  useEffect(() => { cargar() }, [cargar])

  const alternar = async (url, body) => {
    try { await api.llamar(url, { method: 'PUT', body }); cargar() } catch (err) { addToast(err.message, 'error') }
  }

  const filas = Array.isArray(datos) ? datos : (datos?.items ?? [])
  return (
    <div>
      <div className="flex flex-wrap gap-1 border-b border-stone-200 mb-4">
        {PESTANAS.map(([id, t]) => (
          <button key={id} onClick={() => setPestana(id)}
            className={`px-4 py-2 text-sm -mb-px border-b-2 ${pestana === id ? 'border-cafe-800 text-cafe-800 font-semibold' : 'border-transparent text-stone-500 hover:text-stone-800'}`}>{t}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-end justify-end gap-2 mb-3">
        {pestana === 'uso' && ['desde', 'hasta'].map(k => <Campo key={k} etiqueta={k === 'desde' ? 'Desde' : 'Hasta'}><input type="date" value={fechas[k]} onChange={e => setFechas(x => ({ ...x, [k]: e.target.value }))} className="campo" /></Campo>)}
        {pestana === 'formas' && puedeEditar && <button onClick={() => setModal({ tipo: 'forma', valor: null })} className="btn btn-azul">+ Nueva forma de pago</button>}
        {pestana === 'listas' && puedeEditar && <button onClick={() => setModal({ tipo: 'lista' })} className="btn btn-azul">+ Nueva lista</button>}
        {pestana === 'promos' && puedePromos && <button onClick={() => setModal({ tipo: 'promo' })} className="btn btn-azul">+ Nueva promoción</button>}
      </div>
      {!datos ? <div className="flex justify-center py-12"><Spinner size="lg" /></div> : (
        <TablaAuto
          filas={filas} ocultar={OCULTAR} vacio="No hay registros."
          titulos={{ ajuste_porcentaje: 'Recargo / descuento', importe_descontado: 'Descontado', veces: 'Veces aplicada' }}
          formato={{ vigente_desde: f => dia(f.vigente_desde), vigente_hasta: f => dia(f.vigente_hasta), precio: f => dinero(f.precio), importe_descontado: f => dinero(f.importe_descontado),
            ajuste_porcentaje: f => { const p = Number(f.ajuste_porcentaje); return p ? `${p > 0 ? 'Recargo' : 'Descuento'} ${Math.abs(p)} %` : '—' } }}
          acciones={pestana === 'formas' && puedeEditar ? (f => <button onClick={() => setModal({ tipo: 'forma', valor: f })} className="btn btn-azul btn-chico">Editar</button>)
            : pestana === 'listas' && puedeEditar ? (f => <>
              {!f.es_base && <button onClick={() => setModal({ tipo: 'precios', valor: f })} className="btn btn-azul btn-chico mr-1">Precios</button>}
              <button onClick={() => alternar(`/listas-precio/${f.id}/activa`, { activa: !f.activa })} className="btn bg-marca-600 hover:bg-marca-700 btn-chico">{f.activa ? 'Desactivar' : 'Activar'}</button>
            </>)
            : pestana === 'promos' && puedePromos ? (f => <>
              <button onClick={() => setModal({ tipo: 'promo', valor: f })} className="btn btn-azul btn-chico mr-1">Editar</button>
              <button onClick={() => alternar(`/promociones/${f.id}/solo-socios`, { solo_socios: !f.solo_socios })} className="btn bg-marca-600 hover:bg-marca-700 btn-chico mr-1">{f.solo_socios ? 'Para todos' : 'Solo socios'}</button>
              <button onClick={() => alternar(`/promociones/${f.id}/pausa`, { pausada: f.estado !== 'pausada' })} className="btn bg-marca-600 hover:bg-marca-700 btn-chico">{f.estado === 'pausada' ? 'Reanudar' : 'Pausar'}</button>
            </>)
            : undefined}
        />
      )}
      {modal?.tipo === 'forma' && <FormaPago forma={modal.valor} onClose={() => setModal(null)} addToast={addToast} onGuardado={() => { setModal(null); cargar() }} />}
      {modal?.tipo === 'lista' && <Lista onClose={() => setModal(null)} addToast={addToast} onGuardado={() => { setModal(null); cargar() }} />}
      {modal?.tipo === 'precios' && <Precios lista={modal.valor} onClose={() => setModal(null)} addToast={addToast} />}
      {modal?.tipo === 'promo' && <Promocion promo={modal.valor} onClose={() => setModal(null)} addToast={addToast} confirm={confirm} onGuardado={() => { setModal(null); cargar() }} />}
    </div>
  )
}
