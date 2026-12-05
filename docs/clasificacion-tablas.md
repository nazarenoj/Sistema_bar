# Clasificación de tablas: base única por cliente

Paso a un servidor y una base por cliente (ver `CLAUDE.md`). La lista que vale es
`src/sucursales/tablas.js`; la prueba `test/sucursales_tablas.test.js` falla si aparece una tabla sin
declarar. Hoy son 289. Están hechas la Etapa 0 (esta clasificación), la 1 (cimientos), la 2 (ventas y
facturación), la 3 (stock), la 4 (financiero), la 5 (clientes y compras), la 6 (contable), la 7 (tienda online) y la 8 (cierre).

## Criterios aplicados

Dados por aceptados al empezar la Etapa 1; los de stock, cajas y compras se pueden revisar antes de su etapa.

1. **Stock y costos guardados en la ficha.** `productos` (stock, agotado, sector de comanda) e `insumos`
   (stock, disponible, costo) son compartidas pero guardan datos de un local. Agotado, sector y precio propio ya
   están en `producto_sucursal` (Etapa 2; vacío = vale la ficha); stock y costos se mudan en la Etapa 3.
2. **Cajas y bancos en la misma tabla.** `fin_cuentas` queda por empresa y las cajas llevan además la sucursal.
3. **Costo del stock.** `stock_costos`, `stock_capas` y `stock_costo_referencia` quedan **por sucursal**
   (cada local tiene su costo promedio); el costo de reposición de Compras, por empresa.
4. **Pedidos a proveedores** por sucursal (es quien recibe); factura, deuda y pago del proveedor, por empresa.
5. **Recibos de cobranza** por sucursal (donde se cobró); la cuenta corriente que cancelan, por empresa.
6. **Devoluciones** con sucursal propia: se puede devolver en un local distinto al de la venta.
7. **Cuentas de compradores online** por empresa (una tienda por CUIT); la ficha de cliente sigue siendo única.
   Zonas de envío y conectores de plataformas, por sucursal.
8. **Comisiones:** reglas compartidas, liquidaciones por sucursal.
9. **Clave de comprobante** compartida: la misma factura de proveedor no puede cargarse en dos CUIT.
10. **Avisos** por sucursal; los generales del sistema van sin sucursal.

## Qué dejó la Etapa 1

- Tablas `empresas` y `sucursales` (la que había pasó a llamarse `consolidacion_sucursales`). La empresa 1
  y la sucursal 1 toman sus datos de `configuracion_instancia`.
- Tienen sucursal: terminales, sesiones, mensajes entre módulos, pendientes de integración, avisos y auditoría.
- `usuario_roles` vale en todas las sucursales; `usuario_roles_sucursal`, en una. `parametros_sucursal`
  cambia un parámetro para una sola.
- `test/sucursales_rutas_pendientes.txt` lista las rutas que todavía no se probaron contra dos sucursales.

## Qué dejó la Etapa 2

- Tienen sucursal: salones (mesas, sillas y estructuras), pedidos, comandas, sectores, operaciones móviles, ventas,
  devoluciones, comisiones liquidadas, facturas, remitos, numeración e intentos de emisión, reservas, turnos y
  pedidos especiales.
- ARCA es de la empresa (`empresas.arca`, mismas claves que `instancias.json`) y el punto de venta de la sucursal
  (`sucursales.punto_venta`). La empresa 1 y su sucursal 1 toman de la instancia lo que no tengan cargado; las demás
  no heredan nada y sin esos datos no emiten.
- La carta sigue compartida: `producto_sucursal` guarda precio propio, sector y agotado, y `sucursal_exclusiones`
  las listas, promociones y franjas que una sucursal no usa.

## Qué dejó la Etapa 3

- Tienen sucursal: depósitos, lotes, tomas, órdenes de producción, fraccionamientos, ingresos y sus fotos, costos y
  capas, pedidos en tránsito, agotados, diferencias de integración, devoluciones a proveedor, series vendidas,
  etiquetas impresas, puntos de control y verificaciones.
- Los movimientos heredan la sucursal de su depósito. La existencia de una sucursal es la suma de los suyos;
  `productos.stock` e `insumos.stock` quedan como total del cliente.
- La definición de insumos, recetas, presentaciones, alérgenos y modificadores sigue compartida;
  `item_reposicion_sucursal` guarda los mínimos propios de una sucursal.

## Qué dejó la Etapa 4

- `fin_cuentas` es de la empresa y además lleva sucursal: una caja la ve solo su sucursal; un banco, una billetera
  o un procesador, todas las de su empresa. Turnos, arqueos, movimientos, acreditaciones y conciliación lo heredan.
- Tienen sucursal: destinos de cobro, turnos de servicio, gastos y gastos recurrentes.
- Tienen empresa: configuración (una fila por CUIT), cheques, operaciones en divisas, vencimientos externos y
  comisiones y liquidaciones de plataformas. Categorías de gasto, monedas y formas de pago siguen compartidas.
- Con el rol en una sola sucursal no se ven las cuentas de la empresa ni se paga con ellas.

