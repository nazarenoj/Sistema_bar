import Modulo, { limpiar } from '../layout/Modulo'

// Contable (Fase J): configuración, plan de cuentas, asientos, pendientes, períodos, reglas, libros, controles y cierre.
const B = '/contable'
const mes = new Date().toISOString().slice(0, 7)
const rango = [
  { k: 'desde', etiqueta: 'Desde', tipo: 'date' },
  { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' },
]

const cuentasFuente = { ruta: `${B}/cuentas`, valor: 'id', texto: (c) => `${c.codigo} ${c.nombre}` }
const campoLineas = { k: 'lineas', etiqueta: 'Líneas (debe igual a haber)', tipo: 'filas', requerido: true, columnas: [
  { k: 'cuenta_id', etiqueta: 'Cuenta', tipo: 'select', numerico: true, fuente: cuentasFuente },
  { k: 'debe', etiqueta: 'Debe', tipo: 'number' }, { k: 'haber', etiqueta: 'Haber', tipo: 'number' },
] }
// Los formularios de imputación y sus componentes, para elegir ambos de una sola lista ("venta|iva").
const COMPONENTES = { ruta: `${B}/formularios`, valor: 'v', texto: 't', filas: (d) => (Array.isArray(d) ? d : d.formularios ?? []).flatMap(f => (f.componentes ?? []).map(c => ({ v: `${f.id}|${c.componente}`, t: `${f.nombre} · ${c.componente}` }))) }
const regla = [
  { k: 'cuenta_debe_id', etiqueta: 'Cuenta al debe', tipo: 'select', numerico: true, fuente: cuentasFuente }, { k: 'cuenta_haber_id', etiqueta: 'Cuenta al haber', tipo: 'select', numerico: true, fuente: cuentasFuente },
  { k: 'criterio', etiqueta: 'Criterio (vacío = todos)' }, { k: 'vigencia_desde', etiqueta: 'Vigente desde', tipo: 'date' },
  { k: 'confirmar', etiqueta: 'Confirmar advertencias', tipo: 'checkbox' },
]
const modelo = [
  { k: 'nombre', etiqueta: 'Nombre', requerido: true }, { k: 'leyenda', etiqueta: 'Leyenda', requerido: true }, campoLineas,
  { k: 'recurrente', etiqueta: 'Es recurrente', tipo: 'checkbox' }, { k: 'dia_mes', etiqueta: 'Día del mes (1 a 28)', tipo: 'entero' },
  { k: 'desde', etiqueta: 'Desde', tipo: 'date' }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' },
]
const plantilla = [
  { k: 'nombre', etiqueta: 'Nombre', requerido: true },
  { k: 'separador', etiqueta: 'Separador de columnas', defecto: ';' }, { k: 'decimal', etiqueta: 'Separador decimal', tipo: 'select', defecto: ',', opciones: [[',', 'Coma'], ['.', 'Punto']] },
  { k: 'formato_fecha', etiqueta: 'Fecha', tipo: 'select', defecto: 'dmy', opciones: [['dmy', 'Día/mes/año'], ['iso', 'Año-mes-día']] },
  { k: 'columnas', etiqueta: 'Columnas, en orden de marcado', tipo: 'multi', opciones: ['fecha', 'numero', 'cuenta', 'nombre_cuenta', 'debe', 'haber', 'leyenda', 'detalle', 'tipo'].map(x => [x, x]) },
  { k: 'encabezado', etiqueta: 'Con encabezado', tipo: 'checkbox', defecto: true },
]
const PLANTILLAS = { ruta: `${B}/plantillas`, valor: 'id', texto: 'nombre' }
export const Contable = (p) => (
  <Modulo {...p} tabs={[
    { id: 'asientos', titulo: 'Asientos', ruta: `${B}/asientos`, permiso: 'contable.ver', filtros: rango,
      ver: { titulo: 'Asiento', ruta: (f) => `${B}/asientos/${f.id}` },
      crear: { titulo: 'Asiento manual', ruta: `${B}/asientos-manuales`, permiso: 'contable.asientos.crear', campos: [
        { k: 'fecha', etiqueta: 'Fecha', tipo: 'date', requerido: true },
        { k: 'leyenda', etiqueta: 'Leyenda', requerido: true },
        campoLineas,
      ] },
      acciones: [
        { titulo: 'Adjuntar', permiso: 'contable.asientos.crear', campos: [{ k: 'archivo', etiqueta: 'Archivo', tipo: 'archivo', requerido: true }],
          ruta: (f, v) => `${B}/asientos/${f.id}/adjuntos?nombre=${encodeURIComponent(v.archivo.name)}`, mensaje: 'Archivo adjuntado.' },
        { titulo: 'Adjuntos', metodo: 'GET', permiso: 'contable.ver', ruta: (f) => `${B}/asientos/${f.id}/adjuntos` },
        { titulo: 'Origen', metodo: 'GET', permiso: 'contable.ver', ruta: (f) => `${B}/asientos/${f.id}/origen` },
        { titulo: 'Anular', estilo: 'rojo', permiso: 'contable.asientos.anular', ruta: (f) => `${B}/asientos/${f.id}/anular`, mostrar: (f) => f.estado !== 'anulado',
          campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' }], mensaje: 'Asiento anulado con su contraasiento.' },
      ] },
    { id: 'modelos', titulo: 'Modelos y recurrentes', ruta: `${B}/modelos`, permiso: 'contable.ver',
      crear: [{ titulo: 'Modelo', ruta: `${B}/modelos`, permiso: 'contable.asientos.crear', campos: modelo },
        { titulo: 'Generar recurrentes', ruta: `${B}/modelos/recurrentes/generar`, permiso: 'contable.asientos.crear', resultado: true, mensaje: 'Recurrentes generados.', campos: [{ k: 'hasta', etiqueta: 'Hasta', tipo: 'date' }] }],
      acciones: [
        { titulo: 'Generar asiento', permiso: 'contable.asientos.crear', ruta: (f) => `${B}/modelos/${f.id}/generar`, campos: [{ k: 'fecha', etiqueta: 'Fecha', tipo: 'date', requerido: true }], mensaje: 'Asiento generado.' },
        { titulo: 'Borrar', estilo: 'rojo', metodo: 'DELETE', permiso: 'contable.asientos.crear', ruta: (f) => `${B}/modelos/${f.id}`, confirmar: '¿Borrar el modelo?' },
      ] },
    { id: 'pendientes', titulo: 'Pendientes de imputar', ruta: `${B}/pendientes`, permiso: 'contable.ver',
      filtros: [{ k: 'estado', etiqueta: 'Estado', tipo: 'select', opciones: [['pendiente', 'Pendiente'], ['resuelto', 'Resuelto']] }],
      acciones: [
        { titulo: 'Reintentar', permiso: 'contable.pendientes.resolver', ruta: (f) => `${B}/pendientes/${f.id}/reintentar`, mensaje: 'Se volvió a intentar.' },
        { titulo: 'Imputar', permiso: 'contable.pendientes.resolver', ruta: (f) => `${B}/pendientes/${f.id}/imputar`,
          campos: [{ k: 'cuenta_id', etiqueta: 'Cuenta', tipo: 'select', requerido: true, fuente: cuentasFuente }], mensaje: 'Imputado.' },
      ] },
    { id: 'plan', titulo: 'Plan de cuentas', ruta: `${B}/cuentas`, permiso: 'contable.ver',
      descargas: [{ titulo: 'Plan (CSV)', ruta: () => `${B}/cuentas/exportar?formato=csv`, nombre: 'plan-de-cuentas.csv' }],
      crear: { titulo: 'Cuenta', ruta: `${B}/cuentas`, permiso: 'contable.plan.editar', campos: [
        { k: 'codigo', etiqueta: 'Código', requerido: true },
        { k: 'nombre', etiqueta: 'Nombre', requerido: true },
        { k: 'tipo', etiqueta: 'Tipo', tipo: 'select', requerido: true, opciones: [['activo', 'Activo'], ['pasivo', 'Pasivo'], ['patrimonio', 'Patrimonio'], ['ingreso', 'Ingreso'], ['egreso', 'Egreso']] },
        { k: 'padre_id', etiqueta: 'Cuenta madre', tipo: 'select', fuente: cuentasFuente },
        { k: 'moneda', etiqueta: 'Moneda (si no es pesos)' },
      ] },
      acciones: [
        { titulo: 'Desactivar', permiso: 'contable.plan.editar', ruta: (f) => `${B}/cuentas/${f.id}/estado`, body: () => ({ activa: false }), mostrar: (f) => f.estado !== 'inactiva' && f.activa !== false, confirmar: '¿Desactivar la cuenta?' },
        { titulo: 'Activar', permiso: 'contable.plan.editar', ruta: (f) => `${B}/cuentas/${f.id}/estado`, body: () => ({ activa: true }), mostrar: (f) => f.estado === 'inactiva' || f.activa === false },
      ] },
    { id: 'periodos', titulo: 'Ejercicios y períodos', ruta: `${B}/periodos`, permiso: 'contable.ver',
      ver: { titulo: 'Historial del período', ruta: (f) => `${B}/periodos/${f.id}/historial` },
      crear: { titulo: 'Ejercicio', ruta: `${B}/ejercicios`, permiso: 'contable.reglas.editar', campos: [
        { k: 'desde', etiqueta: 'Desde', tipo: 'date' }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date' },
      ], mensaje: 'Ejercicio creado.' },
      acciones: [
        { titulo: 'Cerrar', permiso: 'contable.periodos.cerrar', ruta: (f) => `${B}/periodos/${f.id}/cerrar`, confirmar: '¿Cerrar el período? Ya no se podrá imputar.', mostrar: (f) => f.estado === 'abierto' },
        { titulo: 'Reabrir', permiso: 'contable.periodos.reabrir', ruta: (f) => `${B}/periodos/${f.id}/reabrir`, mostrar: (f) => f.estado === 'cerrado',
          campos: [{ k: 'motivo', etiqueta: 'Motivo', requerido: true, ancho: 'completo' }] },
      ] },
    { id: 'ejercicios', titulo: 'Cierre de ejercicio', ruta: `${B}/ejercicios`, permiso: 'contable.ver',
      acciones: [
        { titulo: 'Validar', metodo: 'GET', permiso: 'contable.ver', ruta: (f) => `${B}/ejercicios/${f.id}/cierre` },
        { titulo: 'Cerrar ejercicio', estilo: 'rojo', permiso: 'contable.ejercicio.cerrar', ruta: (f) => `${B}/ejercicios/${f.id}/cerrar`, mostrar: (f) => f.estado !== 'cerrado', confirmar: '¿Cerrar el ejercicio? Genera los asientos de cierre y apertura.', resultado: true, mensaje: 'Ejercicio cerrado.' },
      ] },
    { id: 'reprocesar', titulo: 'Reprocesar', permiso: 'contable.ver', ayuda: 'Rehace los asientos automáticos de períodos abiertos con las reglas vigentes. Sin «Aplicar» solo muestra la vista previa.',
      crear: { titulo: 'Reprocesar', ruta: `${B}/reprocesar`, permiso: 'contable.reprocesar', resultado: true, mensaje: 'Listo.', campos: [
        { k: 'desde', etiqueta: 'Desde', tipo: 'date', requerido: true }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date', requerido: true }, { k: 'confirmar', etiqueta: 'Aplicar los cambios', tipo: 'checkbox' }] } },
    { id: 'reglas', titulo: 'Reglas de imputación', ruta: `${B}/reglas`, permiso: 'contable.ver',
      filtros: [{ k: 'formulario', etiqueta: 'Formulario' }],
      crear: [{ titulo: 'Regla', ruta: `${B}/reglas`, permiso: 'contable.reglas.editar', campos: [{ k: 'que', etiqueta: 'Formulario y componente', tipo: 'select', requerido: true, fuente: COMPONENTES }, ...regla],
        armar: (v) => { const [formulario, componente] = v.que.split('|'); return { formulario, componente, ...limpiar(v, regla) } } },
        { titulo: 'Cargar las predeterminadas', ruta: `${B}/reglas/predeterminadas`, permiso: 'contable.reglas.editar', campos: [], mensaje: (r) => `${r.nuevas} reglas nuevas.` }],
      acciones: [
        { titulo: 'Editar', metodo: 'PUT', permiso: 'contable.reglas.editar', ruta: (f) => `${B}/reglas/${f.id}`, campos: regla,
          inicial: (f) => ({ cuenta_debe_id: f.cuenta_debe_id ?? '', cuenta_haber_id: f.cuenta_haber_id ?? '', criterio: f.criterio ?? '' }) },
        { titulo: 'Borrar', estilo: 'rojo', metodo: 'DELETE', permiso: 'contable.reglas.editar', ruta: (f) => `${B}/reglas/${f.id}`, confirmar: '¿Borrar la regla?' },
        { titulo: 'Pausar', permiso: 'contable.reglas.editar', ruta: (f) => `${B}/reglas/${f.id}/estado`, body: () => ({ activa: false }), mostrar: (f) => f.estado !== 'inactiva' && f.activa !== false },
        { titulo: 'Activar', permiso: 'contable.reglas.editar', ruta: (f) => `${B}/reglas/${f.id}/estado`, body: () => ({ activa: true }), mostrar: (f) => f.estado === 'inactiva' || f.activa === false },
      ] },
    { id: 'modos', titulo: 'Modo de asientos', ruta: `${B}/modos`, permiso: 'contable.ver',
      ayuda: 'Cada formulario genera un asiento por documento o un resumen por día.',
      acciones: [
        { titulo: 'Cambiar modo', permiso: 'contable.reglas.editar', ruta: (f) => `${B}/modos/${f.formulario}`, metodo: 'PUT',
          campos: [{ k: 'modo', etiqueta: 'Modo', tipo: 'select', requerido: true, opciones: [['individual', 'Individual'], ['resumen', 'Resumido']] }] },
      ] },
    { id: 'libros', titulo: 'Libros', ruta: `${B}/libros/diario`, permiso: 'contable.ver', filtros: rango,
      ayuda: 'Libro diario. El mayor y el balance se bajan con los botones.',
      descargas: [
        { titulo: 'Diario (Excel)', ruta: (f) => `${B}/libros/diario${qs({ ...f, formato: 'xlsx' })}`, nombre: 'libro-diario.xlsx' },
        { titulo: 'Balance (Excel)', ruta: (f) => `${B}/libros/balance${qs({ ...f, formato: 'xlsx' })}`, nombre: 'sumas-y-saldos.xlsx' },
        { titulo: 'Balance (PDF)', ruta: (f) => `${B}/libros/balance${qs({ ...f, formato: 'pdf' })}`, nombre: 'sumas-y-saldos.pdf' },
      ] },
    { id: 'mayor', titulo: 'Mayor', ruta: `${B}/libros/mayor`, permiso: 'contable.ver', filtros: [{ k: 'cuenta_id', etiqueta: 'Cuenta', tipo: 'select', requerido: true, fuente: cuentasFuente }, ...rango],
      filas: (d) => d.movimientos ?? d.lineas ?? [],
      descargas: ['xlsx', 'pdf'].map((x) => ({ titulo: x.toUpperCase(), ruta: (f) => `${B}/libros/mayor${qs({ ...f, formato: x })}`, nombre: `libro-mayor.${x}` })) },
    { id: 'balance', titulo: 'Sumas y saldos', ruta: `${B}/libros/balance`, permiso: 'contable.ver', filtros: [...rango, { k: 'comparar_desde', etiqueta: 'Comparar desde', tipo: 'date' }, { k: 'comparar_hasta', etiqueta: 'Comparar hasta', tipo: 'date' }],
      descargas: [{ titulo: 'Diario (PDF para imprimir)', ruta: (f) => `${B}/libros/diario${qs({ ...f, formato: 'pdf' })}`, nombre: 'libro-diario.pdf' }] },
    { id: 'plantillas', titulo: 'Plantillas de exportación', ruta: `${B}/plantillas`, permiso: 'contable.ver',
      crear: [{ titulo: 'Plantilla', ruta: `${B}/plantillas`, permiso: 'contable.plantillas.editar', campos: plantilla }],
      acciones: [
        { titulo: 'Exportar plan', permiso: 'contable.ver', descarga: (f) => ({ ruta: `${B}/exportar/plan?plantilla=${f.id}`, nombre: `plan-${f.id}.csv` }) },
        { titulo: 'Exportar diario', permiso: 'contable.ver', campos: [{ k: 'desde', etiqueta: 'Desde', tipo: 'date', requerido: true }, { k: 'hasta', etiqueta: 'Hasta', tipo: 'date', requerido: true }],
          descargaCon: (f, v) => ({ ruta: `${B}/exportar/diario${qs({ plantilla: f.id, desde: v.desde, hasta: v.hasta })}`, nombre: `diario-${f.id}.csv` }) },
        { titulo: 'Borrar', estilo: 'rojo', metodo: 'DELETE', permiso: 'contable.plantillas.editar', ruta: (f) => `${B}/plantillas/${f.id}`, confirmar: '¿Borrar la plantilla?' },
      ] },
    { id: 'consolidado', titulo: 'Balance consolidado', ruta: `${B}/consolidacion/balance`, permiso: 'contable.ver', filtros: [{ k: 'periodo', etiqueta: 'Período (AAAA-MM)', requerido: true }], filas: (d) => d.lineas ?? [],
      descargas: [{ titulo: 'Excel', ruta: (f) => `${B}/consolidacion/balance${qs({ ...f, formato: 'xlsx' })}`, nombre: 'balance-consolidado.xlsx' }],
      crear: { titulo: 'Equivalencias de una sucursal', ruta: (v) => `${B}/consolidacion/equivalencias/${v.sucursal}`, metodo: 'PUT', permiso: 'contable.consolidacion.configurar', campos: [
        { k: 'sucursal', etiqueta: 'Código de sucursal', requerido: true },
        { k: 'equivalencias', etiqueta: 'Equivalencias', tipo: 'filas', requerido: true, columnas: [{ k: 'suc', etiqueta: 'Cuenta de la sucursal' }, { k: 'central', etiqueta: 'Cuenta de la Casa Central' }] },
      ], armar: (v) => ({ equivalencias: Object.fromEntries(v.equivalencias.filter(x => x.suc && x.central).map(x => [x.suc, x.central])) }) } },
    { id: 'controles', titulo: 'Controles', ruta: `${B}/controles/historial`, permiso: 'contable.ver',
      ver: { titulo: 'Control', ruta: (f) => `${B}/controles/${f.id}` },
      acciones: [],
      crear: { titulo: 'Ejecutar controles', ruta: `${B}/controles/ejecutar`, permiso: 'contable.controles.ejecutar', campos: [{ k: 'periodo', etiqueta: 'Período (AAAA-MM)', defecto: mes }], mensaje: 'Controles ejecutados.' } },
    { id: 'cierre', titulo: 'Revaluación y cierre', ruta: `${B}/revaluacion`, permiso: 'contable.ver',
      filtros: [{ k: 'periodo', etiqueta: 'Período (AAAA-MM)', defecto: mes }],
      crear: { titulo: 'Registrar revaluación', ruta: `${B}/revaluacion`, permiso: 'contable.revaluacion.registrar', campos: [{ k: 'periodo', etiqueta: 'Período (AAAA-MM)', defecto: mes, requerido: true }], mensaje: 'Revaluación registrada.' } },
    { id: 'apertura', titulo: 'Asiento de apertura', ruta: `${B}/apertura`, permiso: 'contable.ver',
      crear: { titulo: 'Asiento de apertura', ruta: `${B}/apertura`, permiso: 'contable.apertura.registrar', campos: [campoLineas] } },
    { id: 'config', titulo: 'Configuración', ruta: `${B}/config`, permiso: 'contable.ver',
      crear: { titulo: 'Iniciar contabilidad', ruta: `${B}/config/iniciar`, permiso: 'contable.configurar', campos: [
        { k: 'fecha_inicio', etiqueta: 'Fecha de inicio', tipo: 'date', requerido: true },
        { k: 'perfil', etiqueta: 'Perfil de rubro', tipo: 'select', requerido: true, defecto: 'cafeteria', opciones: [['cafeteria', 'Cafetería'], ['produccion', 'Producción'], ['cafeteria_produccion', 'Cafetería y producción'], ['personalizado', 'Personalizado']] },
      ], mensaje: 'Contabilidad iniciada.' },
      acciones: [] },
  ]} />
)

function qs(o) {
  const p = new URLSearchParams(Object.entries(o).filter(([, v]) => v))
  return p.size ? `?${p}` : ''
}
