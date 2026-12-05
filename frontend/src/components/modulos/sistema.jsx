import * as api from '../../api'
import Modulo from '../layout/Modulo'
import SegundoFactor from './SegundoFactor'
import CorreoConfig from './CorreoConfig'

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
    { id: 'destino', titulo: 'Destino externo', funcion: 'USU-NUBE', ruta: '/copias/destino', permiso: 'usuarios.copias.gestionar',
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
      ayuda: 'La cotización automática se toma del Banco Central (un solo valor para comprar y vender), una vez por día hábil. Requiere la función «Actualización automática de cotizaciones».',
      crear: [{ titulo: 'Moneda', ruta: '/monedas', campos: [{ k: 'codigo', etiqueta: 'Código (3 letras)', tipo: 'sugerencia', requerido: true, ayuda: 'Elegí uno de los que publica el Banco Central o escribí otro.',
        fuente: { ruta: '/monedas/banco', valor: 'codigo', texto: (m) => `${m.codigo} - ${m.nombre}` } }, { k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'simbolo', etiqueta: 'Símbolo', requerido: true }],
        armar: (v) => ({ codigo: v.codigo.trim().toUpperCase(), nombre: v.nombre, simbolo: v.simbolo }) },
        { titulo: 'Actualizar cotizaciones', ruta: '/monedas/fuentes/actualizar', permiso: 'usuarios.cotizaciones.fuentes', campos: [], resultado: true, mensaje: 'Consulta hecha.' }],
      acciones: [{ titulo: 'Activar / desactivar', metodo: 'PUT', ruta: (f) => `/monedas/${f.codigo}/activa`, body: (f) => ({ activa: !f.activa }), mostrar: (f) => !f.es_local, mensaje: 'Moneda actualizada.' },
        { titulo: 'Activar automática', metodo: 'PUT', ruta: (f) => `/monedas/${f.codigo}/automatica`, body: () => ({ activa: true }), mostrar: (f) => !f.es_local && f.activa && !f.cotizacion_automatica, permiso: 'usuarios.cotizaciones.fuentes', mensaje: 'Cotización automática activada.' },
        { titulo: 'Quitar automática', metodo: 'PUT', ruta: (f) => `/monedas/${f.codigo}/automatica`, body: () => ({ activa: false }), mostrar: (f) => f.cotizacion_automatica, permiso: 'usuarios.cotizaciones.fuentes', mensaje: 'Cotización automática desactivada.' }] },
    { id: 'cotizaciones', titulo: 'Cotizaciones', ruta: '/monedas/cotizaciones', permiso: 'usuarios.cotizaciones.cargar', ocultar: ['id'], formato: { fecha_hora: (f) => new Date(f.fecha_hora).toLocaleString('es-AR') },
      ayuda: 'La vigente es la última cargada de cada moneda. Cargala a mano acá o activá la automática del Banco Central en la pestaña Monedas.',
      filtros: [{ k: 'moneda', etiqueta: 'Moneda', tipo: 'select', fuente: EXTRANJERAS }],
      crear: { titulo: 'Cargar cotización', ruta: '/monedas/cotizaciones', mensaje: 'Cotización cargada.', campos: [
        { k: 'moneda', etiqueta: 'Moneda', tipo: 'select', requerido: true, fuente: EXTRANJERAS }, cotizacion('comprador', 'Precio comprador'), cotizacion('vendedor', 'Precio vendedor')] } },
    { id: 'equivalencias', titulo: 'Equivalencias de proveedores', ruta: '/equivalencias-terceros', permiso: 'usuarios.gestionar', ayuda: 'Cómo llama cada proveedor a tus insumos: la próxima lectura lo reconoce.',
      crear: [{ titulo: 'Equivalencia', ruta: '/equivalencias-terceros', campos: [
        { k: 'cuit', etiqueta: 'CUIT del proveedor', requerido: true }, { k: 'descripcion', etiqueta: 'Código o descripción que usa', requerido: true },
        { k: 'tipo_destino', etiqueta: 'Corresponde a', tipo: 'select', requerido: true, defecto: 'item_stock', opciones: [['item_stock', 'Insumo de stock'], ['articulo', 'Artículo'], ['categoria_gasto', 'Categoría de gasto']] },
        { k: 'id_destino', etiqueta: 'N.º del insumo, artículo o categoría', tipo: 'entero', requerido: true }, { k: 'presentacion_id', etiqueta: 'N.º de presentación (insumos)', tipo: 'entero' }] },
        { titulo: 'Revisar', ruta: '/equivalencias-terceros/revisar', campos: [], resultado: true }],
      acciones: [{ titulo: 'Borrar', estilo: 'rojo', metodo: 'DELETE', ruta: (f) => `/equivalencias-terceros/${f.id}`, confirmar: '¿Borrar la equivalencia?' }] },
  ]} />
)

