// Pantallas de Stock que faltaban: configuración de ítems, presentaciones, depósitos, recetas, envases y el inventario desde el celular.
import { useState, useEffect } from 'react'
import * as api from '../../api'
import Modulo, { limpiar, aItem } from '../layout/Modulo'
import { Campo } from '../layout/Modal'

const PRODUCTOS = { ruta: '/productos', valor: 'id', texto: 'nombre' }
const INSUMOS = { ruta: '/insumos', valor: 'id', texto: 'nombre' }
const DEPOSITOS = { ruta: '/depositos', valor: 'id', texto: 'nombre' }
const CATEGORIAS = { ruta: '/categorias', valor: 'id', texto: 'nombre' }
const CATALOGO = 'ventas.catalogo.editar'
const EDITAR = 'stock.insumos.editar'
const REG = 'stock.movimientos.registrar'
const PROD = 'stock.produccion.gestionar'
const num = (k, etiqueta, extra = {}) => ({ k, etiqueta, tipo: 'number', ...extra })
const entero = (k, etiqueta, extra = {}) => ({ k, etiqueta, tipo: 'entero', ...extra })
const check = (k, etiqueta, defecto) => ({ k, etiqueta, tipo: 'checkbox', defecto })
const sel = (k, etiqueta, opciones, extra = {}) => ({ k, etiqueta, tipo: 'select', opciones, ...extra })
const de = (k, etiqueta, fuente, extra = {}) => ({ k, etiqueta, tipo: 'select', fuente, numerico: true, ...extra })
const MODALIDADES = [['salon', 'Salón'], ['llevar', 'Para llevar'], ['delivery', 'Delivery'], ['mostrador', 'Mostrador']]
const USOS = [['compra', 'Compra'], ['receta', 'Receta'], ['venta', 'Venta'], ['fraccionamiento', 'Fraccionamiento']]

const lotes = (tipo) => ({
  titulo: 'Lotes', permiso: REG, metodo: 'PUT', ruta: (f) => `/lotes/configuracion/${tipo}/${f.id}`,
  campos: [check('controla_lote', 'Controla lote y vencimiento', true), entero('vida_util_dias', 'Vida útil (días)'), sel('vencido_politica', 'Si está vencido', [['bloquear', 'No dejar usarlo'], ['advertir', 'Solo advertir']])],
})
const reposicion = (tipo) => ({
  titulo: 'Reposición', permiso: EDITAR, metodo: 'PUT', ruta: (f) => `/reposicion-auto/items/${tipo}/${f.id}`,
  campos: [num('stock_seguridad', 'Stock de seguridad'), entero('plazo_entrega_dias', 'Plazo de entrega (días)'), entero('dias_cobertura', 'Días a cubrir'), check('solo_sucursal', 'Solo para esta sucursal (si no, vale para todas)', false)],
})

const lineasReceta = { k: 'lineas', etiqueta: 'Componentes de la receta', tipo: 'filas', ayuda: 'Un artículo elaborado elegido como componente funciona como sub-receta.', columnas: [
  { k: 'item', etiqueta: 'Insumo o sub-receta', tipo: 'item' }, num('cantidad_consumida', 'Cantidad'), num('merma_pct', 'Merma %')] }
const armarReceta = (v) => ({ lineas: (v.lineas ?? []).filter(l => l.item).map(l => {
  const { tipo, id } = aItem(l.item)
  return { ...(tipo === 'insumo' ? { insumo_id: id } : { componente_producto_id: id }), cantidad_consumida: Number(l.cantidad_consumida), ...(l.merma_pct && { merma_pct: Number(l.merma_pct) }), ...(l.presentacion_id && { presentacion_id: l.presentacion_id }) }
}) })

