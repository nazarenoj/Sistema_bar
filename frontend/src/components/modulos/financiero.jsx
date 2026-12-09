import Modulo, { limpiar } from '../layout/Modulo'
import * as api from '../../api'
import { MONEDAS_TODAS } from './monedas'

// Financiero (Fase G): cajas y cuentas, turnos, gastos, transferencias, liquidaciones, cheques, divisas e informes.
const B = '/financiero'
const hoy = new Date().toISOString().slice(0, 10)
const rango = [{ k: 'desde', etiqueta: 'Desde', tipo: 'date' }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' }]
const cuenta = (k, etiqueta, extra = {}) => ({ k, etiqueta, tipo: 'select', requerido: true, fuente: { ruta: `${B}/cuentas`, valor: 'id', texto: 'nombre' }, ...extra })
const importe = (extra = {}) => ({ k: 'importe', etiqueta: 'Importe', tipo: 'number', requerido: true, ...extra })
const efectivo = (v) => ({ conteo: { efectivo: Number(v.efectivo) } })
const terminal = { k: 'terminal_id', etiqueta: 'Terminal (solo cajas de efectivo)', tipo: 'select', numerico: true, fuente: { ruta: '/terminales', valor: 'id', texto: 'nombre' } }
const ciego = { k: 'cierre_ciego', etiqueta: 'Cierre ciego', tipo: 'checkbox' }
const categorias = { ruta: `${B}/categorias`, valor: 'id', texto: 'nombre' }

// Gasto con factura o ticket: el comprobante forma una clave única (CUIT, clase, letra, punto de venta y número) y el sistema rechaza el que ya está cargado.
// Sin punto de venta, número ni CUIT el gasto va sin comprobante.
const CLASES = [['FACTURA', 'Factura'], ['NOTA_CREDITO', 'Nota de crédito'], ['NOTA_DEBITO', 'Nota de débito'], ['REMITO', 'Remito'], ['TICKET', 'Ticket'], ['RECIBO', 'Recibo'], ['OTRO', 'Otro']]
const CAMPOS_GASTO = [
  { k: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', requerido: true, fuente: categorias },
  cuenta('cuenta_id', 'Pagado desde'), importe(), { k: 'fecha', etiqueta: 'Fecha', tipo: 'date', defecto: hoy },
  { k: 'proveedor', etiqueta: 'Proveedor', ayuda: 'Quién emitió el comprobante.' },
  { k: 'cuit', etiqueta: 'CUIT del emisor (con comprobante)', ayuda: 'Sin CUIT, se usa el nombre del proveedor y el sistema siempre pide confirmar.' },
  { k: 'clase', etiqueta: 'Clase', tipo: 'select', defecto: 'FACTURA', opciones: CLASES },
  { k: 'tipo', etiqueta: 'Letra', tipo: 'select', defecto: 'A', opciones: ['A', 'B', 'C', 'M', 'X'].map(x => [x, x]) },
  { k: 'punto_venta', etiqueta: 'Punto de venta', tipo: 'entero' }, { k: 'numero', etiqueta: 'Número' }, { k: 'cae', etiqueta: 'CAE (14 dígitos, si lo trae)' },
  { k: 'motivo_parecido', etiqueta: 'Motivo, solo si el sistema avisa que se parece a otro comprobante', ayuda: 'Se completa después del aviso. Confirmar requiere permiso y queda auditado.' },
]
const armarGasto = (v) => {
  const { cuit, clase, tipo, punto_venta: puntoVenta, numero, cae, motivo_parecido: motivo, ...gasto } = limpiar(v, CAMPOS_GASTO)
  if (!cuit && !puntoVenta && !numero) return gasto
  return { ...gasto, comprobante: { cuit, clase, tipo, punto_venta: puntoVenta, numero, cae, fecha: gasto.fecha ?? hoy, importe: gasto.importe }, ...(motivo && { confirmar_casi_duplicado: { motivo } }) }
}

const TABS = [
    { id: 'cuentas', titulo: 'Cajas y cuentas', ruta: `${B}/cuentas`, permiso: 'financiero.cajas.ver',
      ver: { titulo: 'Cuenta', ruta: (f) => `${B}/cuentas/${f.id}` },
      crear: { titulo: 'Cuenta', ruta: `${B}/cuentas`, permiso: 'financiero.cajas.configurar', campos: [
        { k: 'nombre', etiqueta: 'Nombre', requerido: true },
        { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, opciones: [['caja_efectivo', 'Caja de efectivo'], ['caja_reparto', 'Caja de reparto'], ['caja_fuerte', 'Caja fuerte'], ['banco', 'Banco'], ['billetera', 'Billetera'], ['procesador', 'Procesador de pagos'], ['pasarela', 'Pasarela']] },
        { k: 'moneda', etiqueta: 'Moneda', tipo: 'select', requerido: true, defecto: 'ARS', fuente: MONEDAS_TODAS },
        { k: 'saldo_inicial', etiqueta: 'Saldo inicial', tipo: 'number' },
        { k: 'limite_descubierto', etiqueta: 'Límite de descubierto', tipo: 'number' },
        terminal, ciego,
      ] },
      acciones: [
        { titulo: 'Editar', permiso: 'financiero.cajas.configurar', metodo: 'PUT', ruta: (f) => `${B}/cuentas/${f.id}`, mensaje: 'Cuenta actualizada.',
          campos: [{ k: 'nombre', etiqueta: 'Nombre', requerido: true }, terminal, ciego],
          inicial: (f) => ({ nombre: f.nombre, terminal_id: f.terminal_id ?? '', cierre_ciego: !!f.cierre_ciego }),
          body: (f, v) => ({ nombre: v.nombre, terminal_id: v.terminal_id ? Number(v.terminal_id) : null, cierre_ciego: !!v.cierre_ciego }) },
        { titulo: 'Desactivar', permiso: 'financiero.cajas.configurar', ruta: (f) => `${B}/cuentas/${f.id}/desactivar`, confirmar: '¿Desactivar la cuenta?', mostrar: (f) => f.activa !== false && f.estado !== 'inactiva' },
        { titulo: 'Activar', permiso: 'financiero.cajas.configurar', ruta: (f) => `${B}/cuentas/${f.id}/activar`, mostrar: (f) => f.activa === false || f.estado === 'inactiva' },
      ] },
    { id: 'destinos', titulo: 'Destinos de cobro', ruta: `${B}/destinos`, permiso: 'financiero.cajas.ver', filas: (d) => d.destinos ?? [],
      ayuda: 'A qué caja o cuenta va cada forma de pago. La regla de una terminal manda sobre la general.',
      crear: { titulo: 'Asignar destino', ruta: `${B}/destinos`, metodo: 'PUT', permiso: 'financiero.cajas.configurar', campos: [
        { k: 'forma', etiqueta: 'Forma de pago', tipo: 'select', requerido: true, fuente: { ruta: '/formas-pago', valor: 'codigo', texto: 'nombre' } },
        { k: 'modo', etiqueta: 'Modo', tipo: 'select', requerido: true, defecto: 'cuenta', opciones: [['cuenta', 'Una caja o cuenta'], ['caja_del_turno', 'La caja del turno de la terminal']] },
        cuenta('cuenta_id', 'Caja o cuenta', { requerido: false, numerico: true }),
        { ...terminal, etiqueta: 'Solo para la terminal (vacío = todas)' },
        { k: 'plazo_acreditacion_dias', etiqueta: 'Días hasta acreditarse', tipo: 'entero' }, { k: 'comision_pct', etiqueta: 'Comisión estimada (%)', tipo: 'number' },
      ] },
      acciones: [{ titulo: 'Quitar', estilo: 'rojo', metodo: 'DELETE', permiso: 'financiero.cajas.configurar', ruta: (f) => `${B}/destinos/${f.id}`, confirmar: '¿Quitar el destino?' }] },
    { id: 'categorias', titulo: 'Categorías', ruta: `${B}/categorias`, permiso: 'financiero.cajas.ver',
      crear: { titulo: 'Categoría', ruta: `${B}/categorias`, permiso: 'financiero.cajas.configurar', campos: [
        { k: 'nombre', etiqueta: 'Nombre', requerido: true },
        { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, defecto: 'egreso', opciones: [['egreso', 'Egreso'], ['ingreso', 'Ingreso'], ['ambos', 'Ambos']] },
        { k: 'padre_id', etiqueta: 'Dentro de', tipo: 'select', numerico: true, fuente: categorias },
      ] } },
    { id: 'turnos', titulo: 'Turnos de caja', ruta: `${B}/turnos`, permiso: 'financiero.cajas.ver',
      ver: { titulo: 'Turno', ruta: (f) => `${B}/turnos/${f.id}` },
      crear: { titulo: 'Abrir turno', ruta: `${B}/turnos`, permiso: 'financiero.turnos.operar', campos: [cuenta('cuenta_id', 'Caja'), { k: 'fondo_contado', etiqueta: 'Fondo contado', tipo: 'number', requerido: true }] },
      acciones: [
        { titulo: 'Pendientes', metodo: 'GET', permiso: 'financiero.cajas.ver', ruta: (f) => `${B}/turnos/${f.id}/pendientes`, mostrar: (f) => f.estado === 'abierto' },
        { titulo: 'Imprimir cierre', permiso: 'financiero.cajas.ver', mostrar: (f) => f.estado === 'cerrado', descarga: (f) => ({ ruta: `${B}/turnos/${f.id}/cierre/imprimir`, nombre: `cierre-turno-${f.id}.html` }) },
        { titulo: 'Movimiento', permiso: 'financiero.movimientos.registrar', ruta: (f) => `${B}/turnos/${f.id}/movimientos`, mostrar: (f) => f.estado === 'abierto',
          campos: [{ k: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, opciones: [['ingreso', 'Ingreso'], ['retiro', 'Retiro']] }, importe(), { k: 'motivo', etiqueta: 'Motivo', requerido: true }] },
        { titulo: 'Arqueo', permiso: 'financiero.turnos.operar', ruta: (f) => `${B}/turnos/${f.id}/arqueos`, mostrar: (f) => f.estado === 'abierto',
          campos: [{ k: 'efectivo', etiqueta: 'Efectivo contado', tipo: 'number', requerido: true }], body: (f, v) => efectivo(v) },
        { titulo: 'Cerrar', permiso: 'financiero.turnos.operar', ruta: (f) => `${B}/turnos/${f.id}/cerrar`, mostrar: (f) => f.estado === 'abierto',
          campos: [{ k: 'efectivo', etiqueta: 'Efectivo contado', tipo: 'number', requerido: true }], body: (f, v) => efectivo(v) },
        { titulo: 'Reabrir', permiso: 'financiero.turnos.reabrir', ruta: (f) => `${B}/turnos/${f.id}/reabrir`, mostrar: (f) => f.estado === 'cerrado',
          campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' }] },
      ] },
    { id: 'movimientos', titulo: 'Movimientos', ruta: `${B}/movimientos`, permiso: 'financiero.movimientos.ver', filtros: rango,
      descargas: ['xlsx', 'csv', 'pdf'].map((x) => ({ titulo: x.toUpperCase(), ruta: (f) => `${B}/informes/movimientos${api.qs({ ...f, formato: x })}`, nombre: `movimientos.${x}` })) },
    { id: 'gastos', titulo: 'Gastos', ruta: `${B}/gastos`, permiso: 'financiero.gastos.ver', filtros: rango,
      ver: { titulo: 'Gasto', ruta: (f) => `${B}/gastos/${f.id}` },
      crear: { titulo: 'Gasto', ruta: `${B}/gastos`, permiso: 'financiero.gastos.registrar', campos: CAMPOS_GASTO, armar: armarGasto },
      acciones: [
        { titulo: 'Adjuntar', permiso: 'financiero.gastos.registrar', campos: [{ k: 'archivo', etiqueta: 'Foto o PDF del comprobante', tipo: 'archivo', requerido: true }],
          ruta: (f, v) => `${B}/gastos/${f.id}/adjunto?nombre=${encodeURIComponent(v.archivo.name)}`, mensaje: 'Comprobante adjuntado.' },
        { titulo: 'Bajar adjunto', permiso: 'financiero.gastos.ver', mostrar: (f) => !!(f.adjunto ?? f.tiene_adjunto), descarga: (f) => ({ ruta: `${B}/gastos/${f.id}/adjunto`, nombre: `comprobante-gasto-${f.id}` }) },
        { titulo: 'Anular', estilo: 'rojo', permiso: 'financiero.gastos.anular', ruta: (f) => `${B}/gastos/${f.id}/anular`, mostrar: (f) => f.estado !== 'anulado',
        campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' }] }] },
    { id: 'recurrentes', titulo: 'Gastos recurrentes', ruta: `${B}/gastos-recurrentes`, permiso: 'financiero.gastos.ver',
      crear: [{ titulo: 'Gasto recurrente', ruta: `${B}/gastos-recurrentes`, permiso: 'financiero.gastos.registrar', campos: [
        { k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', requerido: true, numerico: true, fuente: categorias },
        cuenta('cuenta_id', 'Se paga desde', { numerico: true }), importe({ k: 'importe_estimado', etiqueta: 'Importe estimado' }),
        { k: 'periodicidad', etiqueta: 'Cada', tipo: 'select', requerido: true, defecto: 'mensual', opciones: [['semanal', 'Semana'], ['mensual', 'Mes'], ['bimestral', '2 meses'], ['trimestral', '3 meses'], ['semestral', '6 meses'], ['anual', 'Año']] },
        { k: 'proxima_fecha', etiqueta: 'Próxima fecha', tipo: 'date', requerido: true }, { k: 'aviso_dias', etiqueta: 'Avisar días antes', tipo: 'entero', defecto: 3 },
      ] }, { titulo: 'Generar recordatorios', ruta: `${B}/gastos-recurrentes/recordatorios`, permiso: 'financiero.gastos.registrar', campos: [], mensaje: 'Recordatorios generados.' }],
      acciones: [{ titulo: 'Pagar', permiso: 'financiero.gastos.registrar', ruta: (f) => `${B}/gastos-recurrentes/${f.id}/pagar`, confirmar: '¿Registrar el pago de este gasto?' }] },
    { id: 'transferencias', titulo: 'Transferencias', ruta: `${B}/transferencias`, permiso: 'financiero.cajas.ver', filtros: rango,
      crear: { titulo: 'Transferencia', ruta: `${B}/transferencias`, permiso: 'financiero.transferencias.registrar', campos: [cuenta('origen_id', 'Origen'), cuenta('destino_id', 'Destino'), importe(), { k: 'motivo', etiqueta: 'Motivo', requerido: true }] } },
    { id: 'acreditaciones', titulo: 'Acreditaciones', ruta: `${B}/acreditaciones`, permiso: 'financiero.cajas.ver' },
    { id: 'liquidaciones', titulo: 'Liquidaciones', ruta: `${B}/liquidaciones`, permiso: 'financiero.cajas.ver',
      ver: { titulo: 'Liquidación', ruta: (f) => `${B}/liquidaciones/${f.id}` },
      crear: { titulo: 'Liquidación', ruta: `${B}/liquidaciones`, permiso: 'financiero.liquidaciones.registrar', campos: [
        cuenta('cuenta_id', 'Procesador', { numerico: true }), cuenta('destino_id', 'Se acredita en', { numerico: true }),
        { k: 'referencia', etiqueta: 'N.º de liquidación', requerido: true }, { k: 'fecha', etiqueta: 'Fecha', tipo: 'date', defecto: hoy, requerido: true },
        { k: 'cupones', etiqueta: 'Cupones', tipo: 'filas', requerido: true, ayuda: 'Cada cupón se identifica por su referencia o por la venta.', columnas: [
          { k: 'referencia', etiqueta: 'Referencia' }, { k: 'venta', etiqueta: 'Venta (ID)' }, { k: 'importe', etiqueta: 'Importe', tipo: 'number' }] },
        { k: 'comision', etiqueta: 'Comisión', tipo: 'number' }, { k: 'iva_comision', etiqueta: 'IVA de la comisión', tipo: 'number' },
        { k: 'retenciones', etiqueta: 'Retenciones', tipo: 'number' }, { k: 'percepciones', etiqueta: 'Percepciones', tipo: 'number' },
      ] } },
    { id: 'plataformas', titulo: 'Plataformas', ruta: `${B}/plataformas/liquidaciones`, permiso: 'financiero.plataformas.ver',
      acciones: [{ titulo: 'Resolver', permiso: 'financiero.plataformas.resolver', ruta: (f) => `${B}/plataformas/liquidaciones/${f.id}/resolver`,
        campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' }] }] },
    { id: 'cheques', titulo: 'Cheques', ruta: `${B}/cheques`, permiso: 'financiero.cajas.ver',
      ver: { titulo: 'Cheque', ruta: (f) => `${B}/cheques/${f.id}` },
      crear: { titulo: 'Cheque', ruta: `${B}/cheques`, permiso: 'financiero.cheques.gestionar', campos: [
        { k: 'origen', etiqueta: 'Origen', tipo: 'select', requerido: true, opciones: [['tercero', 'De tercero'], ['propio', 'Propio']] },
        { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, opciones: [['fisico', 'Físico'], ['electronico', 'Electrónico']] },
        { k: 'banco', etiqueta: 'Banco', requerido: true }, { k: 'numero', etiqueta: 'Número', requerido: true }, { k: 'cuit_librador', etiqueta: 'CUIT del librador' },
        importe(), { k: 'fecha_pago', etiqueta: 'Fecha de pago', tipo: 'date', requerido: true },
      ] },
      acciones: [
        { titulo: 'Depositar', permiso: 'financiero.cheques.gestionar', ruta: (f) => `${B}/cheques/${f.id}/depositar`, mostrar: (f) => f.estado === 'en_cartera', campos: [cuenta('cuenta_id', 'Cuenta de depósito')] },
        { titulo: 'Acreditar', permiso: 'financiero.cheques.gestionar', ruta: (f) => `${B}/cheques/${f.id}/acreditar`, mostrar: (f) => f.estado === 'depositado' },
        { titulo: 'Endosar', permiso: 'financiero.cheques.gestionar', ruta: (f) => `${B}/cheques/${f.id}/endosar`, mostrar: (f) => f.estado === 'en_cartera' && f.origen === 'tercero',
          campos: [{ k: 'a', etiqueta: 'Se endosa a', requerido: true }, { k: 'confirmar', etiqueta: 'Confirmar aunque esté fuera de plazo', tipo: 'checkbox' }] },
        { titulo: 'Rechazar', permiso: 'financiero.cheques.gestionar', ruta: (f) => `${B}/cheques/${f.id}/rechazar`, mostrar: (f) => ['depositado', 'acreditado', 'endosado'].includes(f.estado),
          campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true }, { k: 'gastos_bancarios', etiqueta: 'Gastos bancarios', tipo: 'number' }] },
        { titulo: 'Anular', estilo: 'rojo', permiso: 'financiero.cheques.gestionar', ruta: (f) => `${B}/cheques/${f.id}/anular`, campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' }] },
      ] },
    { id: 'conciliacion', titulo: 'Conciliación', ruta: `${B}/extractos/lineas`, permiso: 'financiero.conciliar',
      ayuda: 'Líneas del extracto bancario. La conciliación automática vincula las que coinciden con un movimiento.',
      crear: [
        { titulo: 'Importar extracto', ruta: `${B}/extractos/importar`, permiso: 'financiero.conciliar', mensaje: (r) => `${r.importadas} líneas importadas, ${r.duplicadas} ya estaban.`, campos: [
          cuenta('cuenta_id', 'Cuenta bancaria'),
          { k: 'contenido', etiqueta: 'Contenido CSV', tipo: 'textarea', requerido: true, ayuda: 'Con encabezado: fecha, importe (o debito y credito), referencia, descripcion. Pegá el archivo del banco.' },
        ], armar: (v) => ({ cuenta_id: Number(v.cuenta_id), tipo: 'csv', contenido: v.contenido }) },
        { titulo: 'Línea a mano', ruta: `${B}/extractos/lineas`, permiso: 'financiero.conciliar', campos: [
          cuenta('cuenta_id', 'Cuenta bancaria', { numerico: true }), { k: 'fecha', etiqueta: 'Fecha', tipo: 'date', requerido: true, defecto: hoy },
          importe({ etiqueta: 'Importe (negativo = débito)' }), { k: 'referencia', etiqueta: 'Referencia' }, { k: 'descripcion', etiqueta: 'Descripción' }] },
        { titulo: 'Conciliar automáticamente', ruta: `${B}/conciliacion/automatica`, permiso: 'financiero.conciliar', campos: [cuenta('cuenta_id', 'Cuenta bancaria', { numerico: true })], mensaje: 'Conciliación hecha.' },
        { titulo: 'Ver sin conciliar', metodo: 'GET', permiso: 'financiero.conciliar', ruta: (v) => `${B}/extractos/movimientos-sin-conciliar${api.qs({ cuenta_id: v.cuenta_id })}`, campos: [cuenta('cuenta_id', 'Cuenta bancaria')] },
      ],
      acciones: [
        { titulo: 'Vincular', permiso: 'financiero.conciliar', ruta: (f) => `${B}/conciliacion/lineas/${f.id}/vincular`, mostrar: (f) => f.estado !== 'conciliada',
          campos: [{ k: 'ids', etiqueta: 'N.º de movimientos (separados por coma)', requerido: true, ayuda: 'Los ves con «Ver sin conciliar». Deben sumar el importe de la línea.' }],
          body: (f, v) => ({ movimiento_ids: String(v.ids).split(/[,\s]+/).filter(Boolean).map(Number) }) },
        { titulo: 'Registrar', permiso: 'financiero.conciliar', ruta: (f) => `${B}/conciliacion/lineas/${f.id}/registrar`, mostrar: (f) => f.estado !== 'conciliada', mensaje: 'Movimiento registrado y conciliado.',
          campos: [{ k: 'tipo', etiqueta: 'Qué es', tipo: 'select', requerido: true, opciones: [['comision', 'Comisión'], ['impuesto_debitos_creditos', 'Impuesto a débitos y créditos'], ['interes', 'Interés'], ['transferencia_sin_identificar', 'Transferencia sin identificar']] },
            { k: 'categoria_id', etiqueta: 'Categoría', tipo: 'select', numerico: true, fuente: categorias }] },
        { titulo: 'Desvincular', permiso: 'financiero.conciliar', ruta: (f) => `${B}/conciliacion/lineas/${f.id}/desvincular`, mostrar: (f) => f.estado === 'conciliada' }] },
    { id: 'divisas', titulo: 'Divisas', ruta: `${B}/divisas/operaciones`, permiso: 'financiero.informes.ver',
      crear: { titulo: 'Compra o venta de divisa', ruta: `${B}/divisas/operaciones`, permiso: 'financiero.divisas.operar', campos: [
        { k: 'tipo', etiqueta: 'Operación', tipo: 'select', requerido: true, opciones: [['compra', 'Compra de moneda extranjera'], ['venta', 'Venta de moneda extranjera']] },
        cuenta('origen_id', 'Cuenta que entrega'), cuenta('destino_id', 'Cuenta que recibe'), { k: 'importe_divisa', etiqueta: 'Importe en moneda extranjera', tipo: 'number', requerido: true }, { k: 'cotizacion', etiqueta: 'Cotización', tipo: 'number', requerido: true },
        { k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' },
      ] } },
    { id: 'saldos', titulo: 'Saldos', ruta: `${B}/informes/saldos`, permiso: 'financiero.saldos.ver', filtros: [{ k: 'sucursal', etiqueta: 'Sucursal', tipo: 'select', opciones: [['todas', 'Todas']], ayuda: 'Sin elegir, la de la sesión.' }] },
    { id: 'flujo', titulo: 'Flujo de fondos', ruta: `${B}/informes/flujo`, permiso: 'financiero.informes.ver', filas: (d) => d.filas ?? [],
      filtros: [{ k: 'periodo', etiqueta: 'Agrupar por', tipo: 'select', opciones: [['dia', 'Día'], ['semana', 'Semana'], ['mes', 'Mes']] }, { k: 'dias', etiqueta: 'Días a proyectar', tipo: 'number' }] },
    { id: 'balance', titulo: 'Balance', ruta: `${B}/informes/balance`, permiso: 'financiero.informes.ver',
      filtros: [{ ...rango[0], requerido: true, defecto: `${new Date().toLocaleDateString('sv-SE').slice(0, 8)}01` }, { ...rango[1], requerido: true, defecto: new Date().toLocaleDateString('sv-SE') }, { k: 'comparar', etiqueta: 'Comparar con el período anterior', tipo: 'select', opciones: [['1', 'Sí']] }] },
    { id: 'config', titulo: 'Configuración', ruta: `${B}/config`, permiso: 'financiero.cajas.ver' },
]

const grupo = (ids) => (p) => <Modulo {...p} tabs={TABS.filter(t => ids.includes(t.id))} />
export const FinCajas = grupo(['cuentas', 'destinos', 'turnos', 'movimientos', 'saldos'])
export const FinPagos = grupo(['gastos', 'recurrentes', 'categorias', 'transferencias', 'cheques'])
export const FinCobros = grupo(['acreditaciones', 'liquidaciones', 'plataformas', 'conciliacion', 'divisas'])
export const FinInformes = grupo(['flujo', 'balance', 'config'])
