import Modulo, { limpiar, aItem } from '../layout/Modulo'
import { MONEDAS_TODAS } from './monedas'

// Compras (Fase H): proveedores, comprobantes, cuenta corriente, órdenes de pago, costos, pedidos, Libro IVA, controles ARCA, devoluciones e informes.
const B = '/compras'
const hoy = new Date().toISOString().slice(0, 10)
const rango = [{ k: 'desde', etiqueta: 'Desde', tipo: 'date' }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' }]
const proveedor = (extra = {}) => ({ k: 'proveedor_id', etiqueta: 'Proveedor', tipo: 'select', requerido: true, fuente: { ruta: `${B}/proveedores`, valor: 'id', texto: 'razon_social' }, ...extra })
const motivo = { k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' }
const num = (k, etiqueta, extra = {}) => ({ k, etiqueta, tipo: 'number', ...extra })
const CLASES = [['FACTURA', 'Factura'], ['NOTA_CREDITO', 'Nota de crédito'], ['NOTA_DEBITO', 'Nota de débito'], ['TICKET', 'Ticket'], ['RECIBO', 'Recibo'], ['OTRO', 'Otro']]
const RUBROS = { ruta: `${B}/rubros`, valor: 'id', texto: 'nombre' }
const CUENTAS = { ruta: '/financiero/cuentas', valor: 'id', texto: 'nombre' }
const DEPOSITOS = { ruta: '/depositos', valor: 'id', texto: 'nombre' }
const datosProveedor = [
  { k: 'domicilio', etiqueta: 'Domicilio' }, { k: 'cbu_alias', etiqueta: 'CBU o alias' },
  { k: 'condicion_pago_dias', etiqueta: 'Plazo de pago (días)', tipo: 'entero' }, { k: 'plazo_entrega_dias', etiqueta: 'Plazo de entrega (días)', tipo: 'entero' },
  { k: 'pedido_minimo', etiqueta: 'Pedido mínimo', tipo: 'number' }, { k: 'rubro_id', etiqueta: 'Rubro', tipo: 'select', numerico: true, fuente: RUBROS },
]
const medios = { k: 'medios', etiqueta: 'Medios de pago', tipo: 'filas', requerido: true, ayuda: 'Con Financiero, cada medio sale de una caja o cuenta. Los cheques llevan banco, número y fecha.', columnas: [
  { k: 'medio', etiqueta: 'Medio', tipo: 'select', defecto: 'efectivo', opciones: [['efectivo', 'Efectivo'], ['transferencia', 'Transferencia'], ['cheque_propio', 'Cheque propio'], ['echeq', 'eCheq'], ['cheque_tercero', 'Cheque de tercero']] },
  num('importe', 'Importe'), { k: 'cuenta_id', etiqueta: 'Caja o cuenta', tipo: 'select', numerico: true, fuente: CUENTAS },
  { k: 'banco', etiqueta: 'Banco (cheque)' }, { k: 'numero', etiqueta: 'N.º de cheque' }, { k: 'fecha_pago', etiqueta: 'Fecha de pago', tipo: 'date' },
  { k: 'identificador_red', etiqueta: 'ID eCheq' }, { k: 'cheque_id', etiqueta: 'N.º cheque de tercero', tipo: 'entero' },
] }
const armarMedios = (lista) => lista.map(({ banco, numero, fecha_pago, identificador_red, ...m }) => ({ ...m, ...((banco || numero || fecha_pago || identificador_red) && { cheque: { banco, numero, fecha_pago, identificador_red } }) }))
const lista = (t) => String(t).split(/[,\s]+/).filter(Boolean).map(Number)
const armarOrden = (v) => {
  const o = limpiar(v, [{ k: 'proveedor_id', tipo: 'number' }, { k: 'fecha_programada' }, { k: 'observacion' }, medios,
    ...[['aplicaciones', 'vencimiento_id'], ['anticipos', 'anticipo_id'], ['notas_credito', 'comprobante_id']].map(([k, id]) => ({ k, tipo: 'filas', columnas: [{ k: id, tipo: 'entero' }, num('importe')] }))])
  return { ...o, ...(o.medios && { medios: armarMedios(o.medios) }) }
}
const lineasComprobante = { k: 'lineas', etiqueta: 'Renglones (opcional)', tipo: 'filas', columnas: [
  { k: 'item', etiqueta: 'Ítem', tipo: 'item' }, { k: 'descripcion', etiqueta: 'Descripción' }, num('cantidad', 'Cantidad'), num('precio_unitario', 'Precio unitario'), num('bonificacion_pct', 'Bonif. %'),
  { k: 'presentacion_id', etiqueta: 'Presentación', tipo: 'select', numerico: true, fuente: { ruta: '/presentaciones', valor: 'id', texto: (p) => `${p.nombre} (x${p.factor})` } },
] }

const TABS = [
    { id: 'proveedores', titulo: 'Proveedores', ruta: `${B}/proveedores`, permiso: 'compras.proveedores.ver',
      ver: { titulo: 'Proveedor', ruta: (f) => `${B}/proveedores/${f.id}` },
      crear: { titulo: 'Proveedor', ruta: `${B}/proveedores`, permiso: 'compras.proveedores.gestionar', campos: [
        { k: 'cuit', etiqueta: 'CUIT', requerido: true }, { k: 'razon_social', etiqueta: 'Razón social', requerido: true },
        { k: 'condicion_iva', etiqueta: 'Condición frente al IVA', tipo: 'select', opciones: [['Responsable Inscripto', 'Responsable Inscripto'], ['Monotributo', 'Monotributo'], ['Exento', 'Exento']] },
        ...datosProveedor,
        { k: 'consultar_arca', etiqueta: 'Completar datos desde ARCA', tipo: 'checkbox' },
      ] },
      acciones: [
        { titulo: 'Editar', permiso: 'compras.proveedores.gestionar', metodo: 'PUT', ruta: (f) => `${B}/proveedores/${f.id}`, detalle: (f) => `${B}/proveedores/${f.id}`,
          campos: [{ k: 'razon_social', etiqueta: 'Razón social', requerido: true }, { k: 'condicion_iva', etiqueta: 'Condición frente al IVA' }, ...datosProveedor],
          inicial: (f, d) => Object.fromEntries(['razon_social', 'condicion_iva', 'domicilio', 'cbu_alias', 'condicion_pago_dias', 'plazo_entrega_dias', 'pedido_minimo', 'rubro_id'].map(k => [k, d[k] ?? ''])) },
        { titulo: 'Cuenta', permiso: 'compras.cuentas.ver', metodo: 'GET', ruta: (f) => `${B}/proveedores/${f.id}/cuenta` },
        { titulo: 'Verificar en ARCA', permiso: 'compras.proveedores.gestionar', ruta: (f) => `${B}/proveedores/${f.id}/verificar-arca` },
        { titulo: 'Desactivar', permiso: 'compras.proveedores.gestionar', ruta: (f) => `${B}/proveedores/${f.id}/desactivar`, confirmar: '¿Desactivar al proveedor?', mostrar: (f) => f.activo !== false && f.estado !== 'inactivo' },
        { titulo: 'Activar', permiso: 'compras.proveedores.gestionar', ruta: (f) => `${B}/proveedores/${f.id}/activar`, mostrar: (f) => f.activo === false || f.estado === 'inactivo' },
      ] },
    { id: 'rubros', titulo: 'Rubros', ruta: `${B}/rubros`, permiso: 'compras.proveedores.ver',
      crear: { titulo: 'Rubro', ruta: `${B}/rubros`, permiso: 'compras.config', campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }] } },
    { id: 'comprobantes', titulo: 'Comprobantes', ruta: `${B}/comprobantes`, permiso: 'compras.comprobantes.ver', filtros: rango,
      ver: { titulo: 'Comprobante', ruta: (f) => `${B}/comprobantes/${f.id}` },
      crear: [{ titulo: 'Comprobante', ruta: `${B}/comprobantes`, permiso: 'compras.comprobantes.registrar', campos: [
        { k: 'cuit', etiqueta: 'CUIT del proveedor', requerido: true },
        { k: 'clase', etiqueta: 'Clase', tipo: 'select', requerido: true, defecto: 'FACTURA', opciones: CLASES },
        { k: 'tipo', etiqueta: 'Letra', tipo: 'select', requerido: true, defecto: 'A', opciones: [['A', 'A'], ['B', 'B'], ['C', 'C'], ['M', 'M']] },
        { k: 'punto_venta', etiqueta: 'Punto de venta', tipo: 'entero', requerido: true }, { k: 'numero', etiqueta: 'Número', requerido: true },
        { k: 'fecha', etiqueta: 'Fecha', tipo: 'date', defecto: hoy, requerido: true }, { k: 'cae', etiqueta: 'CAE' }, { k: 'cae_vencimiento', etiqueta: 'Vencimiento del CAE', tipo: 'date' },
        { k: 'moneda', etiqueta: 'Moneda (vacío = la del proveedor)', tipo: 'select', fuente: MONEDAS_TODAS }, num('cotizacion', 'Cotización'),
        { k: 'alicuotas', etiqueta: 'IVA por alícuota', tipo: 'filas', columnas: [
          { k: 'alicuota', etiqueta: 'Alícuota', tipo: 'select', numerico: true, defecto: '21', opciones: [['21', '21 %'], ['10.5', '10,5 %'], ['27', '27 %'], ['5', '5 %'], ['2.5', '2,5 %'], ['0', '0 %']] },
          num('neto', 'Neto'), num('iva', 'IVA')] },
        num('no_gravado', 'No gravado'), num('exento', 'Exento'), num('percepciones_iva', 'Percepciones de IVA'), num('percepciones_iibb', 'Percepciones de Ingresos Brutos'),
        num('internos', 'Impuestos internos'), num('total', 'Total', { requerido: true }),
        lineasComprobante,
      ], armar: (v) => {
        const c = limpiar(v, [...['cuit', 'clase', 'tipo', 'numero', 'fecha', 'cae', 'cae_vencimiento', 'moneda'].map(k => ({ k })), { k: 'punto_venta', tipo: 'entero' },
          ...['cotizacion', 'no_gravado', 'exento', 'percepciones_iva', 'percepciones_iibb', 'internos', 'total'].map(k => num(k)),
          { k: 'alicuotas', tipo: 'filas', columnas: [num('alicuota'), num('neto'), num('iva')] }, lineasComprobante])
        if (c.alicuotas) c.alicuotas = c.alicuotas.map(x => ({ alicuota: 21, iva: 0, ...x }))
        if (c.lineas) c.lineas = c.lineas.map(({ item, ...l }) => ({ ...l, item: aItem(item) }))
        return c
      } },
      { titulo: 'Leer foto', ruta: `${B}/comprobantes/foto`, permiso: 'compras.comprobantes.registrar', resultado: true, campos: [{ k: 'archivo', etiqueta: 'Foto o PDF', tipo: 'archivo', requerido: true }], mensaje: 'Lectura hecha.' },
      { titulo: 'Leer QR', ruta: `${B}/comprobantes/qr`, permiso: 'compras.comprobantes.registrar', resultado: true, campos: [{ k: 'texto', etiqueta: 'Texto del código QR', tipo: 'textarea', requerido: true }], mensaje: 'QR leído.' }],
      acciones: [
        { titulo: 'Anular', estilo: 'rojo', permiso: 'compras.comprobantes.anular', ruta: (f) => `${B}/comprobantes/${f.id}/anular`, mostrar: (f) => f.estado !== 'anulado', campos: [motivo] },
        { titulo: 'Constatar', permiso: 'compras.arca.controlar', ruta: (f) => `${B}/comprobantes/${f.id}/constatar` },
        { titulo: 'Cuotas', permiso: 'compras.comprobantes.registrar', metodo: 'PUT', ruta: (f) => `${B}/comprobantes/${f.id}/vencimientos`, mostrar: (f) => f.estado !== 'anulado', mensaje: 'Cuotas guardadas.',
          campos: [{ k: 'vencimientos', etiqueta: 'Cuotas (deben sumar el total)', tipo: 'filas', requerido: true, columnas: [{ k: 'fecha', etiqueta: 'Vence', tipo: 'date' }, num('importe', 'Importe')] }] },
        { titulo: 'Ingresos pendientes', permiso: 'compras.comprobantes.ver', metodo: 'GET', ruta: (f) => `${B}/comprobantes/${f.id}/ingresos-pendientes` },
        { titulo: 'Vínculos', permiso: 'compras.comprobantes.ver', metodo: 'GET', ruta: (f) => `${B}/comprobantes/${f.id}/vinculos` },
        { titulo: 'Vincular ingreso', permiso: 'compras.ingresos.vincular', ruta: (f) => `${B}/comprobantes/${f.id}/vincular`, mostrar: (f) => f.estado !== 'anulado', mensaje: 'Ingreso vinculado.',
          campos: [{ k: 'ids', etiqueta: 'N.º de ingresos (separados por coma)', requerido: true, ayuda: 'Los ves con «Ingresos pendientes».' }], body: (f, v) => ({ ingreso_ids: lista(v.ids) }) },
        { titulo: 'Desvincular', estilo: 'rojo', permiso: 'compras.ingresos.vincular', ruta: (f) => `${B}/comprobantes/${f.id}/desvincular`,
          campos: [{ k: 'vinculo_id', etiqueta: 'N.º de vínculo', tipo: 'entero', requerido: true }, motivo] },
        { titulo: 'Generar ingreso', permiso: 'compras.ingresos.vincular', ruta: (f) => `${B}/comprobantes/${f.id}/generar-ingreso`, mostrar: (f) => f.estado !== 'anulado', resultado: true, mensaje: 'Ingreso generado.',
          campos: [
            { k: 'deposito_id', etiqueta: 'Depósito de destino', tipo: 'select', requerido: true, numerico: true, fuente: DEPOSITOS },
            { k: 'lotes', etiqueta: 'Lotes (si el ítem los maneja)', tipo: 'filas', columnas: [{ k: 'linea', etiqueta: 'Renglón', tipo: 'entero' }, { k: 'codigo', etiqueta: 'Lote' }, { k: 'fecha_vencimiento', etiqueta: 'Vence', tipo: 'date' }, num('cantidad', 'Cantidad')] },
            { k: 'series', etiqueta: 'Series (si el ítem las maneja)', tipo: 'filas', columnas: [{ k: 'linea', etiqueta: 'Renglón', tipo: 'entero' }, { k: 'serie', etiqueta: 'N.º de serie' }] },
            { k: 'pendiente_recepcion', etiqueta: 'Dejar pendiente de recepción', tipo: 'checkbox' },
          ],
          body: (f, v) => {
            const porLinea = {}
            for (const { linea, ...l } of v.lotes ?? []) if (linea) (porLinea[linea] ??= { linea: Number(linea), lotes: [], series: [] }).lotes.push({ ...l, cantidad: Number(l.cantidad) })
            for (const { linea, serie } of v.series ?? []) if (linea) (porLinea[linea] ??= { linea: Number(linea), lotes: [], series: [] }).series.push(serie)
            return { deposito_id: Number(v.deposito_id), lineas: Object.values(porLinea), pendiente_recepcion: !!v.pendiente_recepcion }
          } },
        { titulo: 'Vincular devoluciones', permiso: 'compras.devoluciones.vincular', ruta: (f) => `${B}/comprobantes/${f.id}/vincular-devoluciones`, mostrar: (f) => f.clase === 'NOTA_CREDITO' && f.estado !== 'anulado', resultado: true,
          campos: [{ k: 'ids', etiqueta: 'N.º de devoluciones (separados por coma)', requerido: true, ayuda: 'Los ves en la pestaña Devoluciones.' }], body: (f, v) => ({ devolucion_ids: lista(v.ids) }) },
      ] },
    { id: 'deuda', titulo: 'Deuda', ruta: `${B}/deuda`, permiso: 'compras.cuentas.ver' },
    { id: 'vencimientos', titulo: 'Vencimientos', ruta: `${B}/vencimientos`, permiso: 'compras.cuentas.ver' },
    { id: 'ordenes', titulo: 'Órdenes de pago', ruta: `${B}/ordenes-pago`, permiso: 'compras.ordenes.ver',
      ver: { titulo: 'Orden de pago', ruta: (f) => `${B}/ordenes-pago/${f.id}` },
      crear: [{ titulo: 'Orden de pago', ruta: `${B}/ordenes-pago`, permiso: 'compras.ordenes.crear', campos: [
        proveedor(),
        { k: 'aplicaciones', etiqueta: 'Cuotas que se pagan', tipo: 'filas', requerido: true, ayuda: 'N.º de la pestaña Vencimientos. Sin importe se paga el saldo entero.', columnas: [{ k: 'vencimiento_id', etiqueta: 'N.º de vencimiento', tipo: 'entero' }, num('importe', 'Importe (parcial)')] },
        { k: 'anticipos', etiqueta: 'Anticipos a descontar', tipo: 'filas', columnas: [{ k: 'anticipo_id', etiqueta: 'N.º de anticipo', tipo: 'entero' }, num('importe', 'Importe')] },
        { k: 'notas_credito', etiqueta: 'Notas de crédito a aplicar', tipo: 'filas', columnas: [{ k: 'comprobante_id', etiqueta: 'N.º de comprobante', tipo: 'entero' }, num('importe', 'Importe')] },
        medios, { k: 'fecha_programada', etiqueta: 'Programar para el día', tipo: 'date' }, { k: 'observacion', etiqueta: 'Observación' },
      ], armar: (v) => armarOrden(v) },
      { titulo: 'Anticipo', ruta: `${B}/ordenes-pago`, permiso: 'compras.ordenes.crear', campos: [proveedor(), medios, { k: 'observacion', etiqueta: 'Observación' }], armar: (v) => ({ ...armarOrden(v), tipo: 'anticipo' }) },
      { titulo: 'Calcular', ruta: `${B}/ordenes-pago/calcular`, permiso: 'compras.ordenes.crear', resultado: true, mensaje: 'Cálculo hecho.', campos: [proveedor(), { k: 'aplicaciones', etiqueta: 'Cuotas', tipo: 'filas', requerido: true, columnas: [{ k: 'vencimiento_id', etiqueta: 'N.º de vencimiento', tipo: 'entero' }, num('importe', 'Importe (parcial)')] }], armar: (v) => armarOrden(v) }],
      acciones: [
        { titulo: 'Aprobar', permiso: 'compras.ordenes.aprobar', ruta: (f) => `${B}/ordenes-pago/${f.id}/aprobar`, mostrar: (f) => f.estado === 'borrador' || f.estado === 'pendiente_aprobacion' },
        { titulo: 'Ejecutar', permiso: 'compras.ordenes.ejecutar', ruta: (f) => `${B}/ordenes-pago/${f.id}/ejecutar`, confirmar: '¿Ejecutar el pago? Sale el dinero de la caja o cuenta.', mostrar: (f) => !f.ejecutada && f.estado !== 'anulada' },
        { titulo: 'Anular', estilo: 'rojo', permiso: 'compras.ordenes.anular', ruta: (f) => `${B}/ordenes-pago/${f.id}/anular`, mostrar: (f) => f.estado !== 'anulada', campos: [motivo] },
      ] },
    { id: 'anticipos', titulo: 'Anticipos', ruta: `${B}/anticipos`, permiso: 'compras.ordenes.ver' },
    { id: 'regimenes', titulo: 'Regímenes', ruta: `${B}/retenciones/regimenes`, permiso: 'compras.ordenes.ver',
      crear: { titulo: 'Régimen de retención', ruta: `${B}/retenciones/regimenes`, permiso: 'compras.retenciones.configurar', campos: [
        { k: 'codigo', etiqueta: 'Código', requerido: true }, { k: 'nombre', etiqueta: 'Nombre', requerido: true },
        { k: 'impuesto', etiqueta: 'Impuesto', tipo: 'select', requerido: true, opciones: [['IVA', 'IVA'], ['GANANCIAS', 'Ganancias'], ['IIBB', 'Ingresos Brutos'], ['SUSS', 'SUSS']] },
        { k: 'jurisdiccion', etiqueta: 'Jurisdicción (Ingresos Brutos)' }, num('alicuota_general', 'Alícuota general %', { requerido: true }), num('minimo_no_sujeto', 'Mínimo no sujeto'),
      ] },
      acciones: [{ titulo: 'Importar padrón', permiso: 'compras.retenciones.configurar', ruta: (f) => `${B}/retenciones/regimenes/${f.id}/padron`, resultado: true, campos: [{ k: 'contenido', etiqueta: 'Contenido del padrón', tipo: 'textarea', requerido: true }] }] },
    { id: 'retenciones', titulo: 'Retenciones', ruta: `${B}/retenciones/certificados`, permiso: 'compras.ordenes.ver', filtros: rango,
      descargas: [{ titulo: 'Exportar', ruta: (f) => `${B}/retenciones/exportar?${new URLSearchParams(Object.entries(f).filter(([, v]) => v))}`, nombre: 'retenciones.csv' }] },
    { id: 'costos', titulo: 'Costos', ruta: `${B}/costos`, permiso: 'compras.costos.ver' },
    { id: 'costos-pend', titulo: 'Costos a confirmar', ruta: `${B}/costos/pendientes`, permiso: 'compras.costos.ver',
      acciones: [
        { titulo: 'Confirmar', permiso: 'compras.costos.confirmar', ruta: (f) => `${B}/costos/pendientes/${f.id}/confirmar` },
        { titulo: 'Rechazar', estilo: 'rojo', permiso: 'compras.costos.confirmar', ruta: (f) => `${B}/costos/pendientes/${f.id}/rechazar` },
      ] },
    { id: 'listas', titulo: 'Listas de precios', ruta: `${B}/listas`, permiso: 'compras.costos.ver',
      crear: [['Vista previa', `${B}/listas/vista-previa`, true], ['Importar lista', `${B}/listas`, false]].map(([titulo, ruta, previa]) => ({ titulo, ruta, resultado: previa, permiso: 'compras.listas.gestionar', mensaje: previa ? 'Vista previa lista.' : 'Lista importada.', campos: [
        proveedor({ numerico: true }), { k: 'nombre', etiqueta: 'Nombre de la lista' }, { k: 'vigente_desde', etiqueta: 'Vigente desde', tipo: 'date', defecto: hoy },
        { k: 'contenido', etiqueta: 'Contenido CSV', tipo: 'textarea', requerido: true, ayuda: 'Con encabezado: codigo, descripcion, precio, bonificacion.' },
      ] })),
      ver: { titulo: 'Lista', ruta: (f) => `${B}/listas/${f.id}` } },
    { id: 'pedidos', titulo: 'Pedidos', ruta: `${B}/pedidos`, permiso: 'compras.pedidos.ver',
      ver: { titulo: 'Pedido', ruta: (f) => `${B}/pedidos/${f.id}` },
      crear: { titulo: 'Pedido', ruta: `${B}/pedidos`, permiso: 'compras.pedidos.armar', campos: [
        proveedor(), { k: 'observacion', etiqueta: 'Observación' },
        { k: 'lineas', etiqueta: 'Renglones', tipo: 'filas', requerido: true, columnas: [{ k: 'item', etiqueta: 'Ítem', tipo: 'item' }, { k: 'descripcion', etiqueta: 'Descripción' }, num('cantidad', 'Cantidad'),
          { k: 'presentacion_id', etiqueta: 'Presentación', tipo: 'select', numerico: true, fuente: { ruta: '/presentaciones', valor: 'id', texto: (p) => `${p.nombre} (x${p.factor})` } }, num('precio_estimado', 'Precio estimado')] },
      ], armar: (v) => ({ proveedor_id: Number(v.proveedor_id), observacion: v.observacion, lineas: v.lineas.map(({ item, cantidad, presentacion_id, precio_estimado, descripcion }) => ({
        item: aItem(item), descripcion, cantidad: Number(cantidad), ...(presentacion_id && { presentacion_id: Number(presentacion_id) }), ...(precio_estimado && { precio_estimado: Number(precio_estimado) }) })) }) },
      acciones: [
        { titulo: 'PDF', descarga: (f) => ({ ruta: `${B}/pedidos/${f.id}/pdf`, nombre: `pedido-${f.id}.pdf` }) },
        { titulo: 'Recepción', permiso: 'compras.pedidos.armar', ruta: (f) => `${B}/pedidos/${f.id}/recepcion`, mostrar: (f) => ['pendiente', 'recibido_parcial'].includes(f.estado),
          campos: [{ k: 'estado', etiqueta: 'Recibido (solo sin Stock)', tipo: 'select', requerido: true, opciones: [['recibido_parcial', 'En parte'], ['recibido', 'Todo']] }] },
        { titulo: 'Confirmar', permiso: 'compras.pedidos.confirmar', ruta: (f) => `${B}/pedidos/${f.id}/confirmar`, mostrar: (f) => f.estado === 'borrador' },
        { titulo: 'Enviar', permiso: 'compras.pedidos.enviar', ruta: (f) => `${B}/pedidos/${f.id}/enviar`, mostrar: (f) => f.estado === 'pendiente',
          campos: [{ k: 'via', etiqueta: 'Vía', tipo: 'select', requerido: true, defecto: 'pdf', opciones: [['pdf', 'PDF'], ['correo', 'Correo']] }, { k: 'destino', etiqueta: 'Correo (si va por correo)', tipo: 'email' }] },
        { titulo: 'Cancelar', estilo: 'rojo', permiso: 'compras.pedidos.confirmar', ruta: (f) => `${B}/pedidos/${f.id}/cancelar`, mostrar: (f) => !['cancelado', 'recibido'].includes(f.estado), campos: [motivo] },
      ] },
    { id: 'sugerido', titulo: 'Pedido sugerido', ruta: `${B}/pedidos/sugerencia`, permiso: 'compras.pedidos.ver',
      ayuda: 'Lo que conviene reponer según el stock mínimo y el consumo.',
      crear: { titulo: 'Armar pedidos desde la sugerencia', ruta: `${B}/pedidos/desde-sugerencia`, permiso: 'compras.pedidos.confirmar', campos: [], mensaje: 'Pedidos armados.' } },
    { id: 'libro-iva', titulo: 'Libro IVA', ruta: `${B}/libro-iva`, permiso: 'compras.libro_iva.ver', filtros: [{ k: 'periodo', etiqueta: 'Período (AAAA-MM)', requerido: true }],
      descargas: [{ titulo: 'Excel', ruta: (f) => `${B}/libro-iva?periodo=${f.periodo}&formato=xlsx`, nombre: 'libro-iva-compras.xlsx' }] },
    { id: 'arca', titulo: 'Control ARCA', ruta: `${B}/arca/comparacion`, permiso: 'compras.arca.controlar',
      filtros: [{ k: 'periodo', etiqueta: 'Período (AAAA-MM)', requerido: true }],
      crear: [{ titulo: 'Constatar pendientes', ruta: `${B}/arca/constatar-pendientes`, permiso: 'compras.arca.controlar', campos: [], mensaje: 'Constatación hecha.' },
        { titulo: 'Importar «Mis comprobantes»', ruta: `${B}/arca/mis-comprobantes`, permiso: 'compras.arca.controlar', resultado: true, mensaje: 'Importado.', campos: [
          { k: 'periodo', etiqueta: 'Período (AAAA-MM)', requerido: true }, { k: 'contenido', etiqueta: 'Contenido del archivo de ARCA', tipo: 'textarea', requerido: true }] }] },
    { id: 'periodos-iva', titulo: 'Períodos de IVA', ruta: `${B}/periodos-iva`, permiso: 'compras.comprobantes.ver',
      crear: { titulo: 'Cerrar período', ruta: (v) => `${B}/periodos-iva/${v.periodo}/cerrar`, permiso: 'compras.periodos.cerrar', campos: [{ k: 'periodo', etiqueta: 'Período (AAAA-MM)', requerido: true }], mensaje: 'Período cerrado.' } },
    { id: 'devoluciones', titulo: 'Devoluciones', ruta: `${B}/devoluciones`, permiso: 'compras.devoluciones.ver' },
    { id: 'informes', titulo: 'Informes', ruta: `${B}/informes`, permiso: 'compras.informes.ver', filas: (d) => [d].flat().filter(Boolean).map((tipo) => ({ tipo })), // la API devuelve solo los nombres
      ver: { titulo: 'Informe', ruta: (f) => `${B}/informes/${f.tipo ?? f.id}` },
      acciones: ['xlsx', 'csv', 'pdf'].map((x) => ({ titulo: x.toUpperCase(), descarga: (f) => ({ ruta: `${B}/informes/${f.tipo ?? f.id}?formato=${x}`, nombre: `${f.tipo ?? f.id}.${x}` }) })) },
    { id: 'config', titulo: 'Configuración', ruta: `${B}/config`, permiso: 'compras.proveedores.ver' },
]

const grupo = (ids) => (p) => <Modulo {...p} tabs={TABS.filter(t => ids.includes(t.id))} />
export const ComProveedores = grupo(['proveedores', 'rubros', 'config'])
export const ComComprobantes = grupo(['comprobantes', 'devoluciones', 'libro-iva', 'periodos-iva', 'arca'])
export const ComPagos = grupo(['deuda', 'vencimientos', 'ordenes', 'anticipos', 'regimenes', 'retenciones'])
export const ComAbastecimiento = grupo(['costos', 'costos-pend', 'listas', 'pedidos', 'sugerido', 'informes'])
