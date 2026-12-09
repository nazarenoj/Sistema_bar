import { useState, useEffect } from 'react'
import * as api from '../../api'
import DataTable from '../layout/DataTable'
import Modal from '../layout/Modal'
import BuscadorCliente from '../mesas/BuscadorCliente'
import Spinner from '../Spinner'
import { dinero, fecha } from '../../utils/formato'

// Facturación agrupada de remitos (Ventas RF27, CLI-FACT-AGRUPADA), en tres pasos dentro de la misma ventana:
// 1. elegir el cliente, 2. tildar sus remitos pendientes, 3. revisar la vista previa y emitir (o solo mirarla).
export default function FacturarRemitos({ addToast, onClose, onHecho }) {
  const [cliente, setCliente] = useState(null)
  const [remitos, setRemitos] = useState(null)
  const [marcados, setMarcados] = useState([])
  const [vista, setVista] = useState(null) // { solo, solicitud, datos }
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    setRemitos(null); setMarcados([])
    if (!cliente) return
    api.llamar(`/remitos${api.qs({ facturacion: 'pendiente', estado: 'emitido', cuenta: '1', cliente_id: cliente.id })}`)
      .then(setRemitos).catch(err => { addToast(err.message, 'error'); setRemitos([]) })
  }, [cliente, addToast])

  const alternar = (id) => setMarcados(m => (m.includes(id) ? m.filter(x => x !== id) : [...m, id]))
  const total = (remitos ?? []).filter(r => marcados.includes(r.id_global)).reduce((a, r) => a + r.total, 0)

  const revisar = async (solo) => {
    setEnviando(true)
    try {
      const datos = await api.llamar('/remitos/facturar', { method: 'POST', body: { cliente_id: cliente.id, remitos: marcados, previa: true } })
      setVista({ solo, solicitud: api.nuevaSolicitud(), datos })
    } catch (err) { addToast(err.message, 'error') }
    finally { setEnviando(false) }
  }
  const emitir = async () => {
    setEnviando(true)
    try {
      // Quien ve la vista previa acepta las diferencias que muestra: se factura con los precios de hoy (RN31).
      const r = await api.llamar('/remitos/facturar', { method: 'POST', solicitud: vista.solicitud, body: { cliente_id: cliente.id, remitos: marcados, aceptar_diferencias: vista.datos.hay_diferencias } })
      addToast(`Factura emitida por ${dinero(r.total)}.`)
      onHecho()
    } catch (err) { addToast(err.message, 'error') }
    finally { setEnviando(false) }
  }

  const columnas = [
    { key: 'sel', titulo: '', render: r => <input type="checkbox" aria-label={`Remito ${r.numero}`} checked={marcados.includes(r.id_global)} onChange={() => alternar(r.id_global)} /> },
    { key: 'numero', titulo: 'Remito' },
    { key: 'created_at', titulo: 'Fecha', render: r => fecha(r.created_at) },
    { key: 'detalle', titulo: 'Productos', render: r => r.detalle.map(l => `${l.cantidad} × ${l.nombre}`).join(', ') },
    { key: 'total', titulo: 'Total', align: 'right', render: r => dinero(r.total) },
  ]
  const cancelar = <button type="button" onClick={onClose} className="btn bg-stone-400 hover:bg-stone-500">Cancelar</button>

  const pie = vista
    ? <>
        <button type="button" onClick={() => setVista(null)} className="btn bg-stone-400 hover:bg-stone-500">Volver</button>
        {!vista.solo && <button type="button" disabled={enviando} onClick={emitir} className="btn btn-azul">{enviando ? 'Enviando…' : `Emitir factura por ${dinero(vista.datos.total)}`}</button>}
      </>
    : cliente
      ? <>
          {cancelar}
          <button type="button" disabled={!marcados.length || enviando} onClick={() => revisar(true)} className="btn bg-marca-600 hover:bg-marca-700">Solo vista previa</button>
          <button type="button" disabled={!marcados.length || enviando} onClick={() => revisar(false)} className="btn btn-azul">Facturar remitos</button>
        </>
      : cancelar

  return (
    <Modal titulo="Facturar remitos de un cliente" onClose={onClose} ancho="max-w-3xl" pie={pie}>
      {vista ? (
        <div className="space-y-3 text-sm">
          <p className="text-stone-600">
            {vista.solo ? 'Vista previa: no se emite nada.' : <>Se emite <strong>un solo comprobante</strong> a nombre de {cliente.razon_social} con estos remitos, a los precios de hoy.</>}
          </p>
          <table className="w-full">
            <thead><tr className="text-left text-stone-500 border-b"><th className="py-1">Remito</th><th className="text-right">Importe del remito</th><th className="text-right">A facturar</th><th className="text-right">Diferencia</th></tr></thead>
            <tbody>
              {vista.datos.remitos.map(r => (
                <tr key={r.remito} className="border-b border-stone-100">
                  <td className="py-1">{r.numero}</td><td className="text-right">{dinero(r.importe_remito)}</td><td className="text-right">{dinero(r.importe_a_facturar)}</td>
                  <td className={`text-right ${r.diferencia ? 'text-amber-700 font-semibold' : ''}`}>{r.diferencia ? dinero(r.diferencia) : '—'}</td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="font-semibold"><td className="pt-2" colSpan={2}>Total a facturar</td><td className="text-right pt-2">{dinero(vista.datos.total)}</td><td /></tr></tfoot>
          </table>
          {vista.datos.hay_diferencias && <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">Algunos precios cambiaron desde que se hizo el remito.{!vista.solo && ' Al emitir aceptás facturar con los precios de hoy.'}</p>}
        </div>
      ) : (
        <div className="space-y-4">
          <div>
            <p className="text-sm text-stone-600 mb-1">1. Elegí el cliente</p>
            <BuscadorCliente cliente={cliente} onElegir={setCliente} />
          </div>
          {cliente && (
            <div>
              <p className="text-sm text-stone-600 mb-1">2. Tildá los remitos que querés incluir en la factura</p>
              {remitos === null ? <div className="flex justify-center py-8"><Spinner /></div> : (
                <>
                  <DataTable filas={remitos.map(r => ({ ...r, id: r.id_global }))} columnas={columnas} vacio="Este cliente no tiene remitos pendientes de facturar." />
                  {remitos.length > 0 && (
                    <div className="flex flex-wrap items-center gap-3 mt-3">
                      <button type="button" onClick={() => setMarcados(marcados.length === remitos.length ? [] : remitos.map(r => r.id_global))} className="underline text-sm text-cafe-800">
                        {marcados.length === remitos.length ? 'Quitar todos' : 'Tildar todos'}
                      </button>
                      <span className="text-sm text-stone-600">{marcados.length} seleccionado(s) · {dinero(total)}</span>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
