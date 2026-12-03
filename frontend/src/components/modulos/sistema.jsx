import { useState, useEffect } from 'react'
import * as api from '../../api'
import Spinner from '../Spinner'
import Modulo from '../layout/Modulo'
import SegundoFactor from './SegundoFactor'
import CorreoConfig from './CorreoConfig'

// Mes en curso, para los informes que piden un rango de fechas.
const hoy = new Date()
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const MES = [{ k: 'desde', etiqueta: 'Desde', tipo: 'date', defecto: iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1)) }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date', defecto: iso(hoy) }]

export const Copias = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'copias', titulo: 'Copias de seguridad', ruta: '/copias', permiso: 'usuarios.copias.gestionar',
      ayuda: 'Las copias se cifran con la clave que configures. Sin esa clave no se pueden restaurar.',
      crear: { titulo: 'Generar copia ahora', ruta: '/copias', mensaje: 'Copia generada.', campos: [{ k: 'clave', etiqueta: 'Clave de cifrado', tipo: 'password' }] },
      ver: { titulo: 'Copia', ruta: (f) => `/copias/${f.id}/detalle` },
      acciones: [
        { titulo: 'Verificar', ruta: (f) => `/copias/${f.id}/verificar`, mensaje: 'Copia verificada.', campos: [{ k: 'clave', etiqueta: 'Clave de cifrado', tipo: 'password' }] },
        {
          titulo: 'Restaurar', estilo: 'rojo', ruta: (f) => `/copias/${f.id}/restaurar`, mensaje: 'Restauración hecha.', confirmar: 'Restaurar reemplaza los datos actuales. ¿Seguro?',
          campos: [{ k: 'clave', etiqueta: 'Clave de cifrado', tipo: 'password' }, { k: 'confirmacion', etiqueta: 'Escribí RESTAURAR para confirmar', requerido: true }],
        },
      ],
    },
    { id: 'programacion', titulo: 'Programación', ruta: '/copias/programacion', permiso: 'usuarios.copias.gestionar',
      ayuda: 'Las copias automáticas usan la clave configurada en el servidor (variable COPIAS_CLAVE).',
      crear: { titulo: 'Cambiar programación', metodo: 'PUT', ruta: '/copias/programacion', campos: [
        { k: 'frecuencia_horas', etiqueta: 'Cada cuántas horas', tipo: 'entero' }, { k: 'hora', etiqueta: 'A partir de qué hora (0 a 23)', tipo: 'entero' }, { k: 'alerta_horas', etiqueta: 'Avisar si pasan estas horas sin copia', tipo: 'entero' },
        { k: 'retener_diarias', etiqueta: 'Conservar diarias', tipo: 'entero' }, { k: 'retener_semanales', etiqueta: 'Conservar semanales', tipo: 'entero' }, { k: 'retener_mensuales', etiqueta: 'Conservar mensuales', tipo: 'entero' }] } },
    { id: 'destino', titulo: 'Destino externo', ruta: '/copias/destino', permiso: 'usuarios.copias.gestionar',
      crear: [{ titulo: 'Configurar destino', metodo: 'PUT', ruta: '/copias/destino', campos: [
        { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, opciones: [['carpeta', 'Carpeta'], ['http', 'Dirección web (https)']] }, { k: 'ruta', etiqueta: 'Carpeta o dirección', requerido: true }, { k: 'activo', etiqueta: 'Activo', tipo: 'checkbox', defecto: true }] },
        { titulo: 'Enviar lo pendiente', ruta: '/copias/destino/enviar', campos: [], resultado: true, mensaje: 'Envío intentado.' }] },
  ]} />
)

export const Correo = (p) => (
  <div className="space-y-8">
    {api.can(p.usuario, 'usuarios.correo.gestionar') && <CorreoConfig addToast={p.addToast} />}
    <Modulo {...p} tabs={[
      {
        id: 'cola', titulo: 'Cola de envíos', ruta: '/correo/cola', permiso: 'usuarios.correo.gestionar',
        crear: { titulo: 'Enviar prueba', ruta: '/correo/probar', mensaje: 'Prueba enviada.', campos: [{ k: 'para', etiqueta: 'Enviar a', tipo: 'email', requerido: true }] },
        acciones: [{ titulo: 'Reintentar', ruta: (f) => `/correo/cola/${f.id}/reintentar`, mostrar: (f) => f.estado === 'fallido', mensaje: 'Reintento pedido.' }],
      },
    ]} />
  </div>
)

