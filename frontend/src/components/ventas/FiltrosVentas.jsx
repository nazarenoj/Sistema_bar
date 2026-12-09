import { useState, useEffect } from 'react'
import * as api from '../../api'
import { Campo } from '../layout/Modal'
import BuscadorCliente from '../mesas/BuscadorCliente'

// Resto de los filtros combinables del registro (Ventas RF20), plegados para que la pantalla siga siendo simple.
const OPCIONES = {
  modalidad: ['Comprobante fiscal', [['cae', 'CAE'], ['caea', 'CAEA'], ['no_fiscal', 'No fiscal'], ['sin_comprobante', 'Sin comprobante']]],
  tipo_comprobante: ['Tipo', [['1', 'Factura A'], ['6', 'Factura B'], ['11', 'Factura C'], ['ticket', 'Ticket']]],
  canal: ['Modalidad', [['salon', 'Salón'], ['mostrador', 'Mostrador'], ['para_llevar', 'Para llevar'], ['delivery', 'Delivery'], ['retiro', 'Retiro']]],
  origen: ['Origen', [['local', 'Local'], ['ventas_online', 'Ventas Online'], ['plataforma', 'Plataforma']]],
  estado_arca: ['Estado en ARCA', [['aprobada', 'Aprobada'], ['pendiente', 'Pendiente'], ['rechazada', 'Rechazada'], ['error', 'Error'], ['indeterminada', 'Emisión en resolución']]],
  turno: ['Turno', [['manana', 'Mañana'], ['tarde', 'Tarde']]],
  garantia: ['Garantía', [['vigente', 'Vigente'], ['vencida', 'Vencida']]],
}
// Listas que vienen del servidor: si la función está apagada o no hay permiso, el filtro no se muestra (RF20).
const LISTAS = [['forma_pago', 'Forma de pago', '/formas-pago', 'codigo'], ['salon_id', 'Salón', '/salones', 'id'], ['categoria_id', 'Categoría', '/categorias', 'id'], ['promocion_id', 'Promoción', '/promociones', 'id']]
const TEXTOS = [['numero', 'N.º de comprobante'], ['receptor', 'Receptor (nombre o documento)'], ['producto', 'Artículo'], ['mozo', 'Mozo o vendedor'], ['serie', 'N.º de serie'],
  ['silla', 'N.º de silla', 'number'], ['importe_min', 'Importe desde', 'number'], ['importe_max', 'Importe hasta', 'number'], ['hora_desde', 'Hora desde', 'time'], ['hora_hasta', 'Hora hasta', 'time']]
const MARCAS = [['incluir_anuladas', '1', 'Incluir anuladas'], ['pendiente_facturacion', '1', 'No fiscal pendiente de facturar'], ['pendiente_caea', '1', 'Pendiente de informar (CAEA)'],
  ['estado_arca', 'indeterminada', 'Emisión en resolución'], ['integracion_pendiente', '1', 'Integración pendiente'], ['pendiente_costo', '1', 'Pendiente de costo']]

export default function FiltrosVentas({ filtros, set }) {
  const [abierto, setAbierto] = useState(false)
  const [listas, setListas] = useState({})
  const [conClientes, setConClientes] = useState(false)
  const [cliente, setCliente] = useState(null)
  const [cajas, setCajas] = useState([])
  useEffect(() => {
    if (!abierto) return
    for (const [k, , ruta] of LISTAS) api.llamar(ruta).then(d => setListas(l => ({ ...l, [k]: d }))).catch(() => {})
    // Sin Clientes o sin Financiero estas consultas fallan y los filtros no se muestran.
    api.llamar('/clientes?limite=1').then(() => setConClientes(true)).catch(() => {})
    api.llamar('/financiero/cuentas').then(c => setCajas(c.filter(x => x.tipo === 'caja_efectivo' && x.terminal_id))).catch(() => {})
  }, [abierto])

  const select = (k, etiqueta, opciones) => (
    <Campo key={k} etiqueta={etiqueta}>
      <select value={filtros[k] ?? ''} onChange={set(k)} className="campo w-full"><option value="">Todos</option>{opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
    </Campo>
  )
  const elegirCliente = (c) => { setCliente(c); set('cliente_id')({ target: { value: c?.id ?? '' } }) }
  const marcas = conClientes ? [...MARCAS, ['forma_pago', 'cuenta_corriente', 'Vendidas a cuenta corriente'], ['remitos_pendientes', '1', 'Ver remitos de cuenta pendientes de facturar']] : MARCAS
  const activos = Object.entries(filtros).filter(([k, v]) => v && !['desde', 'hasta', 'estado', 'mesa', 'usuario', 'sucursal'].includes(k)).length

  return (
    <>
      <button type="button" onClick={() => setAbierto(a => !a)} aria-expanded={abierto} className="underline text-sm text-cafe-800 text-left pb-1">
        {abierto ? 'Menos filtros' : `Más filtros${activos ? ` (${activos})` : ''}`}
      </button>
      {abierto && (
        <div className="col-span-2 md:col-span-6 grid grid-cols-2 md:grid-cols-4 gap-3 border border-stone-200 rounded-xl p-3">
          {LISTAS.filter(([k]) => listas[k]?.length).map(([k, etiqueta, , valor]) => select(k, etiqueta, listas[k].map(x => [x[valor], x.nombre])))}
          {cajas.length > 0 && select('caja_terminal', 'Caja', cajas.map(c => [c.terminal_id, c.nombre]))}
          {conClientes && <div className="col-span-2"><p className="text-sm text-stone-600 mb-1">Cliente</p><BuscadorCliente cliente={filtros.cliente_id ? cliente : null} onElegir={elegirCliente} /></div>}
          {Object.entries(OPCIONES).map(([k, [etiqueta, opciones]]) => select(k, etiqueta, opciones))}
          {TEXTOS.map(([k, etiqueta, tipo = 'text']) => <Campo key={k} etiqueta={etiqueta}><input type={tipo} value={filtros[k] ?? ''} onChange={set(k)} className="campo w-full" /></Campo>)}
          <div className="col-span-2 md:col-span-4 flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {marcas.map(([k, valor, etiqueta]) => (
              <label key={k} className="flex items-center gap-1.5">
                <input type="checkbox" checked={filtros[k] === valor} onChange={e => set(k)({ target: { value: e.target.checked ? valor : '' } })} />{etiqueta}
              </label>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
