import Modulo, { limpiar } from '../layout/Modulo'
import { qs } from '../../api'
import FacturarRemitos from './FacturarRemitos'
import { MONEDAS_TODAS } from './monedas'
import { dinero, dia } from '../../utils/formato'

const PRODUCTOS = { ruta: '/productos', valor: 'id', texto: 'nombre' }
const MOTIVOS_NOTA = [['intereses_mora', 'Intereses por mora'], ['diferencia_cambio', 'Diferencia de cambio'], ['bonificacion', 'Bonificación'], ['cheque_rechazado', 'Cheque rechazado'], ['error_facturacion', 'Error de facturación'], ['otros', 'Otros']]
const FORMAS_COBRO = { ruta: '/formas-pago', valor: 'codigo', texto: 'nombre', filas: (d) => [...(Array.isArray(d) ? d : d.formas ?? []).filter(f => f.codigo !== 'cuenta_corriente' && f.activa !== false && f.activa !== 0), { codigo: 'cheque', nombre: 'Cheque' }, { codigo: 'echeq', nombre: 'Echeq' }] }
const CUENTAS = 'clientes.cuentas.gestionar'
// Comprobantes que una nota puede corregir: los débitos vigentes de la cuenta.
const debitosDe = (cuenta) => ({ ruta: `/cuentas-corrientes/${cuenta.id}/movimientos`, filas: (d) => d.filter(m => m.naturaleza === 'debito' && m.estado !== 'anulado'),
  texto: (m) => `N° ${m.id} · ${dia(m.fecha)} · ${m.detalle ?? ({ venta: 'Venta', nd: 'Nota de débito', remito: 'Remito' }[m.tipo] ?? m.tipo)} · ${dinero(m.importe)}${Number(m.saldo_pendiente) ? ` (debe ${dinero(m.saldo_pendiente)})` : ''}` })
const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']
const motivo = { k: 'motivo', etiqueta: 'Motivo', requerido: true }
const n = (k, etiqueta, extra = {}) => ({ k, etiqueta, tipo: 'number', ...extra })
const e = (k, etiqueta, extra = {}) => ({ k, etiqueta, tipo: 'entero', ...extra })
const t = (k, etiqueta, extra = {}) => ({ k, etiqueta, ...extra })
const s = (k, etiqueta, opciones, extra = {}) => ({ k, etiqueta, tipo: 'select', opciones, ...extra })
const PERIODO = [t('desde', 'Desde', { tipo: 'date' }), t('hasta', 'Hasta', { tipo: 'date' })]

const recibo = [
  { k: 'valores', etiqueta: 'Formas de pago', tipo: 'filas', columnas: [{ k: 'forma', etiqueta: 'Forma', tipo: 'select', fuente: FORMAS_COBRO }, n('importe', 'Importe'), t('referencia', 'Referencia'), t('banco', 'Banco (cheque)'), t('numero', 'N.º de cheque'), t('fecha_pago', 'Fecha de pago', { tipo: 'date' }), t('cuit_librador', 'CUIT librador')] },
  { k: 'retenciones', etiqueta: 'Retenciones sufridas', tipo: 'filas', columnas: [s('impuesto', 'Impuesto', [['iva', 'IVA'], ['ganancias', 'Ganancias'], ['iibb', 'Ingresos Brutos'], ['suss', 'SUSS']]), t('nro_certificado', 'N.º de certificado'), t('fecha', 'Fecha', { tipo: 'date' }), n('importe', 'Importe'), t('jurisdiccion', 'Jurisdicción (IIBB)'), t('regimen', 'Régimen')] },
  s('imputacion', 'Imputar', [['automatica', 'A lo más viejo'], ['ninguna', 'Dejar sin imputar']], { defecto: 'automatica' }),
  { k: 'confirmar_excedente', etiqueta: 'Si paga más de lo que debe, dejar el excedente como saldo a favor', tipo: 'checkbox' },
]
const armarRecibo = (f, v) => {
  const limpio = limpiar(v, recibo)
  return {
    cuenta_id: f.id, cliente_id: f.cliente_id, moneda: f.moneda, imputacion: v.imputacion || 'automatica', confirmar_excedente: !!v.confirmar_excedente,
    valores: (limpio.valores ?? []).filter(x => x.forma).map(({ forma, importe, referencia, ...cheque }) => ({ forma, importe, referencia, ...(['cheque', 'echeq'].includes(forma) && { cheque }) })),
    retenciones: (limpio.retenciones ?? []).filter(x => x.impuesto),
  }
}

