import { useState, useEffect, useCallback } from 'react'
import * as api from '../../api'
import DataTable from '../layout/DataTable'
import FiltroSucursal from '../layout/FiltroSucursal'
import Modal, { Campo, Tarjeta } from '../layout/Modal'
import Spinner from '../Spinner'
import AvisoVentas, { veTodasLasVentas } from './AvisoVentas'
import FiltrosVentas from './FiltrosVentas'
import GraficosVentas from './GraficosVentas'
import ReporteVentasModal from './ReporteVentasModal'
import RemitosPendientes from './RemitosPendientes'
import FormaReintegro, { reintegroDe } from './FormaReintegro'
import ModalPedido from '../mesas/ModalPedido'
import ConfirmDialog from '../ConfirmDialog'
import useConfirm from '../../hooks/useConfirm'
import { dinero, fecha, nombreMesa, numeroComprobante } from '../../utils/formato'
import { imprimirTicket, descargarArchivo } from '../../utils/ticket'
import { Detalle } from '../layout/Modulo'

const ESTADOS = { cerrada: ['Cerrada', 'bg-marca-600'], devuelta_parcial: ['Devuelta parcial', 'bg-amber-500'], anulada: ['Anulada', 'bg-rose-400'] }
const FILTROS_VACIOS = { desde: '', hasta: '', estado: '', mesa: '', usuario: '' } // el resto de los filtros vive en FiltrosVentas
const textoComprobante = (v) => (v.numero ? numeroComprobante(v.punto_venta, v.numero) : v.numero_no_fiscal ? `NF ${v.numero_no_fiscal}` : 'Sin comprobante')