export const Padron = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'padron', titulo: 'Consulta de CUIT', ruta: (f) => `/padron/${String(f.cuit).replace(/\D/g, '')}`,
      filtros: [{ k: 'cuit', etiqueta: 'CUIT / CUIL', requerido: true }],
      ayuda: 'Consulta el padrón de ARCA: razón social, condición frente al IVA y domicilio.',
    },
  ]} />
)

const EXTRANJERAS = { ruta: '/monedas', valor: 'codigo', texto: 'nombre', filas: (d) => d.filter(m => !m.es_local && m.activa) }
const cotizacion = (k, etiqueta) => ({ k, etiqueta, tipo: 'number', requerido: true })

export const Integraciones = (p) => (
  <Modulo {...p} tabs={[
    { id: 'monedas', titulo: 'Monedas', ruta: '/monedas', permiso: 'usuarios.gestionar',
      crear: { titulo: 'Moneda', ruta: '/monedas', campos: [{ k: 'codigo', etiqueta: 'Código (USD, EUR…)', requerido: true }, { k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'simbolo', etiqueta: 'Símbolo', requerido: true }],
        armar: (v) => ({ codigo: v.codigo.trim().toUpperCase(), nombre: v.nombre, simbolo: v.simbolo }) },
      acciones: [{ titulo: 'Activar / desactivar', metodo: 'PUT', ruta: (f) => `/monedas/${f.codigo}/activa`, body: (f) => ({ activa: !f.activa }), mostrar: (f) => !f.es_local, mensaje: 'Moneda actualizada.' }] },
    { id: 'cotizaciones', titulo: 'Cotizaciones', ruta: '/monedas/cotizaciones', permiso: 'usuarios.cotizaciones.cargar', ocultar: ['id'], formato: { fecha_hora: (f) => new Date(f.fecha_hora).toLocaleString('es-AR') },
      ayuda: 'La vigente es la última cargada de cada moneda. Cargala a mano acá o dejá que la traiga una fuente automática.',
      filtros: [{ k: 'moneda', etiqueta: 'Moneda', tipo: 'select', fuente: EXTRANJERAS }],
      crear: { titulo: 'Cargar cotización', ruta: '/monedas/cotizaciones', mensaje: 'Cotización cargada.', campos: [
        { k: 'moneda', etiqueta: 'Moneda', tipo: 'select', requerido: true, fuente: EXTRANJERAS }, cotizacion('comprador', 'Precio comprador'), cotizacion('vendedor', 'Precio vendedor')] } },
    { id: 'fuentes', titulo: 'Fuentes de cotización', ruta: '/monedas/fuentes', permiso: 'usuarios.cotizaciones.fuentes',
      crear: [{ titulo: 'Fuente', metodo: 'PUT', ruta: '/monedas/fuentes', campos: [
        { k: 'moneda', etiqueta: 'Moneda', tipo: 'select', requerido: true, fuente: { ruta: '/monedas', valor: 'codigo', texto: 'nombre' } }, { k: 'url', etiqueta: 'Dirección de la fuente', requerido: true },
        { k: 'ruta_comprador', etiqueta: 'Campo del precio comprador', requerido: true, ayuda: 'Ej.: data.compra' }, { k: 'ruta_vendedor', etiqueta: 'Campo del precio vendedor', requerido: true }, { k: 'activa', etiqueta: 'Activa', tipo: 'checkbox', defecto: true }] },
        { titulo: 'Actualizar ahora', ruta: '/monedas/fuentes/actualizar', campos: [], resultado: true, mensaje: 'Consulta hecha.' }] },
    { id: 'equivalencias', titulo: 'Equivalencias de proveedores', ruta: '/equivalencias-terceros', permiso: 'usuarios.gestionar', ayuda: 'Cómo llama cada proveedor a tus insumos: la próxima lectura lo reconoce.',
      crear: [{ titulo: 'Equivalencia', ruta: '/equivalencias-terceros', campos: [
        { k: 'cuit', etiqueta: 'CUIT del proveedor', requerido: true }, { k: 'descripcion', etiqueta: 'Código o descripción que usa', requerido: true },
        { k: 'tipo_destino', etiqueta: 'Corresponde a', tipo: 'select', requerido: true, defecto: 'item_stock', opciones: [['item_stock', 'Insumo de stock'], ['articulo', 'Artículo'], ['categoria_gasto', 'Categoría de gasto']] },
        { k: 'id_destino', etiqueta: 'N.º del insumo, artículo o categoría', tipo: 'entero', requerido: true }, { k: 'presentacion_id', etiqueta: 'N.º de presentación (insumos)', tipo: 'entero' }] },
        { titulo: 'Revisar', ruta: '/equivalencias-terceros/revisar', campos: [], resultado: true }],
      acciones: [{ titulo: 'Borrar', estilo: 'rojo', metodo: 'DELETE', ruta: (f) => `/equivalencias-terceros/${f.id}`, confirmar: '¿Borrar la equivalencia?' }] },
  ]} />
)