## Qué dejó la Etapa 5

- La ficha de clientes y la de proveedores siguen siendo una sola.
- Tienen empresa: cuentas corrientes (una por cliente, CUIT y moneda), programa de puntos, instrumentos y reglas,
  comprobantes de compra, anticipos, órdenes de pago, listas de proveedor, costos de reposición, retenciones,
  períodos de IVA, numeración y configuración de Compras.
- Tienen sucursal: recibos, movimientos de cuenta corriente, pedidos y devoluciones a proveedor y el vínculo de
  una factura con el ingreso a stock.

## Qué dejó la Etapa 6

- La contabilidad es de la empresa: configuración, plan de cuentas, ejercicios, períodos, reglas, modos, pendientes,
  controles, reprocesos y movimientos previos al inicio.
- Cada asiento, pendiente y modelo recurrente lleva además la sucursal. Las plantillas de exportación son del cliente.
- Lo que los otros módulos informan a Contable (inventario, remitos, saldos) es de toda la empresa.

## Qué dejó la Etapa 7

- Tienen empresa: la tienda (una fila por CUIT, con su código de subruta), sus páginas, artículos publicados, ajustes de
  precio, visitas, cuentas de compradores, carritos, cupones, pagos y reintegros.
- Tienen sucursal: pedidos online, disponibilidad publicada y su sincronización, zonas de delivery, conectores de
  plataformas y sus eventos, reservas de la tienda y los pedidos que recibe Ventas.
- El comprador elige la sucursal; un pedido, una reserva o un conector se atienden siempre en la suya.

## Qué dejó la Etapa 8

- Empresas y sucursales se cargan desde la aplicación; toda ruta está verificada contra dos sucursales.
- La consolidación se quitó del código; sus tablas siguen declaradas como compartidas y sin uso.
- El filtro «sucursal / todas» está en el registro de ventas, el inventario valorizado y los saldos de cajas.

### Compartidas por todo el cliente

- `actualizaciones_precio` (con `actualizacion_precio_items`)
- `alergenos` (con `alergenos_quitados`, `item_alergenos`)
- `auditoria`
- `auditoria_cadena`
- `categorias_producto`
- `clave_distintas`
- `clave_intentos`
- `claves_comprobante` (con `clave_vinculos`)
- `cliente_unificaciones`
- `clientes` (con `cliente_domicilios`, `fid_socios`)
- `cmp_proveedores`
- `cmp_rubros`
- `comision_reglas` (con `comision_tramos`)
- `con_plantillas`
- `configuracion_instancia`
- `consolidacion_config`
- `consolidacion_sucursales`
- `copias_configuracion`
- `copias_destino`
- `copias_seguridad`
- `correo_cola`
- `correo_config`
- `empresas`
- `envases_modalidad`
- `envios_cliente`
- `equivalencias_stock`
- `equivalencias_terceros`
- `estado_funcionalidades`
- `fin_categorias`
- `formas_pago`
- `grupo_modificador_alcance`
- `grupos_modificador` (con `opciones_modificador`)
- `lectura_comprobantes_config`
- `listas_verificacion`
- `modificador_insumos`
- `modulos_instalados`
- `monedas` (con `cotizacion_fuentes`, `cotizaciones`)
- `motivos_stock`
- `operaciones_procesadas`
- `paquetes_publicados`
- `paquetes_recibidos`
- `plantillas_etiqueta`
- `porciones`
- `roles` (con `rol_permisos`)
- `schema_migrations`
- `segundo_factor_roles`
- `solicitudes_procesadas`
- `sucursales`
- `users` (con `tablero_preferencias`, `tablero_usuario`, `usuario_2fa`, `usuario_alcances`, `usuario_permisos`, `usuario_roles`, `usuario_roles_sucursal`)
- `usuario_2fa_recuperacion`
- `ven_alergenos` (con `ven_articulo_alergenos`, `ven_opcion_alergenos`)
- `ven_alergenos_derivados`
- `ventas_cliente_alias`
- `ventas_clientes_copia`
- `version_configuracion`

### Por empresa (CUIT)

