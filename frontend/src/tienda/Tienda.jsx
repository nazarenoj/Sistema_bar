// Tienda pública (Ventas Online): la usa el cliente final, sin sesión del sistema. La sirve la misma dirección que su API: /tienda/<código>.
import { useState, useEffect, useCallback } from 'react'
import { Carrito, Checkout } from './Compra'
import { Pedido, Cuenta, Reservas, Reserva } from './Gestion'
import { crearApi, dinero, Aviso } from './comun'

function Articulo({ api, id, agregar, volver }) {
  const [a, setA] = useState(null)
  const [error, setError] = useState('')
  const [opciones, setOpciones] = useState([])
  const [cantidad, setCantidad] = useState(1)
  const [obs, setObs] = useState('')
  useEffect(() => { api(`/catalogo/${id}`).then(setA).catch(e => setError(e.message)) }, [api, id])
  if (!a) return <Aviso error={error}>Cargando…</Aviso>
  const marcar = (g, o) => setOpciones(x => {
    if (x.includes(o)) return x.filter(i => i !== o)
    const delGrupo = g.opciones.map(i => i.id)
    return [...(g.maximo === 1 ? x.filter(i => !delGrupo.includes(i)) : x), o]
  })
  const enviar = async (e) => {
    e.preventDefault(); setError('')
    try { await agregar({ producto_id: a.id, cantidad: Number(cantidad), opciones, ...(obs.trim() && { observaciones: obs.trim() }) }) }
    catch (err) { setError(err.message) }
  }
  return (
    <form onSubmit={enviar} className="max-w-lg space-y-4">
      <button type="button" onClick={volver} className="text-sm underline">← Volver al catálogo</button>
      {a.fotos[0] && <img src={a.fotos[0]} alt={a.titulo} className="w-full max-h-72 object-cover rounded-xl" />}
      <h2 className="font-titulo text-2xl">{a.titulo}</h2>
      {a.descripcion && <p className="text-stone-600">{a.descripcion}</p>}
      <p className="text-xl font-semibold">{dinero(a.precio)}</p>
      {Object.entries(a.atributos ?? {}).map(([k, v]) => <p key={k} className="text-sm text-stone-600">{k}: {String(v)}</p>)}
      {a.alergenos?.length > 0 && <p className="text-sm text-amber-700">Contiene: {a.alergenos.map(x => x.nombre).join(', ')}</p>}
      {a.alergenos_pendientes && <p className="text-sm text-amber-700">Alérgenos sin confirmar: consultá al comercio.</p>}
      {a.leyenda_alergenos && <p className="text-xs text-stone-500">{a.leyenda_alergenos}</p>}
      {a.grupos?.map(g => (
        <fieldset key={g.id} className="border border-stone-200 rounded-xl p-3">
          <legend className="px-1 text-sm font-semibold">{g.nombre}{g.obligatorio ? ' (elegí)' : ''}</legend>
          {g.opciones.map(o => (
            <label key={o.id} className="flex items-center gap-2 text-sm py-1">
              <input type={g.maximo === 1 ? 'radio' : 'checkbox'} checked={opciones.includes(o.id)} onChange={() => marcar(g, o.id)} onClick={() => g.maximo === 1 && !g.obligatorio && opciones.includes(o.id) && marcar(g, o.id)} />
              {o.nombre}{Number(o.ajuste_precio) ? ` (+${dinero(o.ajuste_precio)})` : ''}
            </label>
          ))}
        </fieldset>
      ))}
      <label className="block text-sm">Cantidad<input type="number" min={a.tipo === 'pesable' ? '0.001' : '1'} step={a.tipo === 'pesable' ? '0.001' : '1'} required value={cantidad} onChange={e => setCantidad(e.target.value)} className="campo block w-28 mt-1" /></label>
      <label className="block text-sm">Aclaraciones<input maxLength={255} value={obs} onChange={e => setObs(e.target.value)} className="campo block w-full mt-1" /></label>
      <Aviso error={error} />
      <button disabled={!a.vendible} className="btn btn-azul">{a.vendible ? 'Agregar al carrito' : 'Agotado'}</button>
    </form>
  )
}

