import { useState, useEffect } from 'react'
import { can, getFunciones } from '../../api'
import { PERMISO_VISTA } from '../../utils/vistas'

const Ico = ({ d }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="w-4 h-4 shrink-0">{d}</svg>
)
const ICONOS = {
  mesas: <Ico d={<><rect x="3" y="8" width="18" height="3" rx="1" /><path d="M5 11v6M19 11v6M8 17h8" /></>} />,
  historial: <Ico d={<><path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5M12 7v5l3.5 3.5" /></>} />,
  productos: <Ico d={<><path d="M20 7H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /></>} />,
  insumos: <Ico d={<><path d="M4 4h5l1 4h9l-2 8H8L5 6" /><circle cx="9" cy="19" r="1.5" /><circle cx="17" cy="19" r="1.5" /></>} />,
  usuarios: <Ico d={<><circle cx="9" cy="8" r="3.2" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 11.5a3 3 0 1 0 0-6M18 14.4c1.7.7 3 2.4 3 4.6" /></>} />,
  notificaciones: <Ico d={<><path d="M6 9a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z" /><path d="M10 19a2 2 0 0 0 4 0" /></>} />,
}

const PUNTO = <Ico d={<circle cx="12" cy="12" r="3" />} />

// Una sola lista define el menú, el título de cada pantalla y sus migas de pan.
const GRUPOS = [
  { grupo: 'Operaciones', items: [{ id: 'inicio', titulo: 'Inicio' }, { id: 'mesas', titulo: 'Panel de Mesas' }, { id: 'mostrador', titulo: 'Mostrador y para llevar' }, { id: 'movil', titulo: 'Pedido desde el celular' }, { id: 'historial', titulo: 'Historial de Pedidos' }, { id: 'ventas', titulo: 'Registro de ventas' }, { id: 'facturacion', titulo: 'Facturación' }, { id: 'cocina', titulo: 'Cocina' }, { id: 'reservas', titulo: 'Reservas' }, { id: 'comisiones', titulo: 'Comisiones' }] },
  { grupo: 'Catálogo e inventario', items: [{ id: 'productos', titulo: 'Productos' }, { id: 'insumos', titulo: 'Insumos' }, { id: 'stock', titulo: 'Stock' }, { id: 'stock-config', titulo: 'Configuración de stock' }, { id: 'inventario', titulo: 'Inventario' }, { id: 'produccion', titulo: 'Producción' }, { id: 'proveedores', titulo: 'Proveedores' }, { id: 'ingreso-foto', titulo: 'Ingreso por foto' }, { id: 'alergenos', titulo: 'Alérgenos por artículo' }, { id: 'calidad', titulo: 'Calidad y trazabilidad' }, { id: 'config-ventas', titulo: 'Precios y pagos' }, { id: 'carta', titulo: 'Carta y modificadores' }, { id: 'precios', titulo: 'Actualizar precios' }] },
  { grupo: 'Clientes', items: [{ id: 'clientes', titulo: 'Clientes y cuentas' }, { id: 'cobranzas', titulo: 'Recibos y remitos' }, { id: 'fidelizacion', titulo: 'Fidelización' }] },
  { grupo: 'Finanzas', items: [{ id: 'fin-cajas', titulo: 'Cajas y turnos' }, { id: 'fin-pagos', titulo: 'Gastos y pagos' }, { id: 'fin-cobros', titulo: 'Cobros y conciliación' }, { id: 'fin-informes', titulo: 'Informes financieros' }] },
  { grupo: 'Compras', items: [{ id: 'com-proveedores', titulo: 'Proveedores (compras)' }, { id: 'com-comprobantes', titulo: 'Comprobantes de compra' }, { id: 'com-pagos', titulo: 'Deuda y pagos' }, { id: 'com-abastecimiento', titulo: 'Costos y pedidos' }] },
  { grupo: 'Venta online', items: [{ id: 'ventas-online', titulo: 'Ventas Online' }] },
  { grupo: 'Contabilidad', items: [{ id: 'contable', titulo: 'Contable' }] },
  { grupo: 'Administración', items: [{ id: 'usuarios', titulo: 'Usuarios y accesos' }, { id: 'notificaciones', titulo: 'Notificaciones' }, { id: 'padron', titulo: 'Consulta de CUIT' }, { id: 'seguridad', titulo: 'Verificación en dos pasos' }] },
  { grupo: 'Sistema', items: [{ id: 'copias', titulo: 'Copias de seguridad' }, { id: 'integraciones', titulo: 'Monedas y equivalencias' }, { id: 'correo', titulo: 'Correo' }, { id: 'consolidacion', titulo: 'Sucursales' }] },
]

// Pantallas que solo existen si alguna de estas funciones está activa (el resto del menú no depende de funciones).
const FUNCION_VISTA = {
  mesas: ['VEN-SALON'], movil: ['VEN-MOVIL'], cocina: ['VEN-KDS'], reservas: ['VEN-RESERVAS'], comisiones: ['VEN-COMISIONES'], produccion: ['STK-PRODUCCION'],
  alergenos: ['STK-ALERGENOS'], calidad: ['STK-LOTES', 'STK-TRAZA', 'STK-TEMP', 'STK-ETIQUETAS'], fidelizacion: ['CLI-FIDEL'],
  seguridad: ['USU-2FA'], correo: ['USU-CORREO'],
}

// Pantallas de módulos opcionales: solo se muestran si el módulo está instalado. Las que no figuran son de Usuarios, que es obligatorio.
const MODULO_VISTA = {
  mesas: 'ventas', mostrador: 'ventas', historial: 'ventas', ventas: 'ventas', facturacion: 'ventas', cocina: 'ventas', reservas: 'ventas', comisiones: 'ventas',
  productos: 'ventas', 'config-ventas': 'ventas', carta: 'ventas', padron: 'ventas',
  movil: 'ventas', precios: 'ventas', insumos: 'stock', stock: 'stock', 'stock-config': 'stock', inventario: 'stock', produccion: 'stock', proveedores: 'stock', 'ingreso-foto': 'stock', alergenos: 'stock', calidad: 'stock',
  clientes: 'clientes', cobranzas: 'clientes', fidelizacion: 'clientes',
  'fin-cajas': 'financiero', 'fin-pagos': 'financiero', 'fin-cobros': 'financiero', 'fin-informes': 'financiero',
  'com-proveedores': 'compras', 'com-comprobantes': 'compras', 'com-pagos': 'compras', 'com-abastecimiento': 'compras',
  contable: 'contable', 'ventas-online': 'ventas_online',
}

export const TITULOS =Object.fromEntries(
  GRUPOS.flatMap(g => g.items.map(i => [i.id, { titulo: i.titulo, grupo: g.grupo, icono: ICONOS[i.id] ?? PUNTO }]))
)

export default function Menu({ vista, setVista, usuario, enLinea, nuevasNotif }) {
  const nombre = usuario?.nombre || usuario?.username
  // Se vuelve a consultar al cambiar de pantalla, así un cambio en Funciones se nota sin recargar. Si falla, se muestra todo.
  const [activas, setActivas] = useState(null)
  const [modulos, setModulos] = useState(null)
  useEffect(() => {
    getFunciones().then(r => { setActivas(new Set(r.funciones.filter(f => f.activa).map(f => f.id))); setModulos(new Set(r.modulos)) }).catch(() => {})
  }, [vista])
  const visible = (id) => (!modulos || !MODULO_VISTA[id] || modulos.has(MODULO_VISTA[id]))
    && (!activas || !FUNCION_VISTA[id] || FUNCION_VISTA[id].some(f => activas.has(f)))
  return (
    <aside className="fixed inset-y-0 left-0 z-40 w-64 max-w-[85vw] md:static md:z-auto md:w-60 shrink-0 bg-cafe-800 text-stone-300 flex flex-col">
      <div className="h-[50px] text-arena-300 font-semibold tracking-[0.25em] grid place-items-center border-b border-white/10">CHEPOLA</div>

      <div className="flex items-center gap-3 px-4 py-4">
        <span className="w-10 h-10 rounded-full bg-arena-300 text-cafe-800 grid place-items-center font-bold uppercase">{nombre?.[0]}</span>
        <div className="min-w-0">
          <p className="text-white text-sm font-semibold truncate">{nombre}</p>
          <p className="text-xs flex items-center gap-1">
            <span className={`w-2 h-2 rounded-full ${enLinea ? 'bg-green-500' : 'bg-red-500'}`} />
            {enLinea ? 'En línea' : 'Sin conexión'}
          </p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto pb-4">
        {GRUPOS.map(g => {
          const items = g.items.filter(i => visible(i.id) && (PERMISO_VISTA[i.id] === undefined || can(usuario, PERMISO_VISTA[i.id])))
          if (items.length === 0) return null
          return (
            <div key={g.grupo}>
              <p className="px-5 pt-4 pb-1 text-[11px] uppercase tracking-wider text-stone-400">{g.grupo}</p>
              {items.map(i => (
                <button
                  key={i.id}
                  onClick={() => setVista(i.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2 mx-2 my-0.5 text-sm text-left rounded-lg transition
                    ${vista === i.id ? 'bg-arena-300 text-cafe-800 font-semibold' : 'hover:bg-white/10 hover:text-white'}`}
                >
                  {ICONOS[i.id] ?? PUNTO}
                  <span className="flex-1">{i.titulo}</span>
                  {i.id === 'notificaciones' && nuevasNotif > 0 && (
                    <span className="bg-rose-400 text-white text-[11px] font-bold rounded px-1.5">{nuevasNotif}</span>
                  )}
                </button>
              ))}
            </div>
          )
        })}
      </nav>
    </aside>
  )
}
