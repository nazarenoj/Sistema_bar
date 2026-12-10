import Modulo, { aItem } from '../layout/Modulo'
import { InventarioMovil } from './stockExtra'
import { dinero } from '../../utils/formato'

const PRODUCTOS = { ruta: '/productos', valor: 'id', texto: 'nombre' }
const DEPOSITOS = { ruta: '/depositos', valor: 'id', texto: 'nombre' }
const abierta = (f) => !['aprobada', 'cancelada'].includes(f.estado)

export const Produccion = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'ordenes', titulo: 'Órdenes', ruta: '/produccion/ordenes',
      filtros: [{ k: 'estado', etiqueta: 'Estado', tipo: 'select', opciones: [['borrador', 'Borrador'], ['confirmada', 'Confirmada'], ['cancelada', 'Cancelada']] }],
      ocultar: ['id_global', 'producto_id'],
      crear: {
        titulo: 'Nueva orden', mensaje: 'Orden creada.', ruta: '/produccion/ordenes',
        campos: [
          { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', opciones: [['produccion', 'Producción (elaborado)'], ['armado', 'Armado (combo)']], defecto: 'produccion', requerido: true },
          { k: 'producto_id', etiqueta: 'Producto', tipo: 'select', fuente: PRODUCTOS, requerido: true },
          { k: 'cantidad', etiqueta: 'Cantidad planificada', tipo: 'number', requerido: true },
          { k: 'deposito_insumos_id', etiqueta: 'Depósito de insumos', tipo: 'select', fuente: DEPOSITOS },
          { k: 'deposito_destino_id', etiqueta: 'Depósito de destino', tipo: 'select', fuente: DEPOSITOS },
          { k: 'turno', etiqueta: 'Turno', tipo: 'select', opciones: [['manana', 'Mañana'], ['tarde', 'Tarde']] },
        ],
        armar: (v) => ({
          tipo: v.tipo, producto_id: Number(v.producto_id), cantidad: Number(v.cantidad),
          ...(v.deposito_insumos_id && { deposito_insumos_id: Number(v.deposito_insumos_id) }),
          ...(v.deposito_destino_id && { deposito_destino_id: Number(v.deposito_destino_id) }),
          ...(v.turno && { turno: v.turno }),
        }),
      },
      ver: { titulo: 'Orden de producción', ruta: (f) => `/produccion/ordenes/${f.id}` },
      acciones: [
        {
          titulo: 'Confirmar', ruta: (f) => `/produccion/ordenes/${f.id}/confirmar`, mostrar: (f) => f.estado === 'borrador', mensaje: 'Orden confirmada.',
          campos: [{ k: 'cantidad_real', etiqueta: 'Cantidad producida', tipo: 'number', requerido: true }, { k: 'lote_codigo', etiqueta: 'Código de lote' },
            { k: 'peso_crudo', etiqueta: 'Peso crudo de la tanda', tipo: 'number' }, { k: 'peso_final', etiqueta: 'Peso final', tipo: 'number' }],
        },
        { titulo: 'Consumos reales', metodo: 'PUT', ruta: (f) => `/produccion/ordenes/${f.id}/consumos`, mostrar: (f) => f.estado === 'borrador', detalle: (f) => `/produccion/ordenes/${f.id}`,
          campos: [{ k: 'consumos', etiqueta: 'Consumo real por insumo', tipo: 'filas', requerido: true, columnas: [{ k: 'item', etiqueta: 'Ítem', tipo: 'item' }, { k: 'cantidad_real', etiqueta: 'Cantidad real', tipo: 'number' }] }],
          inicial: (f, d) => ({ consumos: (d?.consumos ?? []).map(c => ({ item: `${c.item_tipo}:${c.item_id}`, cantidad_real: c.cantidad_real ?? c.cantidad_teorica })) }),
          body: (f, v) => ({ consumos: v.consumos.filter(c => c.item).map(c => { const i = aItem(c.item); return { item_tipo: i.tipo, item_id: i.id, cantidad_real: Number(c.cantidad_real) } }) }) },
        { titulo: 'Cancelar', estilo: 'rojo', ruta: (f) => `/produccion/ordenes/${f.id}/cancelar`, mostrar: (f) => f.estado === 'borrador', confirmar: '¿Cancelar la orden?', mensaje: 'Orden cancelada.' },
      ],
    },
    { id: 'informe', titulo: 'Informe', ruta: '/produccion/informe', filtros: [{ k: 'desde', etiqueta: 'Desde', tipo: 'date' }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' }] },
  ]} />
)

