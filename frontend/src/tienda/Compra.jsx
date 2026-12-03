import { useState, useEffect, useRef } from 'react'
import { dinero, clave, Aviso, Texto } from './comun'

export function Carrito({ api, ir, carrito, setCarrito }) {
  const [error, setError] = useState('')
  const [cupon, setCupon] = useState('')
  if (!carrito?.lineas.length) return <div><p className="text-stone-500 mb-3">Tu carrito está vacío.</p><button onClick={() => ir('catalogo')} className="btn btn-azul">Ver el catálogo</button></div>
  const cambiar = async (ruta, method, body) => {
    setError('')
    try { setCarrito(await api(`/carrito/${carrito.token}${ruta}`, { method, body })) } catch (e) { setError(e.message) }
  }
  return (
    <div className="max-w-xl space-y-3">
      {carrito.avisos?.map((a, i) => <p key={i} className="text-sm bg-amber-100 text-amber-900 rounded-lg px-3 py-2">{a.mensaje}</p>)}
      <ul className="bg-white border border-stone-200 rounded-xl divide-y">
        {carrito.lineas.map(l => (
          <li key={l.linea} className="p-3 flex items-center gap-3">
            <div className="flex-1">
              <p className="font-semibold">{l.titulo}</p>
              <p className="text-xs text-stone-500">{[...l.opciones.map(o => o.nombre), l.observaciones, ...(l.promociones ?? []).map(p => p.nombre)].filter(Boolean).join(' · ')}</p>
            </div>
            <input aria-label={`Cantidad de ${l.titulo}`} type="number" min="0" step="any" defaultValue={l.cantidad} key={l.cantidad} onBlur={e => Number(e.target.value) > 0 && Number(e.target.value) !== l.cantidad && cambiar(`/items/${l.linea}`, 'PUT', { cantidad: Number(e.target.value) })} className="campo w-20" />
            <span className="w-24 text-right">{dinero(l.importe)}</span>
            <button aria-label={`Quitar ${l.titulo}`} onClick={() => cambiar(`/items/${l.linea}`, 'DELETE')} className="text-rose-600">✕</button>
          </li>
        ))}
      </ul>
      {carrito.cupon ? (
        <p className="text-sm">Cupón {carrito.cupon.codigo} <button onClick={() => cambiar('/cupon', 'DELETE')} className="underline">quitar</button></p>
      ) : (
        <form onSubmit={e => { e.preventDefault(); cambiar('/cupon', 'PUT', { codigo: cupon.trim() }) }} className="flex gap-2">
          <input aria-label="Cupón" placeholder="Cupón de descuento" value={cupon} onChange={e => setCupon(e.target.value)} className="campo" />
          <button disabled={!cupon.trim()} className="btn btn-verde">Aplicar</button>
        </form>
      )}
      {(carrito.descuento + carrito.descuento_promos) > 0 && <p className="text-right text-sm">Descuentos: −{dinero(carrito.descuento + carrito.descuento_promos)}</p>}
      <p className="text-right text-xl font-semibold">Total: {dinero(carrito.total)}</p>
      <Aviso error={error} />
      <div className="flex justify-between"><button onClick={() => ir('catalogo')} className="underline text-sm">Seguir comprando</button><button onClick={() => ir('checkout')} className="btn btn-azul">Continuar compra</button></div>
    </div>
  )
}

const MEDIOS = [['pasarela', 'Pagar online (Mercado Pago)'], ['transferencia', 'Transferencia'], ['pago_al_retirar', 'Pago al retirar'], ['efectivo_contra_entrega', 'Efectivo al recibir (delivery)'], ['cuenta_corriente', 'Cuenta corriente'], ['canje', 'Vale, gift card o puntos']]
const IVA = ['Responsable Inscripto', 'Monotributo', 'Exento', 'No Categorizado']