export default function RegistroVentas({ addToast, usuario }) {
  const [filtros, setFiltros] = useState(FILTROS_VACIOS)
  const [aplicados, setAplicados] = useState(FILTROS_VACIOS)
  const [pagina, setPagina] = useState(1)
  const [datos, setDatos] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [detalle, setDetalle] = useState(null)
  const [devolucion, setDevolucion] = useState(null) // { motivo, reingreso } mientras se completa el formulario
  const [devoluciones, setDevoluciones] = useState([])
  const [canje, setCanje] = useState(null) // { mesa, productos, cambio } mientras se arma lo que el cliente se lleva
  const [graficos, setGraficos] = useState(false)
  const [reporteFacturadas, setReporteFacturadas] = useState(false)
  const [conItems, setConItems] = useState(true)

  const cargar = useCallback(async () => {
    setCargando(true)
    try { setDatos(await api.llamar(`/ventas${api.qs({ ...aplicados, page: pagina })}`)) }
    catch (err) { addToast(err.message, 'error') }
    finally { setCargando(false) }
  }, [aplicados, pagina, addToast])
  useEffect(() => { cargar() }, [cargar])

  const [otraVenta, setOtraVenta] = useState('')
  const buscarOtra = (e) => { e.preventDefault(); if (otraVenta.trim()) abrir({ id_global: otraVenta.trim() }, true) }
  const buscar = (e) => { e.preventDefault(); setPagina(1); setAplicados(filtros) }
  const limpiar = () => { setFiltros(FILTROS_VACIOS); setPagina(1); setAplicados(FILTROS_VACIOS) }
  const exportar = async (formato) => {
    try { await descargarArchivo(`/api/ventas/exportar${api.qs({ ...aplicados, formato, items: conItems ? '1' : '' })}`, `registro-ventas.${formato}`) }
    catch (err) { addToast(err.message, 'error') }
  }
  const { confirm, confirmState, resolveConfirm } = useConfirm()
  // La reimpresión se registra recién cuando la salida se completó (RN22, EX14).
  const reimprimir = async (formato) => {
    const id = detalle.id_global
    const motivo = await confirm('Motivo de la reimpresión (puede quedar vacío si tu local no lo exige).', { title: 'Reimprimir comprobante', confirmLabel: 'Continuar', danger: false, input: { opcional: true } })
    if (motivo === false) return
    const url = `/api/ventas/${id}/comprobante?formato=${formato === 'ticket' ? 'ticket' : 'a4'}`
    try {
      if (formato === 'pdf') await descargarArchivo(url, `venta-${id}.pdf`)
      else {
        await imprimirTicket(url)
        if (!(await confirm('¿Salió bien la impresión? Si no, no se registra y podés bajar el PDF.', { title: 'Reimpresión', confirmLabel: 'Sí, salió', danger: false }))) return
      }
      await api.llamar(`/ventas/${id}/reimpresiones`, { method: 'POST', body: { formato, motivo } })
      setDetalle(await api.llamar(`/ventas/${id}`))
    } catch (err) {
      addToast(err.message, 'error')
      if (!/datos de emisión/.test(err.message)) return
      // Comprobante incompleto: se ofrece recuperarlo desde ARCA (EX16).
      if (!(await confirm('¿Buscar en ARCA los datos que faltan? Si no hay conexión, se avisa al administrador.', { title: 'Comprobante incompleto', confirmLabel: 'Recuperar', danger: false }))) return
      try {
        await api.llamar(`/ventas/${id}/comprobante/recuperar`, { method: 'POST' })
        addToast('Datos recuperados. Ya podés reimprimirlo.')
      } catch (e) { addToast(e.message, 'error') }
    }
  }

  const abrir = async (v, otraSucursal = false) => {
    try {
      setDetalle(await api.llamar(`/ventas/${v.id_global}${otraSucursal ? '?otra_sucursal=1' : ''}`)); setDevolucion(null)
      setDevoluciones(await api.llamar(`/devoluciones${api.qs({ venta: v.id_global })}`).catch(() => []))
    } catch (err) { addToast(err.message, 'error') }
  }
  const devolverTodo = async (e) => {
    e.preventDefault()
    try {
      const items = Object.entries(devolucion.cantidades ?? {}).filter(([, c]) => Number(c) > 0).map(([linea, c]) => ({ linea: Number(linea), cantidad: Number(c) }))
      if (devolucion.parcial && !items.length) return addToast('Indicá la cantidad a devolver de al menos un producto.', 'error')
      if (devolucion.cambio) return await empezarCambio(items)
      await api.llamar('/devoluciones', { method: 'POST', body: { venta_id_global: detalle.id_global, motivo: devolucion.motivo, reingreso: devolucion.reingreso, ...reintegroDe(devolucion), ...(detalle.cliente_id && { cliente_id: detalle.cliente_id }), ...(devolucion.parcial ? { items } : { todo: true }) } })
      addToast(devolucion.parcial ? 'Devolución registrada.' : 'Venta anulada y devolución registrada.')
      setDetalle(null); cargar()
    } catch (err) { addToast(err.message, 'error') }
  }
  // Devolución con cambio: se abre una venta de mostrador para lo que se lleva; al cobrarla se registra también la devolución.
  const empezarCambio = async (items) => {
    const valor = items.reduce((a, { linea, cantidad }) => { const l = detalle.detalle[linea]; return a + cantidad * l.precio_unitario - (l.importe_descuento ?? 0) * cantidad / l.cantidad }, 0)
    const productos = await api.getProductos()
    const p = await api.llamar('/pedidos', { method: 'POST', body: { modalidad: 'mostrador', referencia: 'Cambio' } })
    setCanje({
      productos,
      mesa: { id: p.mesa_id, numero_mesa: 'Cambio', estado: 'ocupado', ticket_pendiente: false, virtual: true },
      cambio: { venta_id_global: detalle.id_global, motivo: devolucion.motivo, reingreso: devolucion.reingreso, items, valor: Math.round(valor * 100) / 100, pagos: detalle.pagos },
    })
    setDetalle(null)
  }
  const set = (k) => (e) => setFiltros(f => ({ ...f, [k]: e.target.value }))

  const columnas = [
    ...(aplicados.sucursal ? [{ key: 'sucursal', titulo: 'Sucursal' }] : []),
    { key: 'created_at', titulo: 'Fecha', render: v => fecha(v.created_at) },
    { key: 'numero_mesa', titulo: 'Mesa', render: v => nombreMesa(v.numero_mesa, v.canal) },
    { key: 'comprobante', titulo: 'Comprobante', valor: textoComprobante, render: textoComprobante },
    { key: 'formas_nombres', titulo: 'Forma de pago', render: v => v.formas_nombres || '—' },
    { key: 'usuario', titulo: 'Usuario' },
    { key: 'total', titulo: 'Total', align: 'right', render: v => dinero(v.total) },
    { key: 'estado', titulo: 'Estado', align: 'center', render: v => { const [t, c] = ESTADOS[v.estado] ?? [v.estado, 'bg-stone-400']; return <span className={`etiqueta ${c}`}>{t}</span> } },
  ]

  return (
    <div>
      <AvisoVentas />
      <div className="flex flex-wrap gap-2 mb-4">
        <button type="button" onClick={() => setGraficos(g => !g)} aria-pressed={graficos} className="btn btn-azul">📈 Gráficos de ventas</button>
        {api.can(usuario, 'ventas.historial.exportar') && <button type="button" onClick={() => setReporteFacturadas(true)} className="btn btn-azul">📊 Reporte de ventas facturadas</button>}
      </div>
      {graficos && <GraficosVentas addToast={addToast} />}
      {usuario?.sucursales?.length > 1 && (
        <form onSubmit={buscarOtra} className="flex gap-2 items-end mb-3">
          <Campo etiqueta="Venta de otra sucursal (para devolverla acá): ID de la venta"><input value={otraVenta} onChange={e => setOtraVenta(e.target.value)} placeholder="Por ejemplo SUC02-01J…" className="campo w-72" /></Campo>
          <button className="btn btn-azul">Abrir</button>
        </form>
      )}
      <form onSubmit={buscar} className="grid grid-cols-2 md:grid-cols-6 gap-3 items-end mb-4">
        {veTodasLasVentas(usuario) && <FiltroSucursal usuario={usuario} value={filtros.sucursal} onChange={v => setFiltros(f => ({ ...f, sucursal: v }))} />}
        <Campo etiqueta="Desde"><input type="date" value={filtros.desde} onChange={set('desde')} className="campo w-full" /></Campo>
        <Campo etiqueta="Hasta"><input type="date" value={filtros.hasta} onChange={set('hasta')} className="campo w-full" /></Campo>
        <Campo etiqueta="Estado">
          <select value={filtros.estado} onChange={set('estado')} className="campo w-full">
            <option value="">Todos</option>
            {Object.entries(ESTADOS).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Mesa"><input value={filtros.mesa} onChange={set('mesa')} className="campo w-full" /></Campo>
        <Campo etiqueta="Usuario"><input value={filtros.usuario} onChange={set('usuario')} className="campo w-full" /></Campo>
        <FiltrosVentas filtros={filtros} set={set} />
        <div className="flex gap-2">
          <button className="btn btn-azul">Buscar</button>
          <button type="button" onClick={limpiar} className="btn bg-stone-400 hover:bg-stone-500">Limpiar</button>
        </div>
      </form>

      {datos && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <Tarjeta titulo="Ventas" valor={datos.totales.cantidad} />
          <Tarjeta titulo="Total vendido" valor={dinero(datos.totales.total)} nota="neto de devoluciones" />
          {datos.totales.por_forma_pago.map(p => <Tarjeta key={p.forma} titulo={p.nombre} valor={dinero(p.total)} />)}
        </div>
      )}

      {aplicados.remitos_pendientes && <RemitosPendientes filtros={aplicados} addToast={addToast} />}

      <div className="flex gap-2 mb-3">
        {['csv', 'xlsx', 'pdf'].map(f => <button key={f} onClick={() => exportar(f)} className="btn bg-marca-600 hover:bg-marca-700 btn-chico uppercase">{f}</button>)}
        <label className="flex items-center gap-1.5 text-sm ml-2"><input type="checkbox" checked={conItems} onChange={e => setConItems(e.target.checked)} />Incluir detalle de ítems</label>
      </div>

      {cargando && !datos ? <div className="flex justify-center py-16"><Spinner size="lg" /></div> : (
        <>
          <DataTable
            filas={(datos?.ventas ?? []).map(v => ({ ...v, id: v.id_global }))} columnas={columnas} vacio="No hay ventas con esos filtros."
            acciones={v => (!aplicados.sucursal || v.sucursal_id === usuario?.sucursal?.id
              ? <button onClick={() => abrir(v)} className="btn btn-azul btn-chico">Ver</button>
              : <span className="text-xs text-stone-400">Se ve entrando a {v.sucursal}</span>)}
          />
          {datos && datos.total_paginas > 1 && (
            <div className="flex items-center justify-center gap-3 mt-3 text-sm text-stone-600">
              <button disabled={pagina === 1} onClick={() => setPagina(p => p - 1)} className="paginador rounded-lg">« Más recientes</button>
              <span>Página {datos.page} de {datos.total_paginas}</span>
              <button disabled={pagina >= datos.total_paginas} onClick={() => setPagina(p => p + 1)} className="paginador rounded-lg">Anteriores »</button>
            </div>
          )}
        </>
      )}

      {detalle && (
        <Modal titulo={`Venta · ${fecha(detalle.created_at)}`} onClose={() => setDetalle(null)}>
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2 items-center">
              <span className={`etiqueta ${(ESTADOS[detalle.estado] ?? [0, 'bg-stone-400'])[1]}`}>{(ESTADOS[detalle.estado] ?? [detalle.estado])[0]}</span>
              {detalle.pendiente_de_costo && <span className="etiqueta bg-amber-500">Costo pendiente</span>}
              <span className="text-stone-500">{detalle.id_global}</span>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-1 text-stone-600">
              <p>Apertura de mesa: <strong>{fecha(detalle.apertura_mesa)}</strong></p>
              <p>Cierre de mesa: <strong>{detalle.cierre_mesa ? fecha(detalle.cierre_mesa) : 'sigue abierta'}</strong></p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => reimprimir('ticket')} className="btn btn-azul btn-chico">Reimprimir ticket</button>
              <button type="button" onClick={() => reimprimir('a4')} className="btn btn-azul btn-chico">Reimprimir A4</button>
              <button type="button" onClick={() => reimprimir('pdf')} className="btn bg-stone-400 hover:bg-stone-500 btn-chico">Copia en PDF</button>
            </div>
            <table className="w-full">
              <thead><tr className="text-left text-stone-500 border-b"><th className="py-1">Producto</th><th className="text-right">Cant.</th><th className="text-right">Precio</th><th className="text-right">Subtotal</th></tr></thead>
              <tbody>
                {detalle.detalle.map((l, i) => (
                  <tr key={i} className="border-b border-stone-100">
                    <td className="py-1">{l.nombre}{l.serie && <span className="text-xs text-stone-500"> · serie {l.serie}</span>}{l.importe_descuento > 0 && <span className="block text-xs text-emerald-600">Descuento −{dinero(l.importe_descuento)}</span>}{l.importe_descuento < 0 && <span className="block text-xs text-amber-700">Recargo +{dinero(-l.importe_descuento)}</span>}</td>
                    <td className="text-right">{l.cantidad}</td>
                    <td className="text-right">{dinero(l.precio_unitario)}</td>
                    <td className="text-right">{dinero(l.cantidad * l.precio_unitario - (l.importe_descuento ?? 0))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div>
              <p className="font-semibold text-stone-700 mb-1">Pagos</p>
              {detalle.pagos.map((p, i) => <p key={i} className="flex justify-between"><span>{p.nombre}{p.moneda ? ` (${p.moneda})` : ''}</span><span>{dinero(p.importe)}</span></p>)}
              <p className="flex justify-between font-semibold border-t mt-1 pt-1"><span>Total</span><span>{dinero(detalle.total)}</span></p>
              {detalle.devuelto > 0 && <p className="flex justify-between text-rose-500"><span>Devuelto</span><span>−{dinero(detalle.devuelto)}</span></p>}
            </div>
            {detalle.gift_cards?.length > 0 && (
              <div>
                <p className="font-semibold text-stone-700 mb-1">Gift cards</p>
                {detalle.gift_cards.map(g => <p key={g.codigo} className="flex justify-between gap-3"><span className="font-mono">{g.codigo}</span><span>{dinero(g.importe)} · {g.estado}</span></p>)}
                {api.can(usuario, 'ventas.cuenta.cobrar') && detalle.gift_cards.some(g => g.estado !== 'anulada') && <button onClick={() => imprimirTicket(`/api/ventas/${detalle.id_global}/gift-cards/ticket`).catch(err => addToast(err.message, 'error'))} className="underline text-cafe-800 mt-1">Imprimir gift card</button>}
              </div>
            )}
            {devoluciones.length > 0 && <div><p className="font-semibold text-stone-700 mb-1">Devoluciones</p><Detalle datos={devoluciones} /></div>}
            {api.can(usuario, 'ventas.devoluciones.crear') && detalle.estado !== 'anulada' && (
              devolucion === null
                ? <div className="flex gap-2"><button onClick={() => setDevolucion({ motivo: '', reingreso: 'reingreso', parcial: false })} className="btn btn-rojo">Anular toda la venta</button><button onClick={() => setDevolucion({ motivo: '', reingreso: 'reingreso', parcial: true, cantidades: {} })} className="btn bg-amber-500 hover:bg-amber-600">Devolver productos</button>{api.can(usuario, 'ventas.cuenta.cobrar') && <button onClick={() => setDevolucion({ motivo: '', reingreso: 'reingreso', parcial: true, cambio: true, cantidades: {} })} className="btn btn-azul">Cambiar productos</button>}</div>
                : (
                  <form onSubmit={devolverTodo} className="grid grid-cols-2 gap-3 border-t pt-3">
                    {devolucion.parcial && (
                      <div className="col-span-2 space-y-1">
                        <p className="text-sm text-stone-600">Cantidad a devolver de cada producto:</p>
                        {detalle.detalle.map((l, i) => (
                          <label key={i} className="flex items-center justify-between gap-3 text-sm">
                            <span>{l.nombre} <span className="text-stone-400">(vendidos: {l.cantidad})</span></span>
                            <input type="number" min="0" max={l.cantidad} step="any" value={devolucion.cantidades[i] ?? ''} onChange={e => setDevolucion({ ...devolucion, cantidades: { ...devolucion.cantidades, [i]: e.target.value } })} className="campo w-24" />
                          </label>
                        ))}
                      </div>
                    )}
                    <Campo etiqueta="Motivo" className="col-span-2"><input required value={devolucion.motivo} onChange={e => setDevolucion({ ...devolucion, motivo: e.target.value })} className="campo w-full" /></Campo>
                    <Campo etiqueta="Mercadería"><select value={devolucion.reingreso} onChange={e => setDevolucion({ ...devolucion, reingreso: e.target.value })} className="campo w-full"><option value="reingreso">Vuelve al stock</option><option value="merma">Se da de baja (merma)</option></select></Campo>
                    {!devolucion.cambio && <FormaReintegro pagos={detalle.pagos} devolucion={devolucion} onChange={setDevolucion} />}
                    <div className="flex items-end gap-2"><button className="btn btn-rojo">{devolucion.cambio ? 'Elegir lo que se lleva' : 'Confirmar'}</button><button type="button" onClick={() => setDevolucion(null)} className="btn bg-stone-400 hover:bg-stone-500">Cancelar</button></div>
                  </form>
                )
            )}
            {detalle.reimpresiones?.length > 0 && <p className="text-xs text-stone-500">Reimpresiones: {detalle.reimpresiones.length}</p>}
          </div>
        </Modal>
      )}
      {reporteFacturadas && <ReporteVentasModal addToast={addToast} onClose={() => setReporteFacturadas(false)} />}
      {canje && <ModalPedido mesa={canje.mesa} productos={canje.productos} cambio={canje.cambio} onClose={() => { setCanje(null); cargar() }} onMesaUpdate={cargar} addToast={addToast} confirm={confirm} />}
      <ConfirmDialog state={confirmState} onResolve={resolveConfirm} />
    </div>
  )
}
