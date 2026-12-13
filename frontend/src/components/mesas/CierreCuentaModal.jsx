import { useState, useEffect } from 'react'
import useEscape from '../../hooks/useEscape'
import * as api from '../../api'
import Spinner from '../Spinner'
import BuscadorCliente from './BuscadorCliente'
import FormaReintegro, { reintegroDe } from '../ventas/FormaReintegro'
import { dinero } from '../../utils/formato'

const ICONOS = { efectivo: '💵', tarjeta_debito: '💳', tarjeta_credito: '💳', transferencia: '🏦', qr: '📱', cuenta_corriente: '📒', vale: '🎁' }
const centavos = (n) => Math.round(Number(n || 0) * 100)

// Datos extra que pide cada forma de pago: referencia, código del vale, con cuánto paga (vuelto) y, en divisa, la cotización.
function ExtrasPago({ forma, pago, importe, socio, onChange }) {
  if (!forma) return null
  const divisa = forma.moneda && forma.moneda !== 'ARS'
  const recibido = divisa ? pago.recibido_divisa : pago.recibido
  const enDivisa = divisa && forma.cotizacion ? Math.round(centavos(importe) / forma.cotizacion) / 100 : null
  const vuelto = !recibido ? null : divisa ? (Number(recibido) - enDivisa) * forma.cotizacion : Number(recibido) - Number(importe)
  return (
    <div className="space-y-2">
      {enDivisa !== null && <p className="text-sm text-stone-600">Son <b>{forma.moneda} {enDivisa.toFixed(2)}</b> (cotización {dinero(forma.cotizacion)}).</p>}
      {!!forma.requiere_referencia && <input value={pago.referencia ?? ''} onChange={e => onChange({ referencia: e.target.value })} placeholder="Referencia (n.º de operación)" aria-label="Referencia" className="campo w-full" />}
      {forma.codigo === 'vale' && !pago.puntos && <input value={pago.instrumento ?? ''} onChange={e => onChange({ instrumento: e.target.value })} placeholder="Código del vale o gift card" aria-label="Código del vale" className="campo w-full" />}
      {forma.codigo === 'vale' && socio?.puntos > 0 && (
        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input type="checkbox" checked={!!pago.puntos} onChange={e => onChange({ puntos: e.target.checked, instrumento: '' })} />
          Usar puntos del socio: tiene {socio.puntos} ({dinero(socio.valor_puntos)})
        </label>
      )}
      {!!forma.admite_vuelto && (
        <div className="flex items-center gap-2">
          <input type="number" min="0" step="0.01" value={recibido ?? ''} onChange={e => onChange(divisa ? { recibido_divisa: e.target.value } : { recibido: e.target.value })}
            placeholder={divisa ? `Paga con (${forma.moneda})` : 'Paga con'} aria-label="Paga con" className="campo w-40" />
          {vuelto !== null && <span className={`text-sm font-semibold ${vuelto < 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{vuelto < 0 ? 'No alcanza' : `Vuelto ${dinero(vuelto)}`}</span>}
        </div>
      )}
    </div>
  )
}

const armarPago = (p, importe) => ({
  forma: p.forma, importe,
  ...(p.referencia?.trim() && { referencia: p.referencia.trim() }),
  ...(p.instrumento?.trim() && { instrumento: p.instrumento.trim() }),
  ...(p.puntos && { puntos: true }),
  ...(p.recibido && { recibido: Number(p.recibido) }),
  ...(p.recibido_divisa && { recibido_divisa: Number(p.recibido_divisa) }),
})

const CONDICIONES_IVA_RECEPTOR = [
  { id: 5, label: 'Consumidor Final' },
  { id: 1, label: 'Responsable Inscripto' },
  { id: 6, label: 'Monotributista' },
  { id: 4, label: 'Exento' },
  { id: 7, label: 'No Categorizado' },
]

// Paso explícito al cerrar cuenta: método de pago + (opcionalmente) tipo de comprobante ARCA y
// datos del receptor. "Emitir factura" es una opción, no algo obligatorio: si ARCA está caído o
// la cuenta no requiere comprobante fiscal, se puede cerrar sin facturar. Ver ModalPedido.jsx.
export default function CierreCuentaModal({ mesaId, pedidoId, titulo = 'Cerrar cuenta', clienteInicial, cambio, onConfirm, onCancel, submitting }) {
  useEscape(onCancel)
  const [config, setConfig] = useState(null)
  const [loadingConfig, setLoadingConfig] = useState(true)
  const [error, setError] = useState(null)

  const [formas, setFormas] = useState([])
  const [pago, setPago] = useState({ forma: 'efectivo' })
  const [mixto, setMixto] = useState(null) // lista de pagos cuando se paga con varias formas
  const [cliente, setCliente] = useState(clienteInicial ?? null)
  const [premios, setPremios] = useState([]) // premios de sellos alcanzados (Clientes RF24); sin fidelización queda vacío
  const [premio, setPremio] = useState('')
  const [socio, setSocio] = useState(null) // puntos del socio elegido, para canjearlos
  useEffect(() => {
    setPremios([]); setPremio(''); setSocio(null)
    setPago(p => ({ ...p, puntos: false }))
    setMixto(m => m && m.map(p => ({ ...p, puntos: false })))
    if (!cliente) return
    api.llamar(`/fidelizacion/socios/${cliente.id}`).then(s => {
      if (s.socio) setSocio(s)
      if (!pedidoId) setPremios((s.sellos ?? []).filter(x => x.para_premio && x.sellos >= x.para_premio)) // el premio se canjea al cerrar la mesa completa
    }).catch(() => {})
  }, [cliente, pedidoId])
  const [previa, setPrevia] = useState(null)
  const [descuento, setDescuento] = useState(null)
  const puedeDescontar = api.can(api.getUsuario(), 'ventas.descuentos.aplicar')

  useEffect(() => {
    api.llamar('/formas-pago').then(f => setFormas(f.filter(x => x.activa))).catch(err => setError(err.message))
  }, [])
  // El total depende de las promociones: por forma de pago (solo con un único pago), por cliente socio y por el premio elegido.
  const formaPromo = mixto ? '' : pago.forma
  useEffect(() => {
    api.llamar(`/mesas/${mesaId}/total-cobro${api.qs({ pedido_id: pedidoId, forma_pago: formaPromo, cliente_id: cliente?.id, premio_regla_id: premio })}`)
      .then(p => { setPrevia(p); setError(null) }).catch(err => setError(err.message))
  }, [mesaId, pedidoId, formaPromo, cliente, premio])

  const base = centavos(previa?.total)
  const rebaja = !descuento?.valor ? 0 : descuento.tipo === 'porcentaje' ? Math.round(base * Number(descuento.valor) / 100) : centavos(descuento.valor)
  const total = (base - rebaja) / 100
  // Devolución con cambio: lo que trae paga la cuenta nueva; se cobra o se le devuelve solo la diferencia.
  const compensa = cambio ? Math.min(centavos(cambio.valor), base - rebaja) / 100 : 0
  const aCobrar = (centavos(total) - centavos(compensa)) / 100
  const aDevolver = cambio ? (centavos(cambio.valor) - centavos(compensa)) / 100 : 0
  const gratis = !cambio && !!premio && !!previa && aCobrar <= 0 // el premio cubre toda la cuenta: ni pago ni factura
  const nada = gratis || (!!cambio && !!previa && aCobrar <= 0)
  const [reintegro, setReintegro] = useState({})
  const falta = mixto ? (centavos(aCobrar) - mixto.reduce((a, p) => a + centavos(p.importe), 0)) / 100 : 0
  const porCodigo = (c) => formas.find(f => f.codigo === c)
  const usaCuenta = (mixto ?? [pago]).some(p => p.forma === 'cuenta_corriente' || p.forma === 'vale')
  const aCuenta = !nada && (mixto ?? [pago]).some(p => p.forma === 'cuenta_corriente')
  const cambiarFila = (i, cambio) => setMixto(m => m.map((p, k) => (k === i ? { ...p, ...cambio } : p)))
  const [facturar, setFacturar] = useState(true)
  const [caea, setCaea] = useState(false)
  const [consultando, setConsultando] = useState(false)
  const completarCuit = async () => {
    setConsultando(true); setError(null)
    try {
      const p = await api.llamar(`/padron/${docNro.trim()}`)
      if (p.estado && p.estado !== 'ok') return setError(`ARCA no devolvió datos: completalos a mano. ${p.motivo ?? ''}`)
      setReceptorNombre(p.razon_social ?? receptorNombre); setDomicilioReceptor(p.domicilio ?? domicilioReceptor)
      if (p.condicion_iva_receptor_id) setCondicionIvaReceptorId(p.condicion_iva_receptor_id)
    } catch (err) { setError(`${err.message} Completá los datos a mano.`) } finally { setConsultando(false) }
  }
  const [tipoComprobante, setTipoComprobante] = useState(null)
  const [consumidorFinal, setConsumidorFinal] = useState(true)
  const [docTipo, setDocTipo] = useState(99)
  const [docNro, setDocNro] = useState('')
  const [condicionIvaReceptorId, setCondicionIvaReceptorId] = useState(5)
  const [receptorNombre, setReceptorNombre] = useState('')
  const [domicilioReceptor, setDomicilioReceptor] = useState('')

  useEffect(() => {
    api.getFacturaConfig()
      .then((data) => {
        setConfig(data)
        setTipoComprobante(data.tipos_comprobante[0]?.tipo_comprobante ?? null)
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoadingConfig(false))
  }, [])

  // Factura A exige receptor con CUIT: si se elige ese tipo, se fuerza a cargarlo.
  useEffect(() => {
    if (tipoComprobante === 1) {
      setConsumidorFinal(false)
      setDocTipo(80)
      setCondicionIvaReceptorId((prev) => (prev === 5 ? 1 : prev))
    }
  }, [tipoComprobante])

  const handleConsumidorFinalToggle = (checked) => {
    setConsumidorFinal(checked)
    if (checked) {
      setDocTipo(99)
      setDocNro('')
      setCondicionIvaReceptorId(5)
      setReceptorNombre('')
      setDomicilioReceptor('')
    } else {
      setDocTipo(96)
    }
  }

  const configNoDisponible = !loadingConfig && !config
  const puedeFacturar = facturar && !configNoDisponible && !gratis

  // Con cuentas en moneda extranjera (Clientes RF11) se elige a cuál se carga; por defecto, la de pesos.
  const [monedasCuenta, setMonedasCuenta] = useState([])
  const [monedaElegida, setMonedaElegida] = useState('')
  useEffect(() => {
    setMonedasCuenta([]); setMonedaElegida('')
    if (!cliente) return
    api.llamar(`/cuentas-corrientes${api.qs({ cliente_id: cliente.id })}`)
      .then(c => setMonedasCuenta(c.filter(x => x.estado !== 'cerrada').map(x => x.moneda).sort((a, b) => (b === 'ARS') - (a === 'ARS'))))
      .catch(() => {}) // sin permiso de ver cuentas se cobra contra la de pesos
  }, [cliente])
  const monedaCuenta = monedaElegida || monedasCuenta[0] || 'ARS'

  const handleSubmit = () => {
    if (puedeFacturar && !consumidorFinal && !(docNro.trim() && Number(docNro.trim()) > 0)) {
      setError(`Ingresá un ${docTipo === 80 ? 'CUIT' : 'DNI'} válido (mayor a 0).`)
      return
    }
    if (descuento) {
      if (!(rebaja !== 0 && rebaja < base)) return setError('El valor no puede ser cero y un descuento tiene que ser menor que el total. Un valor negativo es un recargo.')
      if (!descuento.motivo.trim()) return setError('Indicá el motivo del descuento o recargo.')
    }
    if (!nada && mixto && falta !== 0) return setError(`La suma de los pagos no coincide con el total ${dinero(aCobrar)}.`)
    if (!nada && usaCuenta && !cliente && (mixto ?? [pago]).some(p => p.forma === 'cuenta_corriente')) return setError('Para cobrar a cuenta corriente elegí el cliente.')
    setError(null)
    const unico = armarPago(pago, aCobrar)
    const pagos = nada ? { pagos: [] } : mixto ? { pagos: mixto.map(p => armarPago(p, Number(p.importe))) }
      : Object.keys(unico).length > 2 ? { pagos: [unico] } : { metodo_pago: pago.forma }
    onConfirm({
      ...pagos,
      ...(cambio && { cambio: { venta_id_global: cambio.venta_id_global, motivo: cambio.motivo, reingreso: cambio.reingreso, items: cambio.items, ...(aDevolver > 0 && reintegroDe(reintegro)) } }),
      ...(cliente && { cliente_id: cliente.id }),
      ...(aCuenta && monedaCuenta !== 'ARS' && { cuenta_moneda: monedaCuenta }),
      ...(premio && { premio_sellos: { regla_id: Number(premio) } }),
      ...(descuento && { descuento: { tipo: descuento.tipo, valor: Number(descuento.valor), motivo: descuento.motivo.trim() } }),
      tipo_comprobante: puedeFacturar ? tipoComprobante : null,
      ...(puedeFacturar && caea && { modalidad: 'caea' }),
      ...(!puedeFacturar && { modalidad: 'no_fiscal' }), // sin factura sale un ticket no fiscal
      doc_tipo: puedeFacturar ? docTipo : null,
      doc_nro: puedeFacturar ? (consumidorFinal ? '0' : docNro.trim()) : null,
      condicion_iva_receptor_id: puedeFacturar ? condicionIvaReceptorId : null,
      receptor_nombre: puedeFacturar ? (receptorNombre.trim() || null) : null,
      domicilio_receptor: puedeFacturar ? (domicilioReceptor.trim() || null) : null,
    })
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50"
      onClick={(e) => e.target === e.currentTarget && onCancel()}
    >
      <div className="animate-fade-in bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 max-h-[90vh] overflow-y-auto">
        <div className="bg-rose-600 px-6 py-4 text-white">
          <h2 className="font-bold text-lg">{titulo}</h2>
          <p className="text-xs opacity-90">Elegí cómo se pagó y si corresponde emitir comprobante.</p>
        </div>

        <div className="p-6">
          {cambio && previa && (
            <div className="text-sm text-stone-600 mb-2">
              <p className="flex justify-between"><span>Lo que se lleva</span><span>{dinero(total)}</span></p>
              <p className="flex justify-between"><span>Lo que devuelve</span><span>−{dinero(cambio.valor)}</span></p>
            </div>
          )}
          <div className="flex justify-between items-center rounded-xl border bg-stone-50 px-4 py-3 mb-4">
            <span className="text-sm font-semibold text-stone-600">{aDevolver > 0 && previa ? 'A devolverle' : 'A cobrar'}</span>
            <span className="text-2xl font-black text-rose-600">{previa ? dinero(aDevolver > 0 ? aDevolver : aCobrar) : '…'}</span>
          </div>
          {previa && aDevolver > 0 && <div className="grid grid-cols-2 gap-2 mb-4"><FormaReintegro pagos={cambio.pagos} devolucion={reintegro} onChange={setReintegro} /></div>}
          {previa?.premio && <p className="text-xs text-emerald-600 mb-3">Premio {previa.premio.nombre}: −{dinero(previa.premio.importe)}{gratis && '. Cubre toda la cuenta: no se cobra ni se factura.'}</p>}
          {previa?.promociones?.length > 0 && <p className="text-xs text-emerald-600 mb-3">Promociones: {previa.promociones.map(p => `${p.nombre} −${dinero(p.importe)}`).join(', ')}</p>}

          {previa?.ajuste_forma_pago && (({ nombre, porcentaje, importe }) => (
            <p className={`text-xs mb-3 ${importe > 0 ? 'text-amber-700' : 'text-emerald-600'}`}>{importe > 0 ? 'Recargo' : 'Descuento'} por {nombre} ({Math.abs(porcentaje)} %): {importe > 0 ? '+' : '−'}{dinero(Math.abs(importe))}</p>
          ))(previa.ajuste_forma_pago)}

          {puedeDescontar && (
            <div className="mb-4">
              <label className="flex items-center gap-2 text-sm text-stone-700 font-semibold select-none">
                <input type="checkbox" checked={!!descuento} onChange={e => setDescuento(e.target.checked ? { tipo: 'porcentaje', valor: '', motivo: '' } : null)} />
                Aplicar descuento o recargo
              </label>
              {descuento && (
                <div className="space-y-2 mt-2">
                  <div className="flex gap-2">
                    <select value={descuento.tipo} onChange={e => setDescuento({ ...descuento, tipo: e.target.value })} aria-label="Tipo de descuento" className="campo">
                      <option value="porcentaje">%</option>
                      <option value="importe">$</option>
                    </select>
                    <input type="number" step="0.01" value={descuento.valor} onChange={e => setDescuento({ ...descuento, valor: e.target.value })} placeholder="Valor (negativo = recargo)" aria-label="Valor del descuento; negativo es un recargo" className="campo flex-1" />
                  </div>
                  <input value={descuento.motivo} maxLength={255} onChange={e => setDescuento({ ...descuento, motivo: e.target.value })} placeholder="Motivo (obligatorio)" aria-label="Motivo del descuento" className="campo w-full" />
                  {rebaja > 0 && <p className="text-xs text-stone-500">Descuento: −{dinero(rebaja / 100)}</p>}
                  {rebaja < 0 && <p className="text-xs text-amber-700">Recargo: +{dinero(-rebaja / 100)}</p>}
                </div>
              )}
            </div>
          )}

          {!nada && (<>
          <p className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">Método de pago</p>
          {!mixto ? (
            <div className="mb-3 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {formas.map((f) => (
                  <button key={f.codigo} onClick={() => setPago({ forma: f.codigo })} disabled={f.disponible === false} title={f.motivo_no_disponible}
                    className={`py-2 rounded-lg text-sm font-semibold border transition disabled:opacity-40 disabled:cursor-not-allowed
                      ${pago.forma === f.codigo ? 'bg-cafe-800 text-white border-cafe-800' : 'border-stone-200 text-stone-600 hover:bg-stone-50'}`}>
                    {ICONOS[f.codigo] ?? '➕'} {f.nombre}
                  </button>
                ))}
              </div>
              <ExtrasPago forma={porCodigo(pago.forma)} pago={pago} importe={aCobrar} socio={socio} onChange={c => setPago(p => ({ ...p, ...c }))} />
            </div>
          ) : (
            <div className="mb-3 space-y-3">
              {mixto.map((p, i) => (
                <div key={i} className="space-y-2 border-b border-stone-100 pb-2">
                  <div className="flex gap-2">
                    <select value={p.forma} onChange={e => cambiarFila(i, { forma: e.target.value, recibido: '', recibido_divisa: '', referencia: '', instrumento: '', puntos: false })} aria-label="Forma de pago" className="campo flex-1">
                      {formas.filter(f => f.disponible !== false).map(f => <option key={f.codigo} value={f.codigo}>{f.nombre}</option>)}
                    </select>
                    <input type="number" min="0" step="0.01" value={p.importe} onChange={e => cambiarFila(i, { importe: e.target.value })} placeholder="Importe" aria-label="Importe" className="campo w-28" />
                    {mixto.length > 2 && <button type="button" onClick={() => setMixto(m => m.filter((_, k) => k !== i))} aria-label="Quitar pago" className="text-stone-400 hover:text-rose-600">✕</button>}
                  </div>
                  <ExtrasPago forma={porCodigo(p.forma)} pago={p} importe={p.importe} socio={socio} onChange={c => cambiarFila(i, c)} />
                </div>
              ))}
              <div className="flex justify-between text-sm">
                <button type="button" onClick={() => setMixto(m => [...m, { forma: 'efectivo', importe: falta > 0 ? falta.toFixed(2) : '' }])} className="underline text-cafe-800">+ Otro pago</button>
                <span className={falta === 0 ? 'text-emerald-600 font-semibold' : 'text-rose-600 font-semibold'}>{falta === 0 ? 'Completo' : falta > 0 ? `Falta ${dinero(falta)}` : `Sobra ${dinero(-falta)}`}</span>
              </div>
            </div>
          )}
          {mixto && formas.some(f => Number(f.ajuste_porcentaje)) && <p className="text-xs text-stone-500 mb-2">Al pagar con varias formas no se aplican recargos ni descuentos por forma de pago.</p>}
          <button type="button" disabled={!previa} onClick={() => setMixto(mixto ? null : [{ ...pago, importe: '' }, { forma: 'tarjeta_debito', importe: '' }])}
            className="text-sm underline text-cafe-800 mb-4 disabled:opacity-40">
            {mixto ? 'Pagar con una sola forma' : 'Pagar con varias formas'}
          </button>
          </>)}

          <div className="mb-4">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">Cliente {usaCuenta ? '' : '(opcional)'}</p>
            <BuscadorCliente cliente={cliente} onElegir={setCliente} />
            {aCuenta && monedasCuenta.some(m => m !== 'ARS') && (
              <label className="block text-sm text-stone-600 mt-2">Cuenta a la que se carga
                <select value={monedaCuenta} onChange={e => setMonedaElegida(e.target.value)} className="campo w-full mt-1">
                  {monedasCuenta.map(m => <option key={m} value={m}>{m === 'ARS' ? 'Pesos (ARS)' : `${m}: se convierte a la cotización del día`}</option>)}
                </select>
              </label>
            )}
            {premios.length > 0 && (
              <label className="block text-sm text-stone-600 mt-2">Premio de sellos disponible
                <select value={premio} onChange={e => setPremio(e.target.value)} className="campo w-full mt-1"><option value="">No canjear ahora</option>{premios.map(x => <option key={x.regla_id} value={x.regla_id}>Canjear: {x.regla}</option>)}</select>
              </label>
            )}
          </div>

          {!gratis && (<>
          <label className="flex items-center gap-2 text-sm text-stone-700 mb-4 select-none font-semibold">
            <input
              type="checkbox"
              checked={facturar}
              onChange={(e) => setFacturar(e.target.checked)}
            />
            Emitir factura electrónica (ARCA)
          </label>
          {facturar && (
            <label className="flex items-center gap-2 text-sm text-stone-600 mb-4 select-none"><input type="checkbox" checked={caea} onChange={e => setCaea(e.target.checked)} />Sin conexión con ARCA: facturar con CAEA</label>
          )}

          {facturar && (
            loadingConfig ? (
              <div className="flex justify-center py-6"><Spinner /></div>
            ) : !config ? (
              <p className="text-amber-600 text-xs mb-5 bg-amber-50 rounded-lg px-3 py-2">
                No se pudo cargar la configuración de facturación. Desmarcá "Emitir factura" para
                cerrar la cuenta igual, sin comprobante fiscal, o reintentá más tarde desde Facturación.
              </p>
            ) : (
              <>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">Comprobante</p>
                <div className="flex gap-2 mb-5">
                  {config.tipos_comprobante.map((t) => (
                    <button
                      key={t.tipo_comprobante}
                      onClick={() => setTipoComprobante(t.tipo_comprobante)}
                      className={`flex-1 py-2 rounded-lg text-sm font-semibold border transition
                        ${tipoComprobante === t.tipo_comprobante ? 'bg-cafe-800 text-white border-cafe-800' : 'border-stone-200 text-stone-600 hover:bg-stone-50'}`}
                    >
                      {t.nombre}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 text-sm text-stone-600 mb-3 select-none">
                  <input
                    type="checkbox"
                    checked={consumidorFinal}
                    disabled={tipoComprobante === 1}
                    onChange={(e) => handleConsumidorFinalToggle(e.target.checked)}
                  />
                  Consumidor Final (sin CUIT/DNI)
                </label>

                {!consumidorFinal && (
                  <div className="space-y-2 mb-5">
                    <div className="flex gap-2">
                      <select
                        value={docTipo}
                        disabled={tipoComprobante === 1}
                        onChange={(e) => setDocTipo(Number(e.target.value))}
                        className="border rounded-lg px-2 py-2 text-sm"
                      >
                        <option value={96}>DNI</option>
                        <option value={80}>CUIT</option>
                      </select>
                      <input
                        value={docNro}
                        onChange={(e) => setDocNro(e.target.value.replace(/\D/g, ''))}
                        placeholder={docTipo === 80 ? 'CUIT (11 dígitos)' : 'DNI'}
                        className="flex-1 border rounded-lg px-3 py-2 text-sm"
                      />
                    </div>
                    <select
                      value={condicionIvaReceptorId}
                      onChange={(e) => setCondicionIvaReceptorId(Number(e.target.value))}
                      className="w-full border rounded-lg px-3 py-2 text-sm"
                    >
                      {CONDICIONES_IVA_RECEPTOR.map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </select>
                    {docTipo === 80 && <button type="button" onClick={completarCuit} disabled={consultando || docNro.length !== 11} className="btn bg-marca-600 hover:bg-marca-700 btn-chico">{consultando ? 'Consultando…' : 'Completar desde ARCA'}</button>}
                    <input
                      value={receptorNombre}
                      onChange={(e) => setReceptorNombre(e.target.value)}
                      placeholder="Nombre / Razón social (opcional)"
                      className="w-full border rounded-lg px-3 py-2 text-sm"
                    />
                    <input
                      value={domicilioReceptor}
                      onChange={(e) => setDomicilioReceptor(e.target.value)}
                      placeholder="Domicilio (opcional)"
                      className="w-full border rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                )}
              </>
            )
          )}
          </>)}

          {error && <p className="text-rose-600 text-sm mb-3">{error}</p>}

          <div className="flex flex-col gap-2">
            <button
              onClick={handleSubmit}
              disabled={submitting || !previa || (puedeFacturar && tipoComprobante === null)}
              className="bg-rose-600 text-white py-2.5 rounded-xl font-bold hover:bg-rose-700 transition disabled:opacity-50"
            >
              {submitting ? '⏳ Procesando…' : puedeFacturar ? '💳 Cerrar y facturar' : '💳 Cerrar sin facturar'}
            </button>
            <button onClick={onCancel} disabled={submitting}
              className="text-stone-400 text-sm py-1 hover:text-stone-600 transition">
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