export const Inventario = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'tomas', titulo: 'Tomas de inventario', ruta: '/inventario/tomas',
      ayuda: 'Una toma congela las existencias, se cargan los conteos y, al aprobarla, las diferencias ajustan el stock.',
      crear: {
        titulo: 'Nueva toma general', mensaje: 'Toma creada.', ruta: '/inventario/tomas', permiso: 'stock.movimientos.registrar',
        campos: [{ k: 'deposito_id', etiqueta: 'Solo un depósito (vacío = todos)', tipo: 'select', fuente: DEPOSITOS },
          { k: 'categoria_id', etiqueta: 'Solo una categoría de artículos', tipo: 'select', fuente: { ruta: '/categorias', valor: 'id', texto: 'nombre' } },
          { k: 'items', etiqueta: 'Solo estos ítems', tipo: 'filas', columnas: [{ k: 'item', etiqueta: 'Ítem', tipo: 'item' }] },
          { k: 'congelar_manual', tipo: 'checkbox', etiqueta: 'Congelar los movimientos manuales durante el conteo' }],
        armar: (v) => {
          const items = (v.items ?? []).map(x => aItem(x.item)).filter(Boolean)
          return { alcance: { ...(v.deposito_id && { deposito_id: Number(v.deposito_id) }), ...(v.categoria_id && { categoria_id: Number(v.categoria_id) }), ...(items.length && { items }) }, congelar_manual: !!v.congelar_manual }
        },
      },
      ver: { titulo: 'Toma de inventario', ruta: (f) => `/inventario/tomas/${f.id}` },
      acciones: [
        {
          titulo: 'Cargar conteo', ruta: (f) => `/inventario/tomas/${f.id}/lineas`, permiso: 'stock.movimientos.registrar', mostrar: abierta, mensaje: 'Conteo cargado.',
          campos: [
            { k: 'item', etiqueta: 'Ítem', tipo: 'item', requerido: true },
            { k: 'deposito_id', etiqueta: 'Depósito', tipo: 'select', fuente: DEPOSITOS, requerido: true },
            { k: 'cantidad', etiqueta: 'Cantidad contada', tipo: 'number', requerido: true },
          ],
          body: (f, v) => { const [tipo, id] = String(v.item).split(':'); return { item: { tipo, id: Number(id) }, deposito_id: Number(v.deposito_id), cantidad: Number(v.cantidad) } },
        },
        { titulo: 'Aprobar', permiso: 'stock.inventario.aprobar', ruta: (f) => `/inventario/tomas/${f.id}/aprobar`, mostrar: abierta, confirmar: '¿Aprobar la toma y ajustar el stock?', mensaje: 'Toma aprobada.', body: () => ({}) },
        { titulo: 'Cancelar', estilo: 'rojo', permiso: 'stock.movimientos.registrar', ruta: (f) => `/inventario/tomas/${f.id}/cancelar`, mostrar: abierta, confirmar: '¿Cancelar la toma?', mensaje: 'Toma cancelada.' },
      ],
    },
    {
      id: 'diferencias', titulo: 'Diferencias', ruta: '/inventario/diferencias', ayuda: 'Ventas en las que se descontó del stock algo distinto de lo vendido. Si está vacío, todo coincide.',
      crear: { titulo: 'Revisar ahora', ruta: '/inventario/diferencias/ejecutar', permiso: 'stock.movimientos.registrar', campos: [], armar: () => ({}),
        mensaje: (r) => (r.detectadas ? `Revisión hecha: ${r.detectadas} diferencia(s).` : 'Revisión hecha: todo coincide.') },
    },
    {
      id: 'transferencias', titulo: 'Transferencias', permiso: 'stock.movimientos.registrar', ayuda: 'Pasa mercadería de un depósito a otro, con su lote y costo.',
      crear: {
        titulo: 'Transferir', ruta: '/stock/transferencias', mensaje: 'Transferencia registrada.',
        campos: [
          { k: 'origen_id', etiqueta: 'Desde', tipo: 'select', fuente: DEPOSITOS, requerido: true }, { k: 'destino_id', etiqueta: 'Hacia', tipo: 'select', fuente: DEPOSITOS, requerido: true },
          { k: 'lineas', etiqueta: 'Mercadería', tipo: 'filas', requerido: true, columnas: [{ k: 'item', etiqueta: 'Ítem', tipo: 'item' }, { k: 'cantidad', etiqueta: 'Cantidad', tipo: 'number' }, { k: 'lote', etiqueta: 'Código de lote (opcional)' }] },
          { k: 'observacion', etiqueta: 'Observación' },
        ],
        armar: (v) => ({ origen_id: Number(v.origen_id), destino_id: Number(v.destino_id), ...(v.observacion && { observacion: v.observacion }),
          lineas: v.lineas.filter(l => l.item).map(l => ({ item: aItem(l.item), cantidad: Number(l.cantidad), ...(l.lote && { lote: { codigo: l.lote } }) })) }),
      },
    },
    { id: 'mermas', titulo: 'Mermas', ruta: '/stock/mermas', filtros: [{ k: 'desde', etiqueta: 'Desde', tipo: 'date' }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' }] },
    { id: 'celular', titulo: 'Desde el celular', permiso: 'stock.movimientos.registrar', componente: InventarioMovil },
  ]} />
)