function Catalogo({ api, ver }) {
  const [lista, setLista] = useState(null)
  const [categorias, setCategorias] = useState([])
  const [f, setF] = useState({ q: '', categoria: '', orden: '' })
  const [error, setError] = useState('')
  useEffect(() => { api('/categorias').then(setCategorias).catch(() => {}) }, [api])
  useEffect(() => {
    const t = setTimeout(() => api(`/catalogo?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`).then(setLista).catch(e => setError(e.message)), 250)
    return () => clearTimeout(t)
  }, [api, f])
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  return (
    <div>
      <div className="flex flex-wrap gap-2 mb-4">
        <input aria-label="Buscar" placeholder="Buscar…" value={f.q} onChange={set('q')} className="campo flex-1 min-w-40" />
        <select aria-label="Categoría" value={f.categoria} onChange={set('categoria')} className="campo"><option value="">Todo</option>{categorias.map(c => <option key={c.nombre} value={c.nombre}>{c.nombre} ({c.articulos})</option>)}</select>
        <select aria-label="Orden" value={f.orden} onChange={set('orden')} className="campo"><option value="">Destacados</option><option value="nombre">Por nombre</option><option value="precio">Menor precio</option><option value="-precio">Mayor precio</option></select>
      </div>
      <Aviso error={error} />
      {lista && !lista.length && <p className="text-stone-500">No hay artículos para mostrar.</p>}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {lista?.map(a => (
          <button key={a.id} onClick={() => ver(a.id)} className="text-left bg-white border border-stone-200 rounded-xl p-4 hover:shadow">
            {a.fotos[0] && <img src={a.fotos[0]} alt="" className="w-full h-32 object-cover rounded-lg mb-2" />}
            <p className="font-semibold">{a.titulo}</p>
            <p>{dinero(a.precio)}</p>
            {a.agotado && <p className="text-sm text-rose-600">Agotado</p>}
          </button>
        ))}
      </div>
    </div>
  )
}

function Pagina({ api, slug }) {
  const [p, setP] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => { setP(null); api(`/paginas/${slug}`).then(setP).catch(e => setError(e.message)) }, [api, slug])
  if (!p) return <Aviso error={error}>Cargando…</Aviso>
  return <article className="max-w-2xl"><h2 className="font-titulo text-2xl mb-3">{p.titulo}</h2><p className="whitespace-pre-wrap">{p.contenido}</p></article>
}

// La dirección con la que se entra: los enlaces de los correos y la vuelta del pago caen en su pantalla.
const vistaInicial = (resto) => {
  const [seccion, id] = resto.split('/').filter(Boolean)
  if (seccion === 'pedidos' && id) return { v: 'pedido', id }
  if (seccion === 'reservas' && id) return { v: 'reserva', id }
  return { v: 'catalogo' }
}