export function Checkout({ api, ir, carrito, refrescar }) {
  const [f, setF] = useState({ nombre: '', email: '', telefono: '', factura: 'consumidor_final', dni: '', cuit: '', razon_social: '', condicion_iva: IVA[0], domicilio: '', tipo: 'retiro', modalidad: 'barra', calle: '', codigo_postal: '', localidad: '', referencia: '', fecha: '', programado: '', medio: 'pasarela', canje_codigo: '', canje_importe: '', puntos: false, terminos: false, alergenos: false })
  const [resumen, setResumen] = useState(null)
  const [franjas, setFranjas] = useState([])
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const solicitud = useRef(clave()) // la misma en los reintentos: un doble clic no crea dos pedidos
  const set = (k) => (v) => setF(x => ({ ...x, [k]: v }))
  const sel = (k) => (e) => set(k)(e.target.value)
  useEffect(() => { if (api.guardado('cuenta')) api('/cuenta').then(c => setF(x => ({ ...x, nombre: c.nombre, email: c.email, telefono: c.telefono ?? '' }))).catch(() => {}) }, [api])

  const entrega = { tipo: f.tipo, ...(f.tipo === 'retiro' ? { modalidad: f.modalidad } : { calle: f.calle, codigo_postal: f.codigo_postal, localidad: f.localidad, referencia: f.referencia }), ...(f.programado && { programado: Number(f.programado) }) }
  const entregaClave = JSON.stringify(entrega)
  useEffect(() => {
    if (!carrito) return
    const t = setTimeout(() => api('/checkout/resumen', { method: 'POST', body: { carrito: carrito.token, entrega: JSON.parse(entregaClave) } })
      .then(r => { setResumen(r); setError('') }).catch(e => { setResumen(null); setError(e.message) }), 400)
    return () => clearTimeout(t)
  }, [api, carrito, entregaClave])
  useEffect(() => {
    if (!f.fecha || !carrito) return setFranjas([])
    api(`/entrega/franjas?fecha=${f.fecha}&carrito=${carrito.token}`).then(setFranjas).catch(e => setError(e.message))
  }, [api, carrito, f.fecha])

  if (!carrito) return <p className="text-stone-500">Tu carrito está vacío.</p>
  const confirmar = async (e) => {
    e.preventDefault(); setEnviando(true); setError('')
    try {
      const p = await api('/checkout', { method: 'POST', solicitud: solicitud.current, body: {
        carrito: carrito.token, contacto: { nombre: f.nombre, email: f.email, telefono: f.telefono },
        facturacion: f.factura === 'factura_a' ? { tipo: 'factura_a', cuit: f.cuit, razon_social: f.razon_social, condicion_iva: f.condicion_iva, domicilio: f.domicilio } : { tipo: 'consumidor_final', ...(f.dni && { dni: f.dni }) },
        entrega, medio_pago: f.medio, total_confirmado: resumen.total, acepta_terminos: f.terminos, acepta_alergenos: f.alergenos,
        ...((f.canje_codigo || f.puntos) && { canje: { ...(f.canje_codigo && { codigo: f.canje_codigo.trim() }), ...(f.puntos && { puntos: true }), importe: Number(f.canje_importe || resumen.total) } }),
      } })
      api.guardar('carrito', null)
      ir('pedido', { id: p.id_global, email: p.email })
      refrescar()
    } catch (err) {
      setError(err.message)
      if (err.resumen) setResumen(err.resumen) // el total cambió: se muestra y se vuelve a confirmar
      solicitud.current = clave()
    } finally { setEnviando(false) }
  }
  return (
    <form onSubmit={confirmar} className="max-w-xl space-y-4">
      <button type="button" onClick={() => ir('carrito')} className="text-sm underline">← Volver al carrito</button>
      <fieldset className="space-y-2"><legend className="font-titulo text-xl">Tus datos</legend>
        <Texto etiqueta="Nombre" valor={f.nombre} onChange={set('nombre')} required maxLength={100} />
        <Texto etiqueta="Correo" type="email" valor={f.email} onChange={set('email')} required />
        <Texto etiqueta="Teléfono" type="tel" valor={f.telefono} onChange={set('telefono')} />
      </fieldset>
      <fieldset className="space-y-2"><legend className="font-titulo text-xl">Entrega</legend>
        <select aria-label="Tipo de entrega" value={f.tipo} onChange={sel('tipo')} className="campo"><option value="retiro">Retiro en el local</option><option value="delivery">Delivery</option></select>
        {f.tipo === 'retiro'
          ? <select aria-label="Dónde retirás" value={f.modalidad} onChange={sel('modalidad')} className="campo ml-2"><option value="barra">En la barra</option><option value="vitrina">En la vitrina</option></select>
          : <><Texto etiqueta="Calle y número" valor={f.calle} onChange={set('calle')} required /><Texto etiqueta="Código postal" valor={f.codigo_postal} onChange={set('codigo_postal')} required /><Texto etiqueta="Localidad" valor={f.localidad} onChange={set('localidad')} /><Texto etiqueta="Referencia" valor={f.referencia} onChange={set('referencia')} /></>}
        <Texto etiqueta="Programar para otro momento (opcional)" type="date" valor={f.fecha} onChange={v => setF(x => ({ ...x, fecha: v, programado: '' }))} />
        {f.fecha && <select aria-label="Horario" value={f.programado} onChange={sel('programado')} className="campo"><option value="">{franjas.length ? 'Elegí el horario' : 'Sin horarios disponibles'}</option>{franjas.map(x => <option key={x.desde_ms} value={x.desde_ms}>{x.hora}</option>)}</select>}
      </fieldset>
      <fieldset className="space-y-2"><legend className="font-titulo text-xl">Factura</legend>
        <select aria-label="Tipo de factura" value={f.factura} onChange={sel('factura')} className="campo"><option value="consumidor_final">Consumidor final</option><option value="factura_a">Factura A</option></select>
        {f.factura === 'consumidor_final' ? <Texto etiqueta="DNI (si el importe lo exige)" inputMode="numeric" valor={f.dni} onChange={set('dni')} /> : <>
          <Texto etiqueta="CUIT" inputMode="numeric" valor={f.cuit} onChange={set('cuit')} required />
          <Texto etiqueta="Razón social" valor={f.razon_social} onChange={set('razon_social')} required />
          <select aria-label="Condición frente al IVA" value={f.condicion_iva} onChange={sel('condicion_iva')} className="campo">{IVA.map(v => <option key={v}>{v}</option>)}</select>
          <Texto etiqueta="Domicilio fiscal" valor={f.domicilio} onChange={set('domicilio')} />
        </>}
      </fieldset>
      <fieldset className="space-y-2"><legend className="font-titulo text-xl">Pago</legend>
        <select aria-label="Medio de pago" value={f.medio} onChange={sel('medio')} className="campo">{MEDIOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <Texto etiqueta="Código de vale o gift card (opcional)" valor={f.canje_codigo} onChange={set('canje_codigo')} />
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={f.puntos} onChange={e => set('puntos')(e.target.checked)} />Usar mis puntos (con sesión iniciada)</label>
        {(f.canje_codigo || f.puntos) && <Texto etiqueta="Importe a canjear (vacío = todo)" type="number" min="0" step="0.01" valor={f.canje_importe} onChange={set('canje_importe')} />}
      </fieldset>
      {resumen && (
        <div className="bg-white border border-stone-200 rounded-xl p-3 text-sm">
          {resumen.lineas.map(l => <p key={l.linea} className="flex justify-between"><span>{l.cantidad} × {l.titulo}</span><span>{dinero(l.importe)}</span></p>)}
          {(resumen.descuento + resumen.descuento_promos) > 0 && <p className="flex justify-between"><span>Descuentos</span><span>−{dinero(resumen.descuento + resumen.descuento_promos)}</span></p>}
          <p className="flex justify-between"><span>Envío</span><span>{resumen.envio ? dinero(resumen.envio) : 'Sin cargo'}</span></p>
          <p className="flex justify-between text-lg font-semibold"><span>Total</span><span>{dinero(resumen.total)}</span></p>
        </div>
      )}
      {resumen?.requiere_aceptar_alergenos && <label className="flex gap-2 text-sm text-amber-800"><input type="checkbox" required checked={f.alergenos} onChange={e => set('alergenos')(e.target.checked)} />Leí que mi pedido contiene: {resumen.alergenos.map(a => a.nombre ?? a).join(', ')}</label>}
      <label className="flex gap-2 text-sm"><input type="checkbox" required checked={f.terminos} onChange={e => set('terminos')(e.target.checked)} />Acepto los términos y condiciones</label>
      <Aviso error={error} />
      <button disabled={enviando || !resumen} className="btn btn-azul">{enviando ? 'Confirmando…' : 'Confirmar pedido'}</button>
    </form>
  )
}