// Sin pedir el formato el servidor entrega un CSV. Los períodos faltantes llegan como lista y se muestran en una línea.
const SUCURSAL = { k: 'sucursal', etiqueta: 'Sucursal (vacío = todas)', tipo: 'select', fuente: { ruta: '/sucursales', valor: 'codigo', texto: 'nombre' } }
const informeConsolidado = (informe, titulo) => {
  const ruta = (f, formato) => `/consolidacion/informes/${informe}${api.qs({ ...f, formato })}`
  return { id: informe, titulo, ruta: (f) => ruta(f, 'json'), permiso: 'usuarios.consolidacion.ver', filtros: [...MES, SUCURSAL],
    completo: (d) => ({ ...d, incompleto: d.incompleto?.map(i => ({ ...i, periodos: [].concat(i.periodos).join(', ') })) }),
    descargas: [{ titulo: 'Excel', ruta: (f) => ruta(f, 'xlsx'), nombre: `${informe}-consolidado.xlsx` }] }
}

// Una sucursal solo consulta la red. En la Casa Central, hasta que no hay sucursales (USU-CONSOL apagada) solo se ve el alta: los informes darían error.
export function Consolidacion(p) {
  const [vista, setVista] = useState(null)
  useEffect(() => {
    Promise.all([
      api.llamar('/sucursales').then(l => l.find(s => s.esta)).catch(() => null),
      api.getFunciones().then(r => r.funciones.some(f => f.id === 'USU-CONSOL' && f.activa)).catch(() => false),
    ]).then(([esta, activa]) => setVista({ esta, activa }))
  }, [])
  if (!vista) return <Spinner />
  const { esta, activa } = vista
  const tabs = esta && !esta.central
    ? [{ ...TABS_SUCURSALES[0], crear: undefined, acciones: [], ayuda: `Estás en la sucursal ${esta.nombre}. Las sucursales y los informes consolidados se manejan desde la Casa Central.` }]
    : TABS_SUCURSALES.filter(t => activa || t.id === 'sucursales')
  return <Modulo {...p} tabs={tabs} />
}

