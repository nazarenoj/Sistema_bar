import * as api from '../../api'
import Modulo from '../layout/Modulo'

const hoy = () => new Date().toISOString().slice(0, 10)
const PRODUCTOS = { ruta: '/productos', valor: 'id', texto: 'nombre' }
const MESAS = { ruta: '/mesas/todas', valor: 'id', texto: (m) => `${m.salon} · mesa ${m.numero_mesa}` }

export const Reservas = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'reservas', titulo: 'Reservas', ruta: '/reservas',
      filtros: [
        { k: 'desde', etiqueta: 'Desde', tipo: 'date', defecto: hoy() }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' },
        { k: 'estado', etiqueta: 'Estado', tipo: 'select', opciones: [['pendiente', 'Pendiente'], ['confirmada', 'Confirmada'], ['cumplida', 'Cumplida'], ['no_presento', 'No se presentó'], ['cancelada', 'Cancelada']] },
      ],
      ocultar: ['id_global'],
      crear: {
        titulo: 'Nueva reserva', mensaje: 'Reserva creada.', ruta: '/reservas',
        campos: [
          { k: 'cliente_nombre', etiqueta: 'Nombre', requerido: true }, { k: 'cliente_telefono', etiqueta: 'Teléfono' },
          { k: 'cliente_email', etiqueta: 'Correo', tipo: 'email' }, { k: 'personas', etiqueta: 'Personas', tipo: 'entero', requerido: true, defecto: 2 },
          { k: 'fecha_hora', etiqueta: 'Fecha y hora', tipo: 'datetime-local', requerido: true },
          { k: 'duracion_min', etiqueta: 'Duración (minutos)', tipo: 'entero' },
          { k: 'en_espera', etiqueta: 'Anotar en lista de espera', tipo: 'checkbox' },
        ],
        armar: (v) => ({
          cliente_nombre: v.cliente_nombre, personas: parseInt(v.personas, 10), fecha_hora: String(v.fecha_hora).replace('T', ' ') + ':00',
          ...(v.cliente_telefono && { cliente_telefono: v.cliente_telefono }), ...(v.cliente_email && { cliente_email: v.cliente_email }),
          ...(v.duracion_min && { duracion_min: parseInt(v.duracion_min, 10) }), ...(v.en_espera && { en_espera: true }),
        }),
      },
      ver: { titulo: 'Reserva', ruta: (f) => `/reservas/${f.id}` },
      acciones: [
        { titulo: 'Asignar mesa', ruta: (f) => `/reservas/${f.id}/asignar`, mostrar: (f) => !!f.en_espera && f.estado === 'pendiente', mensaje: 'Mesa asignada.',
          campos: [{ k: 'mesa_id', etiqueta: 'Mesa', tipo: 'select', fuente: MESAS, requerido: true }],
          body: (f, v) => ({ mesa_id: Number(v.mesa_id), fecha_hora: f.fecha_hora }) },
        { titulo: 'Confirmar', ruta: (f) => `/reservas/${f.id}/confirmar`, mostrar: (f) => f.estado === 'pendiente', mensaje: 'Reserva confirmada.' },
        { titulo: 'Cumplida', ruta: (f) => `/reservas/${f.id}/cumplir`, mostrar: (f) => f.estado === 'confirmada', mensaje: 'Reserva cumplida.' },
        { titulo: 'No vino', ruta: (f) => `/reservas/${f.id}/no-presento`, mostrar: (f) => f.estado === 'confirmada', mensaje: 'Registrada como no presentada.' },
        { titulo: 'Cancelar', estilo: 'rojo', ruta: (f) => `/reservas/${f.id}/cancelar`, mostrar: (f) => ['pendiente', 'confirmada'].includes(f.estado), mensaje: 'Reserva cancelada.', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
      ],
    },
    {
      id: 'turnos', titulo: 'Turnos de servicio', ruta: '/reservas/turnos', filtros: [{ k: 'desde', etiqueta: 'Desde', tipo: 'date', defecto: hoy() }],
      crear: {
        titulo: 'Nuevo turno', ruta: '/reservas/turnos', mensaje: 'Turno creado.',
        campos: [
          { k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', opciones: [['taller', 'Taller'], ['cata', 'Cata']], requerido: true, defecto: 'taller' },
          { k: 'fecha_hora', etiqueta: 'Fecha y hora', tipo: 'datetime-local', requerido: true }, { k: 'cupo', etiqueta: 'Cupo', tipo: 'entero', requerido: true }, { k: 'detalle', etiqueta: 'Detalle', tipo: 'textarea' },
        ],
        armar: (v) => ({ nombre: v.nombre, tipo: v.tipo, cupo: parseInt(v.cupo, 10), fecha_hora: String(v.fecha_hora).replace('T', ' ') + ':00', ...(v.detalle && { detalle: v.detalle }) }),
      },
      acciones: [
        { titulo: 'Inscribir', ruta: (f) => `/reservas/turnos/${f.id}/inscripciones`, mensaje: 'Inscripto.', campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'telefono', etiqueta: 'Teléfono' }] },
        { titulo: 'Cancelar', estilo: 'rojo', ruta: (f) => `/reservas/turnos/${f.id}/cancelar`, confirmar: '¿Cancelar el turno?', mensaje: 'Turno cancelado.' },
      ],
      ver: { titulo: 'Turno', ruta: (f) => `/reservas/turnos/${f.id}` } },
    {
      id: 'especiales', titulo: 'Pedidos especiales', ruta: '/reservas/especiales',
      crear: {
        titulo: 'Nuevo pedido especial', ruta: '/reservas/especiales', mensaje: 'Pedido creado.',
        campos: [
          { k: 'cliente_nombre', etiqueta: 'Nombre del cliente', requerido: true }, { k: 'cliente_telefono', etiqueta: 'Teléfono' },
          { k: 'producto_id', etiqueta: 'Producto', tipo: 'select', fuente: { ruta: '/productos', valor: 'id', texto: 'nombre' }, requerido: true }, { k: 'cantidad', etiqueta: 'Cantidad', tipo: 'entero', requerido: true, defecto: 1 },
          { k: 'fecha_hora', etiqueta: 'Para el día y hora', tipo: 'datetime-local' },
        ],
        armar: (v) => ({ cliente_nombre: v.cliente_nombre, ...(v.cliente_telefono && { cliente_telefono: v.cliente_telefono }), ...(v.fecha_hora && { fecha_hora: String(v.fecha_hora).replace('T', ' ') + ':00' }), items: [{ producto_id: Number(v.producto_id), cantidad: parseInt(v.cantidad, 10) }] }),
      },
      acciones: [
        { titulo: 'A cocina', ruta: (f) => `/reservas/especiales/${f.id}/comanda`, mostrar: (f) => f.estado === 'pendiente', mensaje: 'Enviado a cocina.' },
        { titulo: 'Entregado', ruta: (f) => `/reservas/especiales/${f.id}/entregar`, mostrar: (f) => f.estado !== 'entregado' && f.estado !== 'cancelado', mensaje: 'Pedido entregado.' },
        { titulo: 'Cancelar', estilo: 'rojo', ruta: (f) => `/reservas/especiales/${f.id}/cancelar`, mostrar: (f) => f.estado !== 'entregado' && f.estado !== 'cancelado', confirmar: '¿Cancelar el pedido?', mensaje: 'Pedido cancelado.' },
      ],
      ver: { titulo: 'Pedido especial', ruta: (f) => `/reservas/especiales/${f.id}` } },
  ]} />
)