// Empresas (CUIT) y sucursales del cliente. Una sucursal nueva no necesita nada más para empezar: se entra en ella y se arman sus salones, cajas y depósitos.
const DATOS_EMPRESA = [{ k: 'razon_social', etiqueta: 'Razón social', requerido: true }, { k: 'cuit', etiqueta: 'CUIT', requerido: true }]
const DATOS_ARCA = [
  { k: 'entorno', etiqueta: 'Entorno de ARCA', tipo: 'select', opciones: [['homologacion', 'Pruebas'], ['produccion', 'Producción']] },
  { k: 'condicion_iva', etiqueta: 'Condición frente al IVA', tipo: 'select', opciones: [['monotributista', 'Monotributista'], ['responsable_inscripto', 'Responsable inscripto']] },
  { k: 'cert_path', etiqueta: 'Certificado (archivo en el servidor)', ayuda: 'Ej.: ./certs/empresa2/cert.pem' },
  { k: 'key_path', etiqueta: 'Clave privada (archivo en el servidor)', ayuda: 'Ej.: ./certs/empresa2/private.key' },
  { k: 'domicilio_comercial', etiqueta: 'Domicilio comercial' }, { k: 'inicio_actividades', etiqueta: 'Inicio de actividades' }, { k: 'ingresos_brutos', etiqueta: 'Ingresos brutos' },
]
const PUNTO_VENTA = { k: 'punto_venta', etiqueta: 'Punto de venta de ARCA', tipo: 'entero', ayuda: 'Dos sucursales del mismo CUIT no pueden compartirlo.' }
// Se manda todo lo que muestra el formulario: dejar un campo vacío lo borra.
const completo = (campos) => (f, v) => Object.fromEntries(campos.map(c => [c.k, v[c.k] ?? '']))

export const Sucursales = (p) => (
  <Modulo {...p} tabs={[
    { id: 'sucursales', titulo: 'Sucursales', ruta: '/sucursales', permiso: 'usuarios.gestionar', ocultar: ['empresa_id', 'esta'],
      ayuda: 'Todas comparten usuarios, carta, clientes y proveedores. Salones, ventas, stock y cajas son de cada una. Se cambia de sucursal desde el menú de usuario.',
      crear: { titulo: 'Nueva sucursal', ruta: '/sucursales', mensaje: 'Sucursal creada.', campos: [
        { k: 'empresa_id', etiqueta: 'Empresa (CUIT)', tipo: 'select', requerido: true, fuente: { ruta: '/empresas', valor: 'id', texto: 'razon_social' } },
        { k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'codigo', etiqueta: 'Código', requerido: true, ayuda: '2 a 10 letras o números. No se puede cambiar después.' }, PUNTO_VENTA] },
      acciones: [
        { titulo: 'Editar', metodo: 'PUT', ruta: (f) => `/sucursales/${f.id}`, campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }, PUNTO_VENTA],
          inicial: (f) => ({ nombre: f.nombre, punto_venta: f.punto_venta ?? '' }), body: completo([{ k: 'nombre' }, { k: 'punto_venta' }]) },
        { titulo: 'Dar de baja / reactivar', metodo: 'PUT', ruta: (f) => `/sucursales/${f.id}`, body: (f) => ({ activa: !f.activa }), mostrar: (f) => !f.esta, confirmar: (f) => (f.activa ? `¿Dar de baja ${f.nombre}? Sus datos quedan guardados.` : `¿Reactivar ${f.nombre}?`), mensaje: 'Sucursal actualizada.' },
      ] },
    { id: 'empresas', titulo: 'Empresas', ruta: '/empresas', permiso: 'usuarios.gestionar', ocultar: DATOS_ARCA.map(c => c.k),
      ayuda: 'Cada CUIT lleva sus cuentas corrientes, bancos, compras, contabilidad, facturación y tienda online.',
      crear: { titulo: 'Nueva empresa', ruta: '/empresas', mensaje: 'Empresa creada.', campos: [...DATOS_EMPRESA, ...DATOS_ARCA] },
      acciones: [{ titulo: 'Datos y ARCA', metodo: 'PUT', ruta: (f) => `/empresas/${f.id}`, campos: [...DATOS_EMPRESA, ...DATOS_ARCA],
        inicial: (f) => completo([...DATOS_EMPRESA, ...DATOS_ARCA])(f, f), body: completo([...DATOS_EMPRESA, ...DATOS_ARCA]) }] },
    { id: 'roles-sucursal', titulo: 'Roles por sucursal', ruta: '/usuarios', permiso: 'usuarios.roles.gestionar', ocultar: ['password_hash'],
      ayuda: 'Los roles que se asignan en Usuarios valen en todas las sucursales. Acá se dan roles que valen en una sola: para limitar a alguien, quitale el rol general.',
      acciones: [{ titulo: 'Roles por sucursal', metodo: 'PUT', ruta: (f) => `/roles/usuarios/${f.id}`, detalle: (f) => `/roles/usuarios/${f.id}`,
        campos: [{ k: 'filas', etiqueta: 'Roles', tipo: 'filas', columnas: [
          { k: 'sucursal_id', etiqueta: 'Sucursal', tipo: 'select', fuente: { ruta: '/sucursales', valor: 'id', texto: 'nombre' } },
          { k: 'rol_id', etiqueta: 'Rol', tipo: 'select', fuente: { ruta: '/roles', valor: 'id', texto: 'nombre' } }] }],
        inicial: (f, d) => ({ filas: d.rolesSucursal.map(x => ({ sucursal_id: String(x.sucursal_id), rol_id: String(x.rol_id) })) }),
        body: (f, v) => ({ rolesSucursal: (v.filas ?? []).filter(x => x.sucursal_id && x.rol_id).map(x => ({ sucursal_id: Number(x.sucursal_id), rol_id: Number(x.rol_id) })) }) }] },
  ]} />
)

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