export const StockConfig = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'insumos', titulo: 'Insumos', ruta: '/insumos', ocultar: ['packaging', 'disponible'],
      acciones: [
        { titulo: 'Control y mínimos', permiso: EDITAR, metodo: 'PUT', ruta: (f) => `/insumos/${f.id}/configuracion`,
          campos: [check('controla_stock', 'Controla stock', true), check('control_estricto', 'Control estricto'), check('permite_negativo', 'Permite vender sin stock (sin marcar = se bloquea la última unidad)', true),
            { k: 'depositos', etiqueta: 'Mínimos por depósito', tipo: 'filas', columnas: [de('deposito_id', 'Depósito', DEPOSITOS), num('stock_minimo', 'Stock mínimo'), num('punto_reposicion', 'Punto de reposición')] }],
          inicial: (f) => ({ controla_stock: f.controla_stock !== 0, control_estricto: !!f.control_estricto, permite_negativo: f.permite_negativo !== 0 }),
          body: (f, v) => ({ controla_stock: !!v.controla_stock, control_estricto: !!v.control_estricto, permite_negativo: !!v.permite_negativo,
            depositos: (v.depositos ?? []).filter(d => d.deposito_id).map(d => ({ deposito_id: Number(d.deposito_id), stock_minimo: Number(d.stock_minimo || 0), punto_reposicion: Number(d.punto_reposicion || 0) })) }) },
        lotes('insumo'), reposicion('insumo'),
      ],
    },
    {
      id: 'productos', titulo: 'Artículos', ruta: '/productos', ocultar: ['descripcion', 'imagen', 'categoria_id'],
      acciones: [
        { titulo: 'Control', permiso: REG, metodo: 'PUT', ruta: (f) => `/stock/configuracion/producto/${f.id}`,
          campos: [check('controla_stock', 'Controla stock', true), check('permite_negativo', 'Permite vender sin stock (sin marcar = se bloquea la última unidad)', true)],
          inicial: (f) => ({ controla_stock: f.controla_stock !== 0, permite_negativo: f.permite_negativo !== 0 }) },
        { titulo: 'Receta', permiso: EDITAR, metodo: 'PUT', mostrar: (f) => f.tipo === 'elaborado', ruta: (f) => `/recetas/${f.id}`, detalle: (f) => `/recetas/${f.id}`, campos: [lineasReceta], body: (f, v) => armarReceta(v),
          inicial: (f, d) => ({ lineas: (d?.lineas ?? []).map(l => ({ item: l.insumo_id ? `insumo:${l.insumo_id}` : `producto:${l.componente_producto_id}`, cantidad_consumida: l.cantidad_consumida, merma_pct: l.merma_pct, presentacion_id: l.presentacion_id })) }) },
        { titulo: 'Versiones', metodo: 'GET', permiso: 'stock.insumos.ver', mostrar: (f) => f.tipo === 'elaborado', ruta: (f) => `/recetas/${f.id}/versiones` },
        { titulo: 'Producción', permiso: PROD, metodo: 'PUT', mostrar: (f) => f.tipo === 'elaborado', ruta: (f) => `/produccion/ficha/${f.id}`,
          campos: [sel('modo_produccion', 'Se produce', [['venta', 'Al vender'], ['previa', 'Antes (producción previa)']]), num('costo_adicional', 'Costo adicional'), num('peso_porcion', 'Peso por porción'),
            { k: 'procedimiento', etiqueta: 'Procedimiento', tipo: 'textarea' }, { k: 'conservacion', etiqueta: 'Conservación' }],
          inicial: (f) => ({ modo_produccion: f.modo_produccion ?? '' }) },
        { titulo: 'Ficha técnica', metodo: 'GET', permiso: PROD, mostrar: (f) => f.tipo === 'elaborado', ruta: (f) => `/produccion/ficha/${f.id}` },
        { titulo: 'Combo', permiso: 'ventas.catalogo.editar', metodo: 'PUT', mostrar: (f) => f.tipo === 'combo', ruta: (f) => `/productos/${f.id}/componentes`, detalle: (f) => `/productos/${f.id}/componentes`,
          campos: [{ k: 'componentes', etiqueta: 'Artículos que lo forman', tipo: 'filas', requerido: true, columnas: [de('componente_id', 'Artículo', PRODUCTOS), num('cantidad', 'Cantidad')] }],
          inicial: (f, d) => ({ componentes: (Array.isArray(d) ? d : d?.componentes ?? []).map(c => ({ componente_id: c.componente_id ?? c.id, cantidad: c.cantidad })) }),
          body: (f, v) => ({ componentes: v.componentes.map(c => ({ componente_id: Number(c.componente_id), cantidad: Number(c.cantidad) })) }) },
        lotes('producto'), reposicion('producto'),
        { titulo: 'Usar series', permiso: 'stock.series.gestionar', metodo: 'PUT', mostrar: (f) => f.tipo === 'estandar', ruta: (f) => `/series/${f.id}/activar`, confirmar: '¿Pasar el artículo a número de serie?', body: () => ({}) },
        { titulo: 'Quitar series', estilo: 'rojo', permiso: 'stock.series.baja', mostrar: (f) => f.tipo === 'serializado', ruta: (f) => `/series/${f.id}/convertir`, confirmar: '¿Convertir el artículo a estándar? Conserva costo e historial.', body: () => ({}) },
      ],
    },
    {
      id: 'categorias', titulo: 'Categorías', ruta: '/categorias', ocultar: ['id', 'sucursal_id'], ayuda: 'Agrupan los productos en el menú de venta: al armar un pedido aparece un botón por cada categoría.',
      crear: { titulo: 'Categoría', permiso: CATALOGO, ruta: '/categorias', mensaje: 'Categoría creado.', campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }] },
      acciones: [
        { titulo: 'Renombrar', permiso: CATALOGO, metodo: 'PUT', ruta: (f) => `/categorias/${f.id}`, campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }], inicial: (f) => ({ nombre: f.nombre }),
          body: (f, v) => ({ nombre: v.nombre, activa: !!f.activa }) },
        { titulo: 'Activar / desactivar', permiso: CATALOGO, metodo: 'PUT', ruta: (f) => `/categorias/${f.id}`, body: (f) => ({ nombre: f.nombre, activa: !f.activa }) },
        { titulo: 'Eliminar', estilo: 'rojo', permiso: CATALOGO, metodo: 'DELETE', ruta: (f) => `/categorias/${f.id}`, confirmar: '¿Eliminar? Si lo usa algún producto, desactivalo en su lugar.' },
      ],
    },
    {
      id: 'sectores_comanda', titulo: 'Sectores de comanda', ruta: '/sectores', ocultar: ['id', 'sucursal_id'], ayuda: 'A qué sector (barra, cocina…) va la comanda de cada producto.',
      crear: { titulo: 'Sector', permiso: CATALOGO, ruta: '/sectores', mensaje: 'Sector creado.', campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }] },
      acciones: [
        { titulo: 'Renombrar', permiso: CATALOGO, metodo: 'PUT', ruta: (f) => `/sectores/${f.id}`, campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }], inicial: (f) => ({ nombre: f.nombre }),
          body: (f, v) => ({ nombre: v.nombre, activo: !!f.activo }) },
        { titulo: 'Activar / desactivar', permiso: CATALOGO, metodo: 'PUT', ruta: (f) => `/sectores/${f.id}`, body: (f) => ({ nombre: f.nombre, activo: !f.activo }) },
        { titulo: 'Eliminar', estilo: 'rojo', permiso: CATALOGO, metodo: 'DELETE', ruta: (f) => `/sectores/${f.id}`, confirmar: '¿Eliminar? Si lo usa algún producto, desactivalo en su lugar.' },
      ],
    },
    {
      id: 'presentaciones', titulo: 'Presentaciones', ruta: '/presentaciones', ocultar: ['id_global', 'insumo_id'],
      ayuda: 'Por ejemplo «caja x12»: las cantidades se convierten solas a la unidad del insumo.',
      crear: { titulo: 'Presentación', permiso: EDITAR, ruta: '/presentaciones',
        campos: [de('insumo_id', 'Insumo', INSUMOS, { requerido: true }), { k: 'nombre', etiqueta: 'Nombre', requerido: true }, num('factor', 'Unidades base que contiene', { requerido: true }), { k: 'usos', etiqueta: 'Se usa en', tipo: 'multi', opciones: USOS }] },
      acciones: [
        { titulo: 'Editar', permiso: EDITAR, metodo: 'PUT', ruta: (f) => `/presentaciones/${f.id}`, campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }, num('factor', 'Unidades base', { requerido: true }), { k: 'usos', etiqueta: 'Se usa en', tipo: 'multi', opciones: USOS }],
          inicial: (f) => ({ nombre: f.nombre, factor: f.factor, usos: String(f.usos ?? '').split(',').filter(Boolean) }) },
        { titulo: 'Dar de baja', estilo: 'rojo', permiso: EDITAR, ruta: (f) => `/presentaciones/${f.id}/baja`, mostrar: (f) => !f.vigente_hasta, confirmar: '¿Dar de baja la presentación?', body: () => ({}) },
      ],
    },
    {
      id: 'depositos', titulo: 'Depósitos', ruta: '/depositos',
      crear: { titulo: 'Depósito', permiso: EDITAR, ruta: '/depositos', campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }] },
      acciones: [
        { titulo: 'Editar', permiso: EDITAR, metodo: 'PUT', ruta: (f) => `/depositos/${f.id}`, campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }, check('activo', 'Activo', true)], inicial: (f) => ({ nombre: f.nombre, activo: !!f.activo }) },
        { titulo: 'Usar por defecto', permiso: EDITAR, ruta: (f) => `/depositos/${f.id}/predeterminado`, mostrar: (f) => !f.predeterminado, body: () => ({}) },
      ],
    },
    {
      id: 'sectores', titulo: 'Sectores', ruta: '/depositos/sectores', ayuda: 'De qué depósito descuenta cada sector de comanda. Sin asignar, usa el depósito por defecto.',
      acciones: [{ titulo: 'Asignar depósito', permiso: EDITAR, metodo: 'PUT', ruta: (f) => `/depositos/sectores/${f.sector_id}`, campos: [de('deposito_id', 'Depósito (vacío = por defecto)', DEPOSITOS)],
        body: (f, v) => ({ deposito_id: v.deposito_id ? Number(v.deposito_id) : null }) }],
    },
    {
      id: 'envases', titulo: 'Envases', ruta: '/venta-stock/envases', ayuda: 'Qué envase se descuenta según cómo se vende, por artículo o por categoría.',
      crear: { titulo: 'Envase', permiso: EDITAR, metodo: 'PUT', ruta: '/venta-stock/envases', campos: [de('producto_id', 'Artículo (o elegí categoría)', PRODUCTOS), de('categoria_id', 'Categoría', CATEGORIAS), sel('modalidad', 'Modalidad', MODALIDADES, { requerido: true }), de('insumo_id', 'Envase (insumo)', INSUMOS, { requerido: true }), num('cantidad', 'Cantidad', { requerido: true, defecto: 1 })] },
      acciones: [{ titulo: 'Quitar', estilo: 'rojo', permiso: EDITAR, metodo: 'DELETE', ruta: (f) => `/venta-stock/envases/${f.id}`, confirmar: '¿Quitar el envase?' }],
    },
    {
      id: 'modificadores', titulo: 'Sustitutos', ruta: '/modificadores',
      filas: (d) => (Array.isArray(d) ? d : []).flatMap(g => g.opciones.map(o => ({ id: o.id, grupo: g.nombre, opcion: o.nombre }))),
      ayuda: 'Qué insumo cambia cada opción de modificador (por ejemplo, leche vegetal en lugar de leche).',
      acciones: [{ titulo: 'Insumos', permiso: EDITAR, metodo: 'PUT', ruta: (f) => `/venta-stock/modificadores/${f.id}`, detalle: (f) => `/venta-stock/modificadores/${f.id}`,
        campos: [{ k: 'lineas', etiqueta: 'Cambios de insumo', tipo: 'filas', columnas: [
          sel('accion', 'Acción', [['sustituir', 'Sustituir'], ['agregar', 'Agregar'], ['quitar', 'Quitar']]), de('insumo_original_id', 'Insumo original', INSUMOS), num('cantidad_original', 'Cantidad original'), de('insumo_id', 'Insumo nuevo', INSUMOS), num('cantidad', 'Cantidad nueva')] }],
        inicial: (f, d) => ({ lineas: (Array.isArray(d) ? d : d?.lineas ?? []).map(l => ({ ...l })) }),
        body: (f, v) => ({ lineas: (v.lineas ?? []).filter(l => l.accion).map(l => Object.fromEntries(Object.entries(l).filter(([k, x]) => x !== '' && x !== null && ['accion', 'insumo_id', 'cantidad', 'insumo_original_id', 'cantidad_original'].includes(k)).map(([k, x]) => [k, k === 'accion' ? x : Number(x)]))) }) }],
    },
    {
      id: 'valuacion', titulo: 'Valuación', ruta: '/stock/valuacion',
      crear: { titulo: 'Cambiar método', permiso: 'usuarios.gestionar', metodo: 'PUT', ruta: '/stock/valuacion', campos: [sel('metodo', 'Método', [['promedio', 'Promedio ponderado'], ['peps', 'Primero en entrar, primero en salir'], ['ultimo', 'Último costo']], { requerido: true })] },
    },
    {
      id: 'plantillas', titulo: 'Plantillas de etiqueta', permiso: 'stock.etiquetas.gestionar', ayuda: 'Una plantilla por tipo e impresora.',
      crear: { titulo: 'Plantilla', metodo: 'PUT', ruta: '/etiquetas/plantillas', campos: [sel('tipo', 'Tipo', [['gondola', 'Góndola'], ['elaborado', 'Elaborado']], { requerido: true }), { k: 'impresora', etiqueta: 'Impresora', requerido: true }, entero('ancho_mm', 'Ancho (mm)', { defecto: 60 }), entero('alto_mm', 'Alto (mm)', { defecto: 40 }), { k: 'contenido', etiqueta: 'Contenido', tipo: 'textarea', requerido: true }] },
    },
  ]} />
)