// Fichas: estado, domicilios, padrón, socios, saldo a favor y unificación.
export const FichasCliente = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'fichas', titulo: 'Fichas', ruta: '/clientes', permiso: 'clientes.ver', ocultar: ['id_global', 'domicilios'],
      ayuda: 'Buscá por nombre, documento o teléfono.', filtros: [{ k: 'q', etiqueta: 'Buscar', requerido: true }],
      ver: { titulo: 'Ficha', ruta: (f) => `/clientes/${f.id}` },
      crear: { titulo: 'Unificar dos fichas', permiso: 'clientes.unificar', ruta: '/clientes/unificar', mensaje: 'Fichas unificadas.',
        campos: [e('absorbido_id', 'N.º de la ficha que desaparece', { requerido: true }), e('resultante_id', 'N.º de la ficha que queda', { requerido: true }), motivo] },
      acciones: [
        { titulo: 'Activar', permiso: 'clientes.editar', ruta: (f) => `/clientes/${f.id}/activar`, mostrar: (f) => f.estado === 'inactivo', body: () => ({}) },
        { titulo: 'Desactivar', estilo: 'rojo', permiso: 'clientes.editar', ruta: (f) => `/clientes/${f.id}/desactivar`, mostrar: (f) => f.estado === 'activo', campos: [motivo] },
        { titulo: 'Verificar en ARCA', permiso: 'clientes.editar', ruta: (f) => `/clientes/${f.id}/verificar-arca`, mostrar: (f) => ['CUIT', 'CUIL'].includes(f.tipo_documento), body: () => ({}) },
        { titulo: 'Agregar domicilio', permiso: 'clientes.editar', ruta: (f) => `/clientes/${f.id}/domicilios`,
          campos: [t('etiqueta', 'Nombre (casa, local…)'), t('direccion', 'Dirección', { requerido: true }), { k: 'dias_entrega', etiqueta: 'Días de entrega', tipo: 'multi', opciones: DIAS.map(d => [d, d]) }, t('franja_desde', 'Desde', { tipo: 'time' }), t('franja_hasta', 'Hasta', { tipo: 'time' })] },
        { titulo: 'Quitar domicilio', estilo: 'rojo', permiso: 'clientes.editar', metodo: 'DELETE', ruta: (f, v) => `/clientes/${f.id}/domicilios/${v.dom}`, detalle: (f) => `/clientes/${f.id}`, campos: [e('dom', 'N.º de domicilio (ver «Ver»)', { requerido: true })], body: () => undefined },
        { titulo: 'Hacer socio', permiso: 'clientes.editar', ruta: () => '/fidelizacion/socios', campos: [{ k: 'consentimiento', etiqueta: 'El cliente acepta el programa', tipo: 'checkbox' }], body: (f, v) => ({ cliente_id: f.id, consentimiento: !!v.consentimiento }) },
        { titulo: 'Quitar socio', estilo: 'rojo', permiso: 'clientes.editar', metodo: 'DELETE', ruta: (f) => `/fidelizacion/socios/${f.id}`, confirmar: '¿Sacarlo del programa?' },
        { titulo: 'Saldos de socio', metodo: 'GET', permiso: 'ventas.cuenta.cobrar', ruta: (f) => `/fidelizacion/socios/${f.id}` },
        { titulo: 'Ajustar saldo de socio', permiso: 'clientes.fidelizacion.gestionar', ruta: (f) => `/fidelizacion/socios/${f.id}/ajustes`, campos: [s('tipo', 'Qué se ajusta', [['puntos', 'Puntos'], ['sellos', 'Sellos']], { requerido: true }), n('cantidad', 'Cantidad (negativa resta)', { requerido: true }), e('regla_id', 'N.º de regla (sellos)'), motivo] },
        { titulo: 'Saldo a favor', permiso: 'clientes.fidelizacion.gestionar', ruta: () => '/fidelizacion/saldo-favor', resultado: true, mensaje: 'Saldo emitido.', campos: [n('importe', 'Importe', { requerido: true }), motivo], body: (f, v) => ({ cliente_id: f.id, importe: Number(v.importe), motivo: v.motivo }) },
      ],
    },
    { id: 'retiros', titulo: 'Retiros de lote', permiso: 'clientes.ver',
      ayuda: 'Los clientes alcanzados por un retiro abierto en Calidad y trazabilidad.', filtros: [{ k: 'retiro', etiqueta: 'N.º de retiro', tipo: 'number', requerido: true }],
      ruta: (f) => `/clientes-informes/retiros/${f.retiro}/alcance`, filas: (d) => d?.lineas?.map(l => ({ ...l, ...l.contacto, contacto: undefined })) ?? [],
      descargas: ['xlsx', 'pdf'].map(x => ({ titulo: x.toUpperCase(), ruta: (f) => `/clientes-informes/retiros/${f.retiro}/alcance?formato=${x}`, nombre: `retiro-clientes.${x}` })),
      acciones: [{ titulo: 'Avisado', permiso: 'clientes.retiros.avisar', ruta: (f) => `/clientes-informes/retiros/lineas/${f.id ?? f.linea_id}/avisado`, campos: [t('medio', 'Cómo se avisó')] }] },
    { id: 'envios', titulo: 'Envíos y recordatorios', ruta: '/clientes-informes/envios', permiso: 'clientes.ver',
      crear: { titulo: 'Generar recordatorios', permiso: CUENTAS, ruta: '/clientes-informes/recordatorios', campos: [], resultado: true, mensaje: 'Recordatorios generados.' } },
    { id: 'creditos', titulo: 'Débitos recibidos', ruta: '/cuentas-corrientes/contingencias', permiso: 'clientes.ver', ayuda: 'Operaciones a cuenta que salieron en contingencia.',
      crear: { titulo: 'Consultar una operación', metodo: 'GET', ruta: (v) => `/cuentas-corrientes/operaciones/${encodeURIComponent(v.id)}/estado`, campos: [t('id', 'ID de la operación', { requerido: true })] } },
  ]} />
)