export default function Tienda() {
  const [, , codigo, ...resto] = window.location.pathname.split('/')
  const [api] = useState(() => crearApi(codigo))
  const [tienda, setTienda] = useState(null)
  const [error, setError] = useState('')
  const [vista, setVista] = useState(() => vistaInicial(resto.join('/')))
  const [carrito, setCarrito] = useState(null)
  const [sucursal, setSucursal] = useState(() => api.guardado('sucursal'))

  const refrescar = useCallback(async () => {
    const t = api.guardado('carrito')
    if (!t) return setCarrito(null)
    try { setCarrito(await api(`/carrito/${t}`)) } catch (e) {
      if (e.codigo !== 'SUCURSAL_REQUERIDA') api.guardar('carrito', null) // venció
      setCarrito(null)
    }
  }, [api])
  useEffect(() => {
    api('').then(t => {
      // Con una sola sucursal no hay nada que elegir; una elegida antes que ya no atiende se olvida.
      if (t.sucursales.length < 2 || !t.sucursales.some(s => s.codigo === api.guardado('sucursal'))) { api.guardar('sucursal', null); setSucursal(null) }
      setTienda(t); document.title = t.nombre
    }).catch(e => setError(e.message))
  }, [api])
  const faltaElegir = tienda?.sucursales.length > 1 && !sucursal
  useEffect(() => { if (tienda && !faltaElegir) refrescar() }, [refrescar, tienda, faltaElegir, sucursal])

  const agregar = async (linea) => {
    const t = api.guardado('carrito')
    const c = await api(t ? `/carrito/${t}/items` : '/carrito', { method: 'POST', body: linea })
    api.guardar('carrito', c.token); setCarrito(c); setVista({ v: 'carrito' })
  }

  if (!tienda) return <main className="p-8"><Aviso error={error}>Cargando la tienda…</Aviso></main>
  const ir = (v, extra) => setVista({ v, ...extra })
  const elegir = (codigoSucursal) => {
    api.guardar('sucursal', codigoSucursal); setCarrito(null); setSucursal(codigoSucursal)
    if (['articulo', 'checkout'].includes(vista.v)) ir('catalogo') // el precio y lo disponible cambian con el local
  }
  // Seguir un pedido o una reserva, la cuenta y las páginas no dependen del local.
  const elegirAntes = faltaElegir && !['pedido', 'reserva', 'cuenta', 'pagina'].includes(vista.v)
  const pestañas = [['catalogo', 'Catálogo'], ['carrito', `Carrito${carrito?.lineas.length ? ` (${carrito.lineas.length})` : ''}`], ['reservas', 'Reservas'], ['cuenta', 'Mi cuenta']]
  const comun = { api, tienda, ir, carrito, setCarrito, refrescar }
  return (
    <div className="min-h-screen flex flex-col">
      <header className="text-white px-4 py-3" style={{ background: tienda.colores?.primario || '#46301f' }}>
        <div className="max-w-5xl mx-auto flex flex-wrap items-center gap-3">
          {tienda.logo_url && <img src={tienda.logo_url} alt="" className="h-10" />}
          <h1 className="font-titulo text-2xl mr-auto">{tienda.nombre}</h1>
          {tienda.sucursales.length > 1 && (
            <select aria-label="Sucursal" value={sucursal ?? ''} onChange={e => elegir(e.target.value)} className="campo text-sm text-stone-800">
              <option value="" disabled>Elegí sucursal</option>
              {tienda.sucursales.map(s => <option key={s.codigo} value={s.codigo}>{s.nombre || s.codigo}</option>)}
            </select>
          )}
          <nav className="flex flex-wrap gap-1">
            {pestañas.map(([v, t]) => <button key={v} onClick={() => ir(v)} aria-current={vista.v === v ? 'page' : undefined} className={`px-3 py-1 rounded-lg text-sm ${vista.v === v ? 'bg-white/25 font-semibold' : 'hover:bg-white/10'}`}>{t}</button>)}
          </nav>
        </div>
      </header>
      <main className="flex-1 w-full max-w-5xl mx-auto p-4">
        {!tienda.abierta && <p className="mb-3 text-sm bg-amber-100 text-amber-900 rounded-lg px-3 py-2">Ahora estamos fuera del horario de pedidos: podés programarlo para más tarde.</p>}
        {elegirAntes ? (
          <section className="max-w-md space-y-3">
            <h2 className="font-titulo text-2xl">¿En qué sucursal querés comprar?</h2>
            {tienda.sucursales.map(s => <button key={s.codigo} onClick={() => elegir(s.codigo)} className="block w-full text-left bg-white border border-stone-200 rounded-xl p-4 hover:shadow">{s.nombre || s.codigo}</button>)}
          </section>
        ) : (
          <div key={sucursal ?? ''}>
            {vista.v === 'catalogo' && <Catalogo api={api} ver={id => ir('articulo', { id })} />}
            {vista.v === 'articulo' && <Articulo api={api} id={vista.id} agregar={agregar} volver={() => ir('catalogo')} />}
            {vista.v === 'carrito' && <Carrito {...comun} />}
            {vista.v === 'checkout' && <Checkout {...comun} />}
            {vista.v === 'pedido' && <Pedido {...comun} id={vista.id} email={vista.email} />}
            {vista.v === 'cuenta' && <Cuenta {...comun} />}
            {vista.v === 'reservas' && <Reservas {...comun} />}
            {vista.v === 'reserva' && <Reserva {...comun} token={vista.id} />}
            {vista.v === 'pagina' && <Pagina api={api} slug={vista.id} />}
          </div>
        )}
      </main>
      <footer className="border-t border-stone-200 p-4 text-sm text-stone-600">
        <div className="max-w-5xl mx-auto space-y-2">
          <div className="flex flex-wrap gap-3">
            {tienda.paginas.map(p => <button key={p.slug} onClick={() => ir('pagina', { id: p.slug })} className="underline">{p.titulo}</button>)}
            <button onClick={() => ir('pedido', {})} className="underline font-semibold">Botón de arrepentimiento / seguir mi pedido</button>
          </div>
          <p>{[tienda.comercio.razon_social, tienda.comercio.cuit && `CUIT ${tienda.comercio.cuit}`, tienda.comercio.domicilio, tienda.comercio.telefono, tienda.comercio.email].filter(Boolean).join(' · ')}</p>
        </div>
      </footer>
    </div>
  )
}