// Inventario desde el celular (RF28): buscar o escanear, ver stock, mermar y contar. Sin conexión no se puede registrar.
export function InventarioMovil({ addToast }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState(null)
  const [item, setItem] = useState(null)
  const [stock, setStock] = useState([])
  const [motivos, setMotivos] = useState([])
  const [tomas, setTomas] = useState([])
  const [depositos, setDepositos] = useState([])
  const [f, setF] = useState({ deposito_id: '', cantidad: '', motivo: '', toma: '' })
  const [enviando, setEnviando] = useState(false)
  const [enLinea, setEnLinea] = useState(navigator.onLine)
  useEffect(() => {
    const cambia = () => setEnLinea(navigator.onLine)
    window.addEventListener('online', cambia); window.addEventListener('offline', cambia)
    api.llamar('/stock/motivos').then(m => setMotivos(m.filter(x => x.tipo === 'egreso' && x.clase_contable === 'merma' && !x.reservado && x.activo !== 0))).catch(() => {})
    api.llamar('/inventario/tomas').then(t => setTomas(t.filter(x => x.estado === 'en_curso'))).catch(() => {})
    api.llamar('/depositos').then(d => { setDepositos(d); setF(x => ({ ...x, deposito_id: d.find(y => y.predeterminado)?.id ?? d[0]?.id ?? '' })) }).catch(() => {})
    return () => { window.removeEventListener('online', cambia); window.removeEventListener('offline', cambia) }
  }, [])
  const buscar = async (e) => {
    e.preventDefault()
    try { setItem(null); setItems(await api.llamar(`/app/buscar${api.qs({ q })}`)) } catch (err) { addToast(err.message, 'error') }
  }
  const elegir = async (i) => {
    try { setItem(i); setStock(await api.llamar(`/app/stock/${i.tipo}/${i.id}`)) } catch (err) { addToast(err.message, 'error') }
  }
  const enviar = async (ruta, body, ok) => {
    setEnviando(true)
    try { await api.llamar(ruta, { method: 'POST', body }); addToast(ok); setF(x => ({ ...x, cantidad: '' })); await elegir(item) }
    catch (err) { addToast(err.message, 'error') } finally { setEnviando(false) }
  }
  const base = item && { item: { tipo: item.tipo, id: item.id }, deposito_id: Number(f.deposito_id), cantidad: Number(f.cantidad) }
  const listo = enLinea && !enviando && f.cantidad !== '' && f.deposito_id
  const set = (k) => (e) => setF(x => ({ ...x, [k]: e.target.value }))
  return (
    <div className="max-w-md space-y-3">
      {!enLinea && <p role="alert" className="text-sm text-rose-600">Sin conexión: no se puede registrar nada hasta que vuelva.</p>}
      <form onSubmit={buscar} className="flex gap-2">
        <input autoFocus inputMode="search" aria-label="Código o nombre" placeholder="Código de barras o nombre" value={q} onChange={e => setQ(e.target.value)} className="campo flex-1" />
        <button disabled={!enLinea || !q.trim()} className="btn btn-azul">Buscar</button>
      </form>
      {items && !item && (items.length ? items.map(i => <button key={`${i.tipo}${i.id}`} onClick={() => elegir(i)} className="block w-full text-left tarjeta p-3 border border-stone-200 rounded-xl">{i.nombre} <span className="text-stone-400 text-sm">({i.tipo})</span></button>) : <p className="text-sm text-stone-500">No se encontró nada.</p>)}
      {item && (
        <>
          <div className="border border-stone-200 rounded-xl p-3">
            <p className="font-semibold text-stone-800">{item.nombre}</p>
            {stock.length ? stock.map((s, n) => <p key={n} className="text-sm text-stone-600">{s.deposito}: {Number(s.fisico)} (disponible {Number(s.disponible)})</p>) : <p className="text-sm text-stone-400">Sin existencias.</p>}
          </div>
          <Campo etiqueta="Depósito"><select value={f.deposito_id} onChange={set('deposito_id')} className="campo w-full">{depositos.map(d => <option key={d.id} value={d.id}>{d.nombre}</option>)}</select></Campo>
          <Campo etiqueta="Cantidad"><input type="number" inputMode="decimal" step="any" min="0" value={f.cantidad} onChange={set('cantidad')} className="campo w-full" /></Campo>
          <div className="flex gap-2 items-end">
            <Campo etiqueta="Motivo de merma" className="flex-1"><select value={f.motivo} onChange={set('motivo')} className="campo w-full"><option value="">Elegí…</option>{motivos.map(m => <option key={m.codigo} value={m.codigo}>{m.nombre}</option>)}</select></Campo>
            <button disabled={!listo || !f.motivo} onClick={() => enviar('/app/mermas', { ...base, motivo: f.motivo }, 'Merma registrada.')} className="btn btn-rojo">Mermar</button>
          </div>
          <div className="flex gap-2 items-end">
            <Campo etiqueta="Toma en curso" className="flex-1"><select value={f.toma} onChange={set('toma')} className="campo w-full"><option value="">{tomas.length ? 'Elegí…' : 'No hay tomas abiertas'}</option>{tomas.map(t => <option key={t.id} value={t.id}>Toma {t.id}</option>)}</select></Campo>
            <button disabled={!listo || !f.toma} onClick={() => enviar(`/app/tomas/${f.toma}/lineas`, base, 'Conteo cargado.')} className="btn btn-azul">Contar</button>
          </div>
          <button onClick={() => setItem(null)} className="btn bg-stone-400 hover:bg-stone-500 btn-chico">Volver</button>
        </>
      )}
    </div>
  )
}
