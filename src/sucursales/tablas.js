// A quién pertenece cada tabla en la base única del cliente (Cliente → Empresa/CUIT → Sucursal).
// Todavía no lo usa la aplicación: es la guía de las etapas siguientes y la prueba exige que esté completo.
const lista = (texto) => texto.trim().split(/\s+/);

// Una sola para todo el cliente.
const CLIENTE = lista(`
  auditoria auditoria_cadena copias_configuracion copias_destino copias_seguridad correo_cola correo_config
  estado_funcionalidades modulos_instalados schema_migrations version_configuracion configuracion_instancia
  consolidacion_config consolidacion_sucursales paquetes_publicados paquetes_recibidos empresas sucursales
  users roles segundo_factor_roles usuario_2fa_recuperacion
  operaciones_procesadas solicitudes_procesadas
  claves_comprobante clave_distintas clave_intentos equivalencias_stock equivalencias_terceros lectura_comprobantes_config
  clientes cliente_unificaciones envios_cliente ventas_cliente_alias ventas_clientes_copia
  cmp_proveedores cmp_rubros
  monedas formas_pago fin_categorias con_plantillas
  categorias_producto grupos_modificador grupo_modificador_alcance modificador_insumos envases_modalidad porciones
  alergenos ven_alergenos ven_alergenos_derivados motivos_stock plantillas_etiqueta listas_verificacion
  actualizaciones_precio comision_reglas
`);

// Una por empresa (CUIT). `fin_cuentas` lleva además sucursal: una caja es de la suya.
const EMPRESA = lista(`
  afip_token_cache caea
  cuentas_corrientes propuestas_ajuste_cc veredictos_credito
  fid_programa fid_instrumentos fid_movimientos fid_reglas_sellos fid_retenciones
  cmp_anticipos cmp_comprobantes cmp_config cmp_costos_historial cmp_costos_pendientes cmp_costos_reposicion
  cmp_listas_proveedor cmp_mis_comprobantes_imp cmp_numeracion cmp_ordenes_pago cmp_periodos_iva
  cmp_regimenes_retencion ventas_costos_reposicion
  fin_cuentas fin_config fin_cheques fin_operaciones_divisa fin_vencimientos_externos
  fin_plataforma_comisiones fin_plataforma_liquidaciones
  con_config con_controles con_cuentas con_ejercicios con_equivalencias_consol con_modelos con_modos con_numeracion
  con_pendientes con_previos_inicio con_reglas con_reprocesos
  onl_tienda onl_publicados onl_ajustes_categoria onl_carritos onl_clientes onl_cupones onl_paginas onl_pagos
  onl_reintegros onl_sync onl_visitantes onl_visitas
`);

// Una por sucursal.
const SUCURSAL = lista(`
  salones terminales sectores_comanda depositos sesiones notificaciones parametros_sucursal
  mensajes_integracion bandeja_pendientes reservas conciliaciones conciliacion_diferencias diferencias_integracion
  producto_sucursal sucursal_exclusiones pedidos pedido_item_modificadores item_anulaciones comandas movil_operaciones promociones_aplicadas descuentos_manuales
  ventas devoluciones ventas_series ventas_online_movs ventas_pedidos_online
  facturas facturas_remitos intento_emision contadores_comprobante secuenciador_claves
  pedidos_especiales pedido_especial_items reservas_mesa turnos_servicio puntos_control verificaciones
  recibos recibo_numeracion remitos
  comision_liquidaciones comision_ventas comision_devoluciones
  lotes lineas_costo fraccionamientos ordenes_produccion stock_ingresos ingreso_borradores tomas_inventario
  stock_capas stock_costos stock_costo_referencia stock_pedidos_transito item_agotado item_reposicion_sucursal etiquetas_impresas
  cmp_pedidos cmp_pedido_recepcion_lineas cmp_devoluciones devoluciones_proveedor
  fin_destino_forma_pago fin_turnos_servicio fin_gastos fin_gastos_recurrentes
  onl_pedidos onl_zonas onl_disponibilidad onl_conectores onl_conector_eventos onl_reservas
`);

// Una para todos, y cada sucursal puede cambiar algún valor.
const EXCEPCION = lista(`
  productos insumos listas_precio lista_precio_items promociones franjas_menu item_reposicion parametros correo_roles
`);