// Mes en curso, para los listados que piden un rango de fechas.
const ahora = new Date()
const isoFecha = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
const MES = [{ k: 'desde', etiqueta: 'Desde', tipo: 'date', defecto: isoFecha(new Date(ahora.getFullYear(), ahora.getMonth(), 1)) }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date', defecto: isoFecha(ahora) }]

export const Comisiones = (p) => (
  <Modulo {...p} tabs={[
    { id: 'mias', titulo: 'Mis comisiones', ruta: '/comisiones/mias', filtros: MES },
    {
      id: 'reglas', titulo: 'Reglas', ruta: '/comisiones/reglas', permiso: 'ventas.comisiones.gestionar',
      crear: {
        titulo: 'Nueva regla', ruta: '/comisiones/reglas',
        campos: [
          { k: 'nombre', etiqueta: 'Nombre', requerido: true },
          { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', opciones: [['porcentaje', 'Porcentaje de la venta'], ['margen', 'Porcentaje del margen']], requerido: true, defecto: 'porcentaje' },
          { k: 'porcentaje', etiqueta: 'Porcentaje', tipo: 'number', requerido: true },
          { k: 'rol', etiqueta: 'Rol al que aplica (código)', ayuda: 'Vacío = todos los vendedores' },
        ],
      },
      acciones: [{ titulo: 'Activar / desactivar', ruta: (f) => `/comisiones/reglas/${f.id}/activa`, metodo: 'PUT', body: (f) => ({ activa: !f.activa }), mensaje: 'Regla actualizada.' }],
    },
    {
      id: 'liquidaciones', titulo: 'Liquidaciones', ruta: '/comisiones/liquidaciones', permiso: 'ventas.comisiones.gestionar',
      crear: {
        titulo: 'Liquidar', ruta: '/comisiones/liquidaciones', mensaje: 'Liquidación generada.',
        campos: [
          { k: 'tipo', etiqueta: 'Período', tipo: 'select', opciones: [['semanal', 'Semanal'], ['quincenal', 'Quincenal'], ['mensual', 'Mensual']], requerido: true },
          { k: 'desde', etiqueta: 'Desde', tipo: 'date', requerido: true }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date', requerido: true },
        ],
      },
      ver: { titulo: 'Liquidación', ruta: (f) => `/comisiones/liquidaciones/${f.id}` },
      acciones: [{ titulo: 'CSV', hacer: async (f) => bajarCsv(await api.llamar(`/comisiones/liquidaciones/${f.id}`), `comisiones-${f.id}.csv`) }, { titulo: 'Marcar pagada', ruta: (f) => `/comisiones/liquidaciones/${f.id}/pagar`, mostrar: (f) => f.estado === 'cerrada',
        campos: [
          { k: 'cuenta_id', etiqueta: 'Caja o cuenta de la que sale (con Financiero)', tipo: 'select', numerico: true, fuente: { ruta: '/financiero/cuentas', valor: 'id', texto: 'nombre' } },
          { k: 'medio_pago', etiqueta: 'Forma de pago', tipo: 'select', fuente: { ruta: '/formas-pago', valor: 'codigo', texto: 'nombre' } },
        ], confirmar: '¿Marcar la liquidación como pagada?', mensaje: 'Liquidación pagada.' }],
    },
    { id: 'previa', titulo: 'Vista previa', ruta: '/comisiones/previa', permiso: 'ventas.comisiones.gestionar', filtros: [{ k: 'desde', etiqueta: 'Desde', tipo: 'date', requerido: true }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date', requerido: true }] },
  ]} />
)

// Exporta lo que devuelve el detalle: la primera lista que traiga, o la ficha misma.
const bajarCsv = (d, nombre) => {
  const filas = Object.values(d).find(v => Array.isArray(v) && v.length && typeof v[0] === 'object') ?? [d]
  const cols = Object.keys(filas[0]).filter(k => filas[0][k] === null || typeof filas[0][k] !== 'object')
  const celda = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const url = URL.createObjectURL(new Blob(['\ufeff' + [cols, ...filas.map(f => cols.map(c => f[c]))].map(r => r.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: nombre })
  link.click()
  URL.revokeObjectURL(url)
}

const cambioPrecios = [
  { k: 'tipo', etiqueta: 'Cómo', tipo: 'select', requerido: true, defecto: 'porcentaje', opciones: [['porcentaje', 'Subir o bajar un porcentaje'], ['monto', 'Sumar o restar un monto'], ['importacion', 'Pegar una lista']] },
  { k: 'valor', etiqueta: 'Porcentaje o monto', tipo: 'number' },
  { k: 'categoria_id', etiqueta: 'Solo una categoría', tipo: 'select', fuente: { ruta: '/categorias', valor: 'id', texto: 'nombre' } },
  { k: 'productos', etiqueta: 'O solo estos artículos', tipo: 'multi', fuente: PRODUCTOS },
  { k: 'csv', etiqueta: 'Lista (modo «Pegar»)', tipo: 'textarea', ayuda: 'Una línea por artículo, con encabezado: sku;precio' },
]
const armarPrecios = (v) => v.tipo === 'importacion' ? { tipo: v.tipo, csv: v.csv, ...(v.vigencia_desde && { vigencia_desde: v.vigencia_desde }) } : {
  tipo: v.tipo, valor: Number(v.valor), filtro: { ...(v.categoria_id && { categoria_id: Number(v.categoria_id) }), ...(v.productos?.length && { productos: v.productos.map(Number) }) },
  ...(v.vigencia_desde && { vigencia_desde: v.vigencia_desde }),
}

export const Precios = (p) => (
  <Modulo {...p} tabs={[
    { id: 'actualizaciones', titulo: 'Actualizar precios', ruta: '/precios/actualizaciones', permiso: 'ventas.catalogo.ver', ocultar: ['id'],
      ayuda: 'Mirá la vista previa antes de aplicar. Los pedidos abiertos no cambian.',
      crear: [{ titulo: 'Vista previa', permiso: 'ventas.precios.actualizar', ruta: '/precios/vista-previa', resultado: true, mensaje: 'Esto es lo que cambiaría.', campos: cambioPrecios, armar: armarPrecios },
        { titulo: 'Aplicar o programar', permiso: 'ventas.precios.actualizar', ruta: '/precios/actualizaciones', mensaje: 'Actualización registrada.', campos: [...cambioPrecios, { k: 'vigencia_desde', etiqueta: 'Desde cuándo (vacío = ahora)', tipo: 'datetime-local' }], armar: armarPrecios }],
      ver: { titulo: 'Actualización', ruta: (f) => `/precios/actualizaciones/${f.id_global}` },
      acciones: [
        { titulo: 'Revertir', estilo: 'rojo', permiso: 'ventas.precios.actualizar', ruta: (f) => `/precios/actualizaciones/${f.id_global}/revertir`, mostrar: (f) => f.estado === 'aplicada', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
        { titulo: 'Cancelar', estilo: 'rojo', permiso: 'ventas.precios.actualizar', ruta: (f) => `/precios/actualizaciones/${f.id_global}/cancelar`, mostrar: (f) => f.estado === 'programada', confirmar: '¿Cancelar la actualización programada?', body: () => ({}) },
      ] },
    { id: 'promos', titulo: 'Promociones: editar', ruta: '/promociones', permiso: 'ventas.catalogo.ver', ocultar: ['items'],
      acciones: [
        { titulo: 'Editar', permiso: 'ventas.promociones.gestionar', metodo: 'PUT', ruta: (f) => `/promociones/${f.id}`, detalle: (f) => `/promociones/${f.id}`,
          campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'porcentaje', etiqueta: 'Porcentaje', tipo: 'number' }, { k: 'precio_cerrado', etiqueta: 'Precio del combo', tipo: 'number' }, { k: 'cantidad_minima', etiqueta: 'Cantidad mínima', tipo: 'entero' },
            { k: 'prioridad', etiqueta: 'Prioridad', tipo: 'entero' }, { k: 'vigente_desde', etiqueta: 'Desde', tipo: 'date' }, { k: 'vigente_hasta', etiqueta: 'Hasta', tipo: 'date' }, { k: 'dias_semana', etiqueta: 'Días (1,2,…7)' }, { k: 'hora_desde', etiqueta: 'Hora desde', tipo: 'time' }, { k: 'hora_hasta', etiqueta: 'Hora hasta', tipo: 'time' }, { k: 'acumulable', etiqueta: 'Acumulable', tipo: 'checkbox' }],
          inicial: (f, d) => ({ ...Object.fromEntries(['nombre', 'porcentaje', 'precio_cerrado', 'cantidad_minima', 'prioridad', 'dias_semana'].map(k => [k, d[k] ?? ''])), vigente_desde: d.vigente_desde?.slice(0, 10) ?? '', vigente_hasta: d.vigente_hasta?.slice(0, 10) ?? '', hora_desde: d.hora_desde?.slice(0, 5) ?? '', hora_hasta: d.hora_hasta?.slice(0, 5) ?? '', acumulable: !!d.acumulable, tipo: d.tipo, forma_pago: d.forma_pago, items: d.items }),
          body: (f, v) => ({ nombre: v.nombre, tipo: v.tipo, acumulable: !!v.acumulable, prioridad: Number(v.prioridad || 100),
            items: (v.items ?? []).map(i => (i.categoria_id ? { categoria_id: i.categoria_id } : { producto_id: i.producto_id })),
            ...(v.forma_pago && { forma_pago: v.forma_pago }),
            ...Object.fromEntries(['porcentaje', 'precio_cerrado', 'cantidad_minima'].filter(k => v[k] !== '' && v[k] !== null).map(k => [k, Number(v[k])])),
            ...Object.fromEntries(['vigente_desde', 'vigente_hasta', 'dias_semana', 'hora_desde', 'hora_hasta'].filter(k => v[k]).map(k => [k, v[k]])) }) },
        { titulo: 'Solo socios', permiso: 'ventas.promociones.gestionar', metodo: 'PUT', ruta: (f) => `/promociones/${f.id}/solo-socios`, mostrar: (f) => !f.solo_socios, body: () => ({ solo_socios: true }) },
        { titulo: 'Para todos', permiso: 'ventas.promociones.gestionar', metodo: 'PUT', ruta: (f) => `/promociones/${f.id}/solo-socios`, mostrar: (f) => !!f.solo_socios, body: () => ({ solo_socios: false }) },
      ] },
    { id: 'uso', titulo: 'Uso de promociones', ruta: '/promociones/informe', permiso: 'ventas.catalogo.ver', filtros: [{ k: 'desde', etiqueta: 'Desde', tipo: 'date' }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' }] },
    { id: 'terminales', titulo: 'Lista por terminal', ruta: '/terminales', permiso: 'usuarios.gestionar', ocultar: ['id_global'],
      acciones: [{ titulo: 'Asignar lista', permiso: 'ventas.catalogo.editar', metodo: 'PUT', ruta: (f) => `/listas-precio/terminales/${f.id}`,
        campos: [{ k: 'lista_precio_id', etiqueta: 'Lista (vacío = la general)', tipo: 'select', fuente: { ruta: '/listas-precio', valor: 'id', texto: 'nombre' } }],
        body: (f, v) => ({ lista_precio_id: v.lista_precio_id ? Number(v.lista_precio_id) : null }) }] },
  ]} />
)

export const Carta = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'modificadores', titulo: 'Modificadores', ruta: '/modificadores', ver: { titulo: 'Modificador', ruta: (f) => `/modificadores/${f.id}` },
      crear: {
        titulo: 'Nuevo grupo de opciones', ruta: '/modificadores', permiso: 'ventas.catalogo.editar', mensaje: 'Grupo creado.',
        campos: [
          { k: 'nombre', etiqueta: 'Nombre del grupo', requerido: true },
          { k: 'producto_id', etiqueta: 'Producto (o elegí categoría)', tipo: 'select', fuente: PRODUCTOS },
          { k: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', fuente: { ruta: '/categorias', valor: 'id', texto: 'nombre' } },
          { k: 'obligatorio', etiqueta: 'Es obligatorio elegir', tipo: 'checkbox' },
          { k: 'maximo', etiqueta: 'Máximo de opciones', tipo: 'entero', ayuda: 'Vacío = sin límite' },
          { k: 'opciones', etiqueta: 'Opciones, una por línea', tipo: 'textarea', requerido: true, ayuda: 'Nombre; recargo. Ejemplo: Leche de almendra; 300' },
        ],
        armar: (v) => ({
          nombre: v.nombre, obligatorio: !!v.obligatorio, maximo: v.maximo ? parseInt(v.maximo, 10) : null, aplica_a: [v.categoria_id ? { categoria_id: Number(v.categoria_id) } : { producto_id: Number(v.producto_id) }],
          opciones: String(v.opciones).split('\n').map(l => l.trim()).filter(Boolean).map(l => { const [nombre, ajuste] = l.split(';'); return { nombre: nombre.trim(), ajuste_precio: Number(String(ajuste ?? '0').trim().replace(',', '.')) || 0 } }),
        }),
      },
      acciones: [{ titulo: 'Activar / desactivar', ruta: (f) => `/modificadores/${f.id}/activo`, metodo: 'PUT', body: (f) => ({ activo: !f.activo }), permiso: 'ventas.catalogo.editar', mensaje: 'Modificador actualizado.' }],
    },
    { id: 'franjas', titulo: 'Franjas horarias', ruta: '/franjas',
      crear: {
        titulo: 'Nueva franja', ruta: '/franjas', permiso: 'ventas.catalogo.editar', mensaje: 'Franja creada.',
        campos: [
          { k: 'nombre', etiqueta: 'Nombre', requerido: true },
          { k: 'producto_id', etiqueta: 'Producto', tipo: 'select', fuente: PRODUCTOS, requerido: true },
          { k: 'hora_desde', etiqueta: 'Desde', tipo: 'time', requerido: true }, { k: 'hora_hasta', etiqueta: 'Hasta', tipo: 'time', requerido: true },
          { k: 'dias_semana', etiqueta: 'Días', ayuda: '0 domingo … 6 sábado, separados por coma. Vacío = todos' },
        ],
        armar: (v) => ({ nombre: v.nombre, producto_id: Number(v.producto_id), hora_desde: v.hora_desde, hora_hasta: v.hora_hasta, ...(v.dias_semana && { dias_semana: v.dias_semana.replace(/\s/g, '') }) }),
      },
      acciones: [{ titulo: 'Quitar', estilo: 'rojo', metodo: 'DELETE', ruta: (f) => `/franjas/${f.id}`, permiso: 'ventas.catalogo.editar', confirmar: '¿Quitar la franja?', mensaje: 'Franja quitada.' }] },
    { id: 'presentaciones', titulo: 'Presentaciones de insumos', ruta: '/presentaciones', permiso: 'stock.insumos.ver', ver: { titulo: 'Presentación', ruta: (f) => `/presentaciones/${f.id}` } },
  ]} />
)