const TABS_SUCURSALES = [
    { id: 'sucursales', titulo: 'Sucursales', ruta: '/sucursales', permiso: ['usuarios.gestionar', 'usuarios.consolidacion.ver'], ocultar: ['central', 'activa', 'en_este_servidor', 'esta'],
      ayuda: 'Cada sucursal tiene sus propios usuarios, cajas y carta. Sus totales de los días ya terminados llegan solos a la Casa Central. Después de crear la primera, volvé a entrar a esta pantalla para ver los informes.',
      crear: [
        { titulo: 'Nueva sucursal', ruta: '/sucursales', permiso: 'usuarios.gestionar', resultado: true, mensaje: 'Sucursal creada. Anotá la contraseña.', campos: [
          { k: 'nombre', etiqueta: 'Nombre de la sucursal', requerido: true }, { k: 'admin_usuario', etiqueta: 'Usuario administrador', defecto: 'admin', requerido: true },
          { k: 'codigo', etiqueta: 'Código (vacío = automático)' }] },
        { titulo: 'Actualizar ahora', ruta: '/sucursales/actualizar', permiso: 'usuarios.consolidacion.gestionar', resultado: true, campos: [], mensaje: 'Actualización terminada.' },
      ],
      acciones: [
        { titulo: 'Dar de baja / reactivar', ruta: (f) => `/consolidacion/sucursales/${f.codigo}/activa`, metodo: 'PUT', body: (f) => ({ activa: !f.activa }), mostrar: (f) => !f.central, permiso: 'usuarios.consolidacion.gestionar', mensaje: 'Sucursal actualizada.' },
        { titulo: 'Cambiar clave', metodo: 'PUT', ruta: (f) => `/consolidacion/sucursales/${f.codigo}/clave`, mostrar: (f) => !f.central && !f.en_este_servidor, permiso: 'usuarios.consolidacion.gestionar', mensaje: 'Clave actualizada.',
          campos: [{ k: 'clave_publica', etiqueta: 'Clave pública nueva de la sucursal', tipo: 'textarea', requerido: true }] },
      ] },
    informeConsolidado('ventas', 'Ventas consolidadas'),
    informeConsolidado('stock', 'Stock consolidado'),
    informeConsolidado('financiero', 'Fondos consolidados'),
    // Lo manual: solo para una sucursal en otro servidor o para llevar el paquete en un archivo (Usuarios RF20).
    { id: 'publicados', titulo: 'Avanzado: publicar', ruta: '/consolidacion/publicados', permiso: 'usuarios.consolidacion.gestionar',
      crear: [
        { titulo: 'Publicar paquete', ruta: '/consolidacion/publicar', mensaje: 'Paquete publicado.', campos: [{ k: 'periodo', etiqueta: 'Día del período', tipo: 'date', requerido: true }, { k: 'modulo', etiqueta: 'Módulo (vacío = todos)', ayuda: 'ventas, stock, financiero, contable' }] },
        { titulo: 'Enviar pendientes', ruta: '/consolidacion/enviar', campos: [], mensaje: 'Envío hecho.' },
        { titulo: 'Marcar esta instancia', ruta: '/consolidacion/configuracion', metodo: 'PUT', mensaje: 'Guardado.', campos: [{ k: 'sucursal', etiqueta: 'Es sucursal', tipo: 'checkbox' }, { k: 'casa_central', etiqueta: 'Es Casa Central', tipo: 'checkbox' }, { k: 'destino_url', etiqueta: 'Dirección de envío' }] },
        { titulo: 'Ver configuración', ruta: '/consolidacion/configuracion', metodo: 'GET', campos: [] },
        { titulo: 'Generar nueva clave de firma', ruta: '/consolidacion/clave', resultado: true, mensaje: 'Clave nueva generada: cargala en la Casa Central.', campos: [
          { k: 'confirmar', etiqueta: 'Voy a cargar la clave nueva en la Casa Central (hasta entonces rechaza los paquetes)', tipo: 'checkbox', ancho: 'completo' }] },
      ],
      acciones: [{ titulo: 'Bajar archivo', descarga: (f) => ({ ruta: `/consolidacion/publicados/${f.id}/archivo`, nombre: `paquete-${f.id}.json` }) }] },
    { id: 'paquetes', titulo: 'Avanzado: paquetes', ruta: '/consolidacion/paquetes', permiso: 'usuarios.consolidacion.ver',
      crear: [
        { titulo: 'Importar paquete', ruta: '/consolidacion/importar', permiso: 'usuarios.consolidacion.gestionar', resultado: true, mensaje: 'Archivo procesado.', campos: [{ k: 'archivo', etiqueta: 'Archivo del paquete (.json)', tipo: 'archivo', acepta: '.json,application/json', requerido: true }] },
        { titulo: 'Reintentar pendientes', ruta: '/consolidacion/reintentar-pendientes', permiso: 'usuarios.consolidacion.gestionar', campos: [], mensaje: 'Reintento hecho.' },
        { titulo: 'Alta de sucursal', ruta: '/consolidacion/sucursales', permiso: 'usuarios.consolidacion.gestionar', mensaje: 'Sucursal registrada.', campos: [
          { k: 'codigo', etiqueta: 'Código', requerido: true }, { k: 'nombre', etiqueta: 'Nombre', requerido: true },
          { k: 'clave_publica', etiqueta: 'Clave pública de firma', tipo: 'textarea', requerido: true },
          { k: 'modulos', etiqueta: 'Módulos que envía', tipo: 'multi', opciones: ['ventas', 'stock', 'financiero', 'contable'].map(x => [x, x]) }, { k: 'desde', etiqueta: 'Desde', tipo: 'date' },
        ] },
      ] },
    { id: 'control', titulo: 'Avanzado: control', ruta: '/consolidacion/control', permiso: 'usuarios.consolidacion.ver' },
]

export const Seguridad = (p) => (
  <div className="space-y-8">
    <SegundoFactor addToast={p.addToast} />
    {api.can(p.usuario, 'usuarios.roles.gestionar') && (
      <div>
        <h2 className="font-semibold text-stone-700 mb-2">Roles que exigen la verificación</h2>
        <Modulo {...p} tabs={[{
          id: 'roles', titulo: 'Roles', ruta: '/2fa/roles',
          crear: { titulo: 'Cambiar los roles', ruta: '/2fa/roles', metodo: 'PUT', mensaje: 'Roles actualizados.', campos: [{ k: 'roles', etiqueta: 'Códigos de rol, separados por coma', ayuda: 'Ej.: administrador, gerente' }], armar: (v) => ({ roles: String(v.roles ?? '').split(',').map(x => x.trim()).filter(Boolean) }) },
        }]} />
      </div>
    )}
  </div>
)
