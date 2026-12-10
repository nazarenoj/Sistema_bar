import { useState, useEffect, useRef } from 'react'
import useEscape from '../../hooks/useEscape'
import * as api from '../../api'
import Spinner from '../Spinner'
import BuscadorProducto from './BuscadorProducto'
import SelectorMozo from './SelectorMozo'
import CierreCuentaModal from './CierreCuentaModal'
import AccionesSilla from './AccionesSilla'
import { imprimirTicket, descargarArchivo } from '../../utils/ticket'

const formatHora = (fecha) =>
  fecha ? new Date(fecha).toLocaleString('es-AR', { hour12: false }) : '—'

export default function ModalPedido({ mesa, productos, cambio, onClose, onMesaUpdate, addToast, confirm }) {
  useEscape(onClose)
  const [localEstado, setLocalEstado] = useState(mesa.estado)
  const [ticketPendiente, setTicketPendiente] = useState(!!mesa.ticket_pendiente)
  const [cuentaData, setCuentaData]   = useState({ pedidos: [], hora_apertura: null, total_acumulado: 0 })
  const [loading, setLoading]         = useState(false)
  const [submitting, setSubmitting]   = useState(false)
  const [ticketPrompt, setTicketPrompt] = useState(null) // { titulo, url, filename, cierre, onDismiss }
  const [ticketBusy, setTicketBusy]   = useState(false)
  const [cobro, setCobro] = useState(null) // { pedido, silla } para cobrar una silla; { pedido: null } para toda la mesa
  const [facturaInfo, setFacturaInfo] = useState(null)
  const [comandaBusy, setComandaBusy] = useState(false)
  const [mozo, setMozo] = useState('')
  const [listas, setListas] = useState([]) // VEN-LISTAS apagada (o sin permiso): queda vacía y no se ofrece
  useEffect(() => { api.llamar('/listas-precio').then(l => setListas((Array.isArray(l) ? l : []).filter(x => x.activa))).catch(() => {}) }, [])
  // Precios de cada lista usada por los pedidos abiertos, para que el buscador muestre lo que se va a cobrar.
  const [preciosLista, setPreciosLista] = useState({})
  const idsListas = [...new Set(cuentaData.pedidos.map(p => p.lista_precio_id).filter(Boolean))].join(',')
  useEffect(() => {
    idsListas.split(',').filter(id => id && !preciosLista[id]).forEach(id => api.llamar(`/listas-precio/${id}/precios`)
      .then(r => setPreciosLista(a => ({ ...a, [id]: new Map(r.map(x => [x.producto_id, x.precio])) }))).catch(() => {}))
  }, [idsListas]) // eslint-disable-line react-hooks/exhaustive-deps
  const productosDe = (pedido) => {
    const m = preciosLista[pedido.lista_precio_id]
    return m ? productos.map(p => (m.has(p.id) ? { ...p, precio: m.get(p.id) } : p)) : productos
  }
  // Promociones que aplicarían hoy a cada pedido (las mismas que verá el cobro). Sin permiso de cobrar o con VEN-PROMOS apagada, no se muestran.
  const [promosPedido, setPromosPedido] = useState({})
  const firmaPedidos = cuentaData.pedidos.map(p => `${p.id}:${p.cliente_id ?? ''}:${p.items.map(i => `${i.producto_id}x${i.cantidad}`).join('.')}`).join('|')
  useEffect(() => {
    let vigente = true
    Promise.all(cuentaData.pedidos.filter(p => p.items.length).map(p => api.llamar(`/mesas/${mesa.id}/total-cobro${api.qs({ pedido_id: p.id })}`)
      .then(r => [p.id, r.promociones ?? []]).catch(() => [p.id, []])))
      .then(r => vigente && setPromosPedido(Object.fromEntries(r)))
    return () => { vigente = false }
  }, [firmaPedidos]) // eslint-disable-line react-hooks/exhaustive-deps
  const cambiarLista = async (pedido_id, lista_precio_id) => {
    try { await api.llamar(`/listas-precio/pedidos/${pedido_id}`, { method: 'PUT', body: { lista_precio_id } }); await fetchPedidosActivos(); addToast('Lista cambiada: vale para lo que agregues desde ahora.') }
    catch (err) { addToast(err.message, 'error') }
  }

  const ticketSilla = (pedido, silla) => ({
    titulo: `Silla ${silla} cobrada`,
    url: `/api/pedidos/${pedido.id}/ticket`,
    filename: `ticket-pedido-${pedido.id}.pdf`,
    cierre: false,
    onDismiss: null,
  })

  const ticketCuentaMesa = () => ({
    titulo: 'Cuenta cerrada',
    url: `/api/mesas/${mesa.id}/ticket`,
    filename: `ticket-mesa-${mesa.id}.pdf`,
    cierre: true,
    onDismiss: onClose,
  })

  // Si la mesa ya tenía un ticket pendiente de una cuenta cerrada anteriormente (por ejemplo,
  // se salió del menú sin imprimir/descargar), se vuelve a ofrecer directamente en vez de mostrar
  // la pantalla normal de pedidos, ya que no puede haber pedidos activos en ese estado.
  useEffect(() => {
    if (localEstado !== 'ocupado') return
    if (ticketPendiente) {
      setTicketPrompt(ticketCuentaMesa())
    } else {
      fetchPedidosActivos()
    }
  }, [localEstado]) // eslint-disable-line

  const fetchPedidosActivos = async () => {
    setLoading(true)
    try {
      const data = await api.getPedidosActivosMesa(mesa.id)
      setCuentaData(data)
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleAbrirPedido = async () => {
    setSubmitting(true)
    try {
      await api.abrirPedido(mesa.id, mozo)
      setLocalEstado('ocupado')
      onMesaUpdate()
      addToast('Pedido abierto.')
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleNuevoPedido = async () => {
    setSubmitting(true)
    try {
      await api.abrirPedido(mesa.id, mozo)
      await fetchPedidosActivos()
      onMesaUpdate()
      addToast('Nueva silla agregada a la mesa.')
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleAddProducto = async (pedido_id, producto_id, cantidad, serie, opciones, lote, peso) => {
    setSubmitting(true)
    try {
      const r = await api.addProductosPedido(pedido_id, [{ producto_id, cantidad, ...(peso && { peso }), ...(serie && { serie }), ...(opciones?.length && { opciones }), ...(lote && { lote_indicado: lote }) }])
      await fetchPedidosActivos()
      addToast(r.advertencias?.length ? r.advertencias.join(' ') : 'Producto añadido.')
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleEliminarPedido = async (pedido, silla) => {
    // Con algo ya enviado a cocina el motivo es obligatorio; si no, alcanza con confirmar.
    let motivo
    if (pedido.items.some(i => i.enviado_at)) {
      motivo = await confirm(`La silla ${silla} tiene productos ya enviados a cocina. Motivo para eliminarla:`, { title: 'Eliminar silla', confirmLabel: 'Eliminar', input: {} })
      if (!motivo) return
    } else if (!(await confirm(`¿Eliminar la silla ${silla}? Esta acción no se puede deshacer.`, { title: 'Eliminar silla' }))) return
    setSubmitting(true)
    try {
      const result = await api.eliminarPedido(pedido.id, motivo)
      addToast(`Silla ${silla} eliminada.`)
      if (result.mesa_liberada) {
        setLocalEstado('libre')
        if (mesa.virtual) onClose()
      } else {
        await fetchPedidosActivos()
      }
      onMesaUpdate()
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const modificarItem = async (pedido_id, item, cambio) => {
    setSubmitting(true)
    try {
      await api.llamar(`/pedidos/${pedido_id}/productos/${item.id}`, { method: 'PATCH', body: cambio })
      await fetchPedidosActivos()
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleObservacion = async (pedido_id, item) => {
    const observaciones = await confirm(`Aclaración para "${item.nombre}" (ej. sin azúcar). Vacío la quita.`, { title: 'Observaciones', confirmLabel: 'Guardar', danger: false, input: { valor: item.observaciones ?? '', opcional: true } })
    if (observaciones !== false) await modificarItem(pedido_id, item, { observaciones })
  }

  const handleEliminarItem = async (pedido_id, item) => {
    let motivo
    if (item.enviado_at) {
      motivo = await confirm(`"${item.nombre}" ya se envió a cocina. Motivo para quitarlo:`, { title: 'Cancelar producto', confirmLabel: 'Quitar', cancelLabel: 'Volver', input: {} })
      if (!motivo) return
    }
    setSubmitting(true)
    try {
      await api.eliminarItemPedido(pedido_id, item.id, motivo)
      await fetchPedidosActivos()
      addToast('Producto quitado del pedido.')
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleItemEntregado = async (pedido_id, item_id, entregado) => {
    setSubmitting(true)
    try {
      await api.marcarItemEntregado(pedido_id, item_id, entregado)
      await fetchPedidosActivos()
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleToggleSillaEntregado = async (pedido_id, entregado) => {
    setSubmitting(true)
    try {
      await api.marcarPedidoEntregado(pedido_id, entregado)
      await fetchPedidosActivos()
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  // Confirma al backend que el ticket se imprimió/descargó: recién ahí la mesa pasa a libre.
  const confirmarLiberacionMesa = async () => {
    try {
      await api.confirmarTicketMesa(mesa.id)
      setTicketPendiente(false)
      setLocalEstado('libre')
      onMesaUpdate()
      if (mesa.virtual) onClose()
    } catch (err) {
      addToast(err.message, 'error')
    }
  }

  const handleImprimirTicket = async () => {
    setTicketBusy(true)
    try {
      await imprimirTicket(ticketPrompt.url)
      if (ticketPrompt.cierre) await confirmarLiberacionMesa()
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setTicketBusy(false)
    }
  }

  const handleDescargarTicket = async () => {
    setTicketBusy(true)
    try {
      await descargarArchivo(ticketPrompt.url, ticketPrompt.filename)
      if (ticketPrompt.cierre) await confirmarLiberacionMesa()
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setTicketBusy(false)
    }
  }

  // Cuando ya hay factura fiscal aprobada, la URL del ticket devuelve ese PDF por defecto;
  // este botón pide explícitamente el ticket interno no fiscal (?tipo=interno) para uso de
  // mostrador/cocina, sin afectar el flujo de liberación de la mesa.
  const handleDescargarTicketInterno = async () => {
    setTicketBusy(true)
    try {
      await descargarArchivo(`${ticketPrompt.url}?tipo=interno`, `interno-${ticketPrompt.filename}`)
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setTicketBusy(false)
    }
  }

  // Al cerrar una silla el modal sigue abierto y el prompt se descarta solo; al cerrar toda la
  // cuenta, la mesa queda ocupada con el ticket pendiente y el usuario puede salir del menú sin
  // imprimir/descargar (se le va a volver a ofrecer la próxima vez que abra esta mesa).
  const cerrarTicketPrompt = () => {
    const prompt = ticketPrompt
    setTicketPrompt(null)
    prompt?.onDismiss?.()
  }

  // La comanda (para cocina/barra) se puede imprimir en cualquier momento con la cuenta abierta,
  // a diferencia del ticket que solo está disponible al cerrar silla/cuenta.
  const handleImprimirComanda = async () => {
    setComandaBusy(true)
    try {
      // Primero entra en la pantalla de cocina lo que todavía no se envió; después se imprime la comanda de la mesa.
      try {
        const r = await api.llamar('/comandas/enviar', { method: 'POST', body: { mesa_id: mesa.id } })
        addToast(r.omitidos?.length ? `Enviado a cocina, salvo: ${r.omitidos.map(o => o.nombre).join(', ')} (falta elegir opciones).` : 'Enviado a cocina.', r.omitidos?.length ? 'error' : 'success')
        await Promise.all(r.comandas.map(c => api.llamar(`/comandas/${c.id}/impresa`, { method: 'POST' })))
        await fetchPedidosActivos()
      } catch (err) {
        if (!/No hay ítems nuevos/.test(err.message)) throw err
      }
      await imprimirTicket(`/api/mesas/${mesa.id}/comanda`)
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setComandaBusy(false)
    }
  }

  // Clave de cada cobro (la mesa o una silla): se mantiene mientras no haya respuesta definitiva, así el doble clic cobra una sola vez.
  const solicitudes = useRef({})
  const handleConfirmarCierre = async (body) => {
    const { pedido, silla } = cobro
    const destino = pedido?.id ?? 'mesa'
    const solicitud = (solicitudes.current[destino] ??= api.nuevaSolicitud())
    setSubmitting(true)
    try {
      const result = pedido ? await api.cerrarPedidoIndividual(pedido.id, body, solicitud) : await api.cerrarCuenta(mesa.id, body, solicitud)
      delete solicitudes.current[destino]
      setCobro(null)
      setFacturaInfo(result.factura)
      addToast(`${pedido ? `Silla ${silla} cobrada` : result.cambio ? 'Cambio registrado' : 'Cuenta cerrada'} · Total: $${Number(result.total_acumulado).toFixed(2)}`)
      if (result.cambio?.nota_credito && result.cambio.nota_credito.estado !== 'aprobada') addToast('La nota de crédito quedó pendiente: reintentala desde Facturación.', 'error')
      const gift = result.gift_cards && { codigos: result.gift_cards, url: `/api/ventas/${result.venta_id_global}/gift-cards/ticket` }
      onMesaUpdate()
      if (result.ticket_pendiente) {
        // Era lo último abierto: la mesa sigue ocupada hasta imprimir o descargar el ticket.
        setTicketPendiente(true)
        setTicketPrompt({ ...(pedido ? { ...ticketSilla(pedido, silla), cierre: true, onDismiss: onClose } : ticketCuentaMesa()), gift })
      } else {
        setTicketPrompt({ ...ticketSilla(pedido, silla), gift })
        await fetchPedidosActivos()
      }
    } catch (err) {
      // Con una respuesta definitiva la próxima vez es otra operación (clave nueva); con la respuesta perdida se reintenta con la misma.
      if (err.status) delete solicitudes.current[destino]
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReintentarFactura = async () => {
    if (!facturaInfo) return
    setSubmitting(true)
    try {
      const result = await api.reintentarFactura(facturaInfo.id)
      setFacturaInfo(result.factura)
      addToast(
        result.factura.estado === 'aprobada'
          ? `Factura emitida · CAE ${result.factura.cae}`
          : 'ARCA sigue sin responder. Podés reintentar más tarde desde Facturación.',
        result.factura.estado === 'aprobada' ? 'success' : 'error'
      )
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const isLibre = localEstado === 'libre'
  const headerBg = isLibre ? 'bg-emerald-500' : 'bg-rose-500'
  const hayItems = cuentaData.pedidos.some(p => p.items.length > 0)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="animate-fade-in bg-white rounded-2xl shadow-2xl w-full max-w-xl mx-4 overflow-hidden max-h-[90vh] flex flex-col">

        {/* Header */}
        <div className={`${headerBg} p-6 text-white transition-colors duration-500 shrink-0`}>
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest opacity-75">{mesa.virtual ? 'Sin salón' : 'Mesa'}</p>
              <p className="text-5xl font-black leading-none">{mesa.numero_mesa_grupo ?? mesa.numero_mesa}</p>
              <span className={`mt-2 inline-block text-xs font-bold px-2.5 py-0.5 rounded-full
                ${isLibre ? 'bg-emerald-600' : 'bg-rose-600'}`}>
                {ticketPendiente ? 'ticket pendiente' : localEstado}
              </span>
              {!isLibre && cuentaData.hora_apertura && (
                <p className="mt-2 text-xs opacity-90">Mesa abierta desde: {formatHora(cuentaData.hora_apertura)}</p>
              )}
              {cambio && <p className="mt-2 text-sm font-semibold">Devuelve ${cambio.valor.toFixed(2)}: agregá lo que se lleva y tocá «Cerrar Cuenta».</p>}
            </div>
            <button onClick={onClose}
              className="p-2 rounded-full hover:bg-white/20 transition text-xl leading-none mt-1">✕</button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto">

          {/* ── LIBRE ── */}
          {isLibre && (
            <div className="text-center py-10">
              <div className="text-6xl mb-4">🍽️</div>
              <p className="text-stone-500 mb-4 text-sm">Esta mesa está libre y disponible.</p>
              <div className="mb-4"><SelectorMozo valor={mozo} onChange={setMozo} /></div>
              <button onClick={handleAbrirPedido} disabled={submitting}
                className="bg-emerald-500 text-white px-10 py-3 rounded-xl font-bold text-lg
                  hover:bg-emerald-600 active:scale-95 transition-all disabled:opacity-50">
                {submitting ? 'Abriendo…' : '🛎 Abrir Pedido'}
              </button>
            </div>
          )}

          {/* ── OCUPADO ── */}
          {!isLibre && (
            <>
              {loading ? (
                <div className="flex justify-center py-12"><Spinner /></div>
              ) : (
                <>
                  <div className="space-y-4 mb-4">
                    {cuentaData.pedidos.map((pedido, idx) => (
                      <div key={pedido.id} className="rounded-xl border overflow-hidden">
                        <div className="bg-stone-50 px-4 py-2 flex justify-between items-center text-xs">
                          <span className="font-bold text-stone-500 uppercase tracking-wider">
                            Silla {idx + 1}
                          </span>
                          <div className="flex items-center gap-3">
                            <label className="flex items-center gap-1.5 text-stone-500 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={!!pedido.entregado}
                                disabled={submitting || pedido.items.length === 0}
                                onChange={(e) => handleToggleSillaEntregado(pedido.id, e.target.checked)}
                              />
                              Entregado
                            </label>
                            <span className="text-stone-400">{formatHora(pedido.fecha_creacion)}</span>
                          </div>
                        </div>

                        {pedido.items.length === 0 ? (
                          <p className="text-stone-400 text-center py-4 text-sm">Sin productos aún.</p>
                        ) : (
                          <div className="max-h-40 overflow-y-auto">
                            <table className="w-full text-sm">
                              <tbody className="divide-y">
                                {pedido.items.map(item => (
                                  <tr key={item.id} className="hover:bg-stone-50">
                                    <td className="text-center pl-3 pr-1 py-2">
                                      <input
                                        type="checkbox"
                                        checked={!!item.entregado}
                                        disabled={submitting}
                                        title="Entregado"
                                        onChange={(e) => handleToggleItemEntregado(pedido.id, item.id, e.target.checked)}
                                      />
                                    </td>
                                    <td className="px-3 py-2 font-medium text-stone-800">
                                      {item.nombre}
                                      {item.lista && <span className="block text-xs text-stone-400">Lista: {item.lista}</span>}
                                      {item.lote_indicado && <span className="block text-xs text-stone-500">Lote {item.lote_indicado}</span>}
                                      {item.modificadores?.length > 0 && <span className="block text-xs text-stone-500">{item.modificadores.map(m => m.nombre).join(', ')}</span>}
                                      {item.alergenos?.length > 0 && <span className="block text-xs text-amber-700">Contiene: {item.alergenos.map(a => a.nombre).join(', ')}</span>}
                                      {item.alergenos_pendientes && <span className="block text-xs italic text-amber-700">Alérgenos derivados pendientes de calcular</span>}
                                      {item.observaciones && <span className="block text-xs italic text-stone-500">“{item.observaciones}”</span>}
                                      {item.enviado_at
                                        ? <span className="block text-xs text-amber-600">En cocina</span>
                                        : <button type="button" disabled={submitting} onClick={() => handleObservacion(pedido.id, item)} className="block text-xs underline text-cafe-800">{item.observaciones ? 'Editar nota' : '+ Nota'}</button>}
                                    </td>
                                    <td className="text-center px-3 py-2 text-stone-500 whitespace-nowrap">
                                      {!item.enviado_at && !item.serie && !item.peso && <button type="button" aria-label="Una unidad menos" disabled={submitting || item.cantidad <= 1} onClick={() => modificarItem(pedido.id, item, { cantidad: item.cantidad - 1 })} className="px-2 rounded border border-stone-300 mr-1 disabled:opacity-30">−</button>}
                                      {item.peso ? `${Number(item.peso)} ${item.unidad ?? 'kg'}` : `×${item.cantidad}`}
                                      {!item.enviado_at && !item.serie && !item.peso && <button type="button" aria-label="Una unidad más" disabled={submitting} onClick={() => modificarItem(pedido.id, item, { cantidad: item.cantidad + 1 })} className="px-2 rounded border border-stone-300 ml-1">+</button>}
                                    </td>
                                    <td className="text-right px-4 py-2 font-semibold">
                                      ${Number(item.subtotal).toFixed(2)}
                                    </td>
                                    <td className="text-center pr-2">
                                      <button
                                        onClick={() => handleEliminarItem(pedido.id, item)}
                                        disabled={submitting}
                                        title="Quitar producto"
                                        className="text-stone-300 hover:text-rose-600 transition disabled:opacity-30 disabled:cursor-not-allowed">
                                        ✕
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}

                        <div className="px-4 py-2 bg-stone-50 flex justify-between text-sm border-t">
                          <span className="text-stone-500">Subtotal pedido</span>
                          <span className="font-bold text-stone-700">${Number(pedido.subtotal).toFixed(2)}</span>
                        </div>

                        <div className="p-3 border-t">
                          {promosPedido[pedido.id]?.length > 0 && <p className="text-xs text-emerald-700 mb-2">🏷 Promoción: {promosPedido[pedido.id].map(x => `${x.nombre} −$${Number(x.importe).toFixed(2)}`).join(', ')}</p>}
                          {listas.length > 1 && (
                            <label className="flex items-center gap-2 text-xs text-stone-500 mb-2">Lista de precios
                              <select value={pedido.lista_precio_id ?? ''} onChange={e => cambiarLista(pedido.id, Number(e.target.value))} className="campo">
                                {!pedido.lista_precio_id && <option value="">Precio base</option>}
                                {listas.map(l => <option key={l.id} value={l.id}>{l.nombre}</option>)}
                              </select>
                            </label>
                          )}
                          <BuscadorProducto
                            productos={productosDe(pedido)}
                            disabled={submitting}
                            onAdd={(producto_id, cantidad, serie, opciones, lote, peso) => handleAddProducto(pedido.id, producto_id, cantidad, serie, opciones, lote, peso)}
                          />
                        </div>

                        <div className="px-3 pb-3 flex gap-2">
                          <button
                            onClick={() => setCobro({ pedido, silla: idx + 1 })}
                            disabled={submitting || pedido.items.length === 0}
                            className="flex-1 bg-rose-50 text-rose-600 border border-rose-200 py-2 rounded-lg
                              text-xs font-bold hover:bg-rose-100 transition
                              disabled:opacity-40 disabled:cursor-not-allowed">
                            💳 Cobrar esta silla
                          </button>
                          <button
                            onClick={() => handleEliminarPedido(pedido, idx + 1)}
                            disabled={submitting}
                            title="Eliminar silla"
                            className="px-3 py-2 rounded-lg text-xs font-bold text-stone-500 border border-stone-200
                              hover:bg-stone-100 hover:text-rose-600 transition disabled:opacity-40 disabled:cursor-not-allowed">
                            🗑
                          </button>
                        </div>
                        <AccionesSilla mesa={mesa} pedido={pedido} sillas={cuentaData.pedidos} disabled={submitting} addToast={addToast}
                          onCambio={async () => { await fetchPedidosActivos(); onMesaUpdate() }} />
                      </div>
                    ))}
                  </div>

                  {!mesa.virtual && <button onClick={handleNuevoPedido} disabled={submitting}
                    className="w-full mb-3 border-2 border-dashed border-arena-300 text-cafe-800
                      py-2.5 rounded-xl font-semibold text-sm hover:bg-marca-50 transition disabled:opacity-50">
                    + Agregar otra silla a esta mesa
                  </button>}

                  <button onClick={handleImprimirComanda} disabled={comandaBusy || !hayItems}
                    className="w-full mb-4 border-2 border-amber-300 text-amber-700 bg-amber-50
                      py-2.5 rounded-xl font-semibold text-sm hover:bg-amber-100 transition
                      disabled:opacity-40 disabled:cursor-not-allowed">
                    {comandaBusy ? '⏳ Generando…' : '🧾 Enviar a cocina e imprimir comanda'}
                  </button>

                  {/* Total */}
                  <div className="flex justify-between items-center bg-stone-50 border rounded-xl px-4 py-3 mb-4">
                    <span className="text-sm font-semibold text-stone-600">Total Acumulado</span>
                    <span className="text-2xl font-black text-rose-600">
                      ${Number(cuentaData.total_acumulado).toFixed(2)}
                    </span>
                  </div>

                  {/* Close account */}
                  <button onClick={() => setCobro({ pedido: null })}
                    disabled={submitting || !hayItems}
                    className="w-full bg-rose-600 text-white py-3.5 rounded-xl font-bold text-lg
                      hover:bg-rose-700 active:scale-[.99] transition-all
                      disabled:opacity-40 disabled:cursor-not-allowed">
                    {submitting ? '⏳ Procesando…' : '💳 Cerrar Cuenta'}
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {cobro && (
        <CierreCuentaModal
          mesaId={mesa.id}
          pedidoId={cobro.pedido?.id}
          titulo={cobro.pedido ? `Cobrar silla ${cobro.silla}` : 'Cerrar cuenta'}
          clienteInicial={(() => { const p = cobro.pedido ?? cuentaData.pedidos.find(x => x.cliente_id); return p?.cliente_id ? { id: p.cliente_id, razon_social: p.cliente } : null })()}
          cambio={cambio}
          submitting={submitting}
          onCancel={() => setCobro(null)}
          onConfirm={handleConfirmarCierre}
        />
      )}

      {ticketPrompt && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50"
          onClick={(e) => e.target === e.currentTarget && cerrarTicketPrompt()}
        >
          <div className="animate-fade-in bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm mx-4 text-center">
            <div className="text-5xl mb-3">🧾</div>
            <p className="font-bold text-stone-800 mb-1">{ticketPrompt.titulo}</p>

            {facturaInfo && (
              facturaInfo.estado === 'aprobada' ? (
                <p className="text-xs text-emerald-600 font-semibold mb-3">
                  ✅ Factura emitida · CAE {facturaInfo.cae}
                </p>
              ) : (
                <div className="text-xs text-amber-600 font-semibold mb-3">
                  <p>
                    ⚠ La factura quedó {facturaInfo.estado === 'rechazada' ? 'rechazada' : 'pendiente'}
                    {' '}(ARCA no respondió o rechazó el comprobante). El ticket de abajo es el respaldo no fiscal.
                  </p>
                  <button onClick={handleReintentarFactura} disabled={submitting}
                    className="mt-1 underline hover:no-underline disabled:opacity-50">
                    Reintentar factura
                  </button>
                </div>
              )
            )}

            <p className="text-sm text-stone-500 mb-6">
              {ticketPrompt.cierre
                ? 'La mesa va a seguir ocupada hasta que imprimas o descargues el ticket.'
                : '¿Querés imprimir o descargar el ticket?'}
            </p>
            <div className="flex flex-col gap-2">
              {ticketPrompt.gift && (
                <>
                  {ticketPrompt.gift.codigos.map(g => <p key={g.codigo} className="text-sm">Gift card ${Number(g.importe).toFixed(2)}: <b className="font-mono">{g.codigo}</b></p>)}
                  <button onClick={() => imprimirTicket(ticketPrompt.gift.url).catch(err => addToast(err.message, 'error'))}
                    className="bg-marca-600 text-white py-2.5 rounded-xl font-semibold hover:bg-marca-700 transition">
                    🎁 Imprimir gift card
                  </button>
                </>
              )}
              <button onClick={handleImprimirTicket} disabled={ticketBusy}
                className="bg-cafe-800 text-white py-2.5 rounded-xl font-semibold
                  hover:bg-cafe-700 transition disabled:opacity-50">
                🖨 Imprimir ticket
              </button>
              <button onClick={handleDescargarTicket} disabled={ticketBusy}
                className="bg-stone-100 text-stone-700 py-2.5 rounded-xl font-semibold
                  hover:bg-stone-200 transition disabled:opacity-50">
                ⬇ Descargar PDF
              </button>
              {facturaInfo?.estado === 'aprobada' && (
                <button onClick={handleDescargarTicketInterno} disabled={ticketBusy}
                  className="bg-stone-100 text-stone-700 py-2.5 rounded-xl font-semibold
                    hover:bg-stone-200 transition disabled:opacity-50">
                  🧾 Descargar ticket no fiscal
                </button>
              )}
              <button onClick={cerrarTicketPrompt}
                className="text-stone-400 text-sm py-1 hover:text-stone-600 transition">
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
