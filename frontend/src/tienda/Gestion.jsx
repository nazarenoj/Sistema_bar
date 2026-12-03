import { useState, useEffect, useCallback } from 'react'
import { dinero, clave, Aviso, Texto } from './comun'

const palabra = (s) => String(s ?? '').replace(/_/g, ' ')
const fechaHora = (ms) => new Date(ms).toLocaleString('es-AR', { dateStyle: 'short', timeStyle: 'short' })

// Seguimiento, pago, cancelación, arrepentimiento y diferencia de peso de un pedido (RF10, RF15, RF29).
export function Pedido({ api, id: inicial, email: correo }) {
  const parametros = new URLSearchParams(window.location.search)
  const aceptar = window.location.pathname.endsWith('/aceptar-diferencia')
  const [id, setId] = useState(inicial ?? '')
  const [email, setEmail] = useState(correo ?? parametros.get('email') ?? '')
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [motivo, setMotivo] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const ruta = `/pedidos/${encodeURIComponent(id.trim())}`
  const traer = useCallback(async () => {
    setError('')
    try { setP(await api(`/pedidos/${encodeURIComponent(id.trim())}?email=${encodeURIComponent(email)}`)) } catch (e) { setP(null); setError(e.message) }
  }, [api, id, email])
  useEffect(() => { if (inicial) traer() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const hacer = async (accion, body, mensaje) => {
    setOcupado(true); setError(''); setOk('')
    try {
      const r = await api(`${ruta}/${accion}`, { method: 'POST', body: { email, ...body }, solicitud: clave() })
      if (r.url) return window.location.assign(r.url) // la pasarela de pago
      setOk(r.codigo ? `${mensaje} Código: ${r.codigo}` : r.mensaje ?? mensaje); await traer()
    } catch (e) { setError(e.message) } finally { setOcupado(false) }
  }
  return (
    <div className="max-w-xl space-y-3">
      <h2 className="font-titulo text-2xl">Mi pedido</h2>
      <form onSubmit={e => { e.preventDefault(); traer() }} className="space-y-2">
        <Texto etiqueta="Código del pedido" valor={id} onChange={setId} required />
        <Texto etiqueta="Correo con el que compraste" type="email" valor={email} onChange={setEmail} />
        <button className="btn btn-azul">Buscar</button>
      </form>
      <Aviso error={error} /><Aviso ok={ok} />
      {aceptar && (
        <div className="bg-amber-100 rounded-xl p-3 space-y-2">
          <p className="text-sm">El peso final de tu pedido cambió el importe. ¿Aceptás la diferencia?</p>
          <button disabled={ocupado} onClick={() => hacer('aceptar-diferencia', { token: parametros.get('token'), acepta: true }, 'Aceptaste la diferencia.')} className="btn btn-verde mr-2">Aceptar</button>
          <button disabled={ocupado} onClick={() => hacer('aceptar-diferencia', { token: parametros.get('token'), acepta: false }, 'Rechazaste la diferencia.')} className="btn btn-rojo">Rechazar</button>
        </div>
      )}
      {p && (
        <>
          <div className="bg-white border border-stone-200 rounded-xl p-3 text-sm space-y-1">
            <p className="text-lg font-semibold">Estado: {palabra(p.estado)}{p.numero_retiro ? ` · retiro N.º ${p.numero_retiro}` : ''}</p>
            <p className="text-stone-500">Guardá este código: {p.id_global}</p>
            {p.programado_ms && <p>Entrega: {fechaHora(p.programado_ms)}</p>}
            {p.lineas.map(l => <p key={l.linea} className="flex justify-between"><span>{l.cantidad} × {l.titulo}</span><span>{dinero(l.importe)}</span></p>)}
            <p className="flex justify-between font-semibold"><span>Total</span><span>{dinero(p.total)}</span></p>
            {p.motivo_cancelacion && <p>Motivo: {p.motivo_cancelacion}</p>}
          </div>
          {p.estado === 'pendiente_pago' && (
            <div className="flex flex-wrap gap-2">
              {p.medio_pago === 'pasarela' && <button disabled={ocupado} onClick={() => hacer('pagar', {}, 'Cobro abierto.')} className="btn btn-azul">Pagar ahora</button>}
              <button disabled={ocupado} onClick={() => hacer('renovar-reserva', {}, 'Renovamos la reserva de tus productos.')} className="btn btn-verde">Renovar la reserva</button>
              <button disabled={ocupado} onClick={() => hacer('abandonar', {}, 'Pedido abandonado.')} className="btn btn-rojo">Abandonar</button>
            </div>
          )}
          {!['cancelado', 'devuelto'].includes(p.estado) && (
            <div className="border-t border-stone-200 pt-3 space-y-2">
              <Texto etiqueta="Motivo (opcional)" valor={motivo} onChange={setMotivo} maxLength={255} />
              <button disabled={ocupado} onClick={() => hacer('cancelar', { ...(motivo && { motivo }) }, 'Pedido cancelado.')} className="btn btn-rojo mr-2">Cancelar el pedido</button>
              <button disabled={ocupado} onClick={() => hacer('arrepentimiento', { ...(motivo && { motivo }) }, 'Registramos tu arrepentimiento.')} className="btn btn-rojo">Arrepentimiento de compra</button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export function Cuenta({ api, refrescar }) {
  const [modo, setModo] = useState('ingresar')
  const [cuenta, setCuenta] = useState(null)
  const [f, setF] = useState({ nombre: '', email: '', password: '', telefono: '', token: '' })
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const set = (k) => (v) => setF(x => ({ ...x, [k]: v }))
  const cargar = useCallback(() => { if (api.guardado('cuenta')) api('/cuenta').then(c => { setCuenta(c); setF(x => ({ ...x, nombre: c.nombre, telefono: c.telefono ?? '' })) }).catch(e => setError(e.message)) }, [api])
  useEffect(cargar, [cargar])
  const enviar = async (e) => {
    e.preventDefault(); setError(''); setOk('')
    const post = (ruta, body) => api(ruta, { method: 'POST', body })
    try {
      if (cuenta) { setCuenta(await api('/cuenta', { method: 'PUT', body: { nombre: f.nombre, telefono: f.telefono } })); return setOk('Datos guardados.') }
      if (modo === 'recuperar') { const r = await post('/cuenta/recuperar', { email: f.email }); setModo('restablecer'); return setOk(r.mensaje) }
      if (modo === 'restablecer') { await post('/cuenta/restablecer', { token: f.token.trim(), password: f.password }); setModo('ingresar'); return setOk('Contraseña cambiada: ya podés entrar.') }
      if (modo === 'registro') await post('/cuenta/registro', { nombre: f.nombre, email: f.email, password: f.password, telefono: f.telefono })
      const s = await post('/cuenta/ingresar', { email: f.email, password: f.password })
      api.guardar('cuenta', s.token); setCuenta(s.cuenta); setF(x => ({ ...x, nombre: s.cuenta.nombre, telefono: s.cuenta.telefono ?? '', password: '' }))
      const carrito = api.guardado('carrito')
      if (carrito) { await api(`/carrito/${carrito}/asociar`, { method: 'POST', body: {} }); refrescar() }
    } catch (err) { setError(err.message) }
  }
  const titulos = { ingresar: 'Ingresar', registro: 'Crear cuenta', recuperar: 'Recuperar contraseña', restablecer: 'Elegir contraseña nueva' }
  return (
    <form onSubmit={enviar} className="max-w-sm space-y-3">
      <h2 className="font-titulo text-2xl">{cuenta ? `Hola, ${cuenta.nombre}` : titulos[modo]}</h2>
      {(cuenta || modo === 'registro') && <><Texto etiqueta="Nombre" valor={f.nombre} onChange={set('nombre')} required /><Texto etiqueta="Teléfono" type="tel" valor={f.telefono} onChange={set('telefono')} /></>}
      {!cuenta && modo !== 'restablecer' && <Texto etiqueta="Correo" type="email" valor={f.email} onChange={set('email')} required />}
      {!cuenta && modo === 'restablecer' && <Texto etiqueta="Código que te llegó por correo" valor={f.token} onChange={set('token')} required />}
      {!cuenta && modo !== 'recuperar' && <Texto etiqueta="Contraseña (8 caracteres o más)" type="password" autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'} minLength={modo === 'ingresar' ? undefined : 8} valor={f.password} onChange={set('password')} required />}
      <Aviso error={error} /><Aviso ok={ok} />
      <button className="btn btn-azul">{cuenta ? 'Guardar' : titulos[modo]}</button>
      {cuenta
        ? <button type="button" onClick={() => { api.guardar('cuenta', null); setCuenta(null) }} className="block text-sm underline">Cerrar sesión</button>
        : <div className="flex gap-3 text-sm">{['ingresar', 'registro', 'recuperar'].filter(m => m !== modo).map(m => <button type="button" key={m} onClick={() => { setModo(m); setError(''); setOk('') }} className="underline">{titulos[m]}</button>)}</div>}
    </form>
  )
}

export function Reservas({ api, ir }) {
  const [tipo, setTipo] = useState('mesa')
  const [cupos, setCupos] = useState({ turnos: [] })
  const [articulos, setArticulos] = useState([])
  const [f, setF] = useState({ nombre: '', email: '', telefono: '', fecha: '', personas: 2, turno: '', producto: '', cantidad: 1, detalle: '' })
  const [error, setError] = useState('')
  const set = (k) => (v) => setF(x => ({ ...x, [k]: v }))
  const sel = (k) => (e) => set(k)(e.target.value)
  useEffect(() => { api('/reservas/cupos').then(setCupos).catch(e => setError(e.message)); api('/catalogo').then(setArticulos).catch(() => {}) }, [api])
  const enviar = async (e) => {
    e.preventDefault(); setError('')
    const quien = { nombre: f.nombre, email: f.email, telefono: f.telefono }
    const fecha = f.fecha.replace('T', ' ')
    const [ruta, body] = tipo === 'mesa' ? ['/reservas/mesa', { ...quien, fecha_hora: fecha, personas: Number(f.personas) }]
      : tipo === 'turno' ? [`/reservas/turnos/${f.turno}`, { ...quien, personas: Number(f.personas) }]
        : ['/reservas/encargos', { ...quien, fecha_entrega: fecha, items: [{ producto_id: Number(f.producto), cantidad: Number(f.cantidad) }], personalizacion: f.detalle }]
    try { const r = await api(ruta, { method: 'POST', body }); ir('reserva', { id: r.token }) } catch (err) { setError(err.message) }
  }
  return (
    <form onSubmit={enviar} className="max-w-sm space-y-3">
      <h2 className="font-titulo text-2xl">Reservas y encargos</h2>
      <select aria-label="Qué querés reservar" value={tipo} onChange={e => { setTipo(e.target.value); setError('') }} className="campo"><option value="mesa">Una mesa</option><option value="turno">Un taller o cata</option><option value="encargo">Un encargo</option></select>
      {tipo === 'mesa' && cupos.mesas_pausadas && <p className="text-sm text-amber-700">Las reservas de mesa están pausadas por el momento.</p>}
      {tipo === 'turno' && <select aria-label="Turno" required value={f.turno} onChange={sel('turno')} className="campo w-full"><option value="">{cupos.turnos.length ? 'Elegí el turno' : 'No hay turnos con lugar'}</option>{cupos.turnos.map(t => <option key={t.id} value={t.id}>{t.nombre} · {new Date(t.fecha_hora).toLocaleString('es-AR')} ({t.disponibles} lugares)</option>)}</select>}
      {tipo === 'encargo' && <><select aria-label="Artículo" required value={f.producto} onChange={sel('producto')} className="campo w-full"><option value="">Elegí el artículo</option>{articulos.map(a => <option key={a.id} value={a.id}>{a.titulo}</option>)}</select><Texto etiqueta="Cantidad" type="number" min="1" valor={f.cantidad} onChange={set('cantidad')} required /><Texto etiqueta="Detalle del encargo" valor={f.detalle} onChange={set('detalle')} /></>}
      {tipo !== 'turno' && <Texto etiqueta={tipo === 'mesa' ? 'Día y hora' : 'Día y hora de entrega'} type="datetime-local" valor={f.fecha} onChange={set('fecha')} required />}
      {tipo !== 'encargo' && <Texto etiqueta="Personas" type="number" min="1" valor={f.personas} onChange={set('personas')} required />}
      <Texto etiqueta="Nombre" valor={f.nombre} onChange={set('nombre')} required />
      <Texto etiqueta="Correo" type="email" valor={f.email} onChange={set('email')} required />
      <Texto etiqueta="Teléfono" type="tel" valor={f.telefono} onChange={set('telefono')} />
      <Aviso error={error} />
      <button className="btn btn-azul">Reservar</button>
    </form>
  )
}

export function Reserva({ api, token }) {
  const [r, setR] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { api(`/reservas/${token}`).then(setR).catch(e => setError(e.message)) }, [api, token])
  if (!r) return <Aviso error={error}>Cargando…</Aviso>
  return (
    <div className="max-w-sm space-y-3">
      <h2 className="font-titulo text-2xl">Tu reserva</h2>
      <p>{r.nombre} · {palabra(r.tipo)} · {fechaHora(r.fecha_ms)}</p>
      <p className="font-semibold">Estado: {palabra(r.estado)}</p>
      <p className="text-sm text-stone-500">Para volver a verla: {window.location.origin}{window.location.pathname.split('/').slice(0, 3).join('/')}/reservas/{token}</p>
      <Aviso error={error} />
      {r.estado !== 'cancelada' && <button onClick={() => api(`/reservas/${token}`, { method: 'DELETE' }).then(setR).catch(e => setError(e.message))} className="btn btn-rojo">Cancelar la reserva</button>}
    </div>
  )
}
