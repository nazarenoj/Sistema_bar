import Modulo, { limpiar } from '../layout/Modulo'

// Ventas Online (Fase I): panel de administración de la tienda. La tienda pública (/tienda/<código>) la usan los clientes finales y no tiene pantalla acá.
const B = '/ventas-online'
const motivo = { k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' }
const abierto = (f) => !['cancelado', 'entregado'].includes(f.estado)
const num = (k, etiqueta, extra = {}) => ({ k, etiqueta, tipo: 'number', ...extra })
const entero = (k, etiqueta, extra = {}) => ({ k, etiqueta, tipo: 'entero', ...extra })
const linea = entero('linea', 'N.º de renglón del pedido', { requerido: true })
const PRODUCTOS = { ruta: '/productos', valor: 'id', texto: 'nombre' }
const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']
const publicacion = [
  { k: 'titulo', etiqueta: 'Título en la tienda' }, { k: 'categoria_online', etiqueta: 'Categoría en la tienda', requerido: true },
  { k: 'descripcion', etiqueta: 'Descripción', tipo: 'textarea' }, entero('orden', 'Orden'), num('margen_seguridad', 'Margen de seguridad de stock'),
]
const cupon = [
  { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, opciones: [['porcentaje', 'Porcentaje'], ['monto', 'Monto fijo']] },
  num('valor', 'Valor', { requerido: true }), num('minimo_compra', 'Compra mínima'), entero('usos_max', 'Usos máximos'),
  { k: 'vigente_hasta', etiqueta: 'Vigente hasta', tipo: 'date' }, { k: 'acumulable', etiqueta: 'Acumulable con promociones', tipo: 'checkbox' }, { k: 'activo', etiqueta: 'Activo', tipo: 'checkbox', defecto: true },
]
const zona = [
  { k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'codigos_postales', etiqueta: 'Códigos postales (separados por coma)', requerido: true },
  num('costo', 'Costo del envío'), num('minimo_compra', 'Compra mínima'), num('gratis_desde', 'Envío gratis desde'), entero('plazo_min', 'Plazo (minutos)'),
]
const armarZona = (v) => ({ ...limpiar(v, zona), codigos_postales: String(v.codigos_postales).split(/[,\s]+/).filter(Boolean) })
const conector = [
  { k: 'nombre', etiqueta: 'Nombre', requerido: true }, num('comision_pct', 'Comisión %'), num('ajuste_pct', 'Ajuste de precios %'),
  entero('acepta_minutos', 'Minutos para aceptar'), { k: 'aceptacion_auto', etiqueta: 'Aceptar automáticamente', tipo: 'checkbox', defecto: true },
]
const tienda = [
  { k: 'codigo', etiqueta: 'Código (dirección de la tienda)', requerido: true }, { k: 'nombre', etiqueta: 'Nombre', requerido: true },
  { k: 'razon_social', etiqueta: 'Razón social', requerido: true }, { k: 'cuit', etiqueta: 'CUIT', requerido: true }, { k: 'domicilio', etiqueta: 'Domicilio', requerido: true },
  { k: 'telefono', etiqueta: 'Teléfono' }, { k: 'email', etiqueta: 'Correo', tipo: 'email' }, { k: 'dominio', etiqueta: 'Dominio' }, { k: 'logo_url', etiqueta: 'Dirección del logo' },
  { k: 'horarios', etiqueta: 'Horarios (vacío = no cambiar)', tipo: 'filas', columnas: [
    { k: 'dia', etiqueta: 'Día', tipo: 'select', opciones: DIAS.map(d => [d, d]) }, { k: 'desde', etiqueta: 'Desde', tipo: 'time' }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'time' }] },
  entero('vigencia_reserva_min', 'Minutos que dura la reserva de stock'), entero('impagos_horas', 'Horas para cancelar impagos'),
  { k: 'terminal_cobro_id', etiqueta: 'Terminal de cobro', tipo: 'select', numerico: true, fuente: { ruta: '/terminales', valor: 'id', texto: 'nombre' } },
  { k: 'prioridad_lista', etiqueta: 'Prioridad de lista', tipo: 'select', opciones: [['online', 'Online'], ['cliente', 'Cliente']] },
  { k: 'activa', etiqueta: 'Tienda activa', tipo: 'checkbox', defecto: true },
]
const armarTienda = (v) => {
  const t = limpiar(v, tienda.filter(c => c.k !== 'horarios'))
  const h = (v.horarios ?? []).filter(x => x.dia && x.desde && x.hasta)
  if (h.length) t.horarios = h.reduce((s, x) => ({ ...s, [x.dia]: [...(s[x.dia] ?? []), { desde: x.desde, hasta: x.hasta }] }), {})
  return t
}
const facturacion = [
  { k: 'facturar_en', etiqueta: 'Facturar', tipo: 'select', opciones: [['pago', 'Al confirmarse el pago'], ['despacho', 'Al despachar']] },
  num('tolerancia_peso_pct', 'Tolerancia de peso %'), num('tolerancia_peso_importe', 'Tolerancia de peso $'), entero('aceptacion_horas', 'Horas para aceptar la diferencia'),
]
const envios = [entero('capacidad_franja', 'Pedidos por franja'), entero('anticipacion_max_dias', 'Anticipación máxima (días)'), entero('demora_carga_min', 'Demora de carga (minutos)')]
const reservas = [
  { k: 'reservas_confirmacion', etiqueta: 'Confirmación de reservas', tipo: 'select', opciones: [['auto', 'Automática'], ['manual', 'Manual']] },
  entero('reservas_cancelar_horas', 'Horas antes para cancelar'),
]
const config = (titulo, ruta, campos, permiso) => ({ titulo, ruta: `${B}${ruta}`, metodo: 'PUT', campos, permiso })