// No llevan marca propia: la heredan de la tabla madre por su clave foránea.
const HIJAS = {
  // Usuarios y plataforma
  rol_permisos: 'roles', usuario_roles: 'users', usuario_permisos: 'users', usuario_alcances: 'users', usuario_2fa: 'users', usuario_roles_sucursal: 'users',
  tablero_preferencias: 'users', tablero_usuario: 'users', clave_vinculos: 'claves_comprobante',
  cotizaciones: 'monedas', cotizacion_fuentes: 'monedas',
  // Carta
  producto_componentes: 'productos', producto_insumos: 'productos', recetas_versiones: 'productos', presentaciones: 'insumos',
  opciones_modificador: 'grupos_modificador', promocion_items: 'promociones', actualizacion_precio_items: 'actualizaciones_precio',
  item_alergenos: 'alergenos', alergenos_quitados: 'alergenos', ven_articulo_alergenos: 'ven_alergenos',
  ven_opcion_alergenos: 'ven_alergenos', comision_tramos: 'comision_reglas',
  // Salón y ventas
  mesas: 'salones', mesa_grupos: 'salones', estructuras: 'salones', mesa_sillas: 'mesas', pedido_productos: 'pedidos',
  comanda_items: 'comandas', comanda_avances: 'comandas', pago_venta: 'ventas', reimpresiones: 'ventas',
  devolucion_items: 'devoluciones', devolucion_reintegros: 'devoluciones', turno_inscriptos: 'turnos_servicio',
  registros_temperatura: 'puntos_control', comision_items: 'comision_liquidaciones',
  // Stock
  sector_deposito: 'sectores_comanda', item_deposito_config: 'depositos', stock_movimientos: 'depositos', series: 'depositos',
  serie_historial: 'series', toma_lineas: 'depositos', orden_consumos: 'ordenes_produccion', retiros_lote: 'lotes',
  retiro_lotes: 'retiros_lote', retiro_lineas: 'retiros_lote',
  // Clientes
  cliente_domicilios: 'clientes', fid_socios: 'clientes', fid_instrumento_movs: 'fid_instrumentos',
  movimientos_cc: 'cuentas_corrientes', imputaciones: 'movimientos_cc', reservas_credito: 'cuentas_corrientes',
  recibo_valores: 'recibos', recibo_retenciones: 'recibos',
  // Compras
  cmp_comprobante_alicuotas: 'cmp_comprobantes', cmp_comprobante_lineas: 'cmp_comprobantes', cmp_constataciones: 'cmp_comprobantes',
  cmp_vencimientos: 'cmp_comprobantes', cmp_vinculos_ingreso: 'cmp_comprobantes', cmp_lista_lineas: 'cmp_listas_proveedor',
  cmp_mis_comprobantes: 'cmp_mis_comprobantes_imp', cmp_op_aplicaciones: 'cmp_ordenes_pago', cmp_op_medios: 'cmp_ordenes_pago',
  cmp_op_retenciones: 'cmp_ordenes_pago', cmp_padron_retencion: 'cmp_regimenes_retencion', cmp_pedido_lineas: 'cmp_pedidos',
  cmp_pedido_recepciones: 'cmp_pedidos',
  // Financiero
  fin_acreditaciones: 'fin_cuentas', fin_movimientos: 'fin_cuentas', fin_transferencias: 'fin_cuentas', fin_turnos: 'fin_cuentas',
  fin_arqueos: 'fin_turnos', fin_cierres: 'fin_turnos', fin_reaperturas: 'fin_turnos', fin_cheque_historial: 'fin_cheques',
  fin_liquidaciones: 'fin_cuentas', fin_liquidacion_cupones: 'fin_liquidaciones', fin_conciliaciones: 'fin_cuentas',
  fin_extracto_lineas: 'fin_cuentas', fin_conciliacion_vinculos: 'fin_extracto_lineas',
  // Contable
  con_periodos: 'con_ejercicios', con_cierres: 'con_ejercicios', con_periodo_log: 'con_periodos', con_asientos: 'con_periodos',
  con_revaluaciones: 'con_periodos', con_asiento_lineas: 'con_asientos', con_asiento_origen: 'con_asientos', con_adjuntos: 'con_asientos',
  // Tienda online
  onl_ajustes: 'onl_pedidos', onl_arrepentimientos: 'onl_pedidos', onl_cobros: 'onl_pedidos', onl_comprobantes: 'onl_pedidos',
  onl_devoluciones: 'onl_pedidos', onl_notificaciones: 'onl_pedidos', onl_pedido_historial: 'onl_pedidos',
  onl_pedido_lineas: 'onl_pedidos', onl_cupon_usos: 'onl_cupones', onl_conector_articulos: 'onl_conectores',
};

module.exports = { CLIENTE, EMPRESA, SUCURSAL, EXCEPCION, HIJAS };
