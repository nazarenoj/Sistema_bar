// Módulos del sistema, sus capas (Índice B.1) y de quién dependen. Una capa solo puede llamar a las
// inferiores; los de una misma capa N3 no se llaman entre sí. Lo que un módulo necesita saber de
// otro de arriba se recibe por eventos o por un puerto (src/modulos/puertos.js), nunca por llamada.
//
// `archivos` dice a qué módulo pertenece cada archivo de src/: lo usa la prueba de arquitectura
// (test/arquitectura.test.js) para comparar los require reales contra estas reglas.
const MODULOS = {
  usuarios: {
    nombre: 'Usuarios y Auditoría', capa: 0, dependeDe: [], obligatorio: true,
    archivos: [
      /^(config|db|instancias|sucursales|permisos|modulos|funciones|mensajeria|reservas)\//, /^server\.js$/,
      /^middleware\/(auth|instancia|requiere|solo|idempotencia|hora|errorHandler|requestLogger)/,
      /^utils\//,
      /^(controllers|routes)\/(auth|usuario|terminal|sesion|rol|auditoria|modulo|funcion|notificacion|integracion|mensaj|moneda|copia|tablero|sucursalRoutes|segundoFactor|comprobanteTercero|lecturaComprobante|correo)/,
      /^models\/(user|sesion|terminal|parametro|permiso|auditoria|instancia|modulo|funcion|notificacion|mensaj|sucursalModel)/,
      /^(servicios|trabajadores)\//,
    ],
  },
  ventas: {
    nombre: 'Ventas', capa: 1, dependeDe: ['usuarios'],
    archivos: [
      /^(controllers|routes)\/(estructura|factura|mesa|pedido|producto|catalogo|salon|silla|ticket|venta|formaPago|devolucion|registroVentas|precio|comanda|padron|modificador|ventaAlergeno|promocion|cocina|franja|movil|reserva|comision|remito)/,
      /^models\/(estructura|factura|mesa|pedido|producto|salon|silla)/,
      /^afip\//, /^services\//,
    ],
  },
  stock: {
    nombre: 'Stock e Insumos', capa: 2, dependeDe: ['usuarios', 'ventas'],
    archivos: [/^(controllers|routes)\/(insumo|deposito|presentacion|stock|receta|inventario|lote|produccion|alergeno|traza|temperatura|serie|etiqueta)/, /^models\/(insumo|deposito|presentacion)/, /^stock\//],
  },
  financiero: { nombre: 'Financiero', capa: 2, dependeDe: ['usuarios', 'ventas'], archivos: [/^(controllers|routes)\/fin[A-Z]/, /^financiero\//, /^models\/fin[A-Z]/] },
  clientes: { nombre: 'Clientes y CC', capa: 3, dependeDe: ['usuarios', 'ventas'], archivos: [/^(controllers|routes)\/cliente/, /^clientes\//, /^models\/cliente/] }, // Stock es opcional (Clientes RF30)
  compras: { nombre: 'Compras', capa: 3, dependeDe: ['usuarios', 'ventas'], archivos: [/^(controllers|routes)\/cmp[A-Z]/, /^compras\//, /^models\/cmp[A-Z]/] }, // Stock y Financiero son opcionales
  contable: { nombre: 'Contable', capa: 4, dependeDe: ['usuarios', 'ventas'], archivos: [/^(controllers|routes)\/con[A-Z]/, /^contable\//, /^models\/con[A-Z]/] }, // Stock, Clientes, Compras y Financiero son opcionales
  ventas_online: { nombre: 'Ventas Online', capa: 4, dependeDe: ['usuarios', 'ventas'], archivos: [/^(controllers|routes)\/onl[A-Z]/, /^ventas_online\//, /^models\/onl[A-Z]/] }, // Stock, Clientes y Financiero son opcionales
};

module.exports = { MODULOS };