export const VentasOnline = (p) => (
  <Modulo {...p} tabs={[
    { id: 'pedidos', titulo: 'Pedidos', ruta: `${B}/pedidos`, permiso: 'ventas_online.pedidos.ver',
      filtros: [{ k: 'estado', etiqueta: 'Estado', tipo: 'select', opciones: [['pendiente_autorizacion', 'Pendiente de autorización'], ['pendiente_pago', 'Pendiente de pago'], ['pagado', 'Pagado'], ['en_preparacion', 'En preparación'], ['listo', 'Listo'], ['despachado', 'Despachado'], ['entregado', 'Entregado'], ['cancelado', 'Cancelado']] }],
      ver: { titulo: 'Pedido', ruta: (f) => `${B}/pedidos/${f.id}` },
      acciones: [
        { titulo: 'Aceptar', permiso: 'ventas_online.pedidos.gestionar', ruta: (f) => `${B}/pedidos/${f.id}/aceptar`, mostrar: (f) => f.estado === 'pendiente_pago' || f.estado === 'pagado', mensaje: 'Pedido aceptado.' },
        { titulo: 'Autorizar reserva', permiso: 'ventas_online.pedidos.autorizar_reserva', ruta: (f) => `${B}/pedidos/${f.id}/autorizar-reserva`, mostrar: (f) => f.estado === 'pendiente_autorizacion', campos: [motivo] },
        { titulo: 'Confirmar transferencia', permiso: 'ventas_online.pagos.gestionar', ruta: (f) => `${B}/pedidos/${f.id}/confirmar-transferencia`, mostrar: (f) => f.estado === 'pendiente_pago' && f.medio_pago === 'transferencia', confirmar: '¿Llegó la transferencia?' },
        { titulo: 'Cambiar estado', permiso: 'ventas_online.pedidos.gestionar', ruta: (f) => `${B}/pedidos/${f.id}/estado`, mostrar: abierto,
          campos: [{ k: 'estado', etiqueta: 'Nuevo estado', tipo: 'select', requerido: true, opciones: [['en_preparacion', 'En preparación'], ['listo', 'Listo'], ['despachado', 'Despachado'], ['entregado', 'Entregado']] }] },
        { titulo: 'Facturar', permiso: 'ventas_online.facturacion.gestionar', ruta: (f) => `${B}/pedidos/${f.id}/facturar`, mostrar: abierto },
        { titulo: 'Cancelar', estilo: 'rojo', permiso: 'ventas_online.pedidos.cancelar', ruta: (f) => `${B}/pedidos/${f.id}/cancelar`, mostrar: abierto, campos: [motivo] },
        { titulo: 'Despachar', permiso: 'ventas_online.envios.despachar', ruta: (f) => `${B}/pedidos/${f.id}/despachar`, mostrar: (f) => f.estado === 'listo' },
        { titulo: 'Con faltante', permiso: 'ventas_online.pedidos.gestionar', ruta: (f) => `${B}/pedidos/${f.id}/con-faltante`, mostrar: abierto, campos: [motivo] },
        { titulo: 'Pesaje', metodo: 'GET', ruta: (f) => `${B}/pedidos/${f.id}/pesaje` },
        { titulo: 'Pesar', permiso: 'ventas_online.pesaje.registrar', ruta: (f, v) => `${B}/pedidos/${f.id}/pesaje/${v.linea}`, mostrar: abierto, resultado: true, mensaje: 'Peso cargado.',
          campos: [linea, num('peso', 'Peso real', { requerido: true }), { k: 'manual', etiqueta: 'Peso cargado a mano', tipo: 'checkbox' }, { k: 'motivo', etiqueta: 'Motivo (si es a mano)' }, { k: 'fuera_de_rango', etiqueta: 'Confirmar fuera de rango', tipo: 'checkbox' }],
          body: (f, v) => ({ peso: Number(v.peso), manual: !!v.manual, motivo: v.motivo, fuera_de_rango: !!v.fuera_de_rango }) },
        { titulo: 'Pedir aceptación', permiso: 'ventas_online.pesaje.registrar', ruta: (f, v) => `${B}/pedidos/${f.id}/pesaje/${v.linea}/solicitar-aceptacion`, mostrar: abierto, campos: [linea], body: () => ({}) },
        { titulo: 'Devolver', estilo: 'rojo', permiso: 'ventas_online.pedidos.devolver', ruta: (f) => `${B}/pedidos/${f.id}/devolucion`, resultado: true, mensaje: 'Devolución registrada.',
          campos: [{ k: 'todo', etiqueta: 'Devolver todo', tipo: 'checkbox' },
            { k: 'lineas', etiqueta: 'O solo estos renglones', tipo: 'filas', columnas: [entero('linea', 'Renglón'), num('cantidad', 'Cantidad')] },
            { k: 'reingreso', etiqueta: 'La mercadería', tipo: 'select', requerido: true, defecto: 'reingreso', opciones: [['reingreso', 'Vuelve al stock'], ['merma', 'Va a merma']] }, motivo] },
        { titulo: 'Comprobantes', metodo: 'GET', ruta: (f) => `${B}/pedidos/${f.id}/comprobantes` },
        { titulo: 'Pagos', metodo: 'GET', ruta: (f) => `${B}/pedidos/${f.id}/pagos` },
        { titulo: 'Aceptar (plataforma)', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/pedidos/${f.id}/aceptar-plataforma`, mostrar: (f) => f.origen === 'plataforma' && abierto(f) },
        { titulo: 'Rechazar (plataforma)', estilo: 'rojo', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/pedidos/${f.id}/rechazar-plataforma`, mostrar: (f) => f.origen === 'plataforma' && abierto(f), campos: [motivo] },
        { titulo: 'Vincular artículos', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/pedidos/${f.id}/vincular-articulos`, mostrar: (f) => f.estado === 'pendiente_vinculacion',
          campos: [{ k: 'vinculos', etiqueta: 'Vínculos', tipo: 'filas', requerido: true, columnas: [{ k: 'id_externo', etiqueta: 'ID en la plataforma' }, { k: 'producto_id', etiqueta: 'Producto', tipo: 'select', numerico: true, fuente: PRODUCTOS }] }] },
      ] },
    { id: 'preparacion', titulo: 'Preparación', ruta: `${B}/preparacion`, permiso: 'ventas_online.pedidos.ver',
      ayuda: 'Lo que hay que preparar, en orden de entrega.' },
    { id: 'catalogo', titulo: 'Catálogo', ruta: `${B}/catalogo`, permiso: 'ventas_online.catalogo.ver',
      crear: [{ titulo: 'Sincronizar con la carta', ruta: `${B}/sincronizar`, permiso: 'ventas_online.catalogo.gestionar', campos: [], mensaje: 'Catálogo sincronizado.' },
        { titulo: 'Ajuste de precios online', ruta: `${B}/precios/ajustes`, metodo: 'PUT', permiso: 'ventas_online.catalogo.gestionar', campos: [num('global', 'Ajuste general %'),
          { k: 'categorias', etiqueta: 'Por categoría', tipo: 'filas', columnas: [{ k: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', numerico: true, fuente: { ruta: '/categorias', valor: 'id', texto: 'nombre' } }, num('pct', 'Ajuste %')] }] },
        { titulo: 'Ver ajustes', ruta: `${B}/precios/ajustes`, metodo: 'GET', campos: [] }],
      acciones: [
        { titulo: 'Publicar / editar', permiso: 'ventas_online.catalogo.gestionar', ruta: (f) => `${B}/catalogo/${f.id ?? f.producto_id}`, metodo: 'PUT', campos: [...publicacion,
          { k: 'fotos', etiqueta: 'Direcciones de fotos, una por línea', tipo: 'textarea' },
          { k: 'atributos', etiqueta: 'Características, una por línea', tipo: 'textarea', ayuda: 'Ejemplo: Molienda: para espresso' }],
          body: (f, v) => {
            const lineas = (t) => String(t ?? '').split('\n').map(x => x.trim()).filter(Boolean)
            const { fotos, atributos } = v
            return { ...limpiar(v, publicacion), ...(lineas(fotos).length && { fotos: lineas(fotos) }),
              ...(lineas(atributos).length && { atributos: Object.fromEntries(lineas(atributos).map(x => { const [k, ...r] = x.split(':'); return [k.trim(), r.join(':').trim()] })) }) }
          },
          inicial: (f) => ({ titulo: f.titulo ?? '', categoria_online: f.categoria_online ?? '' }) },
        { titulo: 'Disponibilidad', permiso: 'ventas_online.catalogo.gestionar', ruta: (f) => `${B}/catalogo/${f.id ?? f.producto_id}/disponibilidad`, metodo: 'PUT',
          campos: [num('cantidad', 'Cantidad disponible'), { k: 'agotado', etiqueta: 'Agotado', tipo: 'checkbox' }] },
        { titulo: 'Preparación', permiso: 'ventas_online.envios.configurar', ruta: (f) => `${B}/catalogo/${f.id ?? f.producto_id}/preparacion`, metodo: 'PUT', campos: [entero('prep_min', 'Minutos de preparación', { requerido: true })] },
        { titulo: 'Por encargo', permiso: 'ventas_online.reservas.gestionar', ruta: (f) => `${B}/catalogo/${f.id ?? f.producto_id}/encargo`, metodo: 'PUT',
          campos: [{ k: 'por_encargo', etiqueta: 'Se pide por encargo', tipo: 'checkbox' }, entero('anticipacion_min_h', 'Anticipación mínima (horas)'), entero('anticipacion_max_dias', 'Anticipación máxima (días)'), entero('cupo_diario_encargos', 'Cupo diario')] },
        { titulo: 'Quitar', estilo: 'rojo', permiso: 'ventas_online.catalogo.gestionar', ruta: (f) => `${B}/catalogo/${f.id ?? f.producto_id}`, metodo: 'DELETE', confirmar: '¿Quitar de la tienda?' },
      ] },
    { id: 'cupones', titulo: 'Cupones', ruta: `${B}/cupones`, permiso: 'ventas_online.tienda.ver',
      crear: [{ titulo: 'Cupón', ruta: `${B}/cupones`, permiso: 'ventas_online.cupones.gestionar', campos: [{ k: 'codigo', etiqueta: 'Código', requerido: true }, ...cupon] },
        { titulo: 'Envío gratis general', ruta: `${B}/envio-gratis`, metodo: 'PUT', permiso: 'ventas_online.cupones.gestionar', campos: [num('minimo', 'Desde este monto (vacío = sin envío gratis)')], armar: (v) => ({ minimo: v.minimo ? Number(v.minimo) : null }) }],
      acciones: [{ titulo: 'Editar', metodo: 'PUT', permiso: 'ventas_online.cupones.gestionar', ruta: (f) => `${B}/cupones/${f.id}`, campos: cupon,
        inicial: (f) => ({ tipo: f.tipo, valor: f.valor, minimo_compra: f.minimo_compra ?? '', usos_max: f.usos_max ?? '', acumulable: !!f.acumulable, activo: f.activo !== false }) }] },
    { id: 'zonas', titulo: 'Zonas de envío', ruta: `${B}/zonas`, permiso: 'ventas_online.tienda.ver',
      crear: [{ titulo: 'Zona', ruta: `${B}/zonas`, permiso: 'ventas_online.envios.configurar', campos: zona, armar: armarZona },
        config('Franjas y anticipación', '/envios/configuracion', envios, 'ventas_online.envios.configurar')],
      acciones: [{ titulo: 'Editar', metodo: 'PUT', permiso: 'ventas_online.envios.configurar', ruta: (f) => `${B}/zonas/${f.id}`, campos: zona, body: (f, v) => armarZona(v),
        inicial: (f) => ({ nombre: f.nombre, codigos_postales: [].concat(f.codigos_postales ?? []).join(', '), costo: f.costo ?? '', minimo_compra: f.minimo_compra ?? '', gratis_desde: f.gratis_desde ?? '', plazo_min: f.plazo_min ?? '' }) }] },
    { id: 'clientes', titulo: 'Clientes', ruta: `${B}/clientes`, permiso: 'ventas_online.clientes.ver',
      acciones: [{ titulo: 'Vincular a cliente', permiso: 'ventas_online.clientes.vincular', ruta: (f) => `${B}/clientes/${f.id}/vinculo`, metodo: 'PUT',
        campos: [{ k: 'cliente_id', etiqueta: 'Cliente', tipo: 'select', requerido: true, fuente: { ruta: '/clientes', valor: 'id', texto: (c) => c.razon_social ?? c.nombre } }] }] },
    { id: 'reintegros', titulo: 'Reintegros', ruta: `${B}/reintegros`, permiso: 'ventas_online.pedidos.ver',
      crear: { titulo: 'Reintentar pendientes', ruta: `${B}/reintegros/reintentar`, permiso: 'ventas_online.pagos.gestionar', campos: [], mensaje: 'Reintegros reintentados.' },
      acciones: [{ titulo: 'Marcar hecho a mano', permiso: 'ventas_online.reintegros.manual', ruta: (f) => `${B}/reintegros/${f.id}/manual`, mostrar: (f) => f.estado !== 'reintegrado', campos: [motivo] }] },
    { id: 'arrepentimientos', titulo: 'Arrepentimientos', ruta: `${B}/arrepentimientos`, permiso: 'ventas_online.pedidos.ver' },
    { id: 'plataformas', titulo: 'Plataformas', ruta: `${B}/plataformas`, permiso: 'ventas_online.plataformas.gestionar',
      ayuda: 'Conectores con las plataformas de delivery. Sin el cliente de la plataforma el conector figura desconectado y los envíos quedan en cola.',
      crear: [{ titulo: 'Conector', ruta: `${B}/plataformas`, permiso: 'ventas_online.plataformas.gestionar', resultado: true, mensaje: 'Conector creado. Guardá el token: no se vuelve a mostrar.', campos: [{ k: 'codigo', etiqueta: 'Código (minúsculas)', requerido: true }, ...conector] },
        { titulo: 'Liquidación de plataforma', ruta: (v) => `${B}/plataformas/${v.codigo}/liquidaciones`, permiso: 'ventas_online.plataformas.gestionar', mensaje: 'Liquidación enviada a Financiero.', campos: [
          { k: 'codigo', etiqueta: 'Código del conector', requerido: true }, { k: 'id_liquidacion', etiqueta: 'N.º de liquidación', requerido: true },
          { k: 'desde', etiqueta: 'Desde', tipo: 'date', requerido: true }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date', requerido: true },
          num('bruto', 'Bruto', { requerido: true }), num('comision', 'Comisión'), num('neto', 'Neto')] },
        { titulo: 'Comisiones estimadas', ruta: `${B}/plataformas-comisiones-estimadas`, metodo: 'GET', campos: [] },
        { titulo: 'Reintentar envíos', ruta: `${B}/plataformas/eventos/reintentar`, permiso: 'ventas_online.plataformas.gestionar', campos: [], mensaje: 'Reintento hecho.' }],
      acciones: [
        { titulo: 'Editar', metodo: 'PUT', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/plataformas/${f.id}`, campos: conector,
          inicial: (f) => ({ nombre: f.nombre, comision_pct: f.comision_pct, ajuste_pct: f.ajuste_pct, aceptacion_auto: !!f.aceptacion_auto }) },
        { titulo: 'Pausar', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/plataformas/${f.id}/pausa`, mostrar: (f) => !f.pausado, campos: [motivo], body: (f, v) => ({ pausado: true, motivo: v.motivo }) },
        { titulo: 'Reanudar', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/plataformas/${f.id}/pausa`, mostrar: (f) => !!f.pausado, body: () => ({ pausado: false }) },
        { titulo: 'Artículos', metodo: 'GET', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/plataformas/${f.id}/articulos` },
        { titulo: 'Vincular artículo', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/plataformas/${f.id}/articulos`, campos: [{ k: 'producto_id', etiqueta: 'Producto', tipo: 'select', requerido: true, numerico: true, fuente: PRODUCTOS }, { k: 'id_externo', etiqueta: 'ID en la plataforma', requerido: true }] },
        { titulo: 'Menú', metodo: 'GET', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/plataformas/${f.id}/menu` },
        { titulo: 'Publicar menú', permiso: 'ventas_online.plataformas.gestionar', ruta: (f) => `${B}/plataformas/${f.id}/publicar` }] },
    { id: 'reservas', titulo: 'Reservas', ruta: `${B}/reservas-tienda`, permiso: 'ventas_online.reservas.gestionar',
      crear: config('Configurar reservas', '/reservas-tienda/configuracion', reservas, 'ventas_online.reservas.gestionar'),
      acciones: [{ titulo: 'Confirmar', permiso: 'ventas_online.reservas.gestionar', ruta: (f) => `${B}/reservas-tienda/${f.id}/confirmar`, mostrar: (f) => f.estado === 'pendiente' }] },
    { id: 'informes', titulo: 'Informes', ruta: `${B}/informes`, permiso: 'ventas_online.informes.ver', filas: (d) => [d].flat().filter(Boolean).map((tipo) => ({ tipo })), // la API devuelve solo los nombres
      ver: { titulo: 'Informe', ruta: (f) => `${B}/informes/${f.tipo ?? f.id}` },
      acciones: ['xlsx', 'csv', 'pdf'].map((x) => ({ titulo: x.toUpperCase(), descarga: (f) => ({ ruta: `${B}/informes/${f.tipo ?? f.id}?formato=${x}`, nombre: `${f.tipo ?? f.id}.${x}` }) })) },
    { id: 'tienda', titulo: 'Tienda', ruta: `${B}/tienda`, permiso: 'ventas_online.tienda.ver',
      crear: [{ titulo: 'Configurar tienda', ruta: `${B}/tienda`, metodo: 'PUT', permiso: 'ventas_online.tienda.configurar', campos: tienda, armar: armarTienda },
        config('Facturación y pesaje', '/facturacion/configuracion', facturacion, 'ventas_online.tienda.configurar'),
        config('Pasarela (Mercado Pago)', '/pasarela', [{ k: 'access_token', etiqueta: 'Access token', tipo: 'password' }, { k: 'webhook_secret', etiqueta: 'Clave de los avisos (webhook)', tipo: 'password' }], 'ventas_online.pagos.configurar')] },
    { id: 'paginas', titulo: 'Páginas', ruta: `${B}/paginas`, permiso: 'ventas_online.tienda.ver',
      acciones: [{ titulo: 'Editar', metodo: 'PUT', permiso: 'ventas_online.tienda.configurar', ruta: (f) => `${B}/paginas/${f.slug}`,
        campos: [{ k: 'titulo', etiqueta: 'Título', requerido: true }, { k: 'contenido', etiqueta: 'Contenido', tipo: 'textarea', requerido: true }], inicial: (f) => ({ titulo: f.titulo ?? '', contenido: f.contenido ?? '' }) }] },
  ]} />
)