export const Cobranzas = (p) => (
  <Modulo {...p} tabs={[
    {
      id: 'cuentas', titulo: 'Cuentas corrientes', ruta: '/cuentas-corrientes', permiso: 'clientes.ver', menu: true,
      ayuda: 'Ingresá el número de cliente (lo ves en la ficha de Clientes y cuentas) para ver sus cuentas.',
      filtros: [{ k: 'cliente_id', etiqueta: 'Cliente', tipo: 'cliente', requerido: true }],
      crear: {
        titulo: 'Abrir cuenta', ruta: '/cuentas-corrientes', permiso: 'clientes.cuentas.gestionar', mensaje: 'Cuenta abierta.',
        campos: [
          { k: 'cliente_id', etiqueta: 'Cliente', tipo: 'cliente', requerido: true }, { k: 'limite_credito', etiqueta: 'Límite de crédito', tipo: 'number', defecto: 0 },
          { k: 'plazo_dias', etiqueta: 'Plazo de pago (días)', tipo: 'entero' }, { k: 'moneda', etiqueta: 'Moneda', tipo: 'select', requerido: true, defecto: 'ARS', fuente: MONEDAS_TODAS },
        ],
      },
      ver: { titulo: 'Cuenta corriente', ruta: (f) => `/cuentas-corrientes/${f.id}` },
      acciones: [
        { titulo: 'Cobrar', permiso: 'clientes.recibos.registrar', ruta: () => '/recibos', mensaje: (r) => r.aviso ?? 'Recibo registrado.', campos: recibo, body: armarRecibo },
        { titulo: 'Pendientes', metodo: 'GET', ruta: (f) => `/cuentas-corrientes/${f.id}/pendientes` },
        { titulo: 'Movimientos', metodo: 'GET', ruta: (f) => `/cuentas-corrientes/${f.id}/movimientos` },
        { titulo: 'Imputar', permiso: 'clientes.recibos.registrar', ruta: (f) => `/recibos/imputar/${f.id}`, mensaje: 'Imputado.',
          campos: [e('credito_id', 'N.º del movimiento a favor (ver «Movimientos»)', { requerido: true }), s('modo', 'Cómo', [['automatica', 'A lo más viejo'], ['manual', 'Eligiendo comprobantes']], { defecto: 'automatica' }),
            { k: 'imputaciones', etiqueta: 'Comprobantes (modo manual)', tipo: 'filas', columnas: [e('debito_id', 'N.º del pendiente'), n('importe', 'Importe')] }] },
        { titulo: 'Límite y plazo', metodo: 'PUT', permiso: CUENTAS, ruta: (f) => `/cuentas-corrientes/${f.id}`, campos: [n('limite_credito', 'Límite de crédito', { requerido: true }), e('plazo_dias', 'Plazo (días)'), e('dias_mora_autorizacion', 'Mora que pide autorización (días)'), e('dias_mora_bloqueo', 'Mora que bloquea (días)'), n('tasa_mora', 'Tasa de mora mensual %')],
          inicial: (f) => ({ limite_credito: f.limite_credito, plazo_dias: f.plazo_dias ?? '' }) },
        { titulo: 'Bloquear', estilo: 'rojo', permiso: 'clientes.cuentas.bloquear', ruta: (f) => `/cuentas-corrientes/${f.id}/bloquear`, campos: [motivo] },
        { titulo: 'Desbloquear', permiso: 'clientes.cuentas.bloquear', ruta: (f) => `/cuentas-corrientes/${f.id}/desbloquear`, campos: [motivo] },
        { titulo: 'Estado de cuenta', metodo: 'GET', ruta: (f, v) => `/clientes-informes/estado-cuenta/${f.id}${qs(v)}`, campos: PERIODO },
        { titulo: 'Exportar', campos: [...PERIODO, s('formato', 'Formato', [['pdf', 'PDF (para imprimir)'], ['xlsx', 'Excel'], ['csv', 'CSV']], { requerido: true, defecto: 'pdf' })], descargaCon: (f, v) => ({ ruta: `/api/clientes-informes/estado-cuenta/${f.id}${qs(v)}`, nombre: `estado-cuenta-${f.id}.${v.formato}` }) },
        { titulo: 'Enviar por correo', permiso: CUENTAS, ruta: (f) => `/clientes-informes/estado-cuenta/${f.id}/enviar`, campos: PERIODO, mensaje: 'Enviado a la cola de correo.' },
        {
          titulo: 'Nota', permiso: 'clientes.notas.emitir', ruta: (f) => `/cuentas-corrientes/${f.id}/notas`, mensaje: 'Nota emitida.',
          campos: (cuenta) => [
            { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', opciones: [['nd', 'Nota de débito'], ['nc', 'Nota de crédito']], requerido: true },
            { k: 'referencia_id', etiqueta: 'Comprobante que corrige', tipo: 'select', numerico: true, requerido: true, ancho: 'completo', fuente: debitosDe(cuenta) },
            { k: 'motivo', etiqueta: 'Motivo', tipo: 'select', opciones: MOTIVOS_NOTA, requerido: true }, { k: 'importe', etiqueta: 'Importe', tipo: 'number', requerido: true },
            { k: 'fiscal', etiqueta: 'Emitir comprobante fiscal (con CAE)', tipo: 'checkbox' },
          ],
          body: (f, v) => ({ tipo: v.tipo, referencia_id: Number(v.referencia_id), motivo: v.motivo, importe: Number(v.importe), fiscal: !!v.fiscal }),
        },
        { titulo: 'Cerrar cuenta', estilo: 'rojo', permiso: 'clientes.cuentas.gestionar', ruta: (f) => `/cuentas-corrientes/${f.id}/cerrar`, mostrar: (f) => f.estado !== 'cerrada', confirmar: '¿Cerrar la cuenta? Tiene que estar sin saldo.', mensaje: 'Cuenta cerrada.' },
      ],
    },
    {
      id: 'recibos', titulo: 'Recibos', ruta: '/recibos', permiso: 'clientes.ver',
      filtros: [{ k: 'cuenta_id', etiqueta: 'N.º de cuenta', tipo: 'number' }, { k: 'estado', etiqueta: 'Estado', tipo: 'select', opciones: [['vigente', 'Vigente'], ['anulado', 'Anulado']] }],
      ver: { titulo: 'Recibo', ruta: (f) => `/recibos/${f.id}` },
      acciones: [
        { titulo: 'Desimputar', permiso: 'clientes.recibos.desimputar', ruta: (f, v) => `/recibos/imputaciones/${v.imputacion}/desimputar`, mostrar: (f) => f.estado !== 'anulado', campos: [e('imputacion', 'N.º de imputación (ver «Ver»)', { requerido: true }), motivo], body: (f, v) => ({ motivo: v.motivo }) },
        { titulo: 'PDF', descarga: (f) => ({ ruta: `/api/recibos/${f.id}/pdf`, nombre: `recibo-${f.id}.pdf` }) },
        { titulo: 'Anular', estilo: 'rojo', permiso: 'clientes.recibos.anular', ruta: (f) => `/recibos/${f.id}/anular`, mostrar: (f) => f.estado !== 'anulado', mensaje: 'Recibo anulado.', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
      ],
    },
    {
      id: 'ajustes', titulo: 'Intereses por mora', ruta: '/ajustes-cc', permiso: 'clientes.ajustes.gestionar',
      acciones: [
        { titulo: 'Confirmar', ruta: (f) => `/ajustes-cc/${f.id}/confirmar`, mostrar: (f) => f.estado === 'propuesto' || f.estado === 'pendiente', confirmar: '¿Confirmar el ajuste?', mensaje: 'Ajuste confirmado.' },
        { titulo: 'Descartar', estilo: 'rojo', permiso: 'clientes.ajustes.condonar', ruta: (f) => `/ajustes-cc/${f.id}/descartar`, mostrar: (f) => f.estado === 'propuesto' || f.estado === 'pendiente', mensaje: 'Ajuste descartado.', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
      ],
      crear: { titulo: 'Calcular mora', ruta: '/ajustes-cc/calcular-mora', mensaje: 'Mora calculada.', campos: [{ k: 'hasta', etiqueta: 'Calcular hasta', tipo: 'date' }] },
    },
    {
      id: 'remitos', titulo: 'Remitos', ruta: '/remitos', permiso: 'clientes.ver',
      crear: {
        titulo: 'Nuevo remito', ruta: '/remitos', permiso: 'ventas.remitos.emitir', mensaje: 'Remito emitido.',
        campos: [
          { k: 'cliente_id', etiqueta: 'Cliente', tipo: 'cliente', requerido: true },
          { k: 'items', etiqueta: 'Productos', tipo: 'filas', requerido: true, columnas: [{ k: 'producto_id', etiqueta: 'Producto', tipo: 'select', numerico: true, fuente: PRODUCTOS }, n('cantidad', 'Cantidad')] },
          { k: 'asignar_a_cuenta', etiqueta: 'Asignar a la cuenta corriente del cliente', tipo: 'checkbox' },
        ],
        armar: (v) => ({ cliente_id: Number(v.cliente_id), asignar_a_cuenta: !!v.asignar_a_cuenta, items: v.items.filter(i => i.producto_id).map(i => ({ producto_id: Number(i.producto_id), cantidad: Number(i.cantidad) })) }),
      },
      ver: { titulo: 'Remito', ruta: (f) => `/remitos/${f.id_global}` }, // el servidor lo busca por su ID global, no por el número de fila
      acciones: [{ titulo: 'Anular', estilo: 'rojo', permiso: 'ventas.remitos.emitir', ruta: (f) => `/remitos/${f.id_global}/anular`, mostrar: (f) => f.estado !== 'anulado', mensaje: 'Remito anulado.', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }] }],
    },
    {
      id: 'pendientes', titulo: 'Remitos por facturar', ruta: '/cuentas-corrientes/remitos-pendientes', permiso: 'clientes.ver',
      ayuda: 'Elegí el cliente para ver sus remitos pendientes.', filtros: [{ k: 'cliente_id', etiqueta: 'Cliente', tipo: 'cliente', requerido: true }],
      crear: { titulo: 'Facturar remitos de un cliente', permiso: 'ventas.remitos.facturar', componente: FacturarRemitos },
    },
  ]} />
)

export const Fidelizacion = (p) => (
  <Modulo {...p} tabs={[
    { id: 'programa', titulo: 'Programa', ruta: '/fidelizacion/programa', ayuda: 'Programa de fidelización vigente y sus reglas.',
      crear: [
        { titulo: 'Configurar programa', permiso: 'clientes.fidelizacion.configurar', metodo: 'PUT', ruta: '/fidelizacion/programa',
          campos: [t('nombre', 'Nombre'), s('estado', 'Estado', [['activo', 'Activo'], ['inactivo', 'Inactivo']]), t('vigente_desde', 'Desde', { tipo: 'date' }), t('vigente_hasta', 'Hasta', { tipo: 'date' }),
            n('importe_por_punto', 'Pesos gastados por punto'), n('valor_punto', 'Valor de un punto'), s('redondeo', 'Redondeo', [['abajo', 'Abajo'], ['arriba', 'Arriba'], ['cercano', 'Al más cercano']]), e('tope_puntos_venta', 'Tope de puntos por venta'),
            e('venc_puntos_dias', 'Vencen los puntos (días)'), e('venc_sellos_dias', 'Vencen los sellos (días)'), e('venc_saldo_dias', 'Vence el saldo a favor (días)'), e('venc_giftcard_dias', 'Vence la gift card (días)'), e('venc_vale_dias', 'Vence el vale (días)'), e('aviso_dias', 'Avisar antes (días)'),
            s('venc_base', 'El vencimiento cuenta desde', [['emision', 'La emisión'], ['actividad', 'La última actividad']])] },
        { titulo: 'Regla de sellos', permiso: 'clientes.fidelizacion.configurar', ruta: '/fidelizacion/reglas',
          campos: [t('nombre', 'Nombre', { requerido: true }), { k: 'producto_id', etiqueta: 'Artículo (o categoría)', tipo: 'select', numerico: true, fuente: PRODUCTOS }, { k: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', numerico: true, fuente: { ruta: '/categorias', valor: 'id', texto: 'nombre' } },
            e('sellos_para_premio', 'Sellos para el premio', { requerido: true }), e('sellos_por_unidad', 'Sellos por unidad', { defecto: 1 }), s('premio_tipo', 'Premio', [['producto_gratis', 'Producto gratis'], ['descuento_fijo', 'Descuento fijo']], { requerido: true }),
            { k: 'premio_producto_id', etiqueta: 'Producto de premio', tipo: 'select', numerico: true, fuente: PRODUCTOS }, n('premio_importe', 'Importe del descuento')] },
        { titulo: 'Activar o desactivar regla', permiso: 'clientes.fidelizacion.configurar', metodo: 'PUT', ruta: (v) => `/fidelizacion/reglas/${v.id}/activa`, campos: [e('id', 'N.º de regla', { requerido: true }), { k: 'activa', etiqueta: 'Activa', tipo: 'checkbox', defecto: true }], armar: (v) => ({ activa: !!v.activa }) },
        { titulo: 'Alta rápida de socio', permiso: 'ventas.cuenta.cobrar', ruta: '/fidelizacion/socios/alta-rapida', campos: [t('nombre', 'Nombre', { requerido: true }), t('telefono', 'Teléfono', { requerido: true }), t('documento', 'DNI (opcional)'), { k: 'consentimiento', etiqueta: 'Acepta el programa', tipo: 'checkbox' }] },
        { titulo: 'Consultar un código', permiso: 'ventas.cuenta.cobrar', metodo: 'GET', ruta: (v) => `/fidelizacion/consulta${qs({ codigo: v.codigo })}`, campos: [t('codigo', 'Código de gift card, vale o saldo', { requerido: true })] },
        { titulo: 'Procesar vencimientos', permiso: 'clientes.fidelizacion.gestionar', ruta: '/fidelizacion/vencimientos', campos: [], resultado: true },
      ] },
    { id: 'instrumentos', titulo: 'Vales y gift cards', ruta: '/fidelizacion/instrumentos', ver: { titulo: 'Instrumento', ruta: (f) => `/fidelizacion/instrumentos/${f.id}` },
      acciones: [
        { titulo: 'Anular', estilo: 'rojo', permiso: 'clientes.fidelizacion.gestionar', ruta: (f) => `/fidelizacion/instrumentos/${f.id}/anular`, mostrar: (f) => f.estado === 'vigente', mensaje: 'Instrumento anulado.', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
        { titulo: 'Reactivar', permiso: 'clientes.fidelizacion.gestionar', ruta: (f) => `/fidelizacion/instrumentos/${f.id}/reactivar`, mostrar: (f) => f.estado === 'vencido', mensaje: 'Instrumento reactivado.', campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
      ] },
    { id: 'informes', titulo: 'Informes', ruta: '/fidelizacion/informes' },
  ]} />
)