export const Calidad = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'alergenos', titulo: 'Alérgenos', ruta: '/alergenos', permiso: 'stock.trazabilidad.ver',
      crear: { titulo: 'Nuevo alérgeno', ruta: '/alergenos', permiso: 'stock.alergenos.gestionar', campos: [{ k: 'codigo', etiqueta: 'Código', requerido: true }, { k: 'nombre', etiqueta: 'Nombre', requerido: true }] },
    },
    {
      id: 'puntos', titulo: 'Puntos de temperatura', funcion: 'STK-TEMP', ruta: '/temperaturas/puntos', permiso: 'stock.trazabilidad.ver',
      crear: {
        titulo: 'Nuevo punto', ruta: '/temperaturas/puntos', permiso: 'stock.temperaturas.configurar',
        campos: [
          { k: 'nombre', etiqueta: 'Nombre', requerido: true },
          { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', opciones: [['heladera', 'Heladera'], ['freezer', 'Freezer'], ['camara', 'Cámara'], ['otro', 'Otro']], defecto: 'heladera' },
          { k: 'rango_min', etiqueta: 'Mínimo (°C)', tipo: 'number', requerido: true },
          { k: 'rango_max', etiqueta: 'Máximo (°C)', tipo: 'number', requerido: true },
          { k: 'frecuencia_horas', etiqueta: 'Cada cuántas horas', tipo: 'number', defecto: 12 },
        ],
      },
      acciones: [{ titulo: 'Registrar', permiso: 'stock.temperaturas.registrar', ruta: (f) => `/temperaturas/puntos/${f.id}/registros`, mensaje: 'Temperatura registrada.', campos: [{ k: 'valor', etiqueta: 'Temperatura (°C)', tipo: 'number', requerido: true }] }],
    },
    { id: 'registros', titulo: 'Registros de temperatura', funcion: 'STK-TEMP', ruta: '/temperaturas/registros', permiso: 'stock.trazabilidad.ver',
      acciones: [{ titulo: 'Acción correctiva', permiso: 'stock.temperaturas.registrar', ruta: (f) => `/temperaturas/registros/${f.id}/accion`, mostrar: (f) => f.accion_estado === 'pendiente',
        campos: [{ k: 'tipo', etiqueta: 'Qué se hizo', tipo: 'select', requerido: true, opciones: [['mover_mercaderia', 'Mover la mercadería'], ['egreso_vencimiento', 'Dar de baja'], ['retiro_lote', 'Retirar el lote'], ['otra', 'Otra']] }, { k: 'detalle', etiqueta: 'Detalle', tipo: 'textarea', requerido: true }] }] },
    {
      id: 'listas', titulo: 'Listas de control', funcion: 'STK-TEMP', ruta: '/temperaturas/listas', permiso: 'stock.trazabilidad.ver', ocultar: ['items'],
      crear: { titulo: 'Lista', permiso: 'stock.temperaturas.configurar', ruta: '/temperaturas/listas',
        campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', defecto: 'limpieza', opciones: [['limpieza', 'Limpieza'], ['recepcion', 'Recepción'], ['otra', 'Otra']] }, { k: 'items', etiqueta: 'Ítems a controlar (uno por línea)', tipo: 'textarea', requerido: true }],
        armar: (v) => ({ nombre: v.nombre, tipo: v.tipo, items: String(v.items).split('\n').map(s => s.trim()).filter(Boolean) }) },
      acciones: [{ titulo: 'Completar', permiso: 'stock.temperaturas.registrar', ruta: (f) => `/temperaturas/listas/${f.id}/verificaciones`,
        campos: [{ k: 'respuestas', etiqueta: 'Controles (un «no» pide observación)', tipo: 'filas', requerido: true, columnas: [{ k: 'item', etiqueta: 'Control' }, { k: 'ok', etiqueta: 'Cumple', tipo: 'checkbox' }, { k: 'observacion', etiqueta: 'Observación' }] }],
        inicial: (f) => ({ respuestas: [].concat(typeof f.items === 'string' ? JSON.parse(f.items) : f.items ?? []).map(i => ({ item: i, ok: true })) }),
        body: (f, v) => ({ respuestas: v.respuestas.map(r => ({ ok: !!r.ok, ...(r.observacion && { observacion: r.observacion }) })) }) }],
    },
    {
      id: 'buscar-lote', titulo: 'Buscar lote', permiso: 'stock.trazabilidad.ver',
      filtros: [{ k: 'item', etiqueta: 'Ítem', tipo: 'item', requerido: true }],
      ruta: (f) => { const i = aItem(f.item); return `/lotes?item_tipo=${i.tipo}&item_id=${i.id}` },
      acciones: [
        { titulo: 'De dónde viene', metodo: 'GET', ruta: (f) => `/trazabilidad/lotes/${f.id}/ascendente` },
        { titulo: 'Dónde se usó', metodo: 'GET', ruta: (f) => `/trazabilidad/lotes/${f.id}/descendente` },
        { titulo: 'Retirar', estilo: 'rojo', permiso: 'stock.trazabilidad.retirar', ruta: (f) => `/trazabilidad/lotes/${f.id}/retirar`, resultado: true, mensaje: 'Retiro abierto.',
          campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }, { k: 'incluir_derivados', etiqueta: 'Incluir lo producido con este lote', tipo: 'checkbox' }] },
      ],
    },
    {
      id: 'retiros', titulo: 'Retiros', ruta: '/trazabilidad/retiros', permiso: 'stock.trazabilidad.ver', ocultar: ['id_global'],
      ver: { titulo: 'Retiro de lote', ruta: (f) => `/trazabilidad/retiros/${f.id}` },
      acciones: [
        { titulo: 'Avisado', permiso: 'stock.movimientos.registrar', ruta: (f, v) => `/trazabilidad/retiros/lineas/${v.linea}/avisar`, mostrar: (f) => f.estado === 'activo',
          campos: [{ k: 'linea', etiqueta: 'N.º de línea (ver «Ver»)', tipo: 'entero', requerido: true }, { k: 'medio', etiqueta: 'Cómo se avisó' }], body: (f, v) => ({ medio: v.medio }) },
        { titulo: 'Recuperado', permiso: 'stock.movimientos.registrar', ruta: (f, v) => `/trazabilidad/retiros/lineas/${v.linea}/recuperar`, mostrar: (f) => f.estado === 'activo',
          campos: [{ k: 'linea', etiqueta: 'N.º de línea', tipo: 'entero', requerido: true }, { k: 'cantidad', etiqueta: 'Cantidad recuperada', tipo: 'number', requerido: true }], body: (f, v) => ({ cantidad: Number(v.cantidad) }) },
        { titulo: 'Liberar', permiso: 'stock.trazabilidad.retirar', ruta: (f) => `/trazabilidad/retiros/${f.id}/liberar`, mostrar: (f) => f.estado === 'activo', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
        { titulo: 'PDF', descarga: (f) => ({ ruta: `/api/trazabilidad/retiros/${f.id}?formato=pdf`, nombre: `retiro-${f.id}.pdf` }) },
      ],
    },
    {
      id: 'historial-serie', titulo: 'Historial de series', permiso: 'stock.series.gestionar',
      filtros: [{ k: 'producto_id', etiqueta: 'Producto', tipo: 'select', fuente: PRODUCTOS, requerido: true }],
      ruta: (f) => `/series/${f.producto_id}`,
      acciones: [{ titulo: 'Historial', metodo: 'GET', ruta: (f) => `/series/${f.producto_id}/${encodeURIComponent(f.numero_serie ?? f.numero)}/historial` }],
    },
    {
      id: 'series', titulo: 'Series', ruta: '/series/vigentes', permiso: 'stock.series.gestionar',
      ayuda: 'Números de serie en stock. Para ver una sola mercadería, usá el buscador de la tabla.',
      crear: {
        titulo: 'Ingresar series', ruta: (v) => `/series/${v.producto_id}/ingresos`, mensaje: 'Series ingresadas.',
        campos: [
          { k: 'producto_id', etiqueta: 'Producto', tipo: 'select', fuente: PRODUCTOS, requerido: true },
          { k: 'deposito_id', etiqueta: 'Depósito', tipo: 'select', fuente: DEPOSITOS },
          { k: 'series', etiqueta: 'Números de serie (uno por línea)', tipo: 'textarea', requerido: true },
          { k: 'costo_unitario', etiqueta: 'Costo unitario', tipo: 'number' }, { k: 'proveedor', etiqueta: 'Proveedor' },
        ],
        armar: (v) => ({
          series: String(v.series).split(/[\n,]+/).map(s => s.trim()).filter(Boolean),
          ...(v.deposito_id && { deposito_id: Number(v.deposito_id) }), ...(v.costo_unitario && { costo_unitario: Number(v.costo_unitario) }), ...(v.proveedor && { proveedor: v.proveedor }),
        }),
      },
      acciones: [
        {
          titulo: 'Dar de baja', estilo: 'rojo', permiso: 'stock.series.baja', ruta: (f) => `/series/${f.producto_id}/baja`, mensaje: 'Serie dada de baja.',
          campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }], body: (f, v) => ({ series: [f.numero_serie ?? f.numero], motivo: v.motivo }),
        },
      ],
    },
    {
      id: 'lotes', titulo: 'Lotes por vencer', ruta: '/lotes/vencimientos', permiso: 'stock.movimientos.ver',
      filtros: [{ k: 'dias', etiqueta: 'Vencen en los próximos (días)', tipo: 'number', defecto: 30 }],
      ocultar: ['insumo_id', 'producto_id', 'deposito_id'],
      crear: { titulo: 'Dar de baja lo vencido hoy', ruta: '/lotes/merma-fin-dia', permiso: 'stock.movimientos.registrar', mensaje: 'Merma de fin de día registrada.', campos: [], armar: () => ({}) },
      acciones: [
        { titulo: 'Bloquear', estilo: 'rojo', permiso: 'stock.movimientos.registrar', ruta: (f) => `/lotes/${f.id}/bloqueo`, metodo: 'PUT', mostrar: (f) => !f.bloqueado, mensaje: 'Lote bloqueado.', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }], body: (f, v) => ({ bloqueado: true, motivo: v.motivo }) },
        { titulo: 'Liberar', permiso: 'stock.movimientos.registrar', ruta: (f) => `/lotes/${f.id}/bloqueo`, metodo: 'PUT', mostrar: (f) => !!f.bloqueado, mensaje: 'Lote liberado.', body: () => ({ bloqueado: false }) },
      ],
    },
    {
      id: 'imprimir', titulo: 'Etiquetas por artículo', ruta: '/productos', permiso: 'stock.etiquetas.gestionar',
      ayuda: 'Generá la etiqueta de góndola o la de un elaborado con su lote.',
      ocultar: ['descripcion', 'imagen', 'categoria_id', 'tipo', 'created_at'],
      crear: { titulo: 'Prefijo de etiquetas de peso', ruta: '/etiquetas/prefijo', metodo: 'PUT', mensaje: 'Prefijo guardado.', campos: [{ k: 'prefijo', etiqueta: 'Prefijo propio (2 dígitos)', requerido: true }], armar: (v) => ({ prefijo: String(v.prefijo) }) },
      acciones: [
        { titulo: 'Góndola', ruta: (f) => `/etiquetas/articulos/${f.id}/gondola`, mensaje: 'Etiqueta de góndola generada.', campos: [{ k: 'impresora', etiqueta: 'Impresora (opcional)' }] },
        { titulo: 'Elaborado', ruta: (f) => `/etiquetas/articulos/${f.id}/elaborado`, mensaje: 'Etiqueta de elaborado generada.', campos: [{ k: 'lote', etiqueta: 'Lote', requerido: true }, { k: 'impresora', etiqueta: 'Impresora (opcional)' }] },
        { titulo: 'Etiqueta de peso', ruta: (f) => `/etiquetas/articulos/${f.id}/peso`, mensaje: (r) => `Código de la etiqueta: ${r.codigo}`, campos: [{ k: 'peso', etiqueta: 'Peso en la unidad base (entero, ej. gramos)', tipo: 'number', requerido: true }], body: (f, v) => ({ peso: Number(v.peso) }) },
        { titulo: 'Código', ruta: (f) => `/etiquetas/articulos/${f.id}/codigo`, metodo: 'PUT', mensaje: 'Código asignado.', campos: [{ k: 'codigo', etiqueta: 'Código de barras', requerido: true }] },
      ],
    },

    { id: 'etiquetas', titulo: 'Etiquetas desactualizadas', funcion: 'STK-ETIQUETAS', ruta: '/etiquetas/desactualizadas', permiso: 'stock.etiquetas.gestionar', ayuda: 'Etiquetas de góndola impresas a un precio que ya no rige.', formato: { precio: (f) => dinero(f.precio) } },
  ]} />
)