- `afip_token_cache`
- `caea`
- `cmp_anticipos`
- `cmp_comprobantes` (con `cmp_comprobante_alicuotas`, `cmp_comprobante_lineas`, `cmp_constataciones`, `cmp_vencimientos`, `cmp_vinculos_ingreso`)
- `cmp_config`
- `cmp_costos_historial`
- `cmp_costos_pendientes`
- `cmp_costos_reposicion`
- `cmp_listas_proveedor` (con `cmp_lista_lineas`)
- `cmp_mis_comprobantes_imp` (con `cmp_mis_comprobantes`)
- `cmp_numeracion`
- `cmp_ordenes_pago` (con `cmp_op_aplicaciones`, `cmp_op_medios`, `cmp_op_retenciones`)
- `cmp_periodos_iva`
- `cmp_regimenes_retencion` (con `cmp_padron_retencion`)
- `con_config`
- `con_controles`
- `con_cuentas`
- `con_ejercicios` (con `con_cierres`)
- `con_equivalencias_consol`
- `con_modelos`
- `con_modos`
- `con_numeracion`
- `con_pendientes`
- `con_periodos` (con `con_adjuntos`, `con_asiento_lineas`, `con_asiento_origen`, `con_asientos`, `con_periodo_log`, `con_revaluaciones`)
- `con_previos_inicio`
- `con_reglas`
- `con_reprocesos`
- `cuentas_corrientes` (con `imputaciones`, `movimientos_cc`, `reservas_credito`)
- `fid_instrumentos` (con `fid_instrumento_movs`)
- `fid_movimientos`
- `fid_programa`
- `fid_reglas_sellos`
- `fid_retenciones`
- `fin_cheques` (con `fin_cheque_historial`)
- `fin_config`
- `fin_cuentas` (con `fin_acreditaciones`, `fin_arqueos`, `fin_cierres`, `fin_conciliacion_vinculos`, `fin_conciliaciones`, `fin_extracto_lineas`, `fin_liquidacion_cupones`, `fin_liquidaciones`, `fin_movimientos`, `fin_reaperturas`, `fin_transferencias`, `fin_turnos`)
- `fin_operaciones_divisa`
- `fin_plataforma_comisiones`
- `fin_plataforma_liquidaciones`
- `fin_vencimientos_externos`
- `onl_ajustes_categoria`
- `onl_carritos`
- `onl_clientes`
- `onl_cupones` (con `onl_cupon_usos`)
- `onl_paginas`
- `onl_pagos`
- `onl_publicados`
- `onl_reintegros`
- `onl_tienda`
- `onl_visitantes`
- `onl_visitas`
- `propuestas_ajuste_cc`
- `ventas_costos_reposicion`
- `veredictos_credito`

### Por sucursal

- `bandeja_pendientes`
- `cmp_devoluciones`
- `cmp_pedido_recepcion_lineas`
- `cmp_pedidos` (con `cmp_pedido_lineas`, `cmp_pedido_recepciones`)
- `comandas` (con `comanda_avances`, `comanda_items`)
- `comision_devoluciones`
- `comision_liquidaciones` (con `comision_items`)
- `comision_ventas`
- `conciliacion_diferencias`
- `conciliaciones`
- `contadores_comprobante`
- `depositos` (con `item_deposito_config`, `serie_historial`, `series`, `stock_movimientos`, `toma_lineas`)
- `descuentos_manuales`
- `devoluciones` (con `devolucion_items`, `devolucion_reintegros`)
- `devoluciones_proveedor`
- `diferencias_integracion`
- `etiquetas_impresas`
- `facturas`
- `facturas_remitos`
- `fin_destino_forma_pago`
- `fin_gastos`
- `fin_gastos_recurrentes`
- `fin_turnos_servicio`
- `fraccionamientos`
- `ingreso_borradores`
- `intento_emision`
- `item_agotado`
- `item_anulaciones`
- `item_reposicion_sucursal`
- `lineas_costo`
- `lotes` (con `retiro_lineas`, `retiro_lotes`, `retiros_lote`)
- `mensajes_integracion`
- `movil_operaciones`
- `notificaciones`
- `onl_conector_eventos`
- `onl_conectores` (con `onl_conector_articulos`)
- `onl_disponibilidad`
- `onl_pedidos` (con `onl_ajustes`, `onl_arrepentimientos`, `onl_cobros`, `onl_comprobantes`, `onl_devoluciones`, `onl_notificaciones`, `onl_pedido_historial`, `onl_pedido_lineas`)
- `onl_reservas`
- `onl_sync`
- `onl_zonas`
- `ordenes_produccion` (con `orden_consumos`)
- `parametros_sucursal`
- `pedido_especial_items`
- `pedido_item_modificadores`
- `pedidos` (con `pedido_productos`)
- `pedidos_especiales`
- `producto_sucursal`
- `promociones_aplicadas`
- `puntos_control` (con `registros_temperatura`)
- `recibo_numeracion`
- `recibos` (con `recibo_retenciones`, `recibo_valores`)
- `remitos`
- `reservas`
- `reservas_mesa`
- `salones` (con `estructuras`, `mesa_grupos`, `mesa_sillas`, `mesas`)
- `sectores_comanda` (con `sector_deposito`)
- `secuenciador_claves`
- `sesiones`
- `stock_capas`
- `stock_costo_referencia`
- `stock_costos`
- `stock_ingresos`
- `stock_pedidos_transito`
- `sucursal_exclusiones`
- `terminales`
- `tomas_inventario`
- `turnos_servicio` (con `turno_inscriptos`)
- `ventas` (con `pago_venta`, `reimpresiones`)
- `ventas_online_movs`
- `ventas_pedidos_online`
- `ventas_series`
- `verificaciones`

### Compartidas, con excepción por sucursal

- `correo_roles`
- `franjas_menu`
- `insumos` (con `presentaciones`)
- `item_reposicion`
- `lista_precio_items`
- `listas_precio`
- `parametros`
- `productos` (con `producto_componentes`, `producto_insumos`, `recetas_versiones`)
- `promociones` (con `promocion_items`)