export const Proveedores = (p) => (
  <Modulo {...p} tabs={[
    { id: 'devoluciones', titulo: 'Devoluciones a proveedor', ruta: '/stock-ingresos/devoluciones-proveedor', ver: { titulo: 'Devolución a proveedor', ruta: (f) => `/stock-ingresos/devoluciones-proveedor/${f.id}` },
      crear: { titulo: 'Devolución', permiso: 'stock.movimientos.registrar', ruta: '/stock-ingresos/devoluciones-proveedor', resultado: true, mensaje: 'Devolución registrada.',
        campos: [{ k: 'movimiento_id', etiqueta: 'N.º del movimiento de ingreso (ver Kardex en Stock)', tipo: 'entero', requerido: true }, { k: 'cantidad', etiqueta: 'Cantidad que se devuelve', tipo: 'number', requerido: true }, { k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
      acciones: [{ titulo: 'Nota de crédito', permiso: 'stock.movimientos.registrar', ruta: (f) => `/stock-ingresos/devoluciones-proveedor/${f.id}/nota-credito`,
        campos: [{ k: 'cuit', etiqueta: 'CUIT del proveedor', requerido: true }, { k: 'tipo', etiqueta: 'Letra', defecto: 'A', requerido: true }, { k: 'punto_venta', etiqueta: 'Punto de venta', tipo: 'entero', requerido: true }, { k: 'numero', etiqueta: 'Número', tipo: 'entero', requerido: true }, { k: 'importe', etiqueta: 'Importe', tipo: 'number', requerido: true }],
        body: (f, v) => ({ comprobante: { cuit: v.cuit, clase: 'NOTA_CREDITO', tipo: v.tipo, punto_venta: Number(v.punto_venta), numero: Number(v.numero) }, importe: Number(v.importe) }) }] },
    {
      id: 'claves', titulo: 'Comprobantes de terceros', ruta: '/comprobantes-terceros',
      crear: {
        titulo: 'Registrar comprobante', ruta: '/comprobantes-terceros/reservar', mensaje: 'Comprobante registrado.',
        campos: [
          { k: 'cuit', etiqueta: 'CUIT del emisor', requerido: true },
          { k: 'clase', etiqueta: 'Clase', tipo: 'select', opciones: [['FACTURA', 'Factura'], ['NOTA_CREDITO', 'Nota de crédito'], ['NOTA_DEBITO', 'Nota de débito'], ['REMITO', 'Remito'], ['TICKET', 'Ticket'], ['RECIBO', 'Recibo'], ['OTRO', 'Otro']], requerido: true, defecto: 'FACTURA' },
          { k: 'tipo', etiqueta: 'Letra (A, B, C…)', defecto: 'A' }, { k: 'punto_venta', etiqueta: 'Punto de venta', tipo: 'entero', requerido: true }, { k: 'numero', etiqueta: 'Número', tipo: 'entero', requerido: true },
        ],
      },
      ver: { titulo: 'Comprobante', ruta: (f) => `/comprobantes-terceros/${f.id_clave}` },
      acciones: [{ titulo: 'Vincular a factura', permiso: 'usuarios.gestionar', ruta: () => '/comprobantes-terceros/vincular-remito', mensaje: 'Remito vinculado a la factura.', campos: [{ k: 'id_factura', etiqueta: 'N.º interno de la factura (columna Id clave)', ayuda: 'Solo para remitos: la factura que lo cubre, de la misma empresa emisora.', tipo: 'number', requerido: true }], body: (f, v) => ({ id_remito: f.id_clave, id_factura: Number(v.id_factura) }) }], ayuda: 'Claves que evitan cargar dos veces el mismo comprobante de un proveedor.' },
  ]} />
)
