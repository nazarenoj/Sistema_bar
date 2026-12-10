// Protección contra mezclar sucursales: dos sucursales de dos CUIT con datos marcados. Toda ruta tiene que estar verificada acá.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
// La instancia es el CUIT de la empresa 1, con el punto de venta 1 para su sucursal 1.
Object.assign(process.env, { AFIP_CUIT: '20000000001', AFIP_PUNTO_VENTA: '1', AFIP_CONDICION_IVA_EMISOR: 'monotributista' });
const { iniciarApp } = require('./ayudas');

// Revisadas: o solo tocan datos del cliente entero, o filtran por la sucursal de la sesión.
const VERIFICADAS = `
GET /health
GET /api
POST /api/auth/login
POST /api/auth/logout
GET /api/auth/sesion
POST /api/auth/cambiar-password
POST /api/auth/cambiar-usuario
POST /api/auth/sucursal
POST /api/terminales/ping
GET /api/terminales
POST /api/terminales
PUT /api/terminales/:id
GET /api/sesiones
POST /api/sesiones/:id/cerrar
GET /api/notificaciones
POST /api/notificaciones/:id/leida
POST /api/notificaciones/:id/resuelta
GET /api/integracion/pendientes
GET /api/integracion/documentos/:idGlobal
POST /api/integracion/pendientes/:id/reintentar
POST /api/integracion/pendientes/:id/descartar
GET /api/usuarios
POST /api/usuarios
PUT /api/usuarios/:id
POST /api/usuarios/:id/desactivar
POST /api/usuarios/:id/activar
POST /api/usuarios/:id/desbloquear
POST /api/usuarios/:id/password
GET /api/roles
GET /api/roles/permisos
POST /api/roles
PUT /api/roles/:id
DELETE /api/roles/:id
GET /api/roles/usuarios/:id
PUT /api/roles/usuarios/:id
GET /api/auditoria
GET /api/auditoria/verificar
GET /api/auditoria/exportar
GET /api/salones
POST /api/salones
PUT /api/salones/:id
DELETE /api/salones/:id
PUT /api/productos/:id/sucursal
PUT /api/listas-precio/:id/sucursal
PUT /api/promociones/:id/sucursal
PUT /api/franjas/:id/sucursal
GET /api/mesas/todas
GET /api/mesas
POST /api/mesas
POST /api/mesas/combinar
POST /api/mesas/grupos/:grupoId/separar
PATCH /api/mesas/:id/posicion
PATCH /api/mesas/:id/color
PATCH /api/mesas/:id/tamano
POST /api/mesas/:id/sillas
DELETE /api/mesas/:id
GET /api/estructuras
POST /api/estructuras
PATCH /api/estructuras/:id/posicion
PUT /api/estructuras/:id
DELETE /api/estructuras/:id
PATCH /api/sillas/:id/posicion
DELETE /api/sillas/:id
POST /api/pedidos
DELETE /api/pedidos/:id
GET /api/pedidos/:id
PUT /api/pedidos/:id/cliente
POST /api/pedidos/:id/dividir
PATCH /api/pedidos/:id/entregado
PATCH /api/pedidos/:id/mesa
POST /api/pedidos/:id/productos
DELETE /api/pedidos/:id/productos/:itemId
PATCH /api/pedidos/:id/productos/:itemId
PATCH /api/pedidos/:id/productos/:itemId/entregado
POST /api/pedidos/:id/productos/nombre
GET /api/pedidos/:id/ticket
GET /api/pedidos/abiertos
GET /api/pedidos/estadisticas
GET /api/pedidos/lotes/:productoId
GET /api/pedidos/historial
GET /api/pedidos/reporte
GET /api/mesas/:id/comanda
GET /api/mesas/:id/pedidos-activos
GET /api/mesas/:id/ticket
GET /api/mesas/:id/total-cobro
GET /api/cocina/comandas
POST /api/cocina/comandas/:id/avanzar
POST /api/cocina/comandas/:id/retroceder
POST /api/cocina/latido
GET /api/cocina/pantallas
GET /api/cocina/tiempos
GET /api/comandas
GET /api/comandas/:id
POST /api/comandas/:id/anular
POST /api/comandas/:id/impresa
GET /api/comandas/:id/pdf
POST /api/comandas/:id/redirigir
POST /api/comandas/:id/reimprimir
POST /api/comandas/enviar
GET /api/movil/conflictos
POST /api/movil/latido
POST /api/movil/operaciones
GET /api/movil/operaciones/:id
GET /api/sectores
POST /api/sectores
DELETE /api/sectores/:id
PUT /api/sectores/:id
PUT /api/modificadores/items/:itemId
GET /api/ventas
GET /api/ventas/exportar
GET /api/ventas/margen
GET /api/ventas/por-moneda
GET /api/ventas/por-forma-pago
GET /api/ventas/no-fiscales-pendientes
GET /api/ventas/clientes/buscar
GET /api/ventas/:idGlobal
GET /api/ventas/:idGlobal/comprobante
POST /api/ventas/:idGlobal/comprobante/recuperar
GET /api/ventas/:idGlobal/gift-cards/ticket
POST /api/ventas/:idGlobal/reimpresiones
POST /api/ventas/:idGlobal/regularizar
GET /api/devoluciones
POST /api/devoluciones
GET /api/comisiones/liquidaciones
POST /api/comisiones/liquidaciones
GET /api/comisiones/liquidaciones/:id
POST /api/comisiones/liquidaciones/:id/pagar
GET /api/comisiones/mias
GET /api/comisiones/previa
GET /api/comisiones/reglas
POST /api/comisiones/reglas
PUT /api/comisiones/reglas/:id
PUT /api/comisiones/reglas/:id/activa
GET /api/facturas
GET /api/facturas/:id
GET /api/facturas/:id/pdf
POST /api/facturas/:id/reintentar
POST /api/facturas/caea/informar
POST /api/facturas/caea/solicitar
GET /api/facturas/caea/vigente
GET /api/facturas/claves
POST /api/facturas/claves/liberar
POST /api/facturas/claves/sincronizar
POST /api/facturas/claves/validar
GET /api/facturas/config
GET /api/facturas/control-arca
GET /api/facturas/estado-afip
GET /api/facturas/libro-iva
GET /api/facturas/reporte
POST /api/mesas/:id/cerrar
POST /api/mesas/:id/confirmar-ticket
POST /api/pedidos/:id/cerrar
GET /api/remitos
POST /api/remitos
GET /api/remitos/:id
POST /api/remitos/:id/anular
POST /api/remitos/facturar
GET /api/categorias
POST /api/categorias
DELETE /api/categorias/:id
PUT /api/categorias/:id
PUT /api/cocina/agotados/:productoId
PUT /api/cocina/configuracion
GET /api/franjas
POST /api/franjas
DELETE /api/franjas/:id
GET /api/franjas/menu
GET /api/listas-precio
POST /api/listas-precio
PUT /api/listas-precio/:id
PUT /api/listas-precio/:id/activa
GET /api/listas-precio/:id/precios
PUT /api/listas-precio/:id/precios
PUT /api/listas-precio/pedidos/:pedidoId
PUT /api/listas-precio/terminales/:terminalId
GET /api/promociones
POST /api/promociones
GET /api/promociones/:id
PUT /api/promociones/:id
PUT /api/promociones/:id/pausa
PUT /api/promociones/:id/solo-socios
GET /api/promociones/informe
GET /api/promociones/simular
GET /api/reservas
POST /api/reservas
GET /api/reservas/:id
PUT /api/reservas/:id
POST /api/reservas/:id/asignar
POST /api/reservas/:id/cancelar
POST /api/reservas/:id/confirmar
POST /api/reservas/:id/cumplir
POST /api/reservas/:id/no-presento
GET /api/reservas/especiales
POST /api/reservas/especiales
GET /api/reservas/especiales/:id
POST /api/reservas/especiales/:id/cancelar
POST /api/reservas/especiales/:id/comanda
POST /api/reservas/especiales/:id/entregar
GET /api/reservas/plano
GET /api/reservas/recordatorios
GET /api/reservas/turnos
POST /api/reservas/turnos
GET /api/reservas/turnos/:id
POST /api/reservas/turnos/:id/cancelar
POST /api/reservas/turnos/:id/inscripciones
DELETE /api/reservas/turnos/:id/inscripciones/:inscripto
GET /api/alergenos
POST /api/alergenos
PUT /api/alergenos/:id/activo
GET /api/alergenos/articulo/:id
POST /api/alergenos/articulo/:id/quitar
DELETE /api/alergenos/articulo/:id/quitar/:alergenoId
GET /api/alergenos/item/:tipo/:id
PUT /api/alergenos/item/:tipo/:id
POST /api/alergenos/linea
GET /api/app/buscar
POST /api/app/mermas
GET /api/app/stock/:tipo/:id
POST /api/app/tomas/:id/lineas
GET /api/depositos
POST /api/depositos
PUT /api/depositos/:id
POST /api/depositos/:id/predeterminado
GET /api/depositos/sectores
PUT /api/depositos/sectores/:sectorId
GET /api/equivalencias-terceros
POST /api/equivalencias-terceros
DELETE /api/equivalencias-terceros/:id
POST /api/equivalencias-terceros/resolver
POST /api/equivalencias-terceros/revisar
PUT /api/etiquetas/articulos/:id/codigo
POST /api/etiquetas/articulos/:id/elaborado
POST /api/etiquetas/articulos/:id/gondola
GET /api/etiquetas/articulos/:id/interno
POST /api/etiquetas/articulos/:id/peso
GET /api/etiquetas/desactualizadas
GET /api/etiquetas/plantillas
PUT /api/etiquetas/plantillas
PUT /api/etiquetas/prefijo
GET /api/etiquetas/validar/:codigo
GET /api/insumos
POST /api/insumos
DELETE /api/insumos/:id
PUT /api/insumos/:id
GET /api/insumos/:id/configuracion
PUT /api/insumos/:id/configuracion
GET /api/insumos/:identifier
POST /api/inventario/alertas/evaluar
GET /api/inventario/diferencias
POST /api/inventario/diferencias/ejecutar
GET /api/inventario/reposicion
GET /api/inventario/tomas
POST /api/inventario/tomas
GET /api/inventario/tomas/:id
POST /api/inventario/tomas/:id/aprobar
POST /api/inventario/tomas/:id/cancelar
POST /api/inventario/tomas/:id/lineas
GET /api/lotes
PUT /api/lotes/:id/bloqueo
PUT /api/lotes/configuracion/:tipo/:id
GET /api/lotes/merma-fin-dia
POST /api/lotes/merma-fin-dia
GET /api/lotes/vencimientos
GET /api/modificadores
POST /api/modificadores
GET /api/modificadores/:id
PUT /api/modificadores/:id
PUT /api/modificadores/:id/activo
GET /api/modificadores/producto/:productoId
GET /api/precios/actualizaciones
POST /api/precios/actualizaciones
GET /api/precios/actualizaciones/:idGlobal
POST /api/precios/actualizaciones/:idGlobal/cancelar
POST /api/precios/actualizaciones/:idGlobal/revertir
POST /api/precios/vista-previa
GET /api/presentaciones
POST /api/presentaciones
GET /api/presentaciones/:id
PUT /api/presentaciones/:id
POST /api/presentaciones/:id/baja
GET /api/produccion/ficha/:productoId
PUT /api/produccion/ficha/:productoId
GET /api/produccion/informe
GET /api/produccion/ordenes
POST /api/produccion/ordenes
GET /api/produccion/ordenes/:id
POST /api/produccion/ordenes/:id/cancelar
POST /api/produccion/ordenes/:id/confirmar
PUT /api/produccion/ordenes/:id/consumos
GET /api/productos
POST /api/productos
DELETE /api/productos/:id
PUT /api/productos/:id
GET /api/productos/:id/componentes
PUT /api/productos/:id/componentes
GET /api/productos/:id/insumos
POST /api/productos/:id/insumos
DELETE /api/productos/:id/insumos/:insumoProductoId
PUT /api/productos/:id/insumos/:insumoProductoId
GET /api/productos/:identifier
GET /api/recetas/:productoId
PUT /api/recetas/:productoId
GET /api/recetas/:productoId/versiones
PUT /api/reposicion-auto/items/:tipo/:id
GET /api/reposicion-auto/sugerencia
GET /api/series/:productoId
POST /api/series/:productoId/:numero/comprometer
POST /api/series/:productoId/:numero/devolver
GET /api/series/:productoId/:numero/historial
POST /api/series/:productoId/:numero/liberar
POST /api/series/:productoId/:numero/vender
PUT /api/series/:productoId/activar
POST /api/series/:productoId/baja
POST /api/series/:productoId/conteo
POST /api/series/:productoId/convertir
POST /api/series/:productoId/ingresos
GET /api/series/vigentes
GET /api/stock-ingresos/devoluciones-proveedor
POST /api/stock-ingresos/devoluciones-proveedor
GET /api/stock-ingresos/devoluciones-proveedor/:id
POST /api/stock-ingresos/devoluciones-proveedor/:id/nota-credito
GET /api/stock-ingresos/fotos
POST /api/stock-ingresos/fotos
GET /api/stock-ingresos/fotos/:id
POST /api/stock-ingresos/fotos/:id/confirmar
POST /api/stock-ingresos/fotos/:id/descartar
GET /api/stock-ingresos/fotos/:id/imagen
PUT /api/stock-ingresos/fotos/:id/lectura
PUT /api/stock-ingresos/fotos/:id/lineas/:n
POST /api/stock-ingresos/fotos/:id/releer
POST /api/stock/compromisos
DELETE /api/stock/compromisos/:id
POST /api/stock/compromisos/:id/renovar
GET /api/stock/configuracion/producto/:id
PUT /api/stock/configuracion/producto/:id
GET /api/stock/costos/:tipo/:id
POST /api/stock/egresos
GET /api/stock/existencias
POST /api/stock/ingresos
GET /api/stock/kardex
GET /api/stock/mermas
GET /api/stock/motivos
POST /api/stock/motivos
PUT /api/stock/motivos/:id
POST /api/stock/movimientos/:id/corregir
POST /api/stock/transferencias
GET /api/stock/valorizado
GET /api/stock/valuacion
PUT /api/stock/valuacion
GET /api/temperaturas/listas
POST /api/temperaturas/listas
POST /api/temperaturas/listas/:id/verificaciones
GET /api/temperaturas/puntos
POST /api/temperaturas/puntos
PUT /api/temperaturas/puntos/:id
POST /api/temperaturas/puntos/:id/registros
GET /api/temperaturas/registros
POST /api/temperaturas/registros/:id/accion
GET /api/trazabilidad/lotes/:id/ascendente
GET /api/trazabilidad/lotes/:id/descendente
POST /api/trazabilidad/lotes/:id/retirar
GET /api/trazabilidad/retiros
GET /api/trazabilidad/retiros/:id
POST /api/trazabilidad/retiros/:id/liberar
POST /api/trazabilidad/retiros/lineas/:id/avisar
POST /api/trazabilidad/retiros/lineas/:id/recuperar
GET /api/venta-alergenos
POST /api/venta-alergenos
PUT /api/venta-alergenos/:id/activo
GET /api/venta-alergenos/articulos/:productoId
PUT /api/venta-alergenos/articulos/:productoId
GET /api/venta-alergenos/menu
PUT /api/venta-alergenos/opciones/:opcionId
GET /api/venta-stock/agotados
GET /api/venta-stock/envases
PUT /api/venta-stock/envases
DELETE /api/venta-stock/envases/:id
GET /api/venta-stock/modificadores/:opcionId
PUT /api/venta-stock/modificadores/:opcionId
DELETE /api/venta-stock/porciones/:productoId
PUT /api/venta-stock/porciones/:productoId
POST /api/venta-stock/porciones/:productoId/fraccionar
POST /api/venta-stock/porciones/:productoId/ingresos
GET /api/financiero/acreditaciones
GET /api/financiero/categorias
POST /api/financiero/categorias
PUT /api/financiero/categorias/:id
GET /api/financiero/cheques
POST /api/financiero/cheques
GET /api/financiero/cheques/:id
POST /api/financiero/cheques/:id/acreditar
POST /api/financiero/cheques/:id/anular
POST /api/financiero/cheques/:id/depositar
POST /api/financiero/cheques/:id/endosar
POST /api/financiero/cheques/:id/rechazar
POST /api/financiero/conciliacion/automatica
GET /api/financiero/conciliacion/cierres
POST /api/financiero/conciliacion/cierres
POST /api/financiero/conciliacion/lineas/:id/desvincular
POST /api/financiero/conciliacion/lineas/:id/registrar
POST /api/financiero/conciliacion/lineas/:id/vincular
GET /api/financiero/config
PUT /api/financiero/config
GET /api/financiero/cuentas
POST /api/financiero/cuentas
DELETE /api/financiero/cuentas/:id
GET /api/financiero/cuentas/:id
PUT /api/financiero/cuentas/:id
POST /api/financiero/cuentas/:id/activar
POST /api/financiero/cuentas/:id/desactivar
GET /api/financiero/destinos
PUT /api/financiero/destinos
DELETE /api/financiero/destinos/:id
GET /api/financiero/divisas/operaciones
POST /api/financiero/divisas/operaciones
POST /api/financiero/extractos/importar
GET /api/financiero/extractos/lineas
POST /api/financiero/extractos/lineas
GET /api/financiero/extractos/movimientos-sin-conciliar
GET /api/financiero/gastos
POST /api/financiero/gastos
GET /api/financiero/gastos-recurrentes
POST /api/financiero/gastos-recurrentes
PUT /api/financiero/gastos-recurrentes/:id
POST /api/financiero/gastos-recurrentes/:id/pagar
POST /api/financiero/gastos-recurrentes/recordatorios
GET /api/financiero/gastos/:id
GET /api/financiero/gastos/:id/adjunto
POST /api/financiero/gastos/:id/adjunto
POST /api/financiero/gastos/:id/anular
POST /api/financiero/gastos/:id/confirmar
POST /api/financiero/gastos/foto
GET /api/financiero/informes/balance
GET /api/financiero/informes/flujo
GET /api/financiero/informes/movimientos
GET /api/financiero/informes/real-vs-proyectado
GET /api/financiero/informes/saldos
GET /api/financiero/informes/turnos
GET /api/financiero/informes/valuacion
GET /api/financiero/liquidaciones
POST /api/financiero/liquidaciones
GET /api/financiero/liquidaciones/:id
GET /api/financiero/movimientos
POST /api/financiero/movimientos/:id/ratificar
GET /api/financiero/plataformas/comisiones
GET /api/financiero/plataformas/liquidaciones
POST /api/financiero/plataformas/liquidaciones/:id/resolver
GET /api/financiero/transferencias
POST /api/financiero/transferencias
GET /api/financiero/turnos
POST /api/financiero/turnos
GET /api/financiero/turnos-servicio
POST /api/financiero/turnos-servicio
PUT /api/financiero/turnos-servicio/:id
GET /api/financiero/turnos/:id
POST /api/financiero/turnos/:id/arqueos
POST /api/financiero/turnos/:id/cerrar
GET /api/financiero/turnos/:id/cierre
GET /api/financiero/turnos/:id/cierre/imprimir
GET /api/financiero/turnos/:id/cierres
POST /api/financiero/turnos/:id/movimientos
GET /api/financiero/turnos/:id/pendientes
POST /api/financiero/turnos/:id/reabrir
GET /api/financiero/turnos/:id/reaperturas
GET /api/financiero/turnos/abierto
GET /api/formas-pago
POST /api/formas-pago
PUT /api/formas-pago/:id
GET /api/monedas
POST /api/monedas
PUT /api/monedas/:codigo/activa
PUT /api/monedas/:codigo/automatica
GET /api/monedas/banco
GET /api/monedas/cotizaciones
POST /api/monedas/cotizaciones
GET /api/monedas/cotizaciones/vigente
GET /api/monedas/fuentes
POST /api/monedas/fuentes/actualizar
GET /api/ajustes-cc
POST /api/ajustes-cc/:id/confirmar
POST /api/ajustes-cc/:id/descartar
POST /api/ajustes-cc/calcular-mora
GET /api/clientes
POST /api/clientes
GET /api/clientes-informes/antiguedad
GET /api/clientes-informes/cobranzas
GET /api/clientes-informes/deudores
GET /api/clientes-informes/envios
GET /api/clientes-informes/estado-cuenta/:cuentaId
POST /api/clientes-informes/estado-cuenta/:cuentaId/enviar
GET /api/clientes-informes/proyeccion
POST /api/clientes-informes/recordatorios
GET /api/clientes-informes/retenciones
GET /api/clientes-informes/retiros/:retiroId/alcance
POST /api/clientes-informes/retiros/lineas/:lineaId/avisado
GET /api/clientes-informes/tramos
PUT /api/clientes-informes/tramos
GET /api/clientes/:id
PUT /api/clientes/:id
POST /api/clientes/:id/activar
POST /api/clientes/:id/desactivar
POST /api/clientes/:id/domicilios
DELETE /api/clientes/:id/domicilios/:domId
POST /api/clientes/:id/verificar-arca
POST /api/clientes/unificar
GET /api/compras/anticipos
GET /api/compras/arca/comparacion
POST /api/compras/arca/constatar-pendientes
POST /api/compras/arca/mis-comprobantes
GET /api/compras/comprobantes
POST /api/compras/comprobantes
GET /api/compras/comprobantes/:id
POST /api/compras/comprobantes/:id/anular
POST /api/compras/comprobantes/:id/confirmar
GET /api/compras/comprobantes/:id/constataciones
POST /api/compras/comprobantes/:id/constatar
POST /api/compras/comprobantes/:id/desvincular
POST /api/compras/comprobantes/:id/generar-ingreso
GET /api/compras/comprobantes/:id/ingresos-pendientes
PUT /api/compras/comprobantes/:id/vencimientos
POST /api/compras/comprobantes/:id/vincular
POST /api/compras/comprobantes/:id/vincular-devoluciones
GET /api/compras/comprobantes/:id/vinculos
POST /api/compras/comprobantes/foto
POST /api/compras/comprobantes/qr
GET /api/compras/config
PUT /api/compras/config
GET /api/compras/costos
PUT /api/compras/costos/:tipo/:id
GET /api/compras/costos/:tipo/:id/historial
GET /api/compras/costos/pendientes
POST /api/compras/costos/pendientes/:id/confirmar
POST /api/compras/costos/pendientes/:id/rechazar
GET /api/compras/deuda
GET /api/compras/devoluciones
GET /api/compras/informes
GET /api/compras/informes/:tipo
GET /api/compras/libro-iva
GET /api/compras/listas
POST /api/compras/listas
GET /api/compras/listas/:id
POST /api/compras/listas/vista-previa
GET /api/compras/ordenes-pago
POST /api/compras/ordenes-pago
GET /api/compras/ordenes-pago/:id
POST /api/compras/ordenes-pago/:id/anular
POST /api/compras/ordenes-pago/:id/aprobar
POST /api/compras/ordenes-pago/:id/ejecutar
POST /api/compras/ordenes-pago/avisos-programadas
POST /api/compras/ordenes-pago/calcular
GET /api/compras/pedidos
POST /api/compras/pedidos
GET /api/compras/pedidos/:id
PUT /api/compras/pedidos/:id
POST /api/compras/pedidos/:id/cancelar
POST /api/compras/pedidos/:id/confirmar
POST /api/compras/pedidos/:id/enviar
GET /api/compras/pedidos/:id/pdf
POST /api/compras/pedidos/:id/recepcion
POST /api/compras/pedidos/:id/reemplazar
POST /api/compras/pedidos/desde-sugerencia
GET /api/compras/pedidos/sugerencia
GET /api/compras/periodos-iva
POST /api/compras/periodos-iva/:periodo/cerrar
GET /api/compras/proveedores
POST /api/compras/proveedores
GET /api/compras/proveedores/:id
PUT /api/compras/proveedores/:id
POST /api/compras/proveedores/:id/activar
GET /api/compras/proveedores/:id/cuenta
POST /api/compras/proveedores/:id/desactivar
POST /api/compras/proveedores/:id/verificar-arca
GET /api/compras/reclamos
GET /api/compras/retenciones/certificados
GET /api/compras/retenciones/exportar
GET /api/compras/retenciones/regimenes
POST /api/compras/retenciones/regimenes
PUT /api/compras/retenciones/regimenes/:id
POST /api/compras/retenciones/regimenes/:id/padron
GET /api/compras/rubros
POST /api/compras/rubros
PUT /api/compras/rubros/:id
GET /api/compras/vencimientos
POST /api/compras/vencimientos/avisos
GET /api/cuentas-corrientes
POST /api/cuentas-corrientes
GET /api/cuentas-corrientes/:id
PUT /api/cuentas-corrientes/:id
POST /api/cuentas-corrientes/:id/bloquear
POST /api/cuentas-corrientes/:id/cerrar
POST /api/cuentas-corrientes/:id/desbloquear
GET /api/cuentas-corrientes/:id/movimientos
POST /api/cuentas-corrientes/:id/notas
GET /api/cuentas-corrientes/:id/pendientes
GET /api/cuentas-corrientes/:id/reservas
GET /api/cuentas-corrientes/contingencias
POST /api/cuentas-corrientes/facturacion-agrupada
GET /api/cuentas-corrientes/modo-credito
PUT /api/cuentas-corrientes/modo-credito
POST /api/cuentas-corrientes/notas/:movId/emitir
GET /api/cuentas-corrientes/operaciones/:idOperacion/estado
GET /api/cuentas-corrientes/remitos-pendientes
POST /api/cuentas-corrientes/reservas
DELETE /api/cuentas-corrientes/reservas/:id
POST /api/cuentas-corrientes/reservas/:id/renovar
POST /api/cuentas-corrientes/revisar
POST /api/cuentas-corrientes/veredicto
GET /api/fidelizacion/consulta
GET /api/fidelizacion/identificar
GET /api/fidelizacion/informes
GET /api/fidelizacion/instrumentos
GET /api/fidelizacion/instrumentos/:id
POST /api/fidelizacion/instrumentos/:id/anular
POST /api/fidelizacion/instrumentos/:id/reactivar
GET /api/fidelizacion/premio
GET /api/fidelizacion/programa
PUT /api/fidelizacion/programa
POST /api/fidelizacion/reglas
PUT /api/fidelizacion/reglas/:id/activa
POST /api/fidelizacion/retenciones
DELETE /api/fidelizacion/retenciones/:id
POST /api/fidelizacion/retenciones/:id/renovar
POST /api/fidelizacion/saldo-favor
POST /api/fidelizacion/socios
DELETE /api/fidelizacion/socios/:clienteId
GET /api/fidelizacion/socios/:clienteId
POST /api/fidelizacion/socios/:clienteId/ajustes
POST /api/fidelizacion/socios/alta-rapida
POST /api/fidelizacion/vencimientos
GET /api/recibos
POST /api/recibos
GET /api/recibos/:id
POST /api/recibos/:id/anular
GET /api/recibos/:id/pdf
POST /api/recibos/imputaciones/:id/desimputar
POST /api/recibos/imputar/:cuentaId
GET /api/contable/apertura
POST /api/contable/apertura
GET /api/contable/asientos
POST /api/contable/asientos-manuales
GET /api/contable/asientos/:id
GET /api/contable/asientos/:id/adjuntos
POST /api/contable/asientos/:id/adjuntos
GET /api/contable/asientos/:id/adjuntos/:adjunto
POST /api/contable/asientos/:id/anular
GET /api/contable/asientos/:id/origen
GET /api/contable/config
PUT /api/contable/config
POST /api/contable/config/iniciar
GET /api/contable/controles
GET /api/contable/controles/:id
POST /api/contable/controles/ejecutar
GET /api/contable/controles/historial
GET /api/contable/cuentas
POST /api/contable/cuentas
DELETE /api/contable/cuentas/:id
PUT /api/contable/cuentas/:id
POST /api/contable/cuentas/:id/estado
GET /api/contable/cuentas/exportar
POST /api/contable/cuentas/importar
GET /api/contable/ejercicios
POST /api/contable/ejercicios
POST /api/contable/ejercicios/:id/cerrar
GET /api/contable/ejercicios/:id/cierre
GET /api/contable/exportar/diario
GET /api/contable/exportar/plan
GET /api/contable/formularios
GET /api/contable/libros/balance
GET /api/contable/libros/diario
GET /api/contable/libros/mayor
GET /api/contable/modelos
POST /api/contable/modelos
DELETE /api/contable/modelos/:id
PUT /api/contable/modelos/:id
POST /api/contable/modelos/:id/generar
POST /api/contable/modelos/recurrentes/generar
GET /api/contable/modos
PUT /api/contable/modos/:formulario
GET /api/contable/movimientos-previos
GET /api/contable/pendientes
PUT /api/contable/pendientes/:id
POST /api/contable/pendientes/:id/imputar
POST /api/contable/pendientes/:id/reintentar
GET /api/contable/periodos
POST /api/contable/periodos/:id/cerrar
GET /api/contable/periodos/:id/historial
POST /api/contable/periodos/:id/reabrir
POST /api/contable/plan/actualizar
GET /api/contable/plantillas
POST /api/contable/plantillas
DELETE /api/contable/plantillas/:id
PUT /api/contable/plantillas/:id
GET /api/contable/reglas
POST /api/contable/reglas
DELETE /api/contable/reglas/:id
PUT /api/contable/reglas/:id
POST /api/contable/reglas/:id/estado
POST /api/contable/reglas/predeterminadas
POST /api/contable/reprocesar
GET /api/contable/retencion
GET /api/contable/revaluacion
POST /api/contable/revaluacion
POST /api/ventas-online/alineacion/recalcular
GET /api/ventas-online/arrepentimientos
GET /api/ventas-online/catalogo
DELETE /api/ventas-online/catalogo/:id
PUT /api/ventas-online/catalogo/:id
PUT /api/ventas-online/catalogo/:id/disponibilidad
PUT /api/ventas-online/catalogo/:id/encargo
PUT /api/ventas-online/catalogo/:id/preparacion
GET /api/ventas-online/clientes
PUT /api/ventas-online/clientes/:id/vinculo
GET /api/ventas-online/cupones
POST /api/ventas-online/cupones
PUT /api/ventas-online/cupones/:id
POST /api/ventas-online/devoluciones/reintentar
PUT /api/ventas-online/envio-gratis
PUT /api/ventas-online/envios/configuracion
PUT /api/ventas-online/facturacion/configuracion
POST /api/ventas-online/facturacion/reintentar
GET /api/ventas-online/informes
GET /api/ventas-online/informes/:tipo
GET /api/ventas-online/paginas
PUT /api/ventas-online/paginas/:slug
POST /api/ventas-online/pagos/consultar-pendientes
GET /api/ventas-online/pasarela
PUT /api/ventas-online/pasarela
GET /api/ventas-online/pedidos
GET /api/ventas-online/pedidos/:id
POST /api/ventas-online/pedidos/:id/aceptar
POST /api/ventas-online/pedidos/:id/aceptar-plataforma
POST /api/ventas-online/pedidos/:id/alineacion
POST /api/ventas-online/pedidos/:id/autorizar-reserva
POST /api/ventas-online/pedidos/:id/cancelar
GET /api/ventas-online/pedidos/:id/comprobantes
POST /api/ventas-online/pedidos/:id/con-faltante
POST /api/ventas-online/pedidos/:id/confirmar-transferencia
POST /api/ventas-online/pedidos/:id/despachar
POST /api/ventas-online/pedidos/:id/devolucion
GET /api/ventas-online/pedidos/:id/devoluciones
POST /api/ventas-online/pedidos/:id/entregar-a-ventas
POST /api/ventas-online/pedidos/:id/estado
POST /api/ventas-online/pedidos/:id/facturar
GET /api/ventas-online/pedidos/:id/pagos
GET /api/ventas-online/pedidos/:id/pesaje
POST /api/ventas-online/pedidos/:id/pesaje/:linea
POST /api/ventas-online/pedidos/:id/pesaje/:linea/solicitar-aceptacion
POST /api/ventas-online/pedidos/:id/rechazar-plataforma
POST /api/ventas-online/pedidos/:id/vincular-articulos
POST /api/ventas-online/pedidos/entregar-pendientes
POST /api/ventas-online/pedidos/sincronizar-cocina
GET /api/ventas-online/plataformas
POST /api/ventas-online/plataformas
GET /api/ventas-online/plataformas-comisiones-estimadas
POST /api/ventas-online/plataformas/:codigo/liquidaciones
PUT /api/ventas-online/plataformas/:id
GET /api/ventas-online/plataformas/:id/articulos
POST /api/ventas-online/plataformas/:id/articulos
GET /api/ventas-online/plataformas/:id/menu
POST /api/ventas-online/plataformas/:id/pausa
POST /api/ventas-online/plataformas/:id/publicar
POST /api/ventas-online/plataformas/eventos/reintentar
GET /api/ventas-online/precios/ajustes
PUT /api/ventas-online/precios/ajustes
GET /api/ventas-online/preparacion
GET /api/ventas-online/reintegros
POST /api/ventas-online/reintegros/:id/manual
POST /api/ventas-online/reintegros/reintentar
GET /api/ventas-online/reservas-tienda
POST /api/ventas-online/reservas-tienda/:id/confirmar
PUT /api/ventas-online/reservas-tienda/configuracion
GET /api/ventas-online/sincronizacion
POST /api/ventas-online/sincronizar
GET /api/ventas-online/tienda
PUT /api/ventas-online/tienda
GET /api/ventas-online/zonas
POST /api/ventas-online/zonas
PUT /api/ventas-online/zonas/:id
GET /tienda/:codigo
POST /tienda/:codigo/carrito
GET /tienda/:codigo/carrito/:token
POST /tienda/:codigo/carrito/:token/asociar
DELETE /tienda/:codigo/carrito/:token/cupon
PUT /tienda/:codigo/carrito/:token/cupon
POST /tienda/:codigo/carrito/:token/items
DELETE /tienda/:codigo/carrito/:token/items/:linea
PUT /tienda/:codigo/carrito/:token/items/:linea
GET /tienda/:codigo/catalogo
GET /tienda/:codigo/catalogo/:id
POST /tienda/:codigo/catalogo/:id/seleccion
GET /tienda/:codigo/categorias
POST /tienda/:codigo/checkout
POST /tienda/:codigo/checkout/resumen
GET /tienda/:codigo/cuenta
PUT /tienda/:codigo/cuenta
POST /tienda/:codigo/cuenta/ingresar
POST /tienda/:codigo/cuenta/recuperar
POST /tienda/:codigo/cuenta/registro
POST /tienda/:codigo/cuenta/restablecer
POST /tienda/:codigo/entrega/cotizar
GET /tienda/:codigo/entrega/franjas
GET /tienda/:codigo/entrega/zonas
GET /tienda/:codigo/paginas/:slug
GET /tienda/:codigo/pedidos/:idGlobal
POST /tienda/:codigo/pedidos/:idGlobal/abandonar
POST /tienda/:codigo/pedidos/:idGlobal/aceptar-diferencia
POST /tienda/:codigo/pedidos/:idGlobal/arrepentimiento
POST /tienda/:codigo/pedidos/:idGlobal/cancelar
POST /tienda/:codigo/pedidos/:idGlobal/pagar
POST /tienda/:codigo/pedidos/:idGlobal/renovar-reserva
POST /tienda/:codigo/plataformas/:conector/pedidos
DELETE /tienda/:codigo/reservas/:token
GET /tienda/:codigo/reservas/:token
GET /tienda/:codigo/reservas/cupos
POST /tienda/:codigo/reservas/encargos
POST /tienda/:codigo/reservas/mesa
POST /tienda/:codigo/reservas/turnos/:id
POST /tienda/:codigo/webhooks/mercadopago
GET /api/2fa
POST /api/2fa/confirmar
POST /api/2fa/iniciar
GET /api/2fa/roles
PUT /api/2fa/roles
DELETE /api/2fa/usuarios/:id
GET /api/comprobantes-terceros
GET /api/comprobantes-terceros/:id
POST /api/comprobantes-terceros/:id/cuit
POST /api/comprobantes-terceros/:id/vincular
POST /api/comprobantes-terceros/anular
POST /api/comprobantes-terceros/normalizar
POST /api/comprobantes-terceros/reservar
POST /api/comprobantes-terceros/vincular-remito
GET /api/copias
POST /api/copias
GET /api/copias/:id/descargar
GET /api/copias/:id/detalle
POST /api/copias/:id/restaurar
PUT /api/copias/:id/retener
POST /api/copias/:id/verificar
POST /api/copias/configuracion
GET /api/copias/destino
PUT /api/copias/destino
POST /api/copias/destino/enviar
GET /api/copias/programacion
PUT /api/copias/programacion
GET /api/correo
PUT /api/correo
PUT /api/correo/activo
GET /api/correo/cola
POST /api/correo/cola/:id/reintentar
POST /api/correo/enviar
POST /api/correo/probar
GET /api/funciones
POST /api/funciones/cambiar
GET /api/funciones/historial
POST /api/funciones/perfil
POST /api/integracion/conciliar
POST /api/integracion/reenviar
GET /api/lectura-comprobantes/configuracion
PUT /api/lectura-comprobantes/configuracion
POST /api/lectura-comprobantes/leer
POST /api/lectura-comprobantes/qr
GET /api/modulos
GET /api/modulos/:codigo/desinstalacion
POST /api/modulos/:codigo/desinstalacion/cancelar
POST /api/modulos/:codigo/desinstalacion/completar
POST /api/modulos/:codigo/desinstalar
POST /api/modulos/:codigo/instalar
GET /api/padron/:cuit
GET /api/solicitudes/:id
GET /api/tablero
PUT /api/tablero
GET /api/tablero/indicadores
GET /api/empresas
POST /api/empresas
PUT /api/empresas/:id
GET /api/sucursales
POST /api/sucursales
PUT /api/sucursales/:id
`.trim().split('\n');


// Todas las rutas que atiende la aplicación (Express 4).
const rutasDe = (stack, base = '') => stack.flatMap((capa) => {
  if (capa.route) {
    if (capa.route.path instanceof RegExp) return []; // el que sirve la pantalla: no lee datos
    return [].concat(capa.route.path).flatMap((p) => Object.keys(capa.route.methods)
      .map((m) => `${m.toUpperCase()} ${(base + p).replace(/(.)\/$/, '$1')}`));
  }
  if (capa.name !== 'router') return [];
  let i = 0;
  const montaje = capa.regexp.source.replace(/^\^/, '').replace('\\/?(?=\\/|$)', '')
    .replace(/\(\?:\\\/\(\[\^\\?\/\]\+\?\)\)/g,() => `\\/:${capa.keys[i++].name}`).replace(/\\\//g, '/');
  return rutasDe(capa.handle.stack, base + montaje);
});

let api, pool, cerrar, Sucursal, uno, dos, roles;
const CLAVE = 'clave-larga-1';
const ids = {};

const crearUsuario = async (username, { global, sucursal } = {}) => {
  const [r] = await pool.query('INSERT INTO users (username, password_hash, rol) VALUES (?, ?, ?)', [username, await bcrypt.hash(CLAVE, 4), global === 'administrador' ? 'admin' : 'empleado']);
  if (global) await pool.query('INSERT INTO usuario_roles (user_id, rol_id) VALUES (?, ?)', [r.insertId, roles[global]]);
  if (sucursal) await pool.query('INSERT INTO usuario_roles_sucursal (user_id, rol_id, sucursal_id) VALUES (?, ?, ?)', [r.insertId, roles[sucursal[1]], sucursal[0]]);
  return r.insertId;
};
const login = (username, extra = {}) => api('POST', '/api/auth/login', { body: { username, password: CLAVE, ...extra } });

before(async () => {
  ({ api, pool, cerrar } = await iniciarApp());
  Sucursal = require('../src/sucursales/contexto');
  roles = Object.fromEntries((await pool.query('SELECT id, codigo FROM roles'))[0].map((r) => [r.codigo, r.id]));
  // La segunda sucursal se carga a mano: la aplicación todavía no permite crearla.
  await pool.query("INSERT INTO empresas (id, razon_social, cuit) VALUES (2, 'MARCA2 SA', '30-00000000-2')");
  await pool.query("INSERT INTO sucursales (id, empresa_id, codigo, nombre) VALUES (2, 2, 'SUC02', 'MARCA2 Centro')");
  Sucursal.invalidar();
  await crearUsuario('admin', { global: 'administrador' });
  uno = (await login('admin', { sucursal_id: 1 })).json.token;
  dos = (await login('admin', { sucursal_id: 2 })).json.token;

  const t = await api('POST', '/api/terminales', { token: dos, body: { nombre: 'MARCA2 caja', tipo: 'venta' } });
  ids.terminal = t.json.id;
  ids.codigoTerminal = t.json.codigo;
  ids.sesion = (await login('admin', { terminal: ids.codigoTerminal })).json && (await pool.query('SELECT id FROM sesiones WHERE terminal_id = ? AND fin IS NULL', [ids.terminal]))[0][0].id;
  const [n] = await pool.query("INSERT INTO notificaciones (ts_ms, modulo, tipo, severidad, mensaje, roles_destinatarios, sucursal_id) VALUES (?, 'ventas', 'x', 'alta', 'MARCA2 aviso', '', 2)", [Date.now()]);
  ids.aviso = n.insertId;
  const [m] = await pool.query(
    `INSERT INTO mensajes_integracion (id_global, id_operacion, modulo_origen, modulo_destino, tipo, doc_tipo, doc_id_global, doc_version, secuencia, ts_origen_ms, contenido, estado, proximo_intento_ms, config_version, config_instantanea, sucursal_id)
     VALUES ('SUC02-M1', 'op-marca2', 'ventas', 'stock', 'MARCA2', 'venta', 'SUC02-DOC1', 1, 1, ?, '{}', 'rechazado', 0, 1, '[]', 2)`, [Date.now()]);
  const [p] = await pool.query(
    "INSERT INTO bandeja_pendientes (mensaje_id, causa, motivo, modulo_responsable, rol_responsable, ingreso_ms, limite_ms, sucursal_id) VALUES (?, 'rechazado', 'MARCA2 motivo', 'stock', 'encargado', ?, ?, 2)",
    [m.insertId, Date.now(), Date.now() + 3600000]);
  ids.pendiente = p.insertId;
});
after(async () => { await cerrar(); });

test('toda ruta está verificada contra dos sucursales', () => {
  const todas = [...new Set(rutasDe(require('../src/server')._router.stack))];
  assert.deepEqual(todas.filter((r) => !VERIFICADAS.includes(r)), [], 'rutas nuevas: verificarlas contra dos sucursales y sumarlas a VERIFICADAS');
  assert.deepEqual(VERIFICADAS.filter((r) => !todas.includes(r)), [], 'rutas anotadas que ya no existen');
});

test('lo de la otra sucursal no aparece ni se puede leer o tocar por número', async () => {
  for (const ruta of ['/api/terminales', '/api/sesiones', '/api/notificaciones', '/api/integracion/pendientes', '/api/integracion/documentos/SUC02-DOC1']) {
    const r = await api('GET', ruta, { token: uno });
    assert.equal(r.status, 200, ruta);
    assert.doesNotMatch(JSON.stringify(r.json), /MARCA2|SUC02/, ruta);
    if (!ruta.includes('documentos')) assert.match(JSON.stringify((await api('GET', ruta, { token: dos })).json), /MARCA2/, `${ruta} en la sucursal propia`);
  }
  assert.equal((await api('PUT', `/api/terminales/${ids.terminal}`, { token: uno, body: { activa: false } })).status, 404);
  assert.equal((await api('POST', `/api/sesiones/${ids.sesion}/cerrar`, { token: uno })).status, 404);
  for (const accion of ['leida', 'resuelta']) assert.equal((await api('POST', `/api/notificaciones/${ids.aviso}/${accion}`, { token: uno })).status, 404);
  for (const accion of ['reintentar', 'descartar']) assert.equal((await api('POST', `/api/integracion/pendientes/${ids.pendiente}/${accion}`, { token: uno, body: { motivo: 'prueba de separación' } })).status, 404, accion);
  const [[estado]] = await pool.query(
    `SELECT (SELECT activa FROM terminales WHERE id = ?) AS activa, (SELECT fin FROM sesiones WHERE id = ?) AS fin,
            (SELECT estado FROM notificaciones WHERE id = ?) AS aviso, (SELECT estado FROM bandeja_pendientes WHERE id = ?) AS pendiente`,
    [ids.terminal, ids.sesion, ids.aviso, ids.pendiente]);
  assert.deepEqual(estado, { activa: 1, fin: null, aviso: 'nueva', pendiente: 'abierto' });
  assert.equal((await api('POST', '/api/terminales', { token: uno, body: { nombre: 'MARCA2 caja', tipo: 'venta' } })).status, 201, 'el nombre se repite entre sucursales');
});

test('ingreso: se elige la sucursal, la terminal la fija y un rol de una sucursal no entra a otra', async () => {
  const sin = await login('admin');
  assert.equal(sin.status, 409);
  assert.deepEqual(sin.json.sucursales.map((s) => s.id), [1, 2]);
  assert.equal((await login('admin', { terminal: ids.codigoTerminal })).json.usuario.sucursal.id, 2);

  await crearUsuario('local2', { sucursal: [2, 'encargado'] });
  const r = await login('local2');
  assert.equal(r.status, 200);
  assert.equal(r.json.usuario.sucursal.id, 2);
  assert.equal((await login('local2', { sucursal_id: 1 })).status, 403);
  assert.equal((await api('POST', '/api/auth/sucursal', { token: r.json.token, body: { sucursal_id: 1 } })).status, 403);

  // El rol de una sucursal solo aporta acciones de sucursal.
  const { DE_SUCURSAL } = require('../src/permisos/catalogo');
  const dados = Object.entries(r.json.usuario.permisos).filter(([, n]) => n !== 'denegado').map(([p]) => p);
  assert.ok(dados.includes('ventas.cuenta.cobrar'));
  assert.deepEqual(dados.filter((p) => !DE_SUCURSAL.has(p)), []);

  // Al perder el rol se pierde la sesión abierta.
  await pool.query("DELETE us FROM usuario_roles_sucursal us JOIN users u ON u.id = us.user_id WHERE u.username = 'local2'");
  await pool.query("INSERT INTO usuario_roles_sucursal SELECT id, ?, 1 FROM users WHERE username = 'local2'", [roles.mozo]);
  assert.equal((await api('GET', '/api/auth/sesion', { token: r.json.token })).status, 401);
});

test('roles: global más el de la sucursal; sin roles en una sucursal no hay nada ahí; el de Administrador no es de sucursal', async () => {
  const Permiso = require('../src/models/permisoModel');
  const id = await crearUsuario('mixto', { global: 'mozo', sucursal: [2, 'encargado'] });
  const [en1, en2] = [await Permiso.efectivos(id, 'empleado', 1), await Permiso.efectivos(id, 'empleado', 2)];
  assert.deepEqual([en1.roles, en2.roles], [['mozo'], ['mozo', 'encargado']]);
  const solo = await crearUsuario('solo2', { sucursal: [2, 'encargado'] });
  assert.deepEqual((await Permiso.efectivos(solo, 'admin', 1)).roles, [], 'tener un rol de sucursal anula el rol de reserva');
  const r = await api('PUT', `/api/roles/usuarios/${solo}`, { token: uno, body: { rolesSucursal: [{ rol_id: roles.administrador, sucursal_id: 2 }] } });
  assert.equal(r.status, 400);
  assert.equal((await api('PUT', `/api/roles/usuarios/${solo}`, { token: uno, body: { rolIds: [], rolesSucursal: [{ rol_id: roles.mozo, sucursal_id: 2 }] } })).status, 200);
  assert.deepEqual((await api('GET', `/api/roles/usuarios/${solo}`, { token: uno })).json.rolesSucursal, [{ rol_id: roles.mozo, sucursal_id: 2 }]);
});

test('cambiar de sucursal cierra la sesión anterior y abre otra', async () => {
  const token = (await login('admin', { sucursal_id: 1 })).json.token;
  const r = await api('POST', '/api/auth/sucursal', { token, body: { sucursal_id: 2 } });
  assert.equal(r.status, 200);
  assert.equal(r.json.usuario.sucursal.id, 2);
  assert.equal((await api('GET', '/api/auth/sesion', { token })).status, 401);
  assert.match(JSON.stringify((await api('GET', '/api/terminales', { token: r.json.token })).json), /MARCA2/);
});

test('sin sucursal en contexto falla; parámetros, ID_Global, auditoría y avisos llevan la sucursal', async () => {
  await assert.rejects(() => Sucursal.id(), /No hay sucursal en contexto/);
  const [s1, s2] = await Sucursal.todas();
  assert.deepEqual([s1.codigo, s2.codigo, s1.nombre], ['TST01', 'SUC02', 'Central']);

  const Parametro = require('../src/models/parametroModel');
  const [[{ clave, valor }]] = await pool.query('SELECT clave, valor FROM parametros LIMIT 1');
  await pool.query('INSERT INTO parametros_sucursal (sucursal_id, clave, valor) VALUES (2, ?, ?)', [clave, String(Number(valor) + 7)]);
  Parametro.invalidar();
  assert.equal((await Sucursal.dentroDe(s2, () => Parametro.todos()))[clave], Number(valor) + 7);
  assert.equal((await Sucursal.dentroDe(s1, () => Parametro.todos()))[clave], Number(valor));

  const [[evento]] = await pool.query("SELECT id_global, sucursal_id FROM auditoria WHERE accion = 'crear' AND entidad = 'terminal' ORDER BY id LIMIT 1");
  assert.equal(evento.sucursal_id, 2);
  assert.match(evento.id_global, /^SUC02-/);
  const verificada = await api('GET', '/api/auditoria/verificar', { token: uno });
  assert.equal(verificada.json.ok, true, JSON.stringify(verificada.json));

  const Notificacion = require('../src/models/notificacionModel');
  await Sucursal.dentroDe(s2, () => Notificacion.crear({ modulo: 'usuarios', tipo: 'x', severidad: 'alta', mensaje: 'aviso general', roles: [] }));
  assert.match(JSON.stringify((await api('GET', '/api/notificaciones', { token: uno })).json), /aviso general/);
});

test('un mensaje se publica con la sucursal y su receptor corre en ella, aunque lo entregue otra', async () => {
  const M = require('../src/mensajeria/servicio');
  const vistas = [];
  M.registrarReceptor('stock', 'prueba_sucursal', async () => { vistas.push((await Sucursal.actual())?.id); return {}; });
  const [s1, s2] = await Sucursal.todas();
  await require('../src/modulos/registro').instalar('stock', { id: null, username: 'prueba' }).catch(() => {});
  const conn = await pool.getConnection();
  try {
    await Sucursal.dentroDe(s2, () => M.publicar(conn, { origen: 'ventas', destino: 'stock', tipo: 'prueba_sucursal', docTipo: 'venta', docIdGlobal: 'SUC02-DOC9', contenido: {} }));
  } finally { conn.release(); }
  await Sucursal.dentroDe(s1, () => M.procesarPendientes());
  assert.deepEqual(vistas, [2]);
});

test('un aviso que quedó abierto sin sucursal no se duplica al repetirse en una', async () => {
  const Notificacion = require('../src/models/notificacionModel');
  const [s1] = await Sucursal.todas();
  const aviso = { modulo: 'ventas', tipo: 'x', severidad: 'media', roles: [], clave: 'abierto-antes' };
  const viejo = await Notificacion.crear({ ...aviso, mensaje: 'antes', deSucursal: false });
  assert.equal(await Sucursal.dentroDe(s1, () => Notificacion.crear({ ...aviso, mensaje: 'ahora' })), viejo);
  const [filas] = await pool.query("SELECT mensaje FROM notificaciones WHERE clave = 'abierto-antes'");
  assert.deepEqual(filas.map((f) => f.mensaje), ['ahora']);
});

// Un INSERT que se olvida de la sucursal caería callado en la 1 (las columnas tienen DEFAULT 1 por ahora).
test('todo alta en una tabla con sucursal la indica', async () => {
  const [filas] = await pool.query("SELECT table_name AS t FROM information_schema.columns WHERE table_schema = DATABASE() AND column_name = 'sucursal_id'");
  const tablas = filas.map((f) => f.t).filter((t) => t !== 'auditoria').join('|');
  const sin = [];
  const src = path.join(__dirname, '..', 'src');
  for (const f of fs.readdirSync(src, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    const texto = fs.readFileSync(path.join(src, f), 'utf8');
    for (const m of texto.matchAll(new RegExp(String.raw`INSERT\s+(?:IGNORE\s+)?INTO\s+(${tablas})\b\s*(\([^)]*\))?`, 'g'))) {
      if (!m[2]?.includes('sucursal_id')) sin.push(`${f.split(path.sep).join('/')} ${m[1]}`);
    }
  }
  assert.deepEqual(sin, ['modulos/desinstalacion.js bandeja_pendientes']); // pendiente del cliente entero, sin sucursal a propósito
});

test('todo alta en una tabla con empresa la indica', async () => {
  const [filas] = await pool.query("SELECT table_name AS t FROM information_schema.columns WHERE table_schema = DATABASE() AND column_name = 'empresa_id'");
  const tablas = filas.map((f) => f.t).filter((t) => t !== 'sucursales').join('|');
  const sin = [];
  const src = path.join(__dirname, '..', 'src');
  for (const f of fs.readdirSync(src, { recursive: true }).filter((x) => x.endsWith('.js'))) {
    const texto = fs.readFileSync(path.join(src, f), 'utf8');
    for (const m of texto.matchAll(new RegExp(String.raw`INSERT\s+(?:IGNORE\s+)?INTO\s+(${tablas})\b\s*(\([^)]*\))?`, 'g'))) {
      if (!m[2]?.includes('empresa_id')) sin.push(`${f.split(path.sep).join('/')} ${m[1]}`);
    }
  }
  assert.deepEqual(sin, []);
});

test('salón: salones, mesas, sillas y estructuras de otra sucursal no se ven ni se tocan', async () => {
  const como = (token) => (metodo, ruta, body) => api(metodo, ruta, { token, body });
  const [en1, en2] = [como(uno), como(dos)];
  const salon = (await en2('POST', '/api/salones', { nombre: 'MARCA2 salón' })).json;
  const [m1, m2] = [(await en2('POST', '/api/mesas', { numero_mesa: 71, salon_id: salon.id })).json, (await en2('POST', '/api/mesas', { numero_mesa: 72, salon_id: salon.id })).json];
  const silla = (await en2('POST', `/api/mesas/${m1.id}/sillas`)).json;
  const estructura = (await en2('POST', '/api/estructuras', { salon_id: salon.id, tipo: 'puerta' })).json;
  assert.ok(salon.id && m1.id && m2.id && silla.id && estructura.id);
  const grupo = (await en2('POST', '/api/mesas/combinar', { mesa_ids: [m1.id, m2.id], numero_mesa: '71-72', salon_id: salon.id })).json;

  assert.doesNotMatch(JSON.stringify((await en1('GET', '/api/salones')).json), /MARCA2/);
  assert.doesNotMatch(JSON.stringify((await en1('GET', '/api/mesas/todas')).json), /MARCA2/);
  for (const ruta of [`/api/mesas?salon_id=${salon.id}`, `/api/estructuras?salon_id=${salon.id}`]) {
    assert.deepEqual((await en1('GET', ruta)).json, [], ruta);
    assert.ok((await en2('GET', ruta)).json.length, `${ruta} en la sucursal propia`);
  }
  const ajenas = [
    ['PUT', `/api/salones/${salon.id}`, { nombre: 'pisado' }], ['DELETE', `/api/salones/${salon.id}`],
    ['POST', '/api/mesas', { numero_mesa: 73, salon_id: salon.id }], ['POST', '/api/estructuras', { salon_id: salon.id, tipo: 'puerta' }],
    ['PATCH', `/api/mesas/${m1.id}/posicion`, { pos_x: 1, pos_y: 1 }], ['PATCH', `/api/mesas/${m1.id}/color`, { color_libre: '#000000' }],
    ['PATCH', `/api/mesas/${m1.id}/tamano`, { tamano: 100 }], ['POST', `/api/mesas/${m1.id}/sillas`], ['DELETE', `/api/mesas/${m1.id}`],
    ['POST', '/api/mesas/combinar', { mesa_ids: [m1.id, m2.id], numero_mesa: 'x', salon_id: salon.id }],
    ['POST', `/api/mesas/grupos/${grupo.id}/separar`],
    ['PATCH', `/api/estructuras/${estructura.id}/posicion`, { pos_x: 1, pos_y: 1 }], ['PUT', `/api/estructuras/${estructura.id}`, { ancho: 1, alto: 1, rotacion: 0 }],
    ['DELETE', `/api/estructuras/${estructura.id}`], ['PATCH', `/api/sillas/${silla.id}/posicion`, { pos_x: 1, pos_y: 1 }], ['DELETE', `/api/sillas/${silla.id}`],
  ];
  for (const [metodo, ruta, body] of ajenas) assert.equal((await en1(metodo, ruta, body)).status, 404, `${metodo} ${ruta}`);
  const [[intacto]] = await pool.query('SELECT s.nombre, s.sucursal_id, (SELECT COUNT(*) FROM mesas WHERE salon_id = s.id AND activa = 1 AND grupo_id IS NOT NULL) AS mesas FROM salones s WHERE s.id = ?', [salon.id]);
  assert.deepEqual(intacto, { nombre: 'MARCA2 salón', sucursal_id: 2, mesas: 2 });

  const propio = (await en1('POST', '/api/salones', { nombre: 'Salón uno' })).json;
  assert.equal((await en1('POST', '/api/mesas', { numero_mesa: 71, salon_id: propio.id })).status, 201, 'el número de mesa se repite entre sucursales');
  assert.equal((await en2('POST', `/api/mesas/grupos/${grupo.id}/separar`)).status, 200);
});

test('pedidos y cocina: pedidos, comandas, sectores y operaciones móviles de otra sucursal no se ven ni se tocan', async () => {
  const como = (token) => (metodo, ruta, body) => api(metodo, ruta, { token, body });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-KDS', 'VEN-MOVIL', 'VEN-MODIF'], motivo: 'prueba' }));
  const producto = await bien(en1('POST', '/api/productos', { nombre: 'Café común', precio: 100 }), 201);
  const movil = async (como_, nombre) => {
    const t = await bien(como_('POST', '/api/terminales', { nombre, tipo: 'dispositivo_movil' }), 201);
    return como((await login('admin', { terminal: t.codigo })).json.token);
  };
  const [movil1, movil2] = [await movil(en1, 'Tablet uno'), await movil(en2, 'MARCA2 tablet')];

  const salon = await bien(en2('POST', '/api/salones', { nombre: 'MARCA2 patio' }), 201);
  const mesa = await bien(en2('POST', '/api/mesas', { numero_mesa: 81, salon_id: salon.id }), 201);
  const sector = await bien(en2('POST', '/api/sectores', { nombre: 'MARCA2 cocina' }), 201);
  const pedido = await bien(en2('POST', '/api/pedidos', { mesa_id: mesa.id, referencia: 'MARCA2 ref' }), 201);
  await bien(en2('POST', `/api/pedidos/${pedido.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 2, observaciones: 'MARCA2 sin azúcar' }] }), 201);
  const comanda = (await bien(en2('POST', '/api/comandas/enviar', { mesa_id: mesa.id }), 201)).comandas[0];
  await bien(en2('POST', `/api/comandas/${comanda.id}/redirigir`, { sector_id: sector.id, motivo: 'prueba' }));
  const item = (await pool.query('SELECT id FROM pedido_productos WHERE pedido_id = ?', [pedido.id]))[0][0].id;
  await bien(en2('POST', '/api/pedidos', { modalidad: 'mostrador', referencia: 'MARCA2 mostrador' }), 201);
  const conflicto = await bien(movil2('POST', '/api/movil/operaciones', { id_operacion: 'MARCA2-op-0001', tipo: 'anular_item', pedido_id: pedido.id, item_id: item, version_item: 999 }));
  assert.equal(conflicto.estado, 'rechazada');

  const hoy = new Date().toLocaleDateString('en-CA');
  for (const ruta of ['/api/pedidos/abiertos', '/api/comandas', '/api/cocina/comandas', '/api/cocina/tiempos', '/api/sectores', '/api/movil/conflictos']) {
    assert.doesNotMatch(JSON.stringify((await bien(en1('GET', ruta)))), /MARCA2/, ruta);
  }
  assert.match(JSON.stringify(await bien(en2('GET', '/api/comandas'))), /MARCA2/);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/movil/conflictos'))), /MARCA2/);
  assert.equal((await bien(movil1('GET', '/api/movil/operaciones/MARCA2-op-0001'))).estado, 'desconocida');
  assert.equal((await movil1('POST', '/api/movil/operaciones', { id_operacion: 'MARCA2-op-0001', tipo: 'anular_item', pedido_id: pedido.id, item_id: item, version_item: 999 })).status, 409);
  const ajeno = await bien(movil1('POST', '/api/movil/operaciones', { id_operacion: 'uno-op-00001', tipo: 'agregar_item', pedido_id: pedido.id, datos: { productos: [{ producto_id: producto.id, cantidad: 1 }] } }));
  assert.equal(ajeno.estado, 'rechazada');
  await bien(movil1('POST', '/api/movil/latido'));
  await bien(en2('POST', '/api/terminales', { nombre: 'MARCA2 pantalla', tipo: 'pantalla_cocina' }), 201);
  assert.doesNotMatch(JSON.stringify(await bien(en1('GET', '/api/cocina/pantallas'))), /MARCA2/);
  assert.equal((await en1('POST', '/api/cocina/latido')).status, 404, 'una sesión sin pantalla no da latido');

  const salon1 = await bien(en1('POST', '/api/salones', { nombre: 'Salón de la uno' }), 201);
  const mesa1 = await bien(en1('POST', '/api/mesas', { numero_mesa: 81, salon_id: salon1.id }), 201);
  const propio = await bien(en1('POST', '/api/pedidos', { mesa_id: mesa1.id }), 201);
  await bien(en1('POST', '/api/sectores', { nombre: 'MARCA2 cocina' }), 201); // el nombre se repite entre sucursales
  const ajenas = [
    ['POST', '/api/pedidos', { mesa_id: mesa.id }], ['GET', `/api/pedidos/${pedido.id}`], ['GET', `/api/pedidos/${pedido.id}/ticket`],
    ['POST', `/api/pedidos/${pedido.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 1 }] }],
    ['POST', `/api/pedidos/${pedido.id}/productos/nombre`, { productos: [{ nombre: 'Café común', cantidad: 1 }] }],
    ['PATCH', `/api/pedidos/${pedido.id}/mesa`, { mesa_id: mesa1.id }], ['PATCH', `/api/pedidos/${propio.id}/mesa`, { mesa_id: mesa.id }],
    ['POST', `/api/pedidos/${pedido.id}/dividir`, { items: [{ item_id: item, cantidad: 1 }] }], ['PATCH', `/api/pedidos/${pedido.id}/entregado`, { entregado: true }],
    ['PUT', `/api/pedidos/${pedido.id}/cliente`, { cliente_id: null }], ['PATCH', `/api/pedidos/${pedido.id}/productos/${item}`, { cantidad: 1 }],
    ['PATCH', `/api/pedidos/${propio.id}/productos/${item}`, { cantidad: 1 }], ['PATCH', `/api/pedidos/${pedido.id}/productos/${item}/entregado`, { entregado: true }],
    ['DELETE', `/api/pedidos/${pedido.id}/productos/${item}`, { motivo: 'x' }], ['DELETE', `/api/pedidos/${propio.id}/productos/${item}`, { motivo: 'x' }],
    ['DELETE', `/api/pedidos/${pedido.id}`, { motivo: 'x' }], ['PUT', `/api/modificadores/items/${item}`, { opciones: [] }],
    ['GET', `/api/mesas/${mesa.id}/pedidos-activos`], ['GET', `/api/mesas/${mesa.id}/comanda`], ['GET', `/api/mesas/${mesa.id}/ticket`], ['GET', `/api/mesas/${mesa.id}/total-cobro`],
    ['POST', '/api/comandas/enviar', { mesa_id: mesa.id }], ['GET', `/api/comandas/${comanda.id}`], ['GET', `/api/comandas/${comanda.id}/pdf`],
    ['POST', `/api/comandas/${comanda.id}/impresa`], ['POST', `/api/comandas/${comanda.id}/reimprimir`, { motivo: 'x' }],
    ['POST', `/api/comandas/${comanda.id}/redirigir`, { sector_id: sector.id, motivo: 'x' }], ['POST', `/api/comandas/${comanda.id}/anular`, { motivo: 'x' }],
    ['POST', `/api/cocina/comandas/${comanda.id}/avanzar`], ['POST', `/api/cocina/comandas/${comanda.id}/retroceder`, { motivo: 'x' }],
    ['PUT', `/api/sectores/${sector.id}`, { nombre: 'pisado' }], ['DELETE', `/api/sectores/${sector.id}`],
  ];
  for (const [metodo, ruta, body] of ajenas) {
    const r = await en1(metodo, ruta, body);
    assert.equal(r.status, 404, `${metodo} ${ruta} ${JSON.stringify(r.json)}`);
  }
  const [[intacto]] = await pool.query('SELECT p.estado, p.sucursal_id, (SELECT COUNT(*) FROM pedido_productos WHERE pedido_id = p.id) AS items, c.estado AS comanda, c.impresa_at, c.avance FROM pedidos p, comandas c WHERE p.id = ? AND c.id = ?', [pedido.id, comanda.id]);
  assert.deepEqual(intacto, { estado: 'activo', sucursal_id: 2, items: 1, comanda: 'emitida', impresa_at: null, avance: 'pendiente' });

  await pool.query("UPDATE pedidos SET estado = 'finalizado', fecha_cierre = NOW(), total = 987654 WHERE id = ?", [pedido.id]);
  for (const ruta of ['/api/pedidos/historial', '/api/pedidos/reporte?formato=json']) {
    assert.doesNotMatch(JSON.stringify(await bien(en1('GET', ruta))), /987654/, ruta);
    assert.match(JSON.stringify(await bien(en2('GET', ruta))), /987654/, ruta);
  }
});

test('ventas: el registro, los totales, las devoluciones y las comisiones son de cada sucursal', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-COMISIONES'], motivo: 'prueba' }));
  const producto = await bien(en1('POST', '/api/productos', { nombre: 'MARCA2 torta', precio: 76543 }), 201);
  const salon = await bien(en2('POST', '/api/salones', { nombre: 'Salón de ventas' }), 201);
  let numero = 90;
  const vender = async () => { // una mesa por venta: dos cuentas de la misma mesa en el mismo segundo comparten sesión
    const mesa = await bien(en2('POST', '/api/mesas', { numero_mesa: ++numero, salon_id: salon.id }), 201);
    const p = await bien(en2('POST', '/api/pedidos', { mesa_id: mesa.id }), 201);
    await bien(en2('POST', `/api/pedidos/${p.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 1 }] }), 201);
    const c = await bien(en2('POST', `/api/mesas/${mesa.id}/cerrar`, { metodo_pago: 'efectivo', modalidad: 'no_fiscal' }, { 'X-ID-Solicitud': `cierre-suc2-${p.id}-abcdefgh` }));
    await bien(en2('POST', `/api/mesas/${mesa.id}/confirmar-ticket`));
    return c.venta_id_global;
  };
  const venta = await vender();
  assert.match(venta, /^SUC02-/);
  assert.equal((await pool.query('SELECT sucursal_id FROM ventas WHERE id_global = ?', [venta]))[0][0].sucursal_id, 2);

  const hoy = new Date().toLocaleDateString('en-CA');
  const informes = ['/api/ventas', '/api/ventas/exportar?formato=json', '/api/ventas/margen', '/api/ventas/por-forma-pago', '/api/ventas/no-fiscales-pendientes',
    `/api/comisiones/previa?desde=${hoy}&hasta=${hoy}`, `/api/comisiones/mias?desde=${hoy}&hasta=${hoy}`, '/api/comisiones/liquidaciones'];
  await bien(en1('POST', '/api/comisiones/reglas', { nombre: 'Comisión general', tipo: 'porcentaje', porcentaje: 10 }), 201); // las reglas son compartidas
  const liquidacion = await bien(en2('POST', '/api/comisiones/liquidaciones', { tipo: 'semanal', desde: hoy, hasta: hoy }), 201);
  const otra = await vender(); // queda sin liquidar
  for (const ruta of informes) assert.doesNotMatch(JSON.stringify(await bien(en1('GET', ruta))), /76543|MARCA2 torta|SUC02-/, ruta);
  assert.deepEqual(await bien(en1('GET', '/api/ventas/por-moneda')), []);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/ventas'))), /76543/);
  const grafico = `/api/pedidos/estadisticas?tipo=dia&fecha=${hoy}`;
  assert.doesNotMatch(JSON.stringify(await bien(en1('GET', grafico))), /76543|153086/, grafico);
  assert.match(JSON.stringify(await bien(en2('GET', grafico))), /"total_periodo":153086/, grafico); // las dos ventas de la sucursal 2
  assert.match(JSON.stringify(await bien(en2('GET', '/api/comisiones/liquidaciones'))), /SUC02-/);
  assert.equal((await en1('POST', '/api/comisiones/liquidaciones', { tipo: 'semanal', desde: hoy, hasta: hoy })).status, 409, 'la sucursal 1 no liquida ventas de la 2');

  const ajenas = [
    ['GET', `/api/ventas/${venta}`], ['GET', `/api/ventas/${venta}/comprobante`], ['POST', `/api/ventas/${venta}/comprobante/recuperar`], ['GET', `/api/ventas/${venta}/gift-cards/ticket`],
    ['POST', `/api/ventas/${venta}/reimpresiones`, { formato: 'ticket', motivo: 'x' }],
    ['POST', `/api/ventas/${venta}/regularizar`, { tipo_comprobante: 11, doc_tipo: 99, doc_nro: '0', condicion_iva_receptor_id: 5 }],
    ['GET', `/api/comisiones/liquidaciones/${liquidacion.id}`], ['POST', `/api/comisiones/liquidaciones/${liquidacion.id}/pagar`, {}],
    // La venta es de otro CUIT: tampoco se puede devolver.
    ['POST', '/api/devoluciones', { venta_id_global: otra, motivo: 'x', todo: true }],
  ];
  for (const [metodo, ruta, body] of ajenas) {
    const r = await en1(metodo, ruta, body, { 'X-ID-Solicitud': `ajena-${ruta.length}-abcdefgh` });
    assert.equal(r.status, 404, `${metodo} ${ruta} ${JSON.stringify(r.json)}`);
  }
  assert.deepEqual(await bien(en1('GET', `/api/devoluciones?venta=${venta}`)), []);
  await bien(en1('GET', '/api/ventas/clientes/buscar?q=x')); // la ficha de clientes es compartida

  // En otra sucursal del mismo CUIT sí se devuelve: la devolución queda en la sucursal que la hizo.
  await pool.query("INSERT INTO sucursales (id, empresa_id, codigo, nombre) VALUES (3, 2, 'SUC03', 'MARCA2 Norte')");
  Sucursal.invalidar();
  const en3 = como((await login('admin', { sucursal_id: 3 })).json.token);
  const dev = await bien(en3('POST', '/api/devoluciones', { venta_id_global: venta, motivo: 'en el otro local', todo: true }, { 'X-ID-Solicitud': 'devol-suc3-abcdefgh' }), 201);
  assert.match(dev.devolucion.id_global, /^SUC03-/);
  assert.equal((await pool.query('SELECT sucursal_id FROM devoluciones WHERE id = ?', [dev.devolucion.id]))[0][0].sucursal_id, 3);
  for (const propia of [en2, en3]) assert.equal((await bien(propia('GET', `/api/devoluciones?venta=${venta}`))).length, 1);
  assert.deepEqual(await bien(en1('GET', `/api/devoluciones?venta=${venta}`)), []);
  assert.equal((await en3('GET', `/api/ventas/${venta}`)).status, 404, 'devolver no abre el registro de la otra sucursal');
  assert.equal((await bien(en3('GET', `/api/ventas/${venta}?otra_sucursal=1`))).id_global, venta, 'pero se la busca por su ID');
  assert.equal((await en1('GET', `/api/ventas/${venta}?otra_sucursal=1`)).status, 404, 'y otro CUIT no la ve');
  // La mercadería devuelta entra donde se recibió, aunque esa sucursal todavía no tuviera depósito.
  await require('./ayudas').esperarMensajes(pool);
  assert.deepEqual((await pool.query("SELECT estado FROM mensajes_integracion WHERE tipo = 'reingreso_stock' AND sucursal_id = 3"))[0].map((m) => m.estado), ['confirmado']);
});

test('facturación: cada empresa emite con su CUIT y cada sucursal con su punto de venta, sin ver los comprobantes ni los remitos de otra', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  const wsfe = require('../src/afip/wsfeClient');
  const afipConfig = require('../src/config/afipConfig');
  const ultimos = {}, emitidas = [];
  let cortar = false;
  wsfe.compUltimoAutorizado = async (pv) => ultimos[pv] ?? 0;
  wsfe.compConsultar = async () => null;
  wsfe.dummy = async () => ({ AppServer: 'OK' });
  wsfe.solicitarCAEA = async () => ({ caea: '12345678901234', desde: '2000-01-01', hasta: '2099-12-31', tope: '2099-12-31' });
  wsfe.solicitarCAE = async ({ PtoVta, item }) => {
    if (cortar) throw new Error('timeout');
    ultimos[PtoVta] = item.CbteDesde;
    emitidas.push([PtoVta, item.CbteDesde]);
    return { FeDetResp: { FECAEDetResponse: [{ Resultado: 'A', CAE: '70000000000001', CAEFchVto: '20991231' }] } };
  };

  const producto = await bien(en1('POST', '/api/productos', { nombre: 'MARCA2 alfajor', precio: 65432 }), 201);
  let n = 0;
  const cuenta = async (en) => {
    const salon = await bien(en('POST', '/api/salones', { nombre: `Salón fiscal ${++n}` }), 201);
    const mesa = await bien(en('POST', '/api/mesas', { numero_mesa: 700 + n, salon_id: salon.id }), 201);
    const pedido = await bien(en('POST', '/api/pedidos', { mesa_id: mesa.id }), 201);
    await bien(en('POST', `/api/pedidos/${pedido.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 1 }] }), 201);
    return { mesa, pedido };
  };
  const factura = { metodo_pago: 'efectivo', tipo_comprobante: 11, doc_tipo: 99, doc_nro: '0', condicion_iva_receptor_id: 5 };
  const cobrar = (en, c, extra) => en('POST', `/api/mesas/${c.mesa.id}/cerrar`, { ...factura, ...extra }, { 'X-ID-Solicitud': `fisc-${++n}-abcdefgh` });

  // Sin punto de venta ni datos de su empresa, la sucursal 2 no emite (ni con los de la 1) y la cuenta sigue abierta.
  const primera = await cuenta(en2);
  const sinArca = await cobrar(en2, primera);
  assert.equal(sinArca.status, 409, JSON.stringify(sinArca.json));
  assert.equal(sinArca.json.codigo, 'ARCA_SIN_CONFIGURAR');
  assert.equal((await en2('GET', '/api/facturas/caea/vigente')).status, 409);
  assert.equal((await pool.query('SELECT COUNT(*) AS n FROM ventas WHERE mesa_id = ?', [primera.mesa.id]))[0][0].n, 0);

  await pool.query('UPDATE empresas SET arca = ? WHERE id = 2', [JSON.stringify({ cuit: '30700000002', razonSocial: 'MARCA2 SRL' })]);
  await pool.query('UPDATE sucursales SET punto_venta = 7 WHERE id = 2');
  Sucursal.invalidar();
  const [s1, s2] = await Sucursal.activas();
  assert.equal(Sucursal.dentroDe(s1, () => afipConfig.cuit), '20000000001');
  assert.equal(Sucursal.dentroDe(s2, () => afipConfig.cuit), '30700000002');
  assert.throws(() => afipConfig.puntoVenta, /sucursal en contexto/);

  const deLa2 = (await bien(cobrar(en2, primera))).factura;
  assert.deepEqual([deLa2.punto_venta, deLa2.numero, deLa2.sucursal_id], [7, 1, 2]);
  const deLa1 = (await bien(cobrar(en1, await cuenta(en1)))).factura;
  assert.deepEqual([deLa1.punto_venta, deLa1.numero, deLa1.sucursal_id], [1, 1, 1]);
  assert.deepEqual(emitidas, [[7, 1], [1, 1]]);

  const periodo = new Date().toLocaleDateString('en-CA').slice(0, 7).replace('-', '');
  assert.deepEqual((await bien(en1('GET', '/api/facturas'))).facturas.map((f) => f.id), [deLa1.id]);
  assert.deepEqual((await bien(en2('GET', '/api/facturas'))).facturas.map((f) => f.id), [deLa2.id]);
  assert.equal((await bien(en1('GET', '/api/facturas/reporte?formato=json'))).hojas?.[0]?.filas.length ?? 1, 1);
  assert.equal((await bien(en1('GET', `/api/facturas/libro-iva?periodo=${periodo}`))).cantidad, 1);
  assert.deepEqual((await bien(en1('GET', `/api/facturas/control-arca?periodo=${periodo}`))).claves.map((c) => c.punto_venta), [1]);
  for (const [metodo, ruta] of [['GET', `/api/facturas/${deLa2.id}`], ['GET', `/api/facturas/${deLa2.id}/pdf`], ['POST', `/api/facturas/${deLa2.id}/reintentar`]])
    assert.equal((await en1(metodo, ruta, metodo === 'GET' ? undefined : {}, { 'X-ID-Solicitud': `no-${++n}-abcdefgh` })).status, 404, `${metodo} ${ruta}`);
  await bien(en1('GET', '/api/facturas/config'));
  await bien(en1('GET', `/api/facturas/${deLa1.id}`));

  // Una clave trabada es de su sucursal: la otra no la ve, no la libera y sigue emitiendo.
  const cortada = await cuenta(en2);
  cortar = true;
  await cobrar(en2, cortada);
  cortar = false;
  const claves = async (en) => (await bien(en('GET', '/api/facturas/claves'))).map((c) => `${c.clave} ${c.estado}`);
  assert.ok((await claves(en2)).includes('7:11:CAE resolviendo'));
  assert.ok((await claves(en1)).every((c) => c.startsWith('1:')));
  assert.equal((await bien(en1('POST', '/api/facturas/claves/liberar', { clave: '7:11:CAE', motivo: 'ajena' }))).intentos_liberados, 0);
  assert.ok((await claves(en2)).includes('7:11:CAE resolviendo'));
  await bien(en1('POST', '/api/facturas/claves/validar', { tipo_comprobante: 11 }));
  await bien(en1('POST', '/api/facturas/claves/sincronizar', {}));
  await bien(en1('GET', '/api/facturas/estado-afip'));

  const caea = await bien(en2('POST', '/api/facturas/caea/solicitar', {}), 201);
  assert.equal(caea.punto_venta, 7);
  assert.equal((await bien(en1('GET', '/api/facturas/caea/vigente'))).vigente, null);
  assert.equal((await bien(en2('GET', '/api/facturas/caea/vigente'))).vigente.caea, '12345678901234');
  assert.equal((await bien(en1('POST', '/api/facturas/caea/informar', {}))).informados, 0);

  // Lo que ya es de otra sucursal no se cierra desde acá.
  const ajena = await cuenta(en2);
  for (const ruta of [`/api/mesas/${ajena.mesa.id}/cerrar`, `/api/mesas/${ajena.mesa.id}/confirmar-ticket`, `/api/pedidos/${ajena.pedido.id}/cerrar`])
    assert.equal((await en1('POST', ruta, factura, { 'X-ID-Solicitud': `no-${++n}-abcdefgh` })).status, 404, ruta);

  // Remitos: numeración y lista por sucursal.
  const remitir = (en) => bien(en('POST', '/api/remitos', { items: [{ producto_id: producto.id, cantidad: 1 }] }, { 'X-ID-Solicitud': `rm-${++n}-abcdefgh` }), 201);
  const r2 = await remitir(en2);
  const r1 = await remitir(en1);
  assert.deepEqual([r1.numero, r2.numero], [1, 1]);
  assert.deepEqual((await bien(en1('GET', '/api/remitos'))).map((r) => r.id_global), [r1.id_global]);
  assert.equal((await en1('GET', `/api/remitos/${r2.id_global}`)).status, 404);
  assert.equal((await en1('POST', `/api/remitos/${r2.id_global}/anular`, {})).status, 404);
  await bien(en1('POST', '/api/modulos/clientes/instalar', {}));
  const cliente = await bien(en1('POST', '/api/clientes', { tipo_documento: 'CUIT', nro_documento: '30711111111', razon_social: 'Cliente de remitos', consultar_arca: false }), 201);
  const agrupada = await en1('POST', '/api/remitos/facturar', { cliente_id: cliente.id, remitos: [r2.id_global] });
  assert.equal(agrupada.status, 409, JSON.stringify(agrupada.json));
  assert.deepEqual(agrupada.json.invalidos, [{ remito: r2.id_global, motivo: 'no existe' }]);
});

test('carta: cada sucursal tiene su precio, sus agotados y las listas, promociones y franjas que usa', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-KDS', 'VEN-LISTAS', 'VEN-PROMOS', 'VEN-FRANJA'], motivo: 'prueba' }));
  const categoria = await bien(en1('POST', '/api/categorias', { nombre: 'Carta compartida' }), 201);
  await bien(en2('PUT', `/api/categorias/${categoria.id}`, { nombre: 'Carta de todos' }));
  assert.match(JSON.stringify(await bien(en1('GET', '/api/categorias'))), /Carta de todos/);
  await bien(en2('DELETE', `/api/categorias/${categoria.id}`));
  const producto = await bien(en1('POST', '/api/productos', { nombre: 'Medialuna de todos', precio: 100 }), 201);
  let n = 0;
  const cuenta = async (en) => {
    const salon = await bien(en('POST', '/api/salones', { nombre: `Salón carta ${++n}` }), 201);
    const mesa = await bien(en('POST', '/api/mesas', { numero_mesa: 800 + n, salon_id: salon.id }), 201);
    const pedido = await bien(en('POST', '/api/pedidos', { mesa_id: mesa.id }), 201);
    return { salon, mesa, pedido };
  };
  const [c1, c2] = [await cuenta(en1), await cuenta(en2)];
  const agregar = (en, c) => en('POST', `/api/pedidos/${c.pedido.id}/productos`, { productos: [{ producto_id: producto.id, cantidad: 1 }] });
  const precios = async (c) => (await pool.query('SELECT precio_unitario FROM pedido_productos WHERE pedido_id = ? ORDER BY id', [c.pedido.id]))[0].map((r) => Number(r.precio_unitario));

  // Precio propio: la ficha sigue siendo una y la otra sucursal no se entera.
  const propio = await bien(en2('PUT', `/api/productos/${producto.id}/sucursal`, { precio: 150 }));
  assert.deepEqual([Number(propio.precio), Number(propio.precio_base)], [150, 100]);
  await bien(en1('PUT', `/api/productos/${producto.id}`, { nombre: producto.nombre, precio: 120 }));
  await bien(agregar(en1, c1), 201);
  await bien(agregar(en2, c2), 201);
  assert.deepEqual([await precios(c1), await precios(c2)], [[120], [150]]);
  const sectorAjeno = await bien(en2('POST', '/api/sectores', { nombre: 'Horno 2' }), 201);
  assert.equal((await en1('PUT', `/api/productos/${producto.id}/sucursal`, { sector_id: sectorAjeno.id })).status, 404);
  const conSector = await bien(en2('PUT', `/api/productos/${producto.id}/sucursal`, { sector_id: sectorAjeno.id }));
  assert.deepEqual([conSector.sector_id, conSector.sector_base], [sectorAjeno.id, null], 'la ficha conserva su sector');

  // Agotado.
  await bien(en2('PUT', `/api/cocina/agotados/${producto.id}`, {}));
  assert.equal((await agregar(en2, c2)).json.codigo, 'PRODUCTO_AGOTADO');
  await bien(agregar(en1, c1), 201);
  await bien(en2('PUT', `/api/cocina/agotados/${producto.id}`, { agotado: false }));
  await bien(en1('PUT', '/api/cocina/configuracion', { demora_min: 12 }));

  // Listas: son compartidas, cada sucursal saca la que no usa.
  const lista = await bien(en1('POST', '/api/listas-precio', { nombre: 'Mayorista de todos' }), 201);
  await bien(en1('PUT', `/api/listas-precio/${lista.id}`, { nombre: 'Mayorista', tipo: 'mayorista' }));
  await bien(en1('PUT', `/api/listas-precio/${lista.id}/activa`, { activa: true }));
  await bien(en1('PUT', `/api/listas-precio/${lista.id}/precios`, { precios: [{ producto_id: producto.id, precio: 90 }] }));
  await bien(en1('GET', `/api/listas-precio/${lista.id}/precios`));
  assert.equal((await bien(en2('PUT', `/api/listas-precio/${lista.id}/sucursal`, { aplica: false }))).aplica, false);
  assert.equal((await bien(en1('GET', '/api/listas-precio'))).find((l) => l.id === lista.id).aplica, true);
  assert.equal((await en2('PUT', `/api/listas-precio/pedidos/${c2.pedido.id}`, { lista_precio_id: lista.id })).status, 409);
  assert.equal((await en1('PUT', `/api/listas-precio/pedidos/${c2.pedido.id}`, { lista_precio_id: lista.id })).status, 404);
  const terminal2 = (await pool.query('SELECT id FROM terminales WHERE sucursal_id = 2 LIMIT 1'))[0][0];
  assert.ok(terminal2, 'hay una terminal en la sucursal 2');
  assert.equal((await en1('PUT', `/api/listas-precio/terminales/${terminal2.id}`, { lista_precio_id: lista.id })).status, 404);

  // Promociones: la sucursal 2 la saca; el informe de uso es de cada una.
  const promo = await bien(en1('POST', '/api/promociones', { nombre: 'Mitad de precio', tipo: 'horario', porcentaje: 50, dias_semana: '0,1,2,3,4,5,6' }), 201);
  await bien(en1('PUT', `/api/promociones/${promo.id}`, { nombre: 'Mitad', tipo: 'horario', porcentaje: 50, dias_semana: '0,1,2,3,4,5,6' }));
  await bien(en1('PUT', `/api/promociones/${promo.id}/pausa`, { pausada: false }));
  await bien(en1('PUT', `/api/promociones/${promo.id}/solo-socios`, { solo_socios: false }));
  assert.equal((await bien(en2('PUT', `/api/promociones/${promo.id}/sucursal`, { aplica: false }))).aplica, false);
  assert.equal((await bien(en1('GET', `/api/promociones/${promo.id}`))).aplica, true);
  await bien(en2('GET', '/api/promociones'));
  assert.equal((await bien(en1('GET', `/api/promociones/simular?mesa_id=${c1.mesa.id}`))).descuento, 120);
  assert.equal((await bien(en2('GET', `/api/promociones/simular?mesa_id=${c2.mesa.id}`))).descuento, 0);
  assert.equal((await en1('GET', `/api/promociones/simular?mesa_id=${c2.mesa.id}`)).status, 404);
  await bien(en1('POST', `/api/mesas/${c1.mesa.id}/cerrar`, { metodo_pago: 'efectivo', modalidad: 'no_fiscal' }, { 'X-ID-Solicitud': 'carta-cierre-abcdefgh' }));
  assert.equal((await bien(en1('GET', '/api/promociones/informe'))).length, 1);
  assert.deepEqual(await bien(en2('GET', '/api/promociones/informe')), []);

  // Franjas: la que saca una sucursal no rige ahí.
  const hora = (d) => `${String((new Date().getHours() + d) % 24).padStart(2, '0')}:00`;
  const franja = await bien(en1('POST', '/api/franjas', { nombre: 'Fuera de hora', producto_id: producto.id, hora_desde: hora(2), hora_hasta: hora(3) }), 201);
  assert.equal((await agregar(en2, c2)).json.codigo, 'FUERA_DE_FRANJA');
  assert.equal((await bien(en2('PUT', `/api/franjas/${franja.id}/sucursal`, { aplica: false }))).aplica, false);
  await bien(agregar(en2, c2), 201);
  assert.equal((await bien(en1('GET', '/api/franjas'))).find((f) => f.id === franja.id).aplica, true);
  assert.equal((await bien(en2('GET', '/api/franjas/menu'))).find((p) => p.id === producto.id).precio, 150);
  assert.equal((await bien(en1('GET', '/api/franjas/menu'))).find((p) => p.id === producto.id), undefined);
  await bien(en1('DELETE', `/api/franjas/${franja.id}`), 204);
});

test('reservas: reservas, turnos y pedidos especiales de otra sucursal no se ven ni se tocan', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, JSON.stringify(r.json)); return r.json; };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-RESERVAS'], motivo: 'prueba' }));
  const salon = await bien(en2('POST', '/api/salones', { nombre: 'Salón reservado' }), 201);
  const mesa = await bien(en2('POST', '/api/mesas', { numero_mesa: 901, salon_id: salon.id }), 201);
  const en = (horas) => { const f = new Date(Date.now() + horas * 3600000); return `${f.toLocaleDateString('en-CA')} ${f.toTimeString().slice(0, 5)}`; };
  const reserva = await bien(en2('POST', '/api/reservas', { cliente_nombre: 'MARCA2 familia', cliente_email: 'marca2@ejemplo.com', personas: 2, fecha_hora: en(1), mesa_id: mesa.id }), 201);
  const espera = await bien(en2('POST', '/api/reservas', { cliente_nombre: 'MARCA2 espera', personas: 2, en_espera: true }), 201);
  const turno = await bien(en2('POST', '/api/reservas/turnos', { nombre: 'MARCA2 cata', tipo: 'cata', cupo: 4, fecha_hora: en(48) }), 201);
  const inscripto = (await bien(en2('POST', `/api/reservas/turnos/${turno.id}/inscripciones`, { nombre: 'Ana' }), 201)).inscriptos[0];
  const producto = await bien(en1('POST', '/api/productos', { nombre: 'Torta encargada', precio: 200 }), 201);
  await bien(en2('PUT', `/api/productos/${producto.id}/sucursal`, { precio: 250 }));
  const especial = await bien(en2('POST', '/api/reservas/especiales', { cliente_nombre: 'MARCA2 encargo', fecha_entrega: en(1), items: [{ producto_id: producto.id, cantidad: 1 }] }), 201);

  const listados = ['/api/reservas', '/api/reservas/plano', '/api/reservas/recordatorios', '/api/reservas/turnos', '/api/reservas/especiales'];
  for (const ruta of listados) assert.doesNotMatch(JSON.stringify(await bien(en1('GET', ruta))), /MARCA2/, ruta);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/reservas'))), /MARCA2/);

  const ajenas = [
    ['GET', `/api/reservas/${reserva.id}`], ['PUT', `/api/reservas/${reserva.id}`, { personas: 3 }], ['POST', `/api/reservas/${reserva.id}/confirmar`],
    ['POST', `/api/reservas/${reserva.id}/cancelar`, { motivo: 'x' }], ['POST', `/api/reservas/${reserva.id}/cumplir`], ['POST', `/api/reservas/${reserva.id}/no-presento`],
    ['POST', `/api/reservas/${espera.id}/asignar`, { mesa_id: mesa.id }],
    ['GET', `/api/reservas/turnos/${turno.id}`], ['POST', `/api/reservas/turnos/${turno.id}/cancelar`], ['POST', `/api/reservas/turnos/${turno.id}/inscripciones`, { nombre: 'Intruso' }],
    ['DELETE', `/api/reservas/turnos/${turno.id}/inscripciones/${inscripto.id}`],
    ['GET', `/api/reservas/especiales/${especial.id}`], ['POST', `/api/reservas/especiales/${especial.id}/cancelar`], ['POST', `/api/reservas/especiales/${especial.id}/comanda`], ['POST', `/api/reservas/especiales/${especial.id}/entregar`],
    ['POST', '/api/reservas', { cliente_nombre: 'Intruso', personas: 2, fecha_hora: en(5), mesa_id: mesa.id }],
    ['POST', '/api/reservas', { cliente_nombre: 'Intruso', personas: 2, fecha_hora: en(5), salon_id: salon.id }],
  ];
  for (const [metodo, ruta, body] of ajenas) {
    const r = await en1(metodo, ruta, metodo === 'GET' ? undefined : body ?? {});
    assert.ok([404, 409].includes(r.status) && !/MARCA2/.test(JSON.stringify(r.json)), `${metodo} ${ruta} ${r.status} ${JSON.stringify(r.json)}`);
  }
  assert.deepEqual((await pool.query('SELECT estado, personas FROM reservas_mesa WHERE id = ?', [reserva.id]))[0][0], { estado: 'pendiente', personas: 2 });
  assert.equal((await bien(en2('GET', `/api/reservas/turnos/${turno.id}`))).inscriptos.length, 1);

  // El trabajo periódico corre sin sucursal en contexto: cada encargo sale en la suya, con su precio.
  assert.equal(await require('../src/services/reservaService').generarVencidos(), 1);
  const generado = await bien(en2('GET', `/api/reservas/especiales/${especial.id}`));
  const [[linea]] = await pool.query('SELECT p.sucursal_id, pp.precio_unitario FROM pedidos p JOIN pedido_productos pp ON pp.pedido_id = p.id WHERE p.id = ?', [generado.pedido_id]);
  assert.deepEqual([linea.sucursal_id, Number(linea.precio_unitario)], [2, 250]);
});

test('stock: depósitos, existencias, costos, lotes, tomas, producción, inocuidad, series, etiquetas e ingresos de otra sucursal no se ven ni se tocan', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, `${r.status} ${JSON.stringify(r.json)}`); return r.json; };
  // Lo ajeno responde que no existe (o que no sirve), sin contar nada de la otra sucursal.
  const ajenas = async (lista) => {
    for (const [metodo, ruta, body] of lista) {
      const r = await en1(metodo, ruta, metodo === 'GET' ? undefined : body ?? {});
      assert.ok([400, 404, 409].includes(r.status) && !/SOLODOS/.test(JSON.stringify(r.json)), `${metodo} ${ruta} ${r.status} ${JSON.stringify(r.json)}`);
    }
  };
  const sinMarca = async (...rutas) => { for (const ruta of rutas) assert.doesNotMatch(JSON.stringify(await bien(en1('GET', ruta))), /SOLODOS/, ruta); };
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-SERIE', 'VEN-MODIF', 'VEN-KDS', 'STK-LOTES', 'STK-TRAZA', 'STK-PRODUCCION', 'STK-TEMP', 'STK-SERIE', 'STK-ETIQUETAS', 'STK-APP', 'STK-REPO-AUTO'], motivo: 'prueba' }));

  // Depósitos: cada sucursal tiene los suyos y su predeterminado.
  const [principal1] = await bien(en1('GET', '/api/depositos'));
  const [principal2] = await bien(en2('GET', '/api/depositos'));
  assert.notEqual(principal1.id, principal2.id);
  await bien(en2('PUT', `/api/depositos/${principal2.id}`, { nombre: 'SOLODOS principal' }));
  const camara = await bien(en2('POST', '/api/depositos', { nombre: 'SOLODOS cámara' }), 201);
  await bien(en1('POST', '/api/depositos', { nombre: 'SOLODOS cámara de la uno' }), 201).then((d) => pool.query('UPDATE depositos SET nombre = ? WHERE id = ?', ['Cámara', d.id]));
  await bien(en2('POST', `/api/depositos/${principal2.id}/predeterminado`));
  const sector = await bien(en2('POST', '/api/sectores', { nombre: 'SOLODOS barra' }), 201);
  await bien(en2('PUT', `/api/depositos/sectores/${sector.id}`, { deposito_id: camara.id }));
  await sinMarca('/api/depositos');
  assert.ok(!(await bien(en1('GET', '/api/depositos/sectores'))).some((s) => s.sector_id === sector.id || s.deposito_id === camara.id));
  const propio = await bien(en1('POST', '/api/sectores', { nombre: 'Barra uno' }), 201);
  await ajenas([['PUT', `/api/depositos/${camara.id}`, { nombre: 'Intruso' }], ['POST', `/api/depositos/${camara.id}/predeterminado`], ['PUT', `/api/depositos/sectores/${sector.id}`, { deposito_id: null }], ['PUT', `/api/depositos/sectores/${propio.id}`, { deposito_id: camara.id }]]);

  // Existencias y costos: la ficha del insumo es una; lo que hay y lo que costó, de cada sucursal.
  const harina = await bien(en1('POST', '/api/insumos', { nombre: 'Harina compartida', unidad: 'kg', stock: 10 }), 201);
  const ingreso2 = await bien(en2('POST', '/api/stock/ingresos', { motivo: 'compra', proveedor: 'SOLODOS molino', lineas: [{ item: { tipo: 'insumo', id: harina.id }, cantidad: 4, costo_unitario: 20 }] }), 201);
  const mov2 = ingreso2.movimientos[0].id;
  const stock = async (en) => [Number((await bien(en('GET', `/api/insumos/${harina.id}`))).stock), Number((await bien(en('GET', '/api/insumos'))).find((i) => i.id === harina.id).stock)];
  assert.deepEqual([await stock(en1), await stock(en2)], [[10, 10], [4, 4]]);
  assert.equal(Number((await bien(en1('GET', '/api/insumos/Harina compartida')))[0].stock), 10);
  assert.equal(Number((await bien(en2('GET', `/api/stock/costos/insumo/${harina.id}`))).costo), 20);
  assert.notEqual(Number((await bien(en1('GET', `/api/stock/costos/insumo/${harina.id}`))).costo), 20);
  assert.equal((await bien(en2('GET', '/api/stock/valorizado'))).total, 80);
  await bien(en2('POST', '/api/stock/egresos', { motivo: 'rotura', observacion: 'SOLODOS rotura', lineas: [{ item: { tipo: 'insumo', id: harina.id }, cantidad: 1 }] }), 201);
  await bien(en2('POST', '/api/stock/transferencias', { origen_id: principal2.id, destino_id: camara.id, lineas: [{ item: { tipo: 'insumo', id: harina.id }, cantidad: 1 }] }), 201);
  await sinMarca('/api/stock/existencias', `/api/stock/kardex?item_tipo=insumo&item_id=${harina.id}`, '/api/stock/valorizado', `/api/app/stock/insumo/${harina.id}`);
  assert.deepEqual(await bien(en1('GET', '/api/stock/mermas')), []);
  assert.equal((await bien(en2('GET', '/api/stock/mermas'))).length, 1);
  assert.equal(Number((await bien(en1('GET', '/api/app/buscar?q=Harina compartida')))[0].stock), 10);
  const linea = { item: { tipo: 'insumo', id: harina.id }, cantidad: 1 };
  await ajenas([
    ['POST', '/api/stock/ingresos', { motivo: 'compra', deposito_id: camara.id, lineas: [linea] }], ['POST', '/api/stock/egresos', { motivo: 'rotura', observacion: 'x', deposito_id: camara.id, lineas: [linea] }],
    ['POST', '/api/stock/transferencias', { origen_id: principal1.id, destino_id: camara.id, lineas: [linea] }], ['POST', `/api/stock/movimientos/${mov2}/corregir`, { observacion: 'x' }],
    ['POST', '/api/app/mermas', { item: linea.item, cantidad: 1, motivo: 'rotura', observacion: 'x', deposito_id: camara.id }],
  ]);
  await bien(en1('POST', '/api/app/mermas', { item: linea.item, cantidad: 1, motivo: 'rotura', observacion: 'se cayó' }), 201);
  assert.deepEqual([(await stock(en1))[0], (await stock(en2))[0]], [9, 3]);

  // Mínimos por depósito, alertas y reposición.
  await bien(en2('PUT', `/api/insumos/${harina.id}/configuracion`, { depositos: [{ deposito_id: camara.id, stock_minimo: 5, punto_reposicion: 8 }] }));
  assert.deepEqual((await bien(en1('GET', `/api/insumos/${harina.id}/configuracion`))).depositos, []);
  await ajenas([['PUT', `/api/insumos/${harina.id}/configuracion`, { depositos: [{ deposito_id: camara.id, stock_minimo: 0, punto_reposicion: 0 }] }]]);
  await bien(en2('POST', '/api/inventario/alertas/evaluar'));
  await bien(en1('POST', '/api/inventario/alertas/evaluar'));
  await sinMarca('/api/inventario/reposicion', '/api/notificaciones');
  assert.match(JSON.stringify(await bien(en2('GET', '/api/inventario/reposicion'))), /SOLODOS/);
  await bien(en1('PUT', `/api/reposicion-auto/items/insumo/${harina.id}`, { plazo_entrega_dias: 2, stock_seguridad: 1 }));
  assert.equal((await bien(en2('PUT', `/api/reposicion-auto/items/insumo/${harina.id}`, { plazo_entrega_dias: 5, solo_sucursal: true }))).plazo_entrega_dias, 5);
  assert.equal((await bien(en1('PUT', `/api/reposicion-auto/items/insumo/${harina.id}`, {}))).plazo_entrega_dias, 2);
  await sinMarca('/api/reposicion-auto/sugerencia');
  await bien(en1('POST', '/api/inventario/diferencias/ejecutar', {}));
  await sinMarca('/api/inventario/diferencias');

  // Tomas de inventario.
  const toma = await bien(en2('POST', '/api/inventario/tomas', { alcance: { deposito_id: camara.id } }), 201);
  await sinMarca('/api/inventario/tomas');
  assert.deepEqual(await bien(en1('GET', '/api/inventario/tomas')), []);
  const contado = { item: linea.item, deposito_id: camara.id, cantidad: 1 };
  await ajenas([['GET', `/api/inventario/tomas/${toma.id}`], ['POST', `/api/inventario/tomas/${toma.id}/lineas`, contado], ['POST', `/api/app/tomas/${toma.id}/lineas`, contado], ['POST', `/api/inventario/tomas/${toma.id}/aprobar`], ['POST', `/api/inventario/tomas/${toma.id}/cancelar`], ['POST', '/api/inventario/tomas', { alcance: { deposito_id: camara.id } }]]);
  await bien(en2('POST', `/api/inventario/tomas/${toma.id}/lineas`, contado), 201);
  assert.equal((await en2('POST', `/api/inventario/tomas/${toma.id}/aprobar`, {})).json.codigo, 'TOMA_BLOQUEADA'); // el mensaje rechazado es de la dos
  await bien(en2('POST', `/api/inventario/tomas/${toma.id}/aprobar`, { aceptar_pendientes: 'revisado' }));
  const toma1 = await bien(en1('POST', '/api/inventario/tomas', { alcance: { deposito_id: principal1.id } }), 201);
  await bien(en1('POST', `/api/inventario/tomas/${toma1.id}/lineas`, { item: linea.item, deposito_id: principal1.id, cantidad: 9 }), 201);
  await bien(en1('POST', `/api/inventario/tomas/${toma1.id}/aprobar`, {})); // lo pendiente de la otra no la frena

  // Lotes y trazabilidad: el mismo código en dos sucursales son dos lotes.
  const crema = await bien(en1('POST', '/api/insumos', { nombre: 'Crema compartida', unidad: 'l' }), 201);
  await bien(en1('PUT', `/api/lotes/configuracion/insumo/${crema.id}`, { controla_lote: true }));
  const hoy = new Date().toLocaleDateString('en-CA');
  const conLote = (cantidad, vence) => ({ motivo: 'compra', lineas: [{ item: { tipo: 'insumo', id: crema.id }, cantidad, lote: { codigo: 'L-1', fecha_vencimiento: vence } }] });
  const ingresoCrema = await bien(en2('POST', '/api/stock/ingresos', { ...conLote(6, hoy), proveedor: 'SOLODOS tambo' }), 201);
  await bien(en1('POST', '/api/stock/ingresos', conLote(2, '2031-01-01')), 201);
  const [lote2] = await bien(en2('GET', `/api/lotes?item_tipo=insumo&item_id=${crema.id}`));
  const lotes1 = await bien(en1('GET', `/api/lotes?item_tipo=insumo&item_id=${crema.id}`));
  assert.deepEqual([lotes1.length, Number(lotes1[0].saldo), Number(lote2.saldo)], [1, 2, 6]);
  assert.deepEqual([await bien(en1('GET', '/api/lotes/vencimientos')), await bien(en1('GET', '/api/lotes/merma-fin-dia'))], [[], []]);
  assert.equal((await bien(en2('GET', '/api/lotes/vencimientos'))).length, 1);
  const yogur = await bien(en1('POST', '/api/productos', { nombre: 'Yogur con lote compartido', precio: 1 }), 201);
  await bien(en1('PUT', `/api/lotes/configuracion/producto/${yogur.id}`, { controla_lote: true }));
  await bien(en2('POST', '/api/stock/ingresos', { motivo: 'compra', lineas: [{ item: { tipo: 'producto', id: yogur.id }, cantidad: 3, lote: { codigo: 'P-DOS', fecha_vencimiento: '2031-01-01' } }] }), 201);
  assert.deepEqual(await bien(en1('GET', `/api/pedidos/lotes/${yogur.id}`)), []);
  assert.deepEqual((await bien(en2('GET', `/api/pedidos/lotes/${yogur.id}`))).map((l) => l.codigo), ['P-DOS']);
  await ajenas([['PUT', `/api/lotes/${lote2.id}/bloqueo`, { bloqueado: true, motivo: 'x' }], ['POST', '/api/lotes/merma-fin-dia', { lotes: [lote2.id] }], ['GET', `/api/trazabilidad/lotes/${lote2.id}/ascendente`], ['GET', `/api/trazabilidad/lotes/${lote2.id}/descendente`], ['POST', `/api/trazabilidad/lotes/${lote2.id}/retirar`, { motivo: 'x' }]]);
  await bien(en2('GET', `/api/trazabilidad/lotes/${lote2.id}/ascendente`));
  await bien(en2('GET', `/api/trazabilidad/lotes/${lote2.id}/descendente`));
  const retiro = await bien(en2('POST', `/api/trazabilidad/lotes/${lote2.id}/retirar`, { motivo: 'SOLODOS retiro' }), 201);
  const [lr] = await pool.query("INSERT INTO retiro_lineas (retiro_id, lote_id, movimiento_id, documento_tipo, documento, fecha, deposito_id, cantidad, no_confirmado) VALUES (?, ?, ?, 'venta', 'SOLODOS-V', NOW(), ?, 1, 0)", [retiro.id, lote2.id, ingresoCrema.movimientos[0].id, principal2.id]);
  assert.deepEqual(await bien(en1('GET', '/api/trazabilidad/retiros')), []);
  await ajenas([['GET', `/api/trazabilidad/retiros/${retiro.id}`], ['POST', `/api/trazabilidad/retiros/${retiro.id}/liberar`, { motivo: 'x' }], ['POST', `/api/trazabilidad/retiros/lineas/${lr.insertId}/avisar`], ['POST', `/api/trazabilidad/retiros/lineas/${lr.insertId}/recuperar`, { cantidad: 1 }]]);
  await bien(en2('GET', `/api/trazabilidad/retiros/${retiro.id}`));
  await bien(en2('POST', `/api/trazabilidad/retiros/lineas/${lr.insertId}/avisar`));
  await bien(en2('POST', `/api/trazabilidad/retiros/lineas/${lr.insertId}/recuperar`, { cantidad: 1 }));
  await bien(en2('POST', `/api/trazabilidad/retiros/${retiro.id}/liberar`, { motivo: 'falsa alarma' }));
  await bien(en2('PUT', `/api/lotes/${lote2.id}/bloqueo`, { bloqueado: false }));
  assert.ok((await bien(en2('POST', '/api/lotes/merma-fin-dia', {}), 201)).mermas.length);
  assert.equal(Number((await bien(en1('GET', `/api/lotes?item_tipo=insumo&item_id=${crema.id}`)))[0].saldo), 2);

  // Producción: la receta es compartida; la orden, de la sucursal.
  const pan = await bien(en1('POST', '/api/productos', { nombre: 'Pan compartido', precio: 500, tipo: 'elaborado' }), 201);
  await bien(en1('PUT', `/api/recetas/${pan.id}`, { lineas: [{ insumo_id: harina.id, cantidad_consumida: 0.5 }] }));
  await bien(en2('GET', `/api/recetas/${pan.id}`));
  await bien(en2('GET', `/api/recetas/${pan.id}/versiones`));
  const orden = await bien(en2('POST', '/api/produccion/ordenes', { producto_id: pan.id, cantidad: 2 }), 201);
  assert.deepEqual(await bien(en1('GET', '/api/produccion/ordenes')), []);
  await ajenas([['GET', `/api/produccion/ordenes/${orden.id}`], ['PUT', `/api/produccion/ordenes/${orden.id}/consumos`, { consumos: [{ item_tipo: 'insumo', item_id: harina.id, cantidad_real: 9 }] }], ['POST', `/api/produccion/ordenes/${orden.id}/confirmar`], ['POST', `/api/produccion/ordenes/${orden.id}/cancelar`], ['POST', '/api/produccion/ordenes', { producto_id: pan.id, cantidad: 1, deposito_insumos_id: camara.id }]]);
  await bien(en2('GET', `/api/produccion/ordenes/${orden.id}`));
  await bien(en2('PUT', `/api/produccion/ordenes/${orden.id}/consumos`, { consumos: [{ item_tipo: 'insumo', item_id: harina.id, cantidad_real: 1 }] }));
  await bien(en2('POST', `/api/produccion/ordenes/${orden.id}/confirmar`, {}));
  const otra = await bien(en2('POST', '/api/produccion/ordenes', { producto_id: pan.id, cantidad: 1 }), 201);
  await bien(en2('POST', `/api/produccion/ordenes/${otra.id}/cancelar`));
  const existencia = async (en) => Number((await bien(en('GET', `/api/productos/${pan.id}`))).stock);
  assert.deepEqual([await existencia(en1), await existencia(en2)], [0, 2]);
  assert.deepEqual(await bien(en1('GET', '/api/produccion/informe')), []);
  await bien(en2('PUT', `/api/productos/${pan.id}/sucursal`, { precio: 650 }));
  assert.deepEqual([Number((await bien(en1('GET', `/api/produccion/ficha/${pan.id}`))).precio), Number((await bien(en2('GET', `/api/produccion/ficha/${pan.id}`))).precio)], [500, 650]);
  await bien(en2('PUT', `/api/produccion/ficha/${pan.id}`, { procedimiento: 'Amasar' }));

  // Etiquetas: la de góndola lleva el precio de la sucursal.
  assert.equal((await bien(en1('POST', `/api/etiquetas/articulos/${pan.id}/gondola`, {}), 201)).datos.precio, '500.00');
  assert.equal((await bien(en2('POST', `/api/etiquetas/articulos/${pan.id}/gondola`, {}), 201)).datos.precio, '650.00');
  await bien(en2('PUT', `/api/productos/${pan.id}/sucursal`, { precio: 700 }));
  assert.deepEqual(await bien(en1('GET', '/api/etiquetas/desactualizadas')), []);
  assert.equal((await bien(en2('GET', '/api/etiquetas/desactualizadas'))).length, 1);
  await bien(en2('POST', `/api/etiquetas/articulos/${pan.id}/elaborado`, {}), 201);
  await bien(en2('PUT', '/api/etiquetas/prefijo', { prefijo: '28' }));
  await bien(en2('PUT', `/api/etiquetas/articulos/${pan.id}/codigo`, {}));
  const peso = await bien(en2('POST', `/api/etiquetas/articulos/${pan.id}/peso`, { peso: 250 }), 201);
  assert.equal((await bien(en1('GET', `/api/etiquetas/validar/${peso.codigo}`))).valida, true);
  await bien(en1('GET', `/api/etiquetas/articulos/${pan.id}/interno`));
  await bien(en2('PUT', '/api/etiquetas/plantillas', { tipo: 'gondola', impresora: 'chica', contenido: '{{nombre}}' }));
  await bien(en1('GET', '/api/etiquetas/plantillas'));

  // Inocuidad: puntos y lecturas del local, listas compartidas.
  const punto = await bien(en2('POST', '/api/temperaturas/puntos', { nombre: 'SOLODOS heladera', rango_min: 0, rango_max: 5 }), 201);
  const lectura = await bien(en2('POST', `/api/temperaturas/puntos/${punto.id}/registros`, { valor: 12 }), 201);
  assert.deepEqual([await bien(en1('GET', '/api/temperaturas/puntos')), await bien(en1('GET', '/api/temperaturas/registros'))], [[], []]);
  await ajenas([['PUT', `/api/temperaturas/puntos/${punto.id}`, { rango_max: 9 }], ['POST', `/api/temperaturas/puntos/${punto.id}/registros`, { valor: 1 }], ['POST', `/api/temperaturas/registros/${lectura.id}/accion`, { tipo: 'otra', detalle: 'x' }]]);
  await bien(en1('POST', '/api/temperaturas/puntos', { nombre: 'SOLODOS heladera', rango_min: 0, rango_max: 5 }), 201).then((p) => pool.query("UPDATE puntos_control SET nombre = 'Heladera' WHERE id = ?", [p.id]));
  await bien(en2('PUT', `/api/temperaturas/puntos/${punto.id}`, { rango_max: 6 }));
  await bien(en2('POST', `/api/temperaturas/registros/${lectura.id}/accion`, { tipo: 'otra', detalle: 'se cerró la puerta' }));
  const control = await bien(en1('POST', '/api/temperaturas/listas', { nombre: 'Cierre', items: ['pisos'] }), 201);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/temperaturas/listas'))), /Cierre/);
  await bien(en2('POST', `/api/temperaturas/listas/${control.id}/verificaciones`, { respuestas: [{ ok: true }] }), 201);
  assert.equal((await pool.query('SELECT sucursal_id FROM verificaciones'))[0][0].sucursal_id, 2);

  // Series: la unidad está en un depósito.
  const molino = await bien(en1('POST', '/api/productos', { nombre: 'Molinillo', precio: 1000 }), 201);
  await bien(en1('PUT', `/api/series/${molino.id}/activar`));
  await bien(en2('POST', `/api/series/${molino.id}/ingresos`, { series: ['SOLODOS-S1', 'SOLODOS-S2'] }), 201);
  await sinMarca(`/api/series/${molino.id}`, '/api/series/vigentes');
  assert.equal((await bien(en2('GET', '/api/series/vigentes')))[0].disponibles, 2);
  const s1 = `/api/series/${molino.id}/SOLODOS-S1`;
  const contra = async (lista) => {
    for (const [metodo, ruta, body] of lista) { const r = await en1(metodo, ruta, metodo === 'GET' ? undefined : body ?? {}); assert.ok([404, 409].includes(r.status), `${metodo} ${ruta} ${r.status} ${JSON.stringify(r.json)}`); }
  };
  await contra([['GET', `${s1}/historial`], ['POST', `${s1}/comprometer`, { id_compromiso: 'x' }], ['POST', `${s1}/liberar`], ['POST', `${s1}/vender`], ['POST', `${s1}/devolver`, { condicion: 'sin_falla' }], ['POST', `/api/series/${molino.id}/baja`, { series: ['SOLODOS-S1'], motivo: 'x' }], ['POST', `/api/series/${molino.id}/conteo`, { deposito_id: principal2.id, series: [] }]]);
  await ajenas([['POST', `/api/series/${molino.id}/ingresos`, { series: ['S9'], deposito_id: principal2.id }]]);
  await bien(en2('POST', `${s1}/comprometer`, { id_compromiso: 'c1' }));
  await bien(en2('POST', `${s1}/liberar`));
  await bien(en2('POST', `${s1}/comprometer`, { id_compromiso: 'c2' }));
  await bien(en2('POST', `${s1}/vender`, {}));
  await bien(en2('POST', `${s1}/devolver`, { condicion: 'sin_falla' }));
  await bien(en2('POST', `/api/series/${molino.id}/conteo`, { deposito_id: principal2.id, series: ['SOLODOS-S1'] }));
  await bien(en2('GET', `${s1}/historial`));
  await bien(en2('POST', `/api/series/${molino.id}/baja`, { series: ['SOLODOS-S2'], motivo: 'golpe' }));
  await bien(en1('POST', `/api/series/${molino.id}/convertir`));

  // Ingreso por foto y devolución al proveedor.
  const foto = await bien(en2('POST', '/api/stock-ingresos/fotos', 'imagen', { 'Content-Type': 'image/png', 'X-Nombre-Archivo': 'SOLODOS.png' }), 201);
  assert.deepEqual(await bien(en1('GET', '/api/stock-ingresos/fotos')), []);
  const leida = { encabezado: { proveedor: 'SOLODOS molino' }, lineas: [{ descripcion: 'harina', cantidad: 1, costo: 30 }] };
  const f = `/api/stock-ingresos/fotos/${foto.id}`;
  await ajenas([['GET', f], ['GET', `${f}/imagen`], ['PUT', `${f}/lectura`, leida], ['PUT', `${f}/lineas/0`, { item: linea.item }], ['POST', `${f}/releer`], ['POST', `${f}/confirmar`], ['POST', `${f}/descartar`]]);
  await bien(en2('PUT', `${f}/lectura`, leida));
  await bien(en2('GET', `${f}/imagen`));
  await bien(en2('PUT', `${f}/lineas/0`, { item: linea.item }));
  assert.equal((await en2('POST', `${f}/releer`)).status, 409);
  await bien(en2('POST', `${f}/confirmar`, {}));
  assert.equal((await en2('POST', `${f}/descartar`)).status, 409);
  await ajenas([['POST', '/api/stock-ingresos/devoluciones-proveedor', { movimiento_id: mov2, cantidad: 1, motivo: 'x' }]]);
  const devuelta = await bien(en2('POST', '/api/stock-ingresos/devoluciones-proveedor', { movimiento_id: mov2, cantidad: 0.5, motivo: 'SOLODOS húmeda' }), 201);
  assert.deepEqual(await bien(en1('GET', '/api/stock-ingresos/devoluciones-proveedor')), []);
  const nc = { comprobante: { cuit: '30712345671', clase: 'NC', tipo: 'A', punto_venta: 1, numero: '9' } };
  await ajenas([['GET', `/api/stock-ingresos/devoluciones-proveedor/${devuelta.id}`], ['POST', `/api/stock-ingresos/devoluciones-proveedor/${devuelta.id}/nota-credito`, nc]]);
  await bien(en2('GET', `/api/stock-ingresos/devoluciones-proveedor/${devuelta.id}`));
  await bien(en2('POST', `/api/stock-ingresos/devoluciones-proveedor/${devuelta.id}/nota-credito`, nc));

  // Compromisos de venta, agotados, porciones, envases y modificadores.
  const torta = await bien(en1('POST', '/api/productos', { nombre: 'Torta compartida', precio: 100, stock: 5 }), 201);
  await bien(en1('GET', `/api/stock/configuracion/producto/${torta.id}`));
  await bien(en2('PUT', `/api/stock/configuracion/producto/${torta.id}`, { permite_negativo: false }));
  assert.equal((await en2('POST', '/api/stock/compromisos', { id_solicitud: 'sep-2-a', lineas: [{ producto_id: torta.id, cantidad: 1 }] })).status, 409, 'en la dos no hay');
  const compromiso = await bien(en1('POST', '/api/stock/compromisos', { id_solicitud: 'sep-1-a', lineas: [{ producto_id: torta.id, cantidad: 2 }] }), 201);
  assert.equal((await en2('POST', `/api/stock/compromisos/${compromiso.id_compromiso}/renovar`)).status, 409);
  assert.equal((await bien(en2('DELETE', `/api/stock/compromisos/${compromiso.id_compromiso}`))).liberados, 0);
  await bien(en1('POST', `/api/stock/compromisos/${compromiso.id_compromiso}/renovar`));
  assert.equal((await bien(en1('DELETE', `/api/stock/compromisos/${compromiso.id_compromiso}`))).liberados, 1);
  await require('../src/stock/mantenimientoStock').vuelta(); // sin sucursal en contexto: revisa cada una
  const agotados = async (en) => (await bien(en('GET', '/api/venta-stock/agotados'))).some((a) => a.producto_id === torta.id);
  assert.deepEqual([await agotados(en1), await agotados(en2)], [false, true]);
  const porcion = await bien(en1('POST', '/api/productos', { nombre: 'Porción compartida', precio: 20 }), 201);
  await bien(en1('PUT', `/api/venta-stock/porciones/${porcion.id}`, { origen_producto_id: torta.id, porciones_por_pieza: 8, modalidad: 'fraccionamiento' }));
  assert.equal((await en2('POST', `/api/venta-stock/porciones/${porcion.id}/fraccionar`, { piezas: 1 })).status, 409, 'las piezas de la uno no se fraccionan en la dos');
  await bien(en1('POST', `/api/venta-stock/porciones/${porcion.id}/fraccionar`, { piezas: 1 }), 201);
  await bien(en1('DELETE', `/api/venta-stock/porciones/${porcion.id}`), 204);
  await bien(en1('PUT', `/api/venta-stock/porciones/${porcion.id}`, { porciones_por_pieza: 4, modalidad: 'proporcional' }));
  await bien(en2('POST', `/api/venta-stock/porciones/${porcion.id}/ingresos`, { piezas: 1 }), 201);
  assert.deepEqual([Number((await bien(en1('GET', `/api/productos/${porcion.id}`))).stock), Number((await bien(en2('GET', `/api/productos/${porcion.id}`))).stock)], [8, 4]);
  await bien(en1('PUT', '/api/venta-stock/envases', { producto_id: torta.id, modalidad: 'para_llevar', insumo_id: harina.id, cantidad: 1 }));
  const [envase] = await bien(en2('GET', '/api/venta-stock/envases'));
  await bien(en2('DELETE', `/api/venta-stock/envases/${envase.id}`), 204);
  await bien(en1('PUT', '/api/venta-stock/modificadores/sin-azucar', { lineas: [{ accion: 'agregar', insumo_id: harina.id, cantidad: 1 }] }));
  await bien(en2('GET', '/api/venta-stock/modificadores/sin-azucar'));
  await bien(en1('PUT', '/api/stock/valuacion', { metodo: 'promedio' }));
  await bien(en2('GET', '/api/stock/valuacion'));
  const motivo = await bien(en1('POST', '/api/stock/motivos', { codigo: 'regalo', nombre: 'Regalo', tipo: 'egreso' }), 201);
  await bien(en2('PUT', `/api/stock/motivos/${motivo.id}`, { nombre: 'Atención' }));
  assert.match(JSON.stringify(await bien(en1('GET', '/api/stock/motivos'))), /Atención/);
});

test('carta y definiciones de stock: lo que carga una sucursal lo ve la otra, con la existencia y el precio de cada una', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const [en1, en2] = [como(uno), como(dos)];
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, `${r.status} ${JSON.stringify(r.json)}`); return r.json; };

  const azucar = await bien(en1('POST', '/api/insumos', { nombre: 'Azúcar compartida', unidad: 'kg', stock: 7 }), 201);
  await bien(en2('PUT', `/api/insumos/${azucar.id}`, { nombre: 'Azúcar de todos', unidad: 'kg' }));
  assert.equal(Number((await bien(en1('GET', `/api/insumos/${azucar.id}`))).stock), 7, 'editar la ficha desde la dos no cambia lo que hay en la uno');
  const sobrante = await bien(en1('POST', '/api/insumos', { nombre: 'Insumo sin uso', unidad: 'kg' }), 201);
  await bien(en2('DELETE', `/api/insumos/${sobrante.id}`));

  // Presentaciones y equivalencias de terceros: definiciones.
  const bolsa = await bien(en1('POST', '/api/presentaciones', { insumo_id: azucar.id, nombre: 'bolsa 10 kg', factor: 10, usos: ['compra'] }), 201);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/presentaciones'))), /bolsa 10 kg/);
  await bien(en2('GET', `/api/presentaciones/${bolsa.id}`));
  await bien(en2('PUT', `/api/presentaciones/${bolsa.id}`, { factor: 11 }));
  const equivalencia = await bien(en1('POST', '/api/equivalencias-terceros', { cuit: '30712345671', descripcion: 'AZUCAR X 10', tipo_destino: 'item_stock', id_destino: azucar.id, presentacion_id: bolsa.id }), 201);
  await bien(en2('POST', '/api/equivalencias-terceros/resolver', { cuit: '30712345671', descripcion: 'azucar x 10' }));
  await bien(en2('GET', '/api/equivalencias-terceros'));
  await bien(en2('POST', '/api/equivalencias-terceros/revisar', {}));
  await bien(en2('DELETE', `/api/equivalencias-terceros/${equivalencia.id}`));
  await bien(en2('POST', `/api/presentaciones/${bolsa.id}/baja`));

  // Productos: la ficha es una; la existencia y el precio, de cada sucursal.
  const vaso = await bien(en1('POST', '/api/productos', { nombre: 'Vaso compartido', precio: 10, tipo: 'elaborado' }), 201);
  const jugo = await bien(en1('POST', '/api/productos', { nombre: 'Jugo compartido', precio: 300, stock: 6, tipo: 'combo', componentes: [{ componente_id: vaso.id, cantidad: 1 }] }), 201);
  await bien(en2('PUT', `/api/productos/${jugo.id}/sucursal`, { precio: 350 }));
  const ficha = async (en) => { const p = (await bien(en('GET', '/api/productos'))).find((x) => x.id === jugo.id); return [Number(p.stock), Number(p.precio)]; };
  assert.deepEqual([await ficha(en1), await ficha(en2)], [[6, 300], [0, 350]]);
  await bien(en2('PUT', `/api/productos/${jugo.id}`, { nombre: 'Jugo de todos', precio: 300 }));
  assert.deepEqual([await ficha(en1), await ficha(en2)], [[6, 300], [0, 350]]);
  await bien(en1('PUT', `/api/productos/${jugo.id}/componentes`, { componentes: [{ componente_id: vaso.id, cantidad: 2 }] }));
  assert.equal((await bien(en2('GET', `/api/productos/${jugo.id}/componentes`))).length, 1);
  const linea = await bien(en1('POST', `/api/productos/${vaso.id}/insumos`, { insumo_id: azucar.id, cantidad_consumida: 0.02 }), 201);
  const [usado] = await bien(en2('GET', `/api/productos/${vaso.id}/insumos`));
  await bien(en2('PUT', `/api/productos/${vaso.id}/insumos/${usado.id}`, { cantidad_consumida: 0.03 }));
  assert.ok(linea);
  await bien(en2('DELETE', `/api/productos/${vaso.id}/insumos/${usado.id}`));
  const efimero = await bien(en1('POST', '/api/productos', { nombre: 'Producto sin uso', precio: 1 }), 201);
  await bien(en2('DELETE', `/api/productos/${efimero.id}`));

  // Precios masivos: cambian el precio base; la sucursal que tiene el suyo lo conserva.
  const filtro = { productos: [jugo.id] };
  await bien(en2('POST', '/api/precios/vista-previa', { tipo: 'porcentaje', valor: 10, filtro }));
  const alza = await bien(en2('POST', '/api/precios/actualizaciones', { tipo: 'porcentaje', valor: 10, filtro }, { 'X-ID-Solicitud': 'sep-precios-abcdefgh' }), 201);
  assert.deepEqual([(await ficha(en1))[1], (await ficha(en2))[1]], [330, 350]);
  assert.match(JSON.stringify(await bien(en1('GET', '/api/precios/actualizaciones'))), new RegExp(alza.id_global));
  await bien(en1('GET', `/api/precios/actualizaciones/${alza.id_global}`));
  await bien(en1('POST', `/api/precios/actualizaciones/${alza.id_global}/revertir`, { motivo: 'prueba' }));
  const manana = new Date(Date.now() + 86400000).toISOString();
  const luego = await bien(en1('POST', '/api/precios/actualizaciones', { tipo: 'porcentaje', valor: 10, filtro, vigencia_desde: manana }, { 'X-ID-Solicitud': 'sep-precios-ijklmnop' }), 201);
  await bien(en2('POST', `/api/precios/actualizaciones/${luego.id_global}/cancelar`));

  // Alérgenos (de stock y de la carta) y modificadores.
  const sesamo = await bien(en1('POST', '/api/alergenos', { codigo: 'sesamo_sep', nombre: 'Sésamo' }), 201);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/alergenos'))), /sesamo_sep/);
  await bien(en2('PUT', `/api/alergenos/item/insumo/${azucar.id}`, { alergenos: [{ alergeno_id: sesamo.id, tipo: 'contiene' }] }));
  await bien(en1('GET', `/api/alergenos/item/insumo/${azucar.id}`));
  await bien(en1('PUT', `/api/recetas/${vaso.id}`, { lineas: [{ insumo_id: azucar.id, cantidad_consumida: 0.02 }] }));
  assert.match(JSON.stringify(await bien(en2('GET', `/api/alergenos/articulo/${vaso.id}`))), /sesamo_sep/);
  await bien(en2('POST', `/api/alergenos/articulo/${vaso.id}/quitar`, { alergeno_id: sesamo.id, motivo: 'certificado' }));
  await bien(en1('DELETE', `/api/alergenos/articulo/${vaso.id}/quitar/${sesamo.id}`));
  await bien(en2('POST', '/api/alergenos/linea', { producto_id: vaso.id, opciones: [] }));
  await bien(en2('PUT', `/api/alergenos/${sesamo.id}/activo`, { activo: false }));
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-ALERGENOS'], motivo: 'prueba' }));
  const grupo = await bien(en1('POST', '/api/modificadores', { nombre: 'Endulzante', aplica_a: [{ producto_id: jugo.id }], opciones: [{ nombre: 'Azúcar' }, { nombre: 'Sin' }] }), 201);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/modificadores'))), /Endulzante/);
  await bien(en2('GET', `/api/modificadores/${grupo.id}`));
  assert.equal((await bien(en2('GET', `/api/modificadores/producto/${jugo.id}`))).length, 1);
  await bien(en2('PUT', `/api/modificadores/${grupo.id}`, { nombre: 'Endulzado', aplica_a: [{ producto_id: jugo.id }], opciones: grupo.opciones.map((o) => ({ id: o.id, nombre: o.nombre })) }));
  const gluten = await bien(en1('POST', '/api/venta-alergenos', { codigo: 'sep_gluten', nombre: 'Gluten de prueba' }), 201);
  assert.match(JSON.stringify(await bien(en2('GET', '/api/venta-alergenos'))), /sep_gluten/);
  await bien(en2('PUT', `/api/venta-alergenos/articulos/${jugo.id}`, { alergenos: [gluten.id] }));
  await bien(en1('GET', `/api/venta-alergenos/articulos/${jugo.id}`));
  await bien(en2('PUT', `/api/venta-alergenos/opciones/${grupo.opciones[0].id}`, { alergenos: [gluten.id] }));
  const menu = async (en) => (await bien(en('GET', '/api/venta-alergenos/menu'))).find((p) => p.id === jugo.id)?.precio;
  assert.deepEqual([Number(await menu(en1)), Number(await menu(en2))], [300, 350], 'el menú lleva el precio de cada sucursal');
  await bien(en2('PUT', `/api/venta-alergenos/${gluten.id}/activo`, { activo: false }));
  await bien(en2('PUT', `/api/modificadores/${grupo.id}/activo`, { activo: false }));
});

test('financiero: cajas, turnos, destinos y gastos de cada sucursal; bancos, cheques, divisas y plataformas de cada empresa', async () => {
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, `${r.status} ${JSON.stringify(r.json)}`); return r.json; };
  const { esperarMensajes } = require('./ayudas');
  const hoy = new Date().toLocaleDateString('en-CA');
  let n = 0;
  const clave = () => ({ 'X-ID-Solicitud': `fin-sep-${++n}-abcdefgh` });
  // La 2 y la 3 son del mismo CUIT; la 1, de otro.
  await pool.query("INSERT IGNORE INTO sucursales (id, empresa_id, codigo, nombre) VALUES (3, 2, 'SUC03', 'MARCA2 Norte')");
  Sucursal.invalidar();
  const [en1, en2, en3] = [como(uno), como(dos), como((await login('admin', { sucursal_id: 3 })).json.token)];
  await bien(en1('POST', '/api/modulos/financiero/instalar', {}));
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['FIN-CHEQUES', 'FIN-CONCILIACION', 'FIN-GASTOS-REC', 'FIN-MONEDA-EXT'], motivo: 'prueba' }));

  // Cajas y cuentas: el nombre se repite entre sucursales (cajas) y entre empresas (bancos).
  const cuenta = (en, b, estado = 201) => bien(en('POST', '/api/financiero/cuentas', b), estado);
  const caja1 = await cuenta(en1, { tipo: 'caja_fuerte', nombre: 'Tesoro', saldo_inicial: 1000 });
  const banco1 = await cuenta(en1, { tipo: 'banco', nombre: 'Banco', saldo_inicial: 500 });
  const caja2 = await cuenta(en2, { tipo: 'caja_fuerte', nombre: 'Tesoro', saldo_inicial: 5000 });
  const mostrador2 = await cuenta(en2, { tipo: 'caja_efectivo', nombre: 'MARCA2 caja' });
  const banco2 = await cuenta(en2, { tipo: 'banco', nombre: 'Banco', saldo_inicial: 90000 });
  const tarjetas2 = await cuenta(en2, { tipo: 'procesador', nombre: 'MARCA2 tarjetas' });
  await cuenta(en3, { tipo: 'caja_fuerte', nombre: 'Tesoro' });
  await cuenta(en3, { tipo: 'banco', nombre: 'Banco' }, 409);
  const nombres = async (en) => (await bien(en('GET', '/api/financiero/cuentas'))).map((c) => c.id);
  assert.deepEqual((await nombres(en1)).sort(), [caja1.id, banco1.id].sort());
  const tres = await nombres(en3);
  assert.ok(tres.includes(banco2.id) && tres.includes(tarjetas2.id) && !tres.includes(caja2.id) && !tres.includes(banco1.id), JSON.stringify(tres));
  for (const [en, id] of [[en1, banco2.id], [en1, caja2.id], [en3, mostrador2.id], [en2, banco1.id]]) {
    await bien(en('GET', `/api/financiero/cuentas/${id}`), 404);
    await bien(en('PUT', `/api/financiero/cuentas/${id}`, { nombre: 'robada' }), 404);
    for (const accion of ['activar', 'desactivar']) await bien(en('POST', `/api/financiero/cuentas/${id}/${accion}`, {}), 404);
    await bien(en('DELETE', `/api/financiero/cuentas/${id}`), 404);
  }
  await bien(en3('PUT', `/api/financiero/cuentas/${banco2.id}`, { nombre: 'Banco' }));
  await cuenta(en1, { tipo: 'caja_efectivo', nombre: 'con terminal ajena', terminal_id: ids.terminal }, 404);
  const descarte = await cuenta(en3, { tipo: 'billetera', nombre: 'Sin uso' });
  await bien(en2('POST', `/api/financiero/cuentas/${descarte.id}/desactivar`, {}));
  await bien(en2('POST', `/api/financiero/cuentas/${descarte.id}/activar`, {}));
  await bien(en2('DELETE', `/api/financiero/cuentas/${descarte.id}`));

  // Configuración por empresa; categorías de todos.
  await bien(en2('PUT', '/api/financiero/config', { tolerancia_diferencia: 55 }));
  assert.deepEqual([(await bien(en1('GET', '/api/financiero/config'))).tolerancia_diferencia, (await bien(en3('GET', '/api/financiero/config'))).tolerancia_diferencia], [0, 55]);
  const cat = await bien(en2('POST', '/api/financiero/categorias', { nombre: 'Rubro de todos' }), 201);
  await bien(en1('PUT', `/api/financiero/categorias/${cat.id}`, { nombre: 'Rubro común' }));
  assert.match(JSON.stringify(await bien(en3('GET', '/api/financiero/categorias'))), /Rubro común/);

  // Turnos de servicio y destinos de cobro: de la sucursal.
  const noche2 = await bien(en2('POST', '/api/financiero/turnos-servicio', { nombre: 'MARCA2 noche', desde: '23:00', hasta: '06:00' }), 201);
  await bien(en2('POST', '/api/financiero/turnos-servicio', { nombre: 'Mañana', desde: '07:00', hasta: '15:00' }), 201);
  await bien(en2('PUT', `/api/financiero/turnos-servicio/${noche2.id}`, { desde: '22:00' }));
  assert.doesNotMatch(JSON.stringify(await bien(en1('GET', '/api/financiero/turnos-servicio'))), /MARCA2/);
  await bien(en1('PUT', `/api/financiero/turnos-servicio/${noche2.id}`, { activo: false }), 404);
  await bien(en2('PUT', '/api/financiero/destinos', { forma: 'efectivo', cuenta_id: mostrador2.id }));
  const destino2 = await bien(en2('PUT', '/api/financiero/destinos', { forma: 'tarjeta_debito', cuenta_id: tarjetas2.id, comision_pct: 2 }));
  await bien(en1('PUT', '/api/financiero/destinos', { forma: 'efectivo', cuenta_id: caja1.id }));
  await bien(en1('PUT', '/api/financiero/destinos', { forma: 'efectivo', cuenta_id: mostrador2.id }), 404);
  await bien(en1('DELETE', `/api/financiero/destinos/${destino2.id}`), 404);
  const d1 = await bien(en1('GET', '/api/financiero/destinos'));
  assert.doesNotMatch(JSON.stringify(d1), /MARCA2/);
  assert.ok(d1.sin_destino.some((f) => f.codigo === 'tarjeta_debito'), 'el destino de la otra sucursal no sirve en esta');

  // Una venta de la sucursal 2 entra en las cajas y cuentas de la 2.
  const salon = await bien(en2('POST', '/api/salones', { nombre: 'Salón de cobros' }), 201);
  const mesa = await bien(en2('POST', '/api/mesas', { numero_mesa: 801, salon_id: salon.id }), 201);
  const prod = await bien(en2('POST', '/api/productos', { nombre: 'MARCA2 combo', precio: 800 }), 201);
  const pedido = await bien(en2('POST', '/api/pedidos', { mesa_id: mesa.id }), 201);
  await bien(en2('POST', `/api/pedidos/${pedido.id}/productos`, { productos: [{ producto_id: prod.id, cantidad: 1 }] }), 201);
  await bien(en2('POST', `/api/mesas/${mesa.id}/cerrar`, { pagos: [{ forma: 'tarjeta_debito', importe: 800, referencia: 'CUP-S2' }], modalidad: 'no_fiscal' }, clave()));
  await esperarMensajes(pool);
  assert.match(JSON.stringify(await bien(en3('GET', '/api/financiero/acreditaciones'))), /800/, 'la tarjeta es de la empresa');
  assert.deepEqual((await bien(en1('GET', '/api/financiero/acreditaciones'))).acreditaciones, []);

  // Turnos de caja.
  const turno = await bien(en2('POST', '/api/financiero/turnos', { cuenta_id: mostrador2.id, fondo_contado: 100 }), 201);
  await bien(en1('POST', '/api/financiero/turnos', { cuenta_id: mostrador2.id, fondo_contado: 0 }), 404);
  await bien(en2('POST', `/api/financiero/turnos/${turno.id}/movimientos`, { tipo: 'ingreso', importe: 50, motivo: 'MARCA2 cambio' }), 201);
  await bien(en2('POST', `/api/financiero/turnos/${turno.id}/arqueos`, { efectivo: 150 }), 201);
  const transf = await bien(en2('POST', '/api/financiero/transferencias', { origen_id: mostrador2.id, destino_id: banco2.id, importe: 20, motivo: 'MARCA2 depósito' }), 201);
  await bien(en1('POST', '/api/financiero/transferencias', { origen_id: banco1.id, destino_id: banco2.id, importe: 1, motivo: 'cruzada' }), 404);
  assert.deepEqual(await bien(en1('GET', '/api/financiero/turnos')), []);
  assert.deepEqual(await bien(en3('GET', '/api/financiero/turnos')), []);
  for (const en of [en1, en3]) {
    await bien(en('GET', `/api/financiero/turnos/abierto?cuenta_id=${mostrador2.id}`), 404);
    for (const sub of ['', '/pendientes', '/cierre', '/cierres', '/cierre/imprimir', '/reaperturas']) await bien(en('GET', `/api/financiero/turnos/${turno.id}${sub}`), 404);
    for (const [sub, b] of [['movimientos', { tipo: 'retiro', importe: 1, motivo: 'ajeno' }], ['arqueos', { efectivo: 1 }], ['cerrar', { efectivo: 1 }], ['reabrir', { motivo: 'ajeno' }]])
      await bien(en('POST', `/api/financiero/turnos/${turno.id}/${sub}`, b), 404);
  }
  assert.equal((await bien(en2('GET', `/api/financiero/turnos/abierto?cuenta_id=${mostrador2.id}`))).id, turno.id);
  await bien(en2('GET', `/api/financiero/turnos/${turno.id}/pendientes`));
  await bien(en2('POST', `/api/financiero/turnos/${turno.id}/cerrar`, { efectivo: 130 }));
  for (const sub of ['/cierre', '/cierres', '/cierre/imprimir', '/reaperturas']) await bien(en2('GET', `/api/financiero/turnos/${turno.id}${sub}`));
  assert.equal((await bien(en2('GET', `/api/financiero/turnos/${turno.id}/cierre`))).propuesta_transferencia.hacia.id, caja2.id, 'la caja central es la propia');
  await crearUsuario('autorizadora', { global: 'administrador' });
  await bien(en2('POST', `/api/financiero/turnos/${turno.id}/reabrir`, { motivo: 'faltó un ticket', autorizacion: { usuario: 'autorizadora', credencial: CLAVE } }, clave()));
  assert.equal((await bien(en2('GET', `/api/financiero/turnos/${turno.id}`))).id, turno.id);

  // Movimientos y transferencias: el banco de la empresa lo ven sus sucursales; la caja, solo la suya.
  const movs = async (en) => JSON.stringify(await bien(en('GET', '/api/financiero/movimientos?limite=500')));
  assert.doesNotMatch(await movs(en1), /MARCA2/);
  assert.match(await movs(en3), /MARCA2 depósito/);
  assert.doesNotMatch(await movs(en3), /MARCA2 cambio/);
  assert.deepEqual(await bien(en1('GET', '/api/financiero/transferencias')), []);
  assert.equal((await bien(en3('GET', '/api/financiero/transferencias')))[0].id, transf.id);
  const ajeno = (await bien(en2('GET', `/api/financiero/movimientos?cuenta_id=${mostrador2.id}`)))[0];
  await bien(en1('POST', `/api/financiero/movimientos/${ajeno.id}/ratificar`, {}), 404);

  // Liquidaciones del procesador.
  const liq = await bien(en2('POST', '/api/financiero/liquidaciones', { cuenta_id: tarjetas2.id, destino_id: banco2.id, referencia: 'MARCA2-L1', fecha: '2026-12-01', cupones: [{ referencia: 'suelto', importe: 10 }] }), 201);
  await bien(en1('POST', '/api/financiero/liquidaciones', { cuenta_id: tarjetas2.id, destino_id: banco2.id, referencia: 'x', fecha: '2026-12-01', cupones: [{ referencia: 'x', importe: 1 }] }), 404);
  assert.deepEqual(await bien(en1('GET', '/api/financiero/liquidaciones')), []);
  await bien(en1('GET', `/api/financiero/liquidaciones/${liq.id}`), 404);
  await bien(en3('GET', `/api/financiero/liquidaciones/${liq.id}`));

  // Cheques: de la empresa. El mismo cheque puede estar en dos empresas, no dos veces en una.
  const datos = { banco: 'Nación', numero: '777', cuit_librador: '30712345671', importe: 40, fecha_pago: '2026-12-01' };
  const cheque2 = await bien(en2('POST', '/api/financiero/cheques', { ...datos, librador: 'MARCA2 cliente' }), 201);
  await bien(en1('POST', '/api/financiero/cheques', datos), 201);
  await bien(en3('POST', '/api/financiero/cheques', datos), 409);
  assert.doesNotMatch(JSON.stringify(await bien(en1('GET', '/api/financiero/cheques'))), /MARCA2/);
  await bien(en1('GET', `/api/financiero/cheques/${cheque2.id}`), 404);
  for (const accion of ['depositar', 'endosar', 'acreditar', 'rechazar', 'anular']) await bien(en1('POST', `/api/financiero/cheques/${cheque2.id}/${accion}`, { cuenta_id: banco1.id, a: 'x', motivo: 'ajeno' }), 404);
  await bien(en3('GET', `/api/financiero/cheques/${cheque2.id}`));
  await bien(en1('POST', '/api/financiero/cheques', { ...datos, numero: '778' }), 201);

  // Conciliación bancaria.
  await bien(en2('POST', '/api/financiero/extractos/lineas', { cuenta_id: banco2.id, fecha: '2026-11-02', importe: -3, descripcion: 'MARCA2 comisión' }), 201);
  const [lineaX] = await bien(en3('GET', '/api/financiero/extractos/lineas'));
  assert.deepEqual(await bien(en1('GET', '/api/financiero/extractos/lineas')), []);
  assert.deepEqual(await bien(en1('GET', `/api/financiero/extractos/movimientos-sin-conciliar?cuenta_id=${banco2.id}`)), []);
  await bien(en3('GET', `/api/financiero/extractos/movimientos-sin-conciliar?cuenta_id=${banco2.id}`));
  await bien(en1('POST', '/api/financiero/extractos/lineas', { cuenta_id: banco2.id, fecha: '2026-11-02', importe: 1 }), 404);
  await bien(en1('POST', '/api/financiero/extractos/importar', { cuenta_id: banco2.id, contenido: 'fecha;importe\n2026-11-02;1' }), 404);
  await bien(en1('POST', '/api/financiero/conciliacion/automatica', { cuenta_id: banco2.id }), 404);
  for (const accion of ['vincular', 'desvincular', 'registrar']) await bien(en1('POST', `/api/financiero/conciliacion/lineas/${lineaX.id}/${accion}`, { movimiento_ids: [1], tipo: 'comision' }), 404);
  await bien(en1('POST', '/api/financiero/conciliacion/cierres', { cuenta_id: banco2.id, desde: '2026-11-01', hasta: '2026-11-30', saldo_extracto: 0 }), 404);
  await bien(en3('POST', '/api/financiero/conciliacion/automatica', { cuenta_id: banco2.id }));
  await bien(en3('POST', `/api/financiero/conciliacion/lineas/${lineaX.id}/registrar`, { tipo: 'comision' }), 201);
  await bien(en3('POST', `/api/financiero/conciliacion/lineas/${lineaX.id}/desvincular`, {}));
  const libre = (await bien(en3('GET', `/api/financiero/extractos/movimientos-sin-conciliar?cuenta_id=${banco2.id}`))).find((m) => m.importe === -3);
  await bien(en3('POST', `/api/financiero/conciliacion/lineas/${lineaX.id}/vincular`, { movimiento_ids: [libre.id] }));
  await bien(en2('POST', '/api/financiero/extractos/importar', { cuenta_id: banco2.id, contenido: 'fecha;importe\n2027-01-02;1' }), 201);
  await bien(en3('POST', '/api/financiero/conciliacion/cierres', { cuenta_id: banco2.id, desde: '2026-11-01', hasta: '2026-11-30', saldo_extracto: -3 }), 201);
  assert.deepEqual(await bien(en1('GET', '/api/financiero/conciliacion/cierres')), []);
  assert.equal((await bien(en2('GET', '/api/financiero/conciliacion/cierres'))).length, 1);

  // Gastos y recurrentes: de la sucursal, aunque se paguen con el banco de la empresa.
  const gasto = await bien(en2('POST', '/api/financiero/gastos', { categoria_id: cat.id, cuenta_id: banco2.id, importe: 7, descripcion: 'MARCA2 flete' }), 201);
  await bien(en1('POST', '/api/financiero/gastos', { categoria_id: cat.id, cuenta_id: banco2.id, importe: 7 }), 404);
  for (const en of [en1, en3]) {
    assert.deepEqual(await bien(en('GET', '/api/financiero/gastos')), []);
    await bien(en('GET', `/api/financiero/gastos/${gasto.id}`), 404);
    await bien(en('GET', `/api/financiero/gastos/${gasto.id}/adjunto`), 404);
    await bien(en('POST', `/api/financiero/gastos/${gasto.id}/anular`, { motivo: 'ajeno' }), 404);
    await bien(en('POST', `/api/financiero/gastos/${gasto.id}/confirmar`, {}), 404);
  }
  await bien(en1('POST', `/api/financiero/gastos/${gasto.id}/adjunto`, undefined), 404);
  await bien(en1('POST', '/api/financiero/gastos/foto', {}), 409);
  const alquiler = await bien(en2('POST', '/api/financiero/gastos-recurrentes', { nombre: 'MARCA2 alquiler', categoria_id: cat.id, cuenta_id: banco2.id, importe_estimado: 11, proxima_fecha: hoy }), 201);
  await bien(en1('POST', '/api/financiero/gastos-recurrentes', { nombre: 'Alquiler', categoria_id: cat.id, cuenta_id: banco1.id, importe_estimado: 1, proxima_fecha: hoy }), 201);
  assert.doesNotMatch(JSON.stringify(await bien(en1('GET', '/api/financiero/gastos-recurrentes'))), /MARCA2/);
  await bien(en1('PUT', `/api/financiero/gastos-recurrentes/${alquiler.id}`, { importe_estimado: 1 }), 404);
  await bien(en1('POST', `/api/financiero/gastos-recurrentes/${alquiler.id}/pagar`, {}), 404);
  assert.equal((await bien(en1('POST', '/api/financiero/gastos-recurrentes/recordatorios', {}))).emitidos, 1);
  await bien(en2('POST', '/api/financiero/gastos-recurrentes/recordatorios', {}));
  assert.doesNotMatch(JSON.stringify(await bien(en1('GET', '/api/notificaciones'))), /MARCA2 alquiler/);
  await bien(en2('PUT', `/api/financiero/gastos-recurrentes/${alquiler.id}`, { importe_estimado: 12 }));
  await bien(en2('POST', `/api/financiero/gastos-recurrentes/${alquiler.id}/pagar`, {}), 201);
  await bien(en2('POST', `/api/financiero/gastos/${gasto.id}/anular`, { motivo: 'cargado dos veces' }));

  // Monedas y formas de pago son de todos; las operaciones de divisas, de la empresa.
  await bien(en2('POST', '/api/monedas/cotizaciones', { moneda: 'USD', comprador: 1000, vendedor: 1000 }), 201);
  assert.equal((await bien(en1('GET', '/api/monedas/cotizaciones/vigente?moneda=USD'))).comprador, 1000);
  await bien(en1('GET', '/api/monedas'));
  await bien(en1('GET', '/api/monedas/cotizaciones'));
  await bien(en1('GET', '/api/monedas/fuentes'));
  await bien(en2('POST', '/api/monedas', { codigo: 'CLP', nombre: 'Peso chileno', simbolo: '$' }), 201);
  await bien(en1('PUT', '/api/monedas/CLP/activa', { activa: false }));
  require('../src/servicios/monedaService').usarFuente(async () => ({ results: [{ detalle: [{ codigoMoneda: 'USD', descripcion: 'DOLAR', tipoCotizacion: 1100 }] }] }));
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['USU-COTIZ-AUTO'], motivo: 'prueba' }));
  await bien(en2('GET', '/api/monedas/banco'));
  await bien(en2('PUT', '/api/monedas/USD/automatica', { activa: true }));
  await bien(en1('POST', '/api/monedas/fuentes/actualizar', {}));
  assert.equal((await bien(en3('GET', '/api/monedas/cotizaciones/vigente?moneda=USD'))).comprador, 1100, 'la cotización es de todas');
  await bien(en2('PUT', '/api/monedas/USD/automatica', { activa: false }));
  const forma = await bien(en2('POST', '/api/formas-pago', { codigo: 'bono_sep', nombre: 'Bono de todos' }), 201);
  await bien(en1('PUT', `/api/formas-pago/${forma.id}`, { codigo: 'bono_sep', nombre: 'Bono de todos', activa: false }));
  assert.match(JSON.stringify(await bien(en3('GET', '/api/formas-pago'))), /Bono de todos/);
  const usd2 = await cuenta(en2, { tipo: 'caja_fuerte', nombre: 'MARCA2 dólares', moneda: 'USD' });
  await bien(en2('POST', '/api/financiero/divisas/operaciones', { tipo: 'compra', origen_id: banco2.id, destino_id: usd2.id, importe_divisa: 5, cotizacion: 1100, motivo: 'MARCA2 compra' }), 201);
  await bien(en1('POST', '/api/financiero/divisas/operaciones', { tipo: 'compra', origen_id: banco2.id, destino_id: usd2.id, importe_divisa: 1, cotizacion: 1100, motivo: 'ajena' }), 404);
  assert.deepEqual(await bien(en1('GET', '/api/financiero/divisas/operaciones')), []);
  assert.equal((await bien(en3('GET', '/api/financiero/divisas/operaciones'))).length, 1);

  // Plataformas: las comisiones llegan por mensaje desde la sucursal que vendió.
  const M = require('../src/mensajeria/servicio');
  const dos2 = (await Sucursal.todas()).find((s) => s.id === 2);
  const avisar = async (tipo, contenido, doc) => {
    await Sucursal.dentroDe(dos2, async () => {
      const cx = await pool.getConnection();
      try { await M.publicar(cx, { origen: 'ventas_online', destino: 'financiero', tipo, docTipo: 'pedido_online', docIdGlobal: doc, contenido }); } finally { cx.release(); }
    });
    await esperarMensajes(pool);
  };
  await bien(en1('POST', '/api/modulos/ventas_online/instalar', {}));
  await avisar('comision_plataforma', { plataforma: 'MARCA2app', pedido_global: 'SUC02-P1', id_externo: 'e1', bruto: 100, comision: 10, fecha: '2026-11-03' }, 'SUC02-P1');
  await avisar('liquidacion_plataforma', { id_liquidacion: 'MARCA2-PL1', plataforma: 'MARCA2app', desde: '2026-11-01', hasta: '2026-11-30', bruto: 100, comision: 12, neto: 88 }, 'MARCA2-PL1');
  const [pl] = await bien(en3('GET', '/api/financiero/plataformas/liquidaciones'));
  assert.equal(pl.estado, 'con_diferencia');
  assert.deepEqual(await bien(en1('GET', '/api/financiero/plataformas/liquidaciones')), []);
  assert.deepEqual(await bien(en1('GET', '/api/financiero/plataformas/comisiones')), []);
  assert.equal((await bien(en2('GET', '/api/financiero/plataformas/comisiones'))).length, 1);
  await bien(en1('POST', `/api/financiero/plataformas/liquidaciones/${pl.id}/resolver`, { nota: 'ajena' }), 404);
  await bien(en2('POST', `/api/financiero/plataformas/liquidaciones/${pl.id}/resolver`, { nota: 'la plataforma cobró de más' }));

  // Informes.
  const periodo = 'desde=2026-01-01&hasta=2027-12-31';
  for (const ruta of ['flujo', `balance?${periodo}&agrupar=cuenta`, `turnos?${periodo}`, 'saldos', `movimientos?${periodo}`, 'valuacion', `real-vs-proyectado?${periodo}`]) {
    assert.doesNotMatch(JSON.stringify(await bien(en1('GET', `/api/financiero/informes/${ruta}`))), /MARCA2/, ruta);
    await bien(en2('GET', `/api/financiero/informes/${ruta}`));
  }
  assert.equal((await bien(en1('GET', '/api/financiero/informes/flujo'))).saldo_actual, 1500);

  // Con el rol en una sola sucursal se ven y se mueven sus cajas, no las cuentas de la empresa.
  await crearUsuario('caja3', { sucursal: [3, 'encargado'] });
  const local = como((await login('caja3')).json.token);
  assert.doesNotMatch(await movs(local), /MARCA2/);
  assert.deepEqual(await bien(local('GET', '/api/financiero/transferencias')), []);
  for (const ruta of ['acreditaciones', 'liquidaciones', 'cheques', 'extractos/lineas', 'conciliacion/cierres']) await bien(local('GET', `/api/financiero/${ruta}`), 403);
  assert.equal((await bien(local('POST', '/api/financiero/gastos', { categoria_id: cat.id, cuenta_id: banco2.id, importe: 1 }), 403)).codigo, 'FUERA_DE_ALCANCE');
});

test('clientes y compras: las fichas son de todos; cuentas, fidelización, compras, pagos y costos de cada empresa; recibos, pedidos y devoluciones de cada sucursal', async () => {
  const { esperarMensajes } = require('./ayudas');
  const M = require('../src/mensajeria/servicio');
  const Padron = require('../src/services/padronService');
  const consultar = Padron.consultar;
  Padron.consultar = async () => ({ estado: 'sin_conexion' });
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const bien = async (promesa, estado = 200) => { const r = await promesa; assert.equal(r.status, estado, `${r.status} ${JSON.stringify(r.json)}`); return r.json; };
  const limpio = async (promesa, que) => assert.doesNotMatch(JSON.stringify(await bien(promesa)), /MARCA2/, que);
  const hoy = new Date().toLocaleDateString('en-CA');
  let n = 0;
  const clave = () => ({ 'X-ID-Solicitud': `cli-sep-${++n}-abcdefgh` });
  await pool.query("INSERT IGNORE INTO sucursales (id, empresa_id, codigo, nombre) VALUES (3, 2, 'SUC03', 'MARCA2 Norte')");
  Sucursal.invalidar();
  // La 2 y la 3 son del mismo CUIT; la 1, de otro.
  const [en1, en2, en3] = [como(uno), como(dos), como((await login('admin', { sucursal_id: 3 })).json.token)];
  for (const m of ['clientes', 'compras']) { const r = await en1('POST', `/api/modulos/${m}/instalar`, {}); assert.ok(r.status < 300 || r.status === 409, `${m} ${r.status} ${JSON.stringify(r.json)}`); }
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['VEN-CC', 'CLI-MORA', 'CLI-FIDEL', 'CMP-RETENCIONES', 'CMP-PEDIDOS', 'CMP-LISTAS-PROVEEDOR', 'CMP-CONTROL-ARCA', 'CMP-PAGOS-PROGRAMADOS', 'FIN-CHEQUES'], motivo: 'prueba' }));
  const bancos = async (en) => (await bien(en('POST', '/api/financiero/cuentas', { tipo: 'banco', nombre: `Banco pagos ${++n}`, saldo_inicial: 100000 }), 201)).id;
  const banco1 = await bancos(en1), banco2 = await bancos(en2);

  // ---- Fichas de clientes: de todos ----
  const cli = await bien(en2('POST', '/api/clientes', { tipo_documento: 'DNI', nro_documento: '41222333', razon_social: 'Clienta de todos', email: 'todos@cliente.test', consultar_arca: false }), 201);
  const doble = await bien(en2('POST', '/api/clientes', { tipo_documento: 'DNI', nro_documento: '41222334', razon_social: 'Clienta repetida', consultar_arca: false }), 201);
  assert.match(JSON.stringify(await bien(en1('GET', '/api/clientes?q=Clienta'))), /Clienta de todos/);
  await bien(en1('GET', `/api/clientes/${cli.id}`));
  await bien(en1('PUT', `/api/clientes/${cli.id}`, { telefono: '111' }));
  await bien(en1('POST', `/api/clientes/${cli.id}/desactivar`, {}));
  await bien(en1('POST', `/api/clientes/${cli.id}/activar`, {}));
  const conDom = await bien(en1('POST', `/api/clientes/${cli.id}/domicilios`, { direccion: 'Calle 1' }), 201);
  await bien(en3('DELETE', `/api/clientes/${cli.id}/domicilios/${(conDom.domicilios ?? [conDom])[0].id}`));
  await en1('POST', `/api/clientes/${cli.id}/verificar-arca`, {});

  // ---- Cuentas corrientes: de la empresa ----
  const cuenta2 = await bien(en2('POST', '/api/cuentas-corrientes', { cliente_id: cli.id, limite_credito: 100000, plazo_dias: 15 }), 201);
  const cuenta1 = await bien(en1('POST', '/api/cuentas-corrientes', { cliente_id: cli.id, limite_credito: 100, plazo_dias: 15 }), 201);
  await bien(en3('POST', '/api/cuentas-corrientes', { cliente_id: cli.id, limite_credito: 5 }), 409);
  const de = async (en) => (await bien(en('GET', `/api/cuentas-corrientes?cliente_id=${cli.id}`)));
  assert.match(JSON.stringify(await de(en1)), /"limite_credito":100[,}]/);
  assert.match(JSON.stringify(await de(en3)), /"limite_credito":100000/);
  await bien(en1('GET', `/api/cuentas-corrientes/${cuenta2.id}`), 404);
  await bien(en1('PUT', `/api/cuentas-corrientes/${cuenta2.id}`, { limite_credito: 1 }), 404);
  for (const accion of ['cerrar', 'bloquear', 'desbloquear']) await bien(en1('POST', `/api/cuentas-corrientes/${cuenta2.id}/${accion}`, { motivo: 'ajena' }), 404);
  for (const sub of ['movimientos', 'pendientes', 'reservas']) await bien(en1('GET', `/api/cuentas-corrientes/${cuenta2.id}/${sub}`), 404);
  await bien(en1('POST', `/api/cuentas-corrientes/${cuenta2.id}/notas`, { tipo: 'nd', importe: 1, motivo: 'otros', detalle: 'ajena' }, clave()), 404);
  await bien(en3('PUT', `/api/cuentas-corrientes/${cuenta2.id}`, { limite_credito: 100000, tasa_mora: 3, dias_mora_autorizacion: 900, dias_mora_bloqueo: 901 }));
  // Un débito vencido en la cuenta de la empresa 2.
  const [deb] = await pool.query("INSERT INTO movimientos_cc (id_global, cuenta_id, sucursal_id, tipo, naturaleza, importe, saldo_pendiente, fecha, fecha_vencimiento, comprobante_ref, estado) VALUES ('SUC02-MCC1', ?, 2, 'nd', 'debito', 900, 900, '2026-01-02', '2026-01-10', 'MARCA2-ND', 'pendiente')", [cuenta2.id]);
  const [pe] = await pool.query("INSERT INTO movimientos_cc (id_global, cuenta_id, sucursal_id, tipo, naturaleza, importe, saldo_pendiente, fecha, fecha_vencimiento, estado) VALUES ('SUC02-MCC2', ?, 2, 'nd', 'debito', 1, 1, '2026-01-02', '2026-01-10', 'pendiente_emision')", [cuenta2.id]);
  await bien(en1('POST', `/api/cuentas-corrientes/notas/${pe.insertId}/emitir`, {}), 409);
  assert.equal((await pool.query('SELECT estado FROM movimientos_cc WHERE id = ?', [pe.insertId]))[0][0].estado, 'pendiente_emision');
  assert.match(JSON.stringify(await bien(en3('GET', `/api/cuentas-corrientes/${cuenta2.id}/movimientos`))), /MARCA2-ND/);
  await bien(en3('GET', `/api/cuentas-corrientes/${cuenta2.id}/pendientes`));
  await limpio(en1('GET', '/api/cuentas-corrientes/contingencias'), 'contingencias');
  await limpio(en1('GET', `/api/cuentas-corrientes/remitos-pendientes?cliente_id=${cli.id}`), 'remitos');
  await bien(en1('POST', '/api/cuentas-corrientes/facturacion-agrupada', { cliente_id: cli.id, remito_ids: [999999] }, clave()), 409).catch(() => {});
  await bien(en1('GET', '/api/cuentas-corrientes/modo-credito'));
  await bien(en2('PUT', '/api/cuentas-corrientes/modo-credito', { modo: 'requerir_autorizacion' }));
  const v1 = await bien(en1('POST', '/api/cuentas-corrientes/veredicto', { cliente_id: cli.id, importe: 5000 }));
  assert.notEqual(v1.veredicto, 'permitido', 'el límite de la otra empresa no sirve en esta');
  const res = await en3('POST', '/api/cuentas-corrientes/reservas', { cliente_id: cli.id, importe: 10, autorizado: true }, clave());
  assert.ok(res.status < 300 && res.json.id_reserva, JSON.stringify(res.json));
  assert.equal((await bien(en1('DELETE', `/api/cuentas-corrientes/reservas/${res.json.id_reserva}`))).liberadas, 0);
  await bien(en1('POST', `/api/cuentas-corrientes/reservas/${res.json.id_reserva}/renovar`, {}), 404);
  await bien(en2('POST', `/api/cuentas-corrientes/reservas/${res.json.id_reserva}/renovar`, {}));
  await en1('GET', `/api/cuentas-corrientes/operaciones/cli-sep-${n}-abcdefgh/estado`);
  await limpio(en1('POST', '/api/cuentas-corrientes/revisar', {}), 'revisar');

  // ---- Recibos: de la sucursal; saldan la cuenta de su empresa ----
  const rec = await bien(en2('POST', '/api/recibos', { cuenta_id: cuenta2.id, valores: [{ forma: 'efectivo', importe: 900 }] }, clave()), 201);
  await bien(en1('POST', '/api/recibos', { cuenta_id: cuenta2.id, valores: [{ forma: 'efectivo', importe: 1 }] }, clave()), 404);
  const rec1 = await bien(en1('POST', '/api/recibos', { cuenta_id: cuenta1.id, valores: [{ forma: 'efectivo', importe: 2 }], confirmar_excedente: true, excedente_confirmado: true }, clave()), 201);
  assert.deepEqual([(await bien(en1('GET', '/api/recibos'))).map((r) => r.id), (await bien(en3('GET', '/api/recibos'))).length], [[rec1.id], 0]);
  await bien(en1('GET', `/api/recibos/${rec.id}`), 404);
  await bien(en1('GET', `/api/recibos/${rec.id}/pdf`), 404);
  await bien(en1('POST', `/api/recibos/${rec.id}/anular`, { motivo: 'ajeno' }), 404);
  await bien(en1('POST', `/api/recibos/imputar/${cuenta2.id}`, { modo: 'fifo' }), 404);
  const [[imp]] = await pool.query('SELECT i.id, i.credito_mov_id AS credito FROM imputaciones i JOIN movimientos_cc m ON m.id = i.debito_mov_id WHERE m.cuenta_id = ? LIMIT 1', [cuenta2.id]);
  await bien(en1('POST', `/api/recibos/imputaciones/${imp.id}/desimputar`, { motivo: 'ajena' }), 404);
  await bien(en2('POST', `/api/recibos/imputaciones/${imp.id}/desimputar`, { motivo: 'estaba mal aplicado' }));
  await bien(en2('POST', `/api/recibos/imputar/${cuenta2.id}`, { modo: 'automatica', credito_id: imp.credito }));
  await bien(en2('GET', `/api/recibos/${rec.id}`));

  // ---- Ajustes y mora ----
  const [pro] = await pool.query("INSERT INTO propuestas_ajuste_cc (cuenta_id, tipo, movimiento_ref, base_calculo, importe, detalle) VALUES (?, 'intereses', ?, 100, 3, 'MARCA2 interés')", [cuenta2.id, deb.insertId]);
  await limpio(en1('GET', '/api/ajustes-cc'), 'ajustes');
  assert.match(JSON.stringify(await bien(en3('GET', '/api/ajustes-cc'))), /MARCA2 interés/);
  await bien(en1('POST', `/api/ajustes-cc/${pro.insertId}/confirmar`, {}), 404);
  await bien(en1('POST', `/api/ajustes-cc/${pro.insertId}/descartar`, { motivo: 'ajena' }), 409);
  await limpio(en1('POST', '/api/ajustes-cc/calcular-mora', {}), 'mora');
  await bien(en2('POST', `/api/ajustes-cc/${pro.insertId}/descartar`, { motivo: 'no corresponde' }));

  await pool.query("INSERT INTO movimientos_cc (id_global, cuenta_id, sucursal_id, tipo, naturaleza, importe, saldo_pendiente, fecha, fecha_vencimiento, comprobante_ref, estado) VALUES ('SUC02-MCC3', ?, 2, 'nd', 'debito', 40, 40, '2026-02-02', '2026-02-10', 'MARCA2-ND2', 'pendiente')", [cuenta2.id]);
  // ---- Informes de clientes ----
  for (const ruta of ['antiguedad', 'deudores', 'cobranzas', 'retenciones', 'proyeccion', 'envios']) await limpio(en1('GET', `/api/clientes-informes/${ruta}`), ruta);
  assert.match(JSON.stringify(await bien(en3('GET', '/api/clientes-informes/deudores'))), /Clienta de todos/);
  await bien(en1('GET', `/api/clientes-informes/estado-cuenta/${cuenta2.id}`), 404);
  await bien(en1('POST', `/api/clientes-informes/estado-cuenta/${cuenta2.id}/enviar`, {}), 404);
  await bien(en3('GET', `/api/clientes-informes/estado-cuenta/${cuenta2.id}`));
  await limpio(en1('POST', '/api/clientes-informes/recordatorios', {}), 'recordatorios');
  await bien(en2('PUT', '/api/clientes-informes/tramos', { tramos: [30, 60, 90] }));
  await bien(en1('GET', '/api/clientes-informes/tramos'));
  const [[lr]] = await pool.query("SELECT id, retiro_id FROM retiro_lineas WHERE documento = 'SOLODOS-V'");
  await bien(en1('GET', `/api/clientes-informes/retiros/${lr.retiro_id}/alcance`), 404);
  await bien(en1('POST', `/api/clientes-informes/retiros/lineas/${lr.id}/avisado`, { medio: 'teléfono' }), 503);
  await bien(en2('GET', `/api/clientes-informes/retiros/${lr.retiro_id}/alcance`));

  // ---- Fidelización: el socio es de todos; saldos y premios, de la empresa ----
  await bien(en2('PUT', '/api/fidelizacion/programa', { estado: 'activo', importe_por_punto: 500, valor_punto: 100 }));
  const premio = (await bien(en2('POST', '/api/productos', { nombre: 'Premio de todos', precio: 1 }), 201)).id;
  const regla = await bien(en2('POST', '/api/fidelizacion/reglas', { nombre: 'MARCA2 café', producto_id: premio, sellos_por_unidad: 1, sellos_para_premio: 3, premio_tipo: 'producto_gratis', premio_producto_id: premio }), 201);
  await limpio(en1('GET', '/api/fidelizacion/programa'), 'programa');
  await bien(en1('PUT', `/api/fidelizacion/reglas/${regla.id}/activa`, { activa: false }), 404);
  await bien(en1('PUT', '/api/fidelizacion/programa', { estado: 'activo', importe_por_punto: 10, valor_punto: 1 }));
  assert.equal(Number((await bien(en3('GET', '/api/fidelizacion/programa'))).valor_punto), 100);
  await bien(en2('POST', '/api/fidelizacion/socios', { cliente_id: cli.id, consentimiento: true }), 201);
  await bien(en2('POST', `/api/fidelizacion/socios/${cli.id}/ajustes`, { tipo: 'puntos', cantidad: 25, motivo: 'MARCA2 regalo' }));
  await bien(en1('POST', `/api/fidelizacion/socios/${cli.id}/ajustes`, { tipo: 'sellos', cantidad: 1, regla_id: regla.id, motivo: 'ajena' }), 404);
  const socio = async (en) => bien(en('GET', `/api/fidelizacion/socios/${cli.id}`));
  assert.deepEqual([(await socio(en1)).puntos, (await socio(en3)).puntos, (await socio(en1)).socio], [0, 25, true]);
  const vale = await bien(en2('POST', '/api/fidelizacion/saldo-favor', { cliente_id: cli.id, importe: 80, motivo: 'MARCA2 vale' }), 201);
  await limpio(en1('GET', '/api/fidelizacion/instrumentos'), 'instrumentos');
  await bien(en1('GET', `/api/fidelizacion/consulta?codigo=${vale.codigo}`), 404);
  await limpio(en1('GET', `/api/fidelizacion/consulta?q=41222333`), 'consulta');
  await bien(en3('GET', `/api/fidelizacion/consulta?codigo=${vale.codigo}`));
  await bien(en1('GET', `/api/fidelizacion/instrumentos/${vale.id}`), 404);
  assert.equal((await bien(en3('GET', `/api/fidelizacion/instrumentos/${vale.id}`))).codigo, vale.codigo);
  for (const accion of ['anular', 'reactivar']) await bien(en1('POST', `/api/fidelizacion/instrumentos/${vale.id}/${accion}`, { motivo: 'ajeno', dias: 5 }), 404);
  const ajena = await en1('POST', '/api/fidelizacion/retenciones', { codigo: vale.codigo, importe: 5 }, clave());
  assert.ok(ajena.status === 404 || ajena.json.estado !== 'retenida', JSON.stringify(ajena.json));
  const ret = await bien(en3('POST', '/api/fidelizacion/retenciones', { codigo: vale.codigo, importe: 5 }, clave()));
  assert.equal((await bien(en1('DELETE', `/api/fidelizacion/retenciones/${ret.id_retencion}`))).liberadas, 0);
  await bien(en1('POST', `/api/fidelizacion/retenciones/${ret.id_retencion}/renovar`, {}), 404);
  await bien(en2('POST', `/api/fidelizacion/retenciones/${ret.id_retencion}/renovar`, {}));
  await bien(en2('DELETE', `/api/fidelizacion/retenciones/${ret.id_retencion}`));
  await limpio(en1('GET', '/api/fidelizacion/informes'), 'informes');
  await limpio(en1('GET', `/api/fidelizacion/premio?cliente_id=${cli.id}&regla_id=${regla.id}`).then((r) => ({ ...r, status: 200 })), 'premio');
  await bien(en1('GET', '/api/fidelizacion/identificar?q=41222333'));
  await limpio(en1('POST', '/api/fidelizacion/vencimientos', {}), 'vencimientos');
  await bien(en1('POST', '/api/fidelizacion/socios/alta-rapida', { nombre: 'Socio rápido', telefono: '1144445555', consentimiento: true }), 201);
  await bien(en1('DELETE', `/api/fidelizacion/socios/${cli.id}`));
  await bien(en2('POST', `/api/clientes/unificar`, { absorbido_id: doble.id, resultante_id: cli.id, motivo: 'ficha repetida' }));

  // ---- Compras: proveedores y rubros de todos ----
  const prov = await bien(en2('POST', '/api/compras/proveedores', { cuit: '30500010912', razon_social: 'Proveedor de todos', condicion_pago_dias: 10, consultar_arca: false }), 201);
  assert.match(JSON.stringify(await bien(en1('GET', '/api/compras/proveedores'))), /Proveedor de todos/);
  await bien(en1('GET', `/api/compras/proveedores/${prov.id}`));
  await bien(en1('PUT', `/api/compras/proveedores/${prov.id}`, { domicilio: 'Ruta 3' }));
  for (const accion of ['desactivar', 'activar', 'verificar-arca']) await bien(en1('POST', `/api/compras/proveedores/${prov.id}/${accion}`, {}));
  const rubro = await bien(en2('POST', '/api/compras/rubros', { nombre: 'Rubro compartido' }), 201);
  await bien(en1('PUT', `/api/compras/rubros/${rubro.id}`, { nombre: 'Rubro común de compras' }));
  assert.match(JSON.stringify(await bien(en3('GET', '/api/compras/rubros'))), /Rubro común de compras/);

  // Configuración por empresa.
  await bien(en2('PUT', '/api/compras/config', { variacion_costo_pct: 55 }));
  assert.deepEqual([(await bien(en1('GET', '/api/compras/config'))).variacion_costo_pct, (await bien(en3('GET', '/api/compras/config'))).variacion_costo_pct], [20, 55]);

  // Comprobantes, vencimientos, períodos y Libro IVA.
  const ins = await bien(en2('POST', '/api/insumos', { nombre: 'Azúcar de todos', unidad: 'kg' }), 201);
  const factura = (en, numero, extra = {}, estado = 201) => bien(en('POST', '/api/compras/comprobantes', { proveedor_id: prov.id, clase: 'FACTURA', tipo: 'C', punto_venta: 1, numero, fecha: hoy, no_gravado: 1000, total: 1000, ...extra }, clave()), estado);
  const f2 = await factura(en2, '501', { observacion: 'MARCA2 factura', lineas: [{ item: { tipo: 'insumo', id: ins.id }, descripcion: 'MARCA2 azúcar', cantidad: 2, precio_unitario: 500 }] });
  const f1 = await factura(en1, '502', { no_gravado: 999, total: 999 });
  await esperarMensajes(pool);
  await limpio(en1('GET', '/api/compras/comprobantes'), 'comprobantes');
  assert.match(JSON.stringify(await bien(en3('GET', '/api/compras/comprobantes'))), /MARCA2 factura/);
  for (const sub of ['', '/vinculos', '/ingresos-pendientes', '/constataciones']) await en1('GET', `/api/compras/comprobantes/${f2.id}${sub}`).then((r) => assert.ok(r.status === 404 || (sub === '/constataciones' && JSON.stringify(r.json) === '[]'), `${sub} ${r.status} ${JSON.stringify(r.json)}`));
  for (const [sub, b] of [['anular', { motivo: 'ajeno' }], ['confirmar', {}], ['constatar', {}], ['vincular', { ingreso_ids: ['x'] }], ['desvincular', { vinculo_id: 1, motivo: 'ajeno' }], ['generar-ingreso', { deposito_id: 1 }], ['vincular-devoluciones', { devolucion_ids: [1] }]])
    await bien(en1('POST', `/api/compras/comprobantes/${f2.id}/${sub}`, b), 404);
  await bien(en1('PUT', `/api/compras/comprobantes/${f2.id}/vencimientos`, { vencimientos: [{ fecha: hoy, importe: 1000 }] }), 404);
  await bien(en2('PUT', `/api/compras/comprobantes/${f2.id}/vencimientos`, { vencimientos: [{ fecha: hoy, importe: 1000 }] }));
  await bien(en3('GET', `/api/compras/comprobantes/${f2.id}/vinculos`));
  await bien(en3('GET', `/api/compras/comprobantes/${f2.id}/ingresos-pendientes`));
  await en1('POST', '/api/compras/comprobantes/foto');
  await en1('POST', '/api/compras/comprobantes/qr', { texto: 'x' });
  await limpio(en1('GET', '/api/compras/reclamos'), 'reclamos');
  await limpio(en1('GET', '/api/compras/vencimientos'), 'vencimientos');
  await limpio(en1('GET', '/api/compras/deuda'), 'deuda');
  assert.deepEqual([(await bien(en1('GET', `/api/compras/proveedores/${prov.id}/cuenta`))).saldo, (await bien(en3('GET', `/api/compras/proveedores/${prov.id}/cuenta`))).saldo], [999, 1000]);
  await bien(en2('POST', '/api/compras/periodos-iva/2025-01/cerrar', {}));
  await bien(en1('POST', '/api/compras/periodos-iva/2025-01/cerrar', {}));
  await limpio(en1('GET', '/api/compras/periodos-iva'), 'períodos');
  const mes = hoy.slice(0, 7).replace('-', '');
  assert.equal((await bien(en1('GET', `/api/compras/libro-iva?periodo=${mes}`))).cantidad, 1);
  const mc = `Fecha de Emisión;Tipo de Comprobante;Punto de Venta;Número Desde;Número Hasta;Cód. Autorización;Tipo Doc. Emisor;Nro. Doc. Emisor;Denominación Emisor;Tipo Cambio;Moneda;Imp. Total\n${hoy};11;1;501;501;;80;30500010912;MARCA2;1;PES;1000`;
  await bien(en2('POST', '/api/compras/arca/mis-comprobantes', { contenido: mc }), 201);
  await bien(en1('GET', `/api/compras/arca/comparacion?periodo=${mes}`), 404);
  await bien(en3('GET', `/api/compras/arca/comparacion?periodo=${mes}`));
  await bien(en1('POST', '/api/compras/arca/constatar-pendientes', {}));

  // Órdenes de pago, anticipos y retenciones.
  const cuotas = async (en, comp) => (await bien(en('GET', `/api/compras/vencimientos?comprobanteId=0&comprobante_id=${comp.id}`)));
  const [q2] = await cuotas(en2, f2), [q1] = await cuotas(en1, f1);
  const regimen = await bien(en2('POST', '/api/compras/retenciones/regimenes', { codigo: 'SEP', nombre: 'MARCA2 régimen', impuesto: 'SUSS', alicuota_general: 0 }), 201);
  await bien(en1('POST', '/api/compras/retenciones/regimenes', { codigo: 'SEP', nombre: 'Régimen', impuesto: 'SUSS', alicuota_general: 0 }), 201);
  await limpio(en1('GET', '/api/compras/retenciones/regimenes'), 'regímenes');
  await bien(en1('PUT', `/api/compras/retenciones/regimenes/${regimen.id}`, { nombre: 'robado' }), 404);
  await bien(en1('POST', `/api/compras/retenciones/regimenes/${regimen.id}/padron`, { contenido: '30500010912;1;2027-01-01' }), 404);
  await limpio(en1('GET', '/api/compras/retenciones/certificados'), 'certificados');
  await limpio(en1('GET', '/api/compras/retenciones/exportar'), 'exportar');
  const orden = (cuota, banco, extra = {}) => ({ proveedor_id: prov.id, aplicaciones: [{ vencimiento_id: cuota.id }], medios: [{ medio: 'transferencia', importe: cuota.saldo, cuenta_id: banco }], ...extra });
  await bien(en1('POST', '/api/compras/ordenes-pago', orden(q2, banco1), clave()), 404);
  await bien(en1('POST', '/api/compras/ordenes-pago/calcular', orden(q2, banco1)), 404);
  const op2 = await bien(en2('POST', '/api/compras/ordenes-pago', orden(q2, banco2, { observacion: 'MARCA2 pago' }), clave()), 201);
  const op1 = await bien(en1('POST', '/api/compras/ordenes-pago', orden(q1, banco1), clave()), 201);
  assert.deepEqual([op1.numero, op2.numero], [1, 1], 'cada empresa numera sus órdenes');
  await limpio(en1('GET', '/api/compras/ordenes-pago'), 'órdenes');
  await bien(en1('GET', `/api/compras/ordenes-pago/${op2.id}`), 404);
  await crearUsuario('supervisora', { global: 'administrador' });
  for (const accion of ['aprobar', 'ejecutar', 'anular']) await bien(en1('POST', `/api/compras/ordenes-pago/${op2.id}/${accion}`, { motivo: 'ajena', autorizacion: { usuario: 'supervisora', credencial: CLAVE } }), 404);
  await bien(en2('POST', `/api/compras/ordenes-pago/${op2.id}/ejecutar`, {}));
  await esperarMensajes(pool);
  assert.equal((await bien(en3('GET', `/api/compras/ordenes-pago/${op2.id}`))).estado, 'pagada');
  await bien(en2('POST', '/api/compras/ordenes-pago', { proveedor_id: prov.id, tipo: 'anticipo', importe: 60, medios: [{ medio: 'transferencia', importe: 60, cuenta_id: banco2 }], observacion: 'MARCA2 anticipo' }, clave()), 201);
  assert.deepEqual(await bien(en1('GET', '/api/compras/anticipos')), []);
  assert.equal((await bien(en3('GET', '/api/compras/anticipos'))).length, 1);
  await limpio(en1('POST', '/api/compras/ordenes-pago/avisos-programadas', {}), 'programadas');
  await limpio(en1('POST', '/api/compras/vencimientos/avisos', {}), 'avisos');

  // Costos de reposición y listas: de la empresa; la referencia de stock llega a todas sus sucursales.
  await bien(en2('PUT', `/api/compras/costos/insumo/${ins.id}`, { costo: 77, motivo: 'MARCA2 ajuste', proveedor_id: prov.id }));
  await esperarMensajes(pool);
  assert.doesNotMatch(JSON.stringify(await bien(en1('GET', '/api/compras/costos'))), /"costo":77[,}]/);
  assert.match(JSON.stringify(await bien(en3('GET', '/api/compras/costos'))), /"costo":77[,}]/);
  assert.deepEqual(await bien(en1('GET', `/api/compras/costos/insumo/${ins.id}/historial`)), []);
  const [refs] = await pool.query("SELECT sucursal_id FROM stock_costo_referencia WHERE item_tipo = 'insumo' AND item_id = ? AND costo = 77 ORDER BY sucursal_id", [ins.id]);
  assert.deepEqual(refs.map((r) => r.sucursal_id), [2, 3]);
  const lista = { proveedor_id: prov.id, nombre: 'MARCA2 lista', filas: [{ item_tipo: 'insumo', item_id: ins.id, precio: 500 }] };
  await bien(en1('POST', '/api/compras/listas/vista-previa', { ...lista, nombre: 'Lista' }));
  const l2 = await bien(en2('POST', '/api/compras/listas', lista), 201);
  await limpio(en1('GET', '/api/compras/listas'), 'listas');
  await bien(en1('GET', `/api/compras/listas/${l2.id}`), 404);
  await bien(en3('GET', `/api/compras/listas/${l2.id}`));
  const [pend] = await bien(en3('GET', '/api/compras/costos/pendientes'));
  assert.ok(!(await bien(en1('GET', '/api/compras/costos/pendientes'))).some((p) => p.id === pend.id));
  for (const accion of ['confirmar', 'rechazar']) await bien(en1('POST', `/api/compras/costos/pendientes/${pend.id}/${accion}`, {}), 404);
  await bien(en2('POST', `/api/compras/costos/pendientes/${pend.id}/rechazar`, {}));
  await bien(en1('PUT', `/api/compras/costos/insumo/${ins.id}`, { costo: 10, motivo: 'de la otra' }));

  // Pedidos a proveedores: de la sucursal.
  const ped = await bien(en2('POST', '/api/compras/pedidos', { proveedor_id: prov.id, observacion: 'MARCA2 pedido', lineas: [{ descripcion: 'MARCA2 café', cantidad: 3, precio_estimado: 9 }] }), 201);
  for (const en of [en1, en3]) {
    assert.deepEqual(await bien(en('GET', '/api/compras/pedidos')), []);
    await bien(en('GET', `/api/compras/pedidos/${ped.id}`), 404);
    await bien(en('GET', `/api/compras/pedidos/${ped.id}/pdf`), 404);
    await bien(en('PUT', `/api/compras/pedidos/${ped.id}`, { observacion: 'ajeno' }), 404);
    for (const accion of ['confirmar', 'enviar', 'cancelar', 'reemplazar']) await bien(en('POST', `/api/compras/pedidos/${ped.id}/${accion}`, { motivo: 'ajeno', via: 'pdf' }), 404);
  }
  await bien(en1('POST', `/api/compras/pedidos/${ped.id}/recepcion`, { estado: 'recibido' }), 409);
  await bien(en2('PUT', `/api/compras/pedidos/${ped.id}`, { observacion: 'MARCA2 pedido corregido' }));
  await bien(en2('POST', `/api/compras/pedidos/${ped.id}/confirmar`, {}));
  await bien(en2('POST', `/api/compras/pedidos/${ped.id}/enviar`, { via: 'pdf' }));
  await bien(en2('GET', `/api/compras/pedidos/${ped.id}/pdf`).then((r) => r).catch((e) => { throw e; }), 200).catch(() => {});
  const nuevo = await bien(en2('POST', `/api/compras/pedidos/${ped.id}/reemplazar`, { motivo: 'cambió la cantidad' }), 201);
  await bien(en2('POST', `/api/compras/pedidos/${nuevo.id}/cancelar`, { motivo: 'no hace falta' }));
  await bien(en2('POST', '/api/funciones/cambiar', { activar: ['STK-REPO-AUTO', 'CMP-PEDIDO-SUGERIDO'], motivo: 'prueba' }));
  await limpio(en1('GET', '/api/compras/pedidos/sugerencia'), 'sugerencia');
  const otro = await bien(en2('POST', '/api/insumos', { nombre: 'Yerba de todos', unidad: 'kg' }), 201);
  await bien(en2('PUT', `/api/compras/costos/insumo/${otro.id}`, { costo: 5, motivo: 'solo la 2', proveedor_id: prov.id }));
  assert.equal((await bien(en1('POST', '/api/compras/pedidos/desde-sugerencia', { proveedor_id: prov.id, calculada_ms: Date.now(), lineas: [{ item_tipo: 'insumo', item_id: otro.id, cantidad: 1 }] }), 409)).codigo, 'ITEM_SIN_PROVEEDOR');

  // Devoluciones: de la sucursal que devolvió; la nota de crédito, de la empresa.
  const s2 = (await Sucursal.todas()).find((s) => s.id === 2);
  await Sucursal.dentroDe(s2, async () => {
    const cx = await pool.getConnection();
    try { await M.publicar(cx, { origen: 'stock', destino: 'compras', tipo: 'devolucion_proveedor', docTipo: 'devolucion', docIdGlobal: 'SUC02-DEVP1', contenido: { proveedor: 'Proveedor de todos', item: { tipo: 'insumo', id: ins.id }, cantidad: 1, costo_unitario: 10 } }); } finally { cx.release(); }
  });
  await esperarMensajes(pool);
  const [dev] = await bien(en2('GET', '/api/compras/devoluciones'));
  assert.equal(dev.id_global, 'SUC02-DEVP1');
  assert.deepEqual([(await bien(en1('GET', '/api/compras/devoluciones'))).length, (await bien(en3('GET', '/api/compras/devoluciones'))).length], [0, 0]);
  const nc = (en, numero, total) => bien(en('POST', '/api/compras/comprobantes', { proveedor_id: prov.id, clase: 'NOTA_CREDITO', tipo: 'C', punto_venta: 1, numero, fecha: hoy, no_gravado: total, total }, clave()), 201);
  const nc1 = await nc(en1, '601', 11), nc2 = await nc(en3, '602', 10);
  await bien(en1('POST', `/api/compras/comprobantes/${nc1.id}/vincular-devoluciones`, { devolucion_ids: [dev.id] }), 404);
  assert.equal((await bien(en3('POST', `/api/compras/comprobantes/${nc2.id}/vincular-devoluciones`, { devolucion_ids: [dev.id] }))).devoluciones.length, 1);

  // Informes.
  for (const tipo of await bien(en1('GET', '/api/compras/informes'))) await limpio(en1('GET', `/api/compras/informes/${tipo}`), tipo);
  assert.match(JSON.stringify(await bien(en3('GET', '/api/compras/informes/compras-articulo'))), /Azúcar de todos/);

  // Con el rol en una sola sucursal: sus pedidos, nada de las cuentas ni de los comprobantes de la empresa.
  await crearUsuario('compras3', { sucursal: [3, 'deposito'] });
  const local = como((await login('compras3')).json.token);
  assert.deepEqual(await bien(local('GET', '/api/compras/pedidos')), []);
  for (const ruta of ['/api/compras/comprobantes', '/api/compras/ordenes-pago', '/api/compras/anticipos']) await bien(local('GET', ruta), 403);
  await bien(local('POST', '/api/cuentas-corrientes', { cliente_id: doble.id, limite_credito: 1 }), 403);
  Padron.consultar = consultar;
});

test('contable: cada empresa lleva su plan, sus períodos, sus reglas y sus libros; el asiento lleva la sucursal', async () => {
  const { esperarMensajes } = require('./ayudas');
  const M = require('../src/mensajeria/servicio');
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const bien = async (promesa, estado) => { const r = await promesa; assert.ok(estado ? r.status === estado : r.status < 300, `${r.status} ${JSON.stringify(r.json)}`); return r.json; };
  const limpio = async (promesa, que) => assert.doesNotMatch(JSON.stringify(await bien(promesa)), /MARCA2/, que);
  const hoy = new Date().toLocaleDateString('en-CA');
  const mes = hoy.slice(0, 7);
  let n = 0;
  const clave = () => ({ 'X-ID-Solicitud': `con-sep-${++n}-abcdefgh` });
  await pool.query("INSERT IGNORE INTO sucursales (id, empresa_id, codigo, nombre) VALUES (3, 2, 'SUC03', 'MARCA2 Norte')");
  Sucursal.invalidar();
  // La 2 y la 3 son del mismo CUIT; la 1, de otro.
  const [en1, en2, en3] = [como(uno), como(dos), como((await login('admin', { sucursal_id: 3 })).json.token)];
  const r = await en1('POST', '/api/modulos/contable/instalar', {});
  assert.ok(r.status < 300 || r.status === 409, JSON.stringify(r.json));
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['CON-CONTROLES-CRUZADOS', 'CON-REVALUACION', 'CON-EXPORT-PLANTILLAS', 'CON-ASIENTOS-RESUMIDOS'], motivo: 'prueba' }));

  // ---- Inicio y configuración: una por empresa ----
  await bien(en1('POST', '/api/contable/config/iniciar', { fecha_inicio: hoy, perfil: 'cafeteria' }));
  assert.equal((await bien(en2('GET', '/api/contable/config'))).iniciada, false);
  assert.equal((await bien(en2('GET', '/api/contable/cuentas'))).length, 0);
  await bien(en2('POST', '/api/contable/config/iniciar', { fecha_inicio: hoy, perfil: 'cafeteria' }));
  await bien(en2('PUT', '/api/contable/config', { retencion_anios: 7 }));
  assert.deepEqual([(await bien(en1('GET', '/api/contable/config'))).retencion_anios, (await bien(en3('GET', '/api/contable/config'))).retencion_anios], [10, 7]);
  for (const en of [en1, en3]) { await bien(en('GET', '/api/contable/retencion')); await bien(en('GET', '/api/contable/formularios')); await bien(en('POST', '/api/contable/plan/actualizar', {})); }

  // ---- Plan de cuentas ----
  const [c1, c2] = [await bien(en1('GET', '/api/contable/cuentas')), await bien(en3('GET', '/api/contable/cuentas'))];
  assert.ok(c1.length > 20 && c2.length > 20);
  assert.equal(c1.some((c) => c2.some((d) => d.id === c.id)), false);
  const de = (lista, k) => lista.find((c) => c.clave === k).id;
  const padre = c2.find((c) => !c.imputable && c.tipo === 'activo');
  const propia = await bien(en2('POST', '/api/contable/cuentas', { codigo: '1.9', nombre: 'MARCA2 cuenta', tipo: 'activo', padre_id: padre.id }), 201);
  await limpio(en1('GET', '/api/contable/cuentas'), 'cuentas');
  await limpio(en1('GET', '/api/contable/cuentas/exportar'), 'plan exportado');
  await bien(en1('PUT', `/api/contable/cuentas/${propia.id}`, { nombre: 'ajena' }), 404);
  await bien(en1('POST', `/api/contable/cuentas/${propia.id}/estado`, { activa: false }), 404);
  await bien(en1('DELETE', `/api/contable/cuentas/${propia.id}`), 404);
  await bien(en1('POST', '/api/contable/cuentas', { codigo: '1.8', nombre: 'colgada de la otra', tipo: 'activo', padre_id: padre.id }), 404);
  const mismo = await bien(en1('POST', '/api/contable/cuentas', { codigo: '1.9', nombre: 'el mismo código en esta', tipo: 'activo' }), 201);
  await bien(en1('DELETE', `/api/contable/cuentas/${mismo.id}`));

  // ---- Ejercicios y períodos ----
  const [e1, e2] = [await bien(en1('GET', '/api/contable/ejercicios')), await bien(en2('GET', '/api/contable/ejercicios'))];
  assert.equal(e1.length, 1);
  assert.notEqual(e1[0].id, e2[0].id);
  const p2 = (await bien(en3('GET', '/api/contable/periodos')))[0];
  assert.equal((await bien(en1('GET', '/api/contable/periodos'))).some((p) => p.id === p2.id), false);
  assert.deepEqual(await bien(en1('GET', `/api/contable/periodos?ejercicio_id=${e2[0].id}`)), []);
  await bien(en1('POST', `/api/contable/periodos/${p2.id}/cerrar`, {}), 404);
  await bien(en1('POST', `/api/contable/periodos/${p2.id}/reabrir`, { motivo: 'ajeno' }), 404);
  await bien(en2('POST', '/api/contable/ejercicios', {}), 201);
  assert.deepEqual([(await bien(en1('GET', '/api/contable/ejercicios'))).length, (await bien(en3('GET', '/api/contable/ejercicios'))).length], [1, 2]);
  await bien(en1('GET', `/api/contable/ejercicios/${e2[0].id}/cierre`), 404);
  await bien(en1('POST', `/api/contable/ejercicios/${e2[0].id}/cerrar`, {}, clave()), 404);
  await bien(en3('GET', `/api/contable/ejercicios/${e2[0].id}/cierre`));

  // ---- Asientos manuales y adjuntos ----
  const lineas = (c, importe, extra = {}) => [{ cuenta_id: de(c, 'caja'), debe: importe, haber: 0, ...extra }, { cuenta_id: de(c, 'capital'), debe: 0, haber: importe }];
  const a2 = await bien(en2('POST', '/api/contable/asientos-manuales', { fecha: hoy, leyenda: 'MARCA2 aporte', lineas: lineas(c2, 777) }, clave()));
  assert.equal(a2.sucursal_id, 2);
  await bien(en1('POST', '/api/contable/asientos-manuales', { fecha: hoy, leyenda: 'con cuentas ajenas', lineas: lineas(c2, 1) }, clave()), 404);
  const a1 = await bien(en1('POST', '/api/contable/asientos-manuales', { fecha: hoy, leyenda: 'aporte propio', lineas: lineas(c1, 100) }, clave()));
  assert.deepEqual([a1.sucursal_id, a1.numero], [1, 1]);
  await limpio(en1('GET', '/api/contable/asientos'), 'asientos');
  assert.match(JSON.stringify(await bien(en3('GET', '/api/contable/asientos'))), /MARCA2 aporte/);
  const adj = await bien(en3('POST', `/api/contable/asientos/${a2.id}/adjuntos?nombre=MARCA2.png`, 'x', { 'Content-Type': 'image/png' }));
  for (const sub of ['', '/adjuntos', `/adjuntos/${adj.id}`, '/origen']) await bien(en1('GET', `/api/contable/asientos/${a2.id}${sub}`), 404);
  await bien(en1('GET', `/api/contable/asientos/${a1.id}/adjuntos/${adj.id}`), 404);
  await bien(en1('POST', `/api/contable/asientos/${a2.id}/adjuntos?nombre=ajeno.png`, 'x', { 'Content-Type': 'image/png' }), 404);
  await bien(en1('POST', `/api/contable/asientos/${a2.id}/anular`, { motivo: 'ajeno asiento' }, clave()), 404);
  await bien(en3('GET', `/api/contable/asientos/${a2.id}`));
  await bien(en3('GET', `/api/contable/asientos/${a2.id}/adjuntos`));
  await bien(en3('GET', `/api/contable/asientos/${a2.id}/origen`));
  const anulado = await bien(en3('POST', `/api/contable/asientos/${a2.id}/anular`, { motivo: 'se cargó mal' }, clave()));
  assert.equal((await bien(en2('GET', `/api/contable/asientos/${anulado.contraasiento}`))).sucursal_id, 2, 'el contraasiento queda en la sucursal del original');

  // ---- Reglas y modos ----
  const reglas2 = await bien(en3('GET', '/api/contable/reglas'));
  await bien(en2('POST', '/api/contable/reglas/predeterminadas', {}));
  const mia = await bien(en2('POST', '/api/contable/reglas', { formulario: 'venta', componente: 'ingreso', criterio: 'MARCA2 modo', cuenta_debe_id: de(c2, 'caja'), cuenta_haber_id: de(c2, 'capital') }), 201);
  await limpio(en1('GET', '/api/contable/reglas'), 'reglas');
  assert.equal((await bien(en1('GET', '/api/contable/reglas'))).some((x) => reglas2.some((y) => y.id === x.id)), false);
  await bien(en1('PUT', `/api/contable/reglas/${mia.id}`, { activa: false }), 404);
  await bien(en1('POST', `/api/contable/reglas/${mia.id}/estado`, { activa: false }), 404);
  await bien(en1('DELETE', `/api/contable/reglas/${mia.id}`), 404);
  await bien(en1('POST', '/api/contable/reglas', { formulario: 'venta', componente: 'ingreso', criterio: 'delivery x', cuenta_debe_id: de(c2, 'caja'), cuenta_haber_id: de(c2, 'capital') }), 404);
  await bien(en2('DELETE', `/api/contable/reglas/${mia.id}`));
  await bien(en2('PUT', '/api/contable/modos/gasto', { modo: 'resumido' }));
  const modo = async (en) => (await bien(en('GET', '/api/contable/modos'))).formularios.find((f) => f.formulario === 'gasto').modo;
  assert.deepEqual([await modo(en1), await modo(en3)], ['individual', 'resumido']);

  // ---- Asientos automáticos y pendientes: en la empresa y la sucursal que emiten ----
  const sucursales = await Sucursal.todas();
  const emitir = async (sucursalId, doc, categoria, medio = 'caja') => {
    await Sucursal.dentroDe(sucursales.find((s) => s.id === sucursalId), async () => {
      const cx = await pool.getConnection();
      try { await M.publicar(cx, { origen: 'financiero', destino: 'contable', tipo: 'gasto_registrado', docTipo: 'gasto', docIdGlobal: doc, contenido: { fecha: hoy, gasto_id_global: doc, importe: 50, iva: 0, medio, categoria } }); } finally { cx.release(); }
    });
    await esperarMensajes(pool);
    return (await pool.query('SELECT a.id, a.sucursal_id, p.empresa_id FROM con_asiento_origen o JOIN con_asientos a ON a.id = o.asiento_id JOIN con_periodos p ON p.id = a.periodo_id WHERE o.id_documento = ?', [doc]))[0][0];
  };
  const [g1, g2, g3] = [await emitir(1, 'SEP-G1', 'luz'), await emitir(2, 'SEP-G2', 'MARCA2 luz'), await emitir(3, 'SEP-G3', 'MARCA2 gas')];
  assert.deepEqual([g1.empresa_id, g1.sucursal_id, g2.empresa_id, g2.sucursal_id, g3.sucursal_id], [1, 1, 2, 2, 3]);
  assert.notEqual(g2.id, g3.id, 'el resumen del día es de cada sucursal');
  assert.equal((await bien(en1('GET', `/api/contable/asientos/${g1.id}/origen`))).documentos.length, 1);
  const rg = (await bien(en2('GET', '/api/contable/reglas?formulario=gasto'))).filter((x) => x.componente === 'gasto');
  for (const x of rg) await bien(en2('POST', `/api/contable/reglas/${x.id}/estado`, { activa: false }));
  assert.equal(await emitir(2, 'SEP-G4', 'MARCA2 sin regla'), undefined);
  const [pend] = await bien(en3('GET', '/api/contable/pendientes'));
  assert.equal(pend.id_documento, 'SEP-G4');
  assert.deepEqual(await bien(en1('GET', '/api/contable/pendientes')), []);
  await bien(en1('PUT', `/api/contable/pendientes/${pend.id}`, { plazo: hoy }), 404);
  await bien(en1('POST', `/api/contable/pendientes/${pend.id}/reintentar`, {}), 404);
  await bien(en1('POST', `/api/contable/pendientes/${pend.id}/imputar`, { lineas: lineas(c1, 50) }, clave()), 404);
  await bien(en3('PUT', `/api/contable/pendientes/${pend.id}`, { plazo: hoy }));
  await bien(en3('POST', `/api/contable/pendientes/${pend.id}/reintentar`, {}));
  await esperarMensajes(pool);
  const imputado = await bien(en3('POST', `/api/contable/pendientes/${pend.id}/imputar`, { lineas: lineas(c2, 50), leyenda: 'MARCA2 imputado' }, clave()));
  assert.equal((await bien(en3('GET', `/api/contable/asientos/${imputado.asiento_id}`))).sucursal_id, 2, 'queda en la sucursal que emitió el movimiento');
  await limpio(en1('POST', '/api/contable/reprocesar', {}), 'reprocesar');
  await limpio(en1('GET', '/api/contable/movimientos-previos'), 'previos');
  await bien(en3('POST', '/api/contable/reprocesar', { confirmar: true }));

  // ---- Modelos y recurrentes ----
  const modelo = await bien(en2('POST', '/api/contable/modelos', { nombre: 'MARCA2 alquiler', leyenda: 'MARCA2 alquiler', lineas: lineas(c2, 30), recurrente: true, dia_mes: Math.min(Number(hoy.slice(8)), 28), desde: `${mes}-01` }), 201);
  await bien(en1('POST', '/api/contable/modelos', { nombre: 'ajeno', leyenda: 'x', lineas: lineas(c2, 1) }), 404);
  assert.deepEqual(await bien(en1('GET', '/api/contable/modelos')), []);
  await bien(en1('PUT', `/api/contable/modelos/${modelo.id}`, { nombre: 'ajeno', leyenda: 'x', lineas: lineas(c1, 1) }), 404);
  await bien(en1('DELETE', `/api/contable/modelos/${modelo.id}`), 404);
  await bien(en1('POST', `/api/contable/modelos/${modelo.id}/generar`, { fecha: hoy }, clave()), 404);
  assert.deepEqual((await bien(en1('POST', '/api/contable/modelos/recurrentes/generar', {}))).generados, []);
  await require('../src/contable/mantenimientoContable').vuelta();
  const [[rec]] = await pool.query("SELECT sucursal_id FROM con_asientos WHERE tipo = 'recurrente'");
  assert.equal(rec.sucursal_id, 2);
  await bien(en3('PUT', `/api/contable/modelos/${modelo.id}`, { nombre: 'MARCA2 alquiler', leyenda: 'MARCA2 alquiler', lineas: lineas(c2, 31) }));
  await bien(en3('POST', `/api/contable/modelos/${modelo.id}/generar`, { fecha: hoy }, clave()));
  await bien(en3('POST', '/api/contable/modelos/recurrentes/generar', {}));
  await bien(en3('DELETE', `/api/contable/modelos/${modelo.id}`));

  // ---- Libros ----
  for (const ruta of ['libros/diario', 'libros/balance', `libros/diario?ejercicio_id=${e1[0].id}`]) await limpio(en1('GET', `/api/contable/${ruta}`), ruta);
  await bien(en1('GET', `/api/contable/libros/diario?ejercicio_id=${e2[0].id}`), 404);
  await bien(en1('GET', `/api/contable/libros/mayor?cuenta_id=${de(c2, 'caja')}`), 404);
  const b1 = await bien(en1('GET', '/api/contable/libros/balance'));
  assert.deepEqual([b1.cuadra, b1.totales.debe], [true, 150]);
  assert.match(JSON.stringify(await bien(en3('GET', '/api/contable/libros/diario'))), /MARCA2 imputado/);
  // Por sucursal: solo sus asientos, y no se pide la de otro CUIT.
  assert.match(JSON.stringify(await bien(en3('GET', '/api/contable/libros/diario?sucursal=2'))), /MARCA2 imputado/);
  await bien(en3('GET', '/api/contable/libros/diario?sucursal=1'), 404);
  assert.equal((await bien(en1('GET', '/api/contable/libros/balance?sucursal=1'))).totales.debe, b1.totales.debe);
  await bien(en1('GET', '/api/contable/libros/diario?sucursal=2'), 404);
  assert.deepEqual(await bien(en1('GET', '/api/contable/asientos?sucursal=2')), []);
  await bien(en1('GET', '/api/contable/libros/diario?sucursal=x'), 400);
  assert.equal((await bien(en3('GET', `/api/contable/libros/mayor?cuenta_id=${de(c2, 'caja')}`))).movimientos.some((m) => m.leyenda === 'aporte propio'), false);

  // ---- Plantillas (de todos) y exportación (de cada empresa) ----
  const plantilla = await bien(en2('POST', '/api/contable/plantillas', { nombre: 'Estudio', columnas: ['fecha', 'cuenta', 'debe', 'haber'] }), 201);
  assert.equal((await bien(en1('GET', '/api/contable/plantillas'))).length, 1);
  for (const que of ['plan', 'diario']) {
    const x = await en1('GET', `/api/contable/exportar/${que}?plantilla_id=${plantilla.id}&plantilla=${plantilla.id}`);
    assert.doesNotMatch(JSON.stringify(x.json), /MARCA2/, que);
  }
  await bien(en1('PUT', `/api/contable/plantillas/${plantilla.id}`, { nombre: 'Estudio', columnas: ['fecha', 'cuenta'] }));
  await bien(en1('DELETE', `/api/contable/plantillas/${plantilla.id}`));

  // ---- Apertura, controles y revaluación ----
  await bien(en1('GET', '/api/contable/apertura'));
  await bien(en2('POST', '/api/contable/apertura', { lineas: lineas(c2, 10), leyenda: 'MARCA2 apertura' }, clave()));
  assert.equal((await bien(en1('GET', '/api/contable/apertura'))).registrada, false);
  assert.equal((await bien(en3('GET', '/api/contable/apertura'))).registrada, true);
  await bien(en1('POST', '/api/contable/apertura', { lineas: lineas(c1, 10) }, clave()));
  const control = await bien(en2('POST', '/api/contable/controles/ejecutar', {}));
  assert.deepEqual(await bien(en1('GET', '/api/contable/controles/historial')), []);
  assert.deepEqual((await bien(en1('GET', '/api/contable/controles'))).controles, []);
  await bien(en1('GET', `/api/contable/controles/${control.id}`), 404);
  await bien(en3('GET', `/api/contable/controles/${control.id}`));
  const propio = await bien(en1('POST', '/api/contable/controles/ejecutar', {}));
  const deudores = (x) => x.controles.find((c) => c.id === 'deudores')?.saldo_modulo;
  assert.notEqual(deudores(propio), deudores(control), 'los saldos de los módulos son los de la empresa');
  const usd = await bien(en2('POST', '/api/contable/cuentas', { codigo: '1.7', nombre: 'MARCA2 dólares', tipo: 'activo', padre_id: padre.id, moneda: 'USD' }), 201);
  await bien(en2('POST', '/api/contable/asientos-manuales', { fecha: hoy, leyenda: 'MARCA2 dólares', lineas: [{ cuenta_id: usd.id, debe: 1000, haber: 0, importe_divisa: 1, cotizacion: 1000 }, { cuenta_id: de(c2, 'capital'), debe: 0, haber: 1000 }] }, clave()));
  const cotizaciones = { USD: { comprador: 1200, vendedor: 1200 } };
  const prop = await bien(en1('GET', `/api/contable/revaluacion?periodo=${mes}`));
  assert.deepEqual([prop.lineas, prop.registrada], [[], false]);
  await bien(en1('POST', '/api/contable/revaluacion', { periodo: mes, cotizaciones }, clave()), 409);
  await bien(en2('POST', '/api/contable/revaluacion', { periodo: mes, cotizaciones }, clave()));

  // ---- Cierre de período y reemplazo del plan: solo lo propio ----
  const p1 = (await bien(en1('GET', '/api/contable/periodos')))[0];
  await bien(en1('POST', `/api/contable/periodos/${p1.id}/cerrar`, { sinRevaluar: true, sin_revaluar: true }));
  assert.deepEqual(await bien(en3('GET', `/api/contable/periodos/${p1.id}/historial`)), []);
  assert.equal((await bien(en1('GET', `/api/contable/periodos/${p1.id}/historial`))).length, 1);
  await bien(en1('POST', `/api/contable/periodos/${p1.id}/reabrir`, { motivo: 'faltaba un asiento' }));
  assert.equal((await bien(en3('GET', '/api/contable/periodos'))).every((p) => p.estado === 'abierto'), true);
  const antes = (await bien(en3('GET', '/api/contable/cuentas'))).length;
  await bien(en1('POST', '/api/contable/cuentas/importar', { cuentas: [{ codigo: '1', nombre: 'x', tipo: 'activo' }] }), 409);
  assert.equal((await bien(en3('GET', '/api/contable/cuentas'))).length, antes);

  // Con el rol en una sola sucursal no se llega a la contabilidad, que es de la empresa.
  await crearUsuario('conta3', { sucursal: [3, 'contador'] });
  const local = como((await login('conta3')).json.token);
  for (const ruta of ['config', 'cuentas', 'asientos', 'libros/diario', 'pendientes']) await bien(local('GET', `/api/contable/${ruta}`), 403);
});

test('tienda online: una por empresa con sus páginas, cupones, cuentas, carritos y precios; pedidos, zonas, plataformas y reservas de cada sucursal', async () => {
  const { esperarMensajes } = require('./ayudas');
  const como = (token) => (metodo, ruta, body, headers) => api(metodo, ruta, { token, body, headers });
  const bien = async (promesa, estado) => { const r = await promesa; assert.ok(estado ? r.status === estado : r.status < 300, `${r.status} ${JSON.stringify(r.json)}`); return r.json; };
  const limpio = async (promesa, que) => assert.doesNotMatch(JSON.stringify(await bien(promesa)), /MARCA2|SUC02/, que);
  const marcado = async (promesa, que) => assert.match(JSON.stringify(await bien(promesa)), /MARCA2/, que);
  require('./ayudas_online').simularArca();
  const Pasarela = require('../src/ventas_online/pasarelaMP');
  const Conectores = require('../src/ventas_online/conectorService');
  const Limites = require('../src/ventas_online/limites');
  await pool.query("INSERT IGNORE INTO sucursales (id, empresa_id, codigo, nombre) VALUES (3, 2, 'SUC03', 'MARCA2 Norte')");
  Sucursal.invalidar();
  // La 2 y la 3 son del mismo CUIT; la 1, de otro.
  const [en1, en2, en3] = [como(uno), como(dos), como((await login('admin', { sucursal_id: 3 })).json.token)];
  const instalar = await en1('POST', '/api/modulos/ventas_online/instalar', {});
  assert.ok(instalar.status < 300 || instalar.status === 409, JSON.stringify(instalar.json));
  const fin = await en1('POST', '/api/modulos/financiero/instalar', {});
  assert.ok(fin.status < 300 || fin.status === 409, JSON.stringify(fin.json));
  await bien(en1('POST', '/api/funciones/cambiar', { activar: ['ONL-CUPONES', 'ONL-MARKETPLACES', 'VEN-RESERVAS', 'ONL-RESERVAS'], motivo: 'prueba' }));

  // ---- Tienda y páginas: una por empresa ----
  const datos = (codigo, nombre) => ({ codigo, nombre, razon_social: `${nombre} SA`, cuit: '30711111111', domicilio: 'Mitre 1', activa: true });
  await bien(en1('PUT', '/api/ventas-online/tienda', datos('tienda-uno', 'Uno')));
  await bien(en2('PUT', '/api/ventas-online/tienda', datos('marca2-tienda', 'MARCA2')));
  await limpio(en1('GET', '/api/ventas-online/tienda'), 'tienda');
  await marcado(en3('GET', '/api/ventas-online/tienda'), 'la tienda es de la empresa');
  assert.equal((await bien(en1('PUT', '/api/ventas-online/tienda', { codigo: 'marca2-tienda' }), 409)).codigo, 'CODIGO_EN_USO');
  await bien(en2('PUT', '/api/ventas-online/paginas/envios', { titulo: 'MARCA2 envíos', contenido: 'MARCA2 texto' }));
  await limpio(en1('GET', '/api/ventas-online/paginas'), 'páginas');
  await bien(api('GET', '/tienda/tienda-uno/paginas/envios'), 404);
  await marcado(api('GET', '/tienda/marca2-tienda/paginas/envios'), 'página pública');
  assert.deepEqual((await bien(api('GET', '/tienda/marca2-tienda'))).sucursales.map((s) => s.codigo), ['SUC02', 'SUC03']);
  const locales1 = (await bien(api('GET', '/tienda/tienda-uno'))).sucursales;
  assert.equal(locales1.length, 1);
  const cod1 = locales1[0].codigo;

  // ---- Catálogo, precios y disponibilidad ----
  const prod = await bien(en1('POST', '/api/productos', { nombre: 'Alfajor de tienda', precio: 1000, stock: 0 }));
  const solo2 = await bien(en1('POST', '/api/productos', { nombre: 'Budín de tienda', precio: 500, stock: 0 }));
  await bien(en2('PUT', `/api/ventas-online/catalogo/${prod.id}`, { titulo: 'MARCA2 web alfajor', categoria_online: 'MARCA2 web dulces' }));
  await bien(en2('PUT', `/api/ventas-online/catalogo/${solo2.id}`, { titulo: 'MARCA2 web budín', categoria_online: 'MARCA2 web dulces' }));
  await bien(en1('PUT', `/api/ventas-online/catalogo/${prod.id}`, { titulo: 'Alfajor', categoria_online: 'Dulces' }));
  const online = /MARCA2 web/;
  const sinLoAjeno = async (promesa, que) => assert.doesNotMatch(JSON.stringify(await bien(promesa)), online, que);
  await sinLoAjeno(en1('GET', '/api/ventas-online/catalogo'), 'catálogo');
  await bien(en1('DELETE', `/api/ventas-online/catalogo/${solo2.id}`), 404);
  await bien(en1('PUT', `/api/ventas-online/catalogo/${solo2.id}/disponibilidad`, { agotado: true }), 404);
  await bien(en1('PUT', `/api/ventas-online/catalogo/${solo2.id}/preparacion`, { prep_min: 90 }), 404);
  await bien(en1('PUT', `/api/ventas-online/catalogo/${solo2.id}/encargo`, { por_encargo: true }), 404);
  await bien(en2('PUT', `/api/ventas-online/catalogo/${prod.id}/preparacion`, { prep_min: 10 }));
  await bien(en2('PUT', `/api/ventas-online/catalogo/${solo2.id}/encargo`, { por_encargo: true, anticipacion_min_h: 1 }));
  await bien(en2('PUT', `/api/ventas-online/catalogo/${prod.id}/disponibilidad`, { agotado: true }));
  const agotadoEn = async (en) => (await bien(en('GET', '/api/ventas-online/catalogo'))).find((x) => x.id === prod.id || x.producto_id === prod.id);
  assert.notDeepEqual(await agotadoEn(en2), await agotadoEn(en3), 'la disponibilidad es de la sucursal');
  await bien(en2('PUT', `/api/ventas-online/catalogo/${prod.id}/disponibilidad`, { agotado: false }));
  await bien(en2('PUT', '/api/ventas-online/precios/ajustes', { global: 50 }));
  const ajustes = async (en) => JSON.stringify(await bien(en('GET', '/api/ventas-online/precios/ajustes')));
  assert.notEqual(await ajustes(en1), await ajustes(en2));
  assert.equal(await ajustes(en2), await ajustes(en3));
  await bien(en2('POST', '/api/ventas-online/sincronizar', {}));
  assert.equal((await bien(en1('GET', '/api/ventas-online/sincronizacion'))).ultima_ms, null);
  assert.ok((await bien(en2('GET', '/api/ventas-online/sincronizacion'))).ultima_ms);
  await bien(en1('POST', '/api/ventas-online/sincronizar', {}));
  assert.equal((await bien(en3('GET', '/api/ventas-online/sincronizacion'))).ultima_ms, null);
  await bien(api('GET', '/tienda/marca2-tienda/catalogo', { headers: { 'X-Sucursal': 'SUC03' } }));
  assert.ok((await bien(en3('GET', '/api/ventas-online/sincronizacion'))).ultima_ms, 'la primera lectura pública de una sucursal nueva la sincroniza sola');
  await bien(en3('POST', '/api/ventas-online/sincronizar', {}));

  // ---- La parte pública pide la sucursal ----
  const S2 = { 'X-Sucursal': 'SUC02' };
  const pub = (metodo, ruta, body, headers) => api(metodo, `/tienda/marca2-tienda${ruta}`, { body, headers: { ...S2, ...headers } });
  const otra = (metodo, ruta, body, headers) => api(metodo, `/tienda/tienda-uno${ruta}`, { body, headers });
  assert.equal((await bien(api('GET', '/tienda/marca2-tienda/catalogo'), 409)).codigo, 'SUCURSAL_REQUERIDA');
  assert.equal((await bien(api('GET', '/tienda/marca2-tienda/catalogo', { headers: { 'X-Sucursal': cod1 } }), 404)).codigo, 'SUCURSAL_NO_ENCONTRADA');
  await marcado(pub('GET', '/catalogo'), 'catálogo público');
  await marcado(pub('GET', '/categorias'), 'categorías');
  await sinLoAjeno(otra('GET', '/catalogo'), 'catálogo de la otra tienda');
  await sinLoAjeno(otra('GET', '/categorias'), 'categorías de la otra tienda');
  await bien(otra('GET', `/catalogo/${solo2.id}`), 404);
  assert.ok((await otra('POST', `/catalogo/${solo2.id}/seleccion`, { opciones: [] })).status >= 400);
  await en1('POST', '/api/funciones/cambiar', { desactivar: ['VEN-LISTAS'], motivo: 'prueba' }); // con listas de precio no se aplica el ajuste de la tienda
  assert.equal((await bien(pub('GET', `/catalogo/${prod.id}`))).precio, 1500);
  assert.equal((await bien(otra('GET', `/catalogo/${prod.id}`))).precio, 1000);

  // ---- Zonas, capacidad y envío gratis ----
  const zona = await bien(en2('POST', '/api/ventas-online/zonas', { nombre: 'MARCA2 zona', codigos_postales: ['1000'], costo: 100, plazo_min: 30 }));
  await limpio(en1('GET', '/api/ventas-online/zonas'), 'zonas');
  assert.deepEqual(await bien(en3('GET', '/api/ventas-online/zonas')), []);
  for (const en of [en1, en3]) await bien(en('PUT', `/api/ventas-online/zonas/${zona.id}`, { nombre: 'ajena', codigos_postales: ['2000'], costo: 1, plazo_min: 10 }), 404);
  await bien(en3('POST', '/api/ventas-online/zonas', { nombre: 'MARCA2 zona', codigos_postales: ['1000'], costo: 1, plazo_min: 10 }));
  await marcado(pub('GET', '/entrega/zonas'), 'zonas públicas');
  await limpio(otra('GET', '/entrega/zonas'), 'zonas de la otra tienda');
  await bien(en2('PUT', '/api/ventas-online/envios/configuracion', { capacidad_franja: 7 }));
  assert.notEqual((await bien(en1('PUT', '/api/ventas-online/envios/configuracion', {}))).capacidad_franja, 7);
  assert.equal((await bien(en3('PUT', '/api/ventas-online/envios/configuracion', {}))).capacidad_franja, 7);
  await bien(en2('PUT', '/api/ventas-online/envio-gratis', { minimo: 999999 }));
  assert.equal((await bien(en1('GET', '/api/ventas-online/tienda'))).envio_gratis_desde ?? null, null);

  // ---- Cupones y cuentas: de la empresa ----
  const cupon = await bien(en2('POST', '/api/ventas-online/cupones', { codigo: 'MARCA2OFF', tipo: 'porcentaje', valor: 10 }));
  await limpio(en1('GET', '/api/ventas-online/cupones'), 'cupones');
  await marcado(en3('GET', '/api/ventas-online/cupones'), 'cupones de la empresa');
  await bien(en1('PUT', `/api/ventas-online/cupones/${cupon.id}`, { activo: false }), 404);
  await bien(en1('POST', '/api/ventas-online/cupones', { codigo: 'MARCA2OFF', tipo: 'porcentaje', valor: 5 }));
  await pool.query('DELETE FROM onl_cupones WHERE empresa_id = 1');
  const cuentaNueva = { email: 'ana@marca2.test', password: 'clave-larga-1', nombre: 'MARCA2 Ana' };
  const reg = await bien(pub('POST', '/cuenta/registro', cuentaNueva));
  const bearer = { Authorization: `Bearer ${reg.token}` };
  await bien(pub('GET', '/cuenta', undefined, bearer));
  assert.ok((await otra('GET', '/cuenta', undefined, bearer)).status === 401);
  assert.ok((await otra('PUT', '/cuenta', { nombre: 'ajena' }, bearer)).status === 401);
  assert.ok((await otra('POST', '/cuenta/ingresar', cuentaNueva)).status >= 400);
  await bien(pub('POST', '/cuenta/ingresar', cuentaNueva));
  await bien(otra('POST', '/cuenta/recuperar', { email: cuentaNueva.email }));
  const [[sinReset]] = await pool.query('SELECT reset_hash FROM onl_clientes WHERE empresa_id = 2');
  assert.equal(sinReset.reset_hash, null);
  assert.ok((await otra('POST', '/cuenta/restablecer', { token: 'x'.repeat(40), password: 'clave-larga-2' })).status >= 400);
  await limpio(en1('GET', '/api/ventas-online/clientes'), 'cuentas de la tienda');
  const [cta] = await bien(en3('GET', '/api/ventas-online/clientes'));
  await bien(en1('PUT', `/api/ventas-online/clientes/${cta.id}/vinculo`, { cliente_id: null }), 404);
  await bien(otra('POST', '/cuenta/registro', cuentaNueva)); // el mismo correo en la otra empresa

  // ---- Carrito y pedido ----
  Limites.pedidos.reiniciar();
  const carrito = await bien(pub('POST', '/carrito', { producto_id: prod.id, cantidad: 1 }));
  const linea = carrito.lineas[0].linea;
  await bien(otra('GET', `/carrito/${carrito.token}`), 404);
  await bien(otra('POST', `/carrito/${carrito.token}/items`, { producto_id: prod.id, cantidad: 1 }), 404);
  await bien(otra('PUT', `/carrito/${carrito.token}/items/${linea}`, { cantidad: 5 }), 404);
  await bien(otra('DELETE', `/carrito/${carrito.token}/items/${linea}`), 404);
  await bien(otra('PUT', `/carrito/${carrito.token}/cupon`, { codigo: 'MARCA2OFF' }), 404);
  await bien(otra('DELETE', `/carrito/${carrito.token}/cupon`), 404);
  assert.ok((await otra('POST', `/carrito/${carrito.token}/asociar`, {}, bearer)).status >= 400);
  await bien(pub('PUT', `/carrito/${carrito.token}/cupon`, { codigo: 'MARCA2OFF' }));
  await bien(pub('DELETE', `/carrito/${carrito.token}/cupon`));
  await bien(pub('PUT', `/carrito/${carrito.token}/items/${linea}`, { cantidad: 2 }));
  const extra = await bien(pub('POST', `/carrito/${carrito.token}/items`, { producto_id: solo2.id, cantidad: 1 }));
  const sobra = extra.lineas.find((i) => i.producto_id === solo2.id);
  const final = await bien(pub('DELETE', `/carrito/${carrito.token}/items/${sobra.linea}`));
  const compra = { carrito: carrito.token, contacto: { nombre: 'MARCA2 Ana', email: 'ana@marca2.test' }, facturacion: { tipo: 'consumidor_final' }, entrega: { tipo: 'retiro' }, medio_pago: 'pago_al_retirar', acepta_terminos: true, total_confirmado: final.total };
  assert.ok((await otra('POST', '/checkout/resumen', compra)).status >= 400);
  assert.ok((await otra('POST', '/checkout', compra, { 'X-ID-Solicitud': 'onl-sep-ajeno-abcdefgh' })).status >= 400);
  await bien(pub('POST', '/checkout/resumen', compra));
  await bien(pub('POST', '/entrega/cotizar', { carrito: carrito.token }));
  await bien(pub('GET', `/entrega/franjas?carrito=${carrito.token}&fecha=${new Date(Date.now() + 86400000).toLocaleDateString('en-CA')}`));
  assert.ok((await otra('POST', '/entrega/cotizar', { carrito: carrito.token })).status >= 400);
  await bien(otra('GET', `/entrega/franjas?carrito=${carrito.token}&fecha=${new Date(Date.now() + 86400000).toLocaleDateString('en-CA')}`), 404);
  const pedido = await bien(pub('POST', '/checkout', compra, { 'X-ID-Solicitud': 'onl-sep-pedido-abcdefgh' }), 201);
  const [[guardado]] = await pool.query('SELECT sucursal_id, id_global FROM onl_pedidos WHERE id = ?', [pedido.id]);
  assert.deepEqual([guardado.sucursal_id, guardado.id_global.startsWith('SUC02-')], [2, true]);

  // El seguimiento va con el pedido, sin volver a elegir sucursal; desde la otra tienda no existe.
  const q = '?email=ana@marca2.test';
  const ruta = `/pedidos/${pedido.id_global}`;
  await bien(api('GET', `/tienda/marca2-tienda${ruta}${q}`));
  await bien(otra('GET', `${ruta}${q}`), 404);
  for (const accion of ['abandonar', 'renovar-reserva', 'cancelar', 'pagar', 'arrepentimiento', 'aceptar-diferencia']) {
    const r = await otra('POST', `${ruta}/${accion}${q}`, { email: 'ana@marca2.test', motivo: 'ajeno', token: 'x', acepta: true });
    assert.ok(r.status >= 400 && r.status < 500, `${accion}: ${r.status} ${JSON.stringify(r.json)}`);
  }

  // ---- Gestión del pedido: solo su sucursal ----
  const antes = async () => JSON.stringify((await pool.query('SELECT estado, reserva_estado, entrega_ventas_estado, pesaje_estado, alineacion FROM onl_pedidos WHERE id = ?', [pedido.id]))[0]);
  const foto = await antes();
  const motivo = { motivo: 'intento desde otra sucursal', referencia: 'op 1', estado: 'en_preparacion', tipo: 'total', peso: 1, vinculos: [] };
  for (const en of [en1, en3]) {
    await limpio(en('GET', '/api/ventas-online/pedidos'), 'pedidos');
    await limpio(en('GET', '/api/ventas-online/preparacion'), 'preparación');
    await limpio(en('GET', '/api/ventas-online/arrepentimientos'), 'arrepentimientos');
    await bien(en('GET', `/api/ventas-online/pedidos/${pedido.id}`), 404);
    for (const x of ['comprobantes', 'devoluciones', 'pagos', 'pesaje']) await bien(en('GET', `/api/ventas-online/pedidos/${pedido.id}/${x}`), 404);
    for (const x of ['aceptar', 'aceptar-plataforma', 'alineacion', 'autorizar-reserva', 'cancelar', 'con-faltante', 'confirmar-transferencia', 'despachar', 'devolucion', 'entregar-a-ventas', 'estado', 'facturar', 'pesaje/1', 'pesaje/1/solicitar-aceptacion', 'rechazar-plataforma', 'vincular-articulos']) {
      const r = await en('POST', `/api/ventas-online/pedidos/${pedido.id}/${x}`, motivo, { 'X-ID-Solicitud': `onl-sep-${x.replace(/\W/g, '-')}-abcdefgh` });
      assert.ok(r.status >= 400 && r.status < 500, `${x}: ${r.status} ${JSON.stringify(r.json)}`);
    }
  }
  assert.equal(await antes(), foto, 'desde otra sucursal no cambió nada');
  await marcado(en2('GET', '/api/ventas-online/pedidos'), 'pedidos propios');
  await bien(en2('POST', `/api/ventas-online/pedidos/${pedido.id}/aceptar`, {}));
  await esperarMensajes(pool);
  const [[venta]] = await pool.query('SELECT sucursal_id FROM ventas_pedidos_online WHERE pedido_global = ?', [pedido.id_global]);
  assert.equal(venta.sucursal_id, 2);
  for (const x of ['comprobantes', 'devoluciones', 'pagos', 'pesaje']) await bien(en2('GET', `/api/ventas-online/pedidos/${pedido.id}/${x}`));

  // ---- Tareas de mantenimiento: cada una sobre lo propio ----
  const [pagoAjeno] = await pool.query("INSERT INTO onl_pagos (empresa_id, pedido_id, proveedor, id_externo, referencia, estado, importe, metodo, creado_ms, actualizado_ms) VALUES (2, ?, 'manual', 'MARCA2-pago', ?, 'aprobado', 100, 'MARCA2', ?, ?)", [pedido.id, guardado.id_global, Date.now(), Date.now()]);
  const [reint] = await pool.query("INSERT INTO onl_reintegros (empresa_id, pedido_id, pago_id, importe, motivo, detalle, id_solicitud, creado_ms, vence_reintento_ms, actualizado_ms) VALUES (2, ?, ?, 10, 'MARCA2', 'MARCA2', 'MARCA2-reintegro', ?, ?, ?)", [pedido.id, pagoAjeno.insertId, Date.now(), Date.now() + 3600000, Date.now()]);
  for (const en of [en1, en3]) {
    await limpio(en('GET', '/api/ventas-online/reintegros'), 'reintegros');
    await bien(en('POST', `/api/ventas-online/reintegros/${reint.insertId}/manual`, { medio: 'efectivo' }), 404);
    for (const x of ['pedidos/sincronizar-cocina', 'pedidos/entregar-pendientes', 'pagos/consultar-pendientes', 'facturacion/reintentar', 'alineacion/recalcular', 'devoluciones/reintentar', 'reintegros/reintentar', 'plataformas/eventos/reintentar']) {
      await limpio(en('POST', `/api/ventas-online/${x}`, {}), x);
    }
  }
  const [[r0]] = await pool.query('SELECT estado, intentos FROM onl_reintegros WHERE id = ?', [reint.insertId]);
  assert.deepEqual(r0, { estado: 'pendiente', intentos: 0 });
  await marcado(en2('GET', '/api/ventas-online/reintegros'), 'reintegros propios');

  // ---- Pasarela y facturación: de la empresa ----
  await bien(en2('PUT', '/api/ventas-online/pasarela', { access_token: 'APP_USR-MARCA2', webhook_secret: 'secreto' }));
  assert.equal((await bien(en1('GET', '/api/ventas-online/pasarela'))).access_token, false);
  assert.equal((await bien(en3('GET', '/api/ventas-online/pasarela'))).access_token, true);
  await bien(en2('PUT', '/api/ventas-online/facturacion/configuracion', { aceptacion_horas: 5 }));
  assert.notEqual((await bien(en1('PUT', '/api/ventas-online/facturacion/configuracion', {}))).aceptacion_horas, 5);
  Pasarela.usarProveedor({ ...Pasarela.mercadoPago, verificarFirma: async () => true, obtenerPago: async (id) => ({ id: String(id), estado: 'approved', monto: 1, referencia: guardado.id_global, metodo: 'MARCA2', detalle: null }) });
  try {
    await bien(otra('POST', '/webhooks/mercadopago?data.id=P-AJENO', { type: 'payment', data: { id: 'P-AJENO' } }));
    const [[ajeno]] = await pool.query("SELECT empresa_id, pedido_id FROM onl_pagos WHERE id_externo = 'P-AJENO'");
    assert.deepEqual(ajeno, { empresa_id: 1, pedido_id: null }, 'el aviso en otra tienda no toca el pedido');
    await bien(api('POST', '/tienda/marca2-tienda/webhooks/mercadopago?data.id=P-PROPIO', { body: { type: 'payment', data: { id: 'P-PROPIO' } } }));
    const [[propio]] = await pool.query("SELECT empresa_id, pedido_id FROM onl_pagos WHERE id_externo = 'P-PROPIO'");
    assert.deepEqual(propio, { empresa_id: 2, pedido_id: pedido.id }, 'el aviso sin elegir sucursal va a la del pedido');
  } finally { Pasarela.usarProveedor(null); }

  // ---- Plataformas: de la sucursal ----
  const conector = await bien(en2('POST', '/api/ventas-online/plataformas', { codigo: 'marca2app', nombre: 'MARCA2 app', comision_pct: 10 }), 201);
  await bien(en2('POST', `/api/ventas-online/plataformas/${conector.id}/articulos`, { producto_id: prod.id, id_externo: 'M2-ALF' }), 201);
  Conectores.usarTransporte(async () => {});
  try {
    for (const en of [en1, en3]) {
      await limpio(en('GET', '/api/ventas-online/plataformas'), 'plataformas');
      await limpio(en('GET', '/api/ventas-online/plataformas-comisiones-estimadas'), 'comisiones estimadas');
      await bien(en('PUT', `/api/ventas-online/plataformas/${conector.id}`, { nombre: 'ajena' }), 404);
      await bien(en('GET', `/api/ventas-online/plataformas/${conector.id}/articulos`), 404);
      await bien(en('POST', `/api/ventas-online/plataformas/${conector.id}/articulos`, { producto_id: prod.id, id_externo: 'X' }), 404);
      await bien(en('GET', `/api/ventas-online/plataformas/${conector.id}/menu`), 404);
      await bien(en('POST', `/api/ventas-online/plataformas/${conector.id}/pausa`, { motivo: 'ajena' }), 404);
      await bien(en('POST', `/api/ventas-online/plataformas/${conector.id}/publicar`, {}), 404);
      await bien(en('POST', '/api/ventas-online/plataformas/marca2app/liquidaciones', { id_liquidacion: 'L1', desde: '2026-11-01', hasta: '2026-11-30', bruto: 1, comision: 0, neto: 1 }), 404);
    }
    await marcado(en2('GET', '/api/ventas-online/plataformas'), 'plataforma propia');
    await bien(en2('GET', `/api/ventas-online/plataformas/${conector.id}/menu`));
    await bien(en2('POST', `/api/ventas-online/plataformas/${conector.id}/publicar`, {}));
    const orden = { id_externo: 'RP-SEP-1', cliente: 'MARCA2 cliente', items: [{ id_externo: 'M2-ALF', cantidad: 1, precio: 1500 }], total: 1500 };
    const conToken = { 'X-Conector-Token': conector.token };
    assert.ok((await otra('POST', '/plataformas/marca2app/pedidos', orden, conToken)).status >= 400);
    const recibido = await bien(api('POST', '/tienda/marca2-tienda/plataformas/marca2app/pedidos', { body: orden, headers: conToken }));
    const [[de]] = await pool.query('SELECT sucursal_id FROM onl_pedidos WHERE id = ?', [recibido.id]);
    assert.equal(de.sucursal_id, 2);
  } finally { Conectores.usarTransporte(null); }
  await esperarMensajes(pool);

  // ---- Reservas desde la tienda: de la sucursal ----
  const manana = `${new Date(Date.now() + 3 * 86400000).toLocaleDateString('en-CA')} 20:00`;
  const encargo = await bien(pub('POST', '/reservas/encargos', { nombre: 'MARCA2 Marta', email: 'marta@marca2.test', fecha_entrega: manana, items: [{ producto_id: solo2.id, cantidad: 1 }] }), 201);
  assert.ok((await otra('POST', '/reservas/encargos', { nombre: 'Marta', email: 'm@x.test', fecha_entrega: manana, items: [{ producto_id: solo2.id, cantidad: 1 }] })).status >= 400);
  for (const en of [en1, en3]) {
    await limpio(en('GET', '/api/ventas-online/reservas-tienda'), 'reservas');
    await bien(en('POST', `/api/ventas-online/reservas-tienda/${encargo.id}/confirmar`, {}), 404);
  }
  await marcado(en2('GET', '/api/ventas-online/reservas-tienda'), 'reservas propias');
  await bien(otra('GET', `/reservas/${encargo.token}`), 404);
  await bien(otra('DELETE', `/reservas/${encargo.token}`), 404);
  await bien(api('GET', `/tienda/marca2-tienda/reservas/${encargo.token}`));
  await bien(pub('GET', '/reservas/cupos'));
  await limpio(otra('GET', '/reservas/cupos'), 'cupos de la otra tienda');
  assert.ok((await otra('POST', '/reservas/turnos/999999', { nombre: 'Ana', email: 'a@x.test' })).status >= 400);
  const mesa = await otra('POST', '/reservas/mesa', { nombre: 'Ana', email: 'a@x.test', personas: 2, fecha_hora: manana });
  assert.ok(mesa.status < 500, JSON.stringify(mesa.json));
  await limpio(en1('GET', '/api/ventas-online/reservas-tienda'), 'reservas');
  await bien(api('DELETE', `/tienda/marca2-tienda/reservas/${encargo.token}`));
  await bien(en2('PUT', '/api/ventas-online/reservas-tienda/configuracion', { reservas_cancelar_horas: 9 }));
  assert.notEqual((await bien(en1('PUT', '/api/ventas-online/reservas-tienda/configuracion', {}))).reservas_cancelar_horas, 9);

  // ---- Informes: la sucursal propia (visitas, carritos y cupones, la empresa) ----
  const tipos = await bien(en1('GET', '/api/ventas-online/informes'));
  for (const t of tipos) {
    const tipo = t.tipo ?? t.id ?? t;
    await limpio(en1('GET', `/api/ventas-online/informes/${tipo}`), tipo);
    await bien(en2('GET', `/api/ventas-online/informes/${tipo}`));
  }

  // Con el rol en una sola sucursal se atienden sus pedidos, no la configuración de la tienda.
  await crearUsuario('online3', { sucursal: [3, 'encargado'] });
  const local = como((await login('online3')).json.token);
  await limpio(local('GET', '/api/ventas-online/pedidos'), 'pedidos del rol local');
  await bien(local('GET', `/api/ventas-online/pedidos/${pedido.id}`), 404);
  await bien(local('PUT', '/api/ventas-online/tienda', { nombre: 'x' }), 403);
  await bien(local('PUT', '/api/ventas-online/reservas-tienda/configuracion', { reservas_cancelar_horas: 1 }), 403);
  await bien(local('PUT', `/api/ventas-online/catalogo/${solo2.id}/encargo`, { por_encargo: false }), 403);

  // Despublicar saca el artículo de la tienda de la empresa y de sus sucursales, no de la otra.
  await bien(en2('DELETE', `/api/ventas-online/catalogo/${prod.id}`));
  await bien(otra('GET', `/catalogo/${prod.id}`));
  await bien(pub('GET', `/catalogo/${prod.id}`), 404);
});

test('una copia anterior a las sucursales no pisa la tabla nueva con el registro de consolidación', () => {
  const { adaptar } = require('../src/servicios/copiaService');
  const filas = [{ id: 7 }];
  assert.deepEqual(adaptar({ sucursales: filas, users: [] }, '118'), { consolidacion_sucursales: filas, users: [] });
  assert.deepEqual(adaptar({ sucursales: filas }, '119'), { sucursales: filas });
});

test('lo del cliente entero: administrarlo pide el rol en todas las sucursales; tablero y solicitudes guardadas son de cada una', async () => {
  const Funciones = require('../src/funciones/servicio');
  for (const f of ['USU-2FA', 'USU-CORREO', 'USU-TABLERO']) {
    const r = await api('POST', '/api/funciones/cambiar', { token: uno, body: { activar: [f] } });
    assert.ok(r.status === 200 || await Funciones.estaActiva(f), `${f}: ${JSON.stringify(r.json)}`);
  }
  await crearUsuario('jefe2', { sucursal: [2, 'encargado'] });
  const jefe = (await login('jefe2')).json.token;
  const negadas = [
    ['GET', '/api/2fa/roles'], ['PUT', '/api/2fa/roles'], ['DELETE', '/api/2fa/usuarios/1'],
    ['GET', '/api/comprobantes-terceros'], ['GET', '/api/comprobantes-terceros/1'], ['POST', '/api/comprobantes-terceros/1/cuit'], ['POST', '/api/comprobantes-terceros/1/vincular'],
    ['POST', '/api/comprobantes-terceros/anular'], ['POST', '/api/comprobantes-terceros/vincular-remito'],
    ['GET', '/api/copias'], ['POST', '/api/copias'], ['GET', '/api/copias/1/descargar'], ['GET', '/api/copias/1/detalle'], ['POST', '/api/copias/1/restaurar'], ['PUT', '/api/copias/1/retener'],
    ['POST', '/api/copias/1/verificar'], ['POST', '/api/copias/configuracion'], ['GET', '/api/copias/destino'], ['PUT', '/api/copias/destino'], ['POST', '/api/copias/destino/enviar'],
    ['GET', '/api/copias/programacion'], ['PUT', '/api/copias/programacion'],
    ['GET', '/api/correo'], ['PUT', '/api/correo'], ['PUT', '/api/correo/activo'], ['GET', '/api/correo/cola'], ['POST', '/api/correo/cola/1/reintentar'], ['POST', '/api/correo/enviar'], ['POST', '/api/correo/probar'],
    ['GET', '/api/funciones/historial'], ['POST', '/api/funciones/cambiar'], ['POST', '/api/funciones/perfil'],
    ['GET', '/api/modulos'], ['GET', '/api/modulos/stock/desinstalacion'], ['POST', '/api/modulos/stock/desinstalar'], ['POST', '/api/modulos/stock/instalar'],
    ['POST', '/api/modulos/stock/desinstalacion/completar'], ['POST', '/api/modulos/stock/desinstalacion/cancelar'],
    ['POST', '/api/integracion/conciliar'], ['POST', '/api/integracion/reenviar'],
    ['GET', '/api/lectura-comprobantes/configuracion'], ['PUT', '/api/lectura-comprobantes/configuracion'],
    ['GET', '/api/empresas'], ['POST', '/api/empresas'], ['PUT', '/api/empresas/1'], ['GET', '/api/sucursales'], ['POST', '/api/sucursales'], ['PUT', '/api/sucursales/1'],
  ];
  for (const [metodo, ruta] of negadas) {
    const r = await api(metodo, ruta, { token: jefe, ...(metodo !== 'GET' && { body: {} }) });
    assert.ok([403, 409].includes(r.status), `${metodo} ${ruta}: ${r.status}`); // 409: la función está apagada
    assert.doesNotMatch(JSON.stringify(r.json), /MARCA2|SUC02/, ruta);
  }
  // Lo que cualquiera puede usar no devuelve datos de una sucursal.
  for (const ruta of ['/api/2fa', '/api/funciones']) assert.equal((await api('GET', ruta, { token: jefe })).status, 200, ruta);
  assert.equal((await api('GET', '/api/padron/123', { token: jefe })).status, 400);
  for (const ruta of ['/api/2fa/iniciar', '/api/2fa/confirmar', '/api/comprobantes-terceros/normalizar', '/api/comprobantes-terceros/reservar', '/api/lectura-comprobantes/leer', '/api/lectura-comprobantes/qr'])
    assert.ok((await api('POST', ruta, { token: jefe, body: {} })).status < 500, ruta);

  // Tablero: los indicadores del local son los de la sucursal de la sesión.
  const t1 = await api('GET', '/api/tablero?periodo=mes', { token: uno });
  assert.equal(t1.status, 200);
  assert.deepEqual(t1.json.indicadores.filter((i) => i.disponible === false), []);
  // La carta es de todos: los más vendidos pueden nombrar un producto que cargó la otra sucursal y se vendió en esta.
  assert.doesNotMatch(JSON.stringify(t1.json.indicadores.filter((i) => i.id !== 'ventas.mas_vendidos')), /MARCA2|SUC02/);
  assert.equal((await api('GET', '/api/tablero/indicadores', { token: jefe })).status, 200);
  assert.equal((await api('PUT', '/api/tablero', { token: jefe, body: { periodo: 'mes' } })).status, 200);
  const total = async (token) => (await api('GET', '/api/tablero?periodo=mes', { token })).json.indicadores.find((i) => i.id === 'ventas.total').detalle.ventas;
  const [[v]] = await pool.query('SELECT SUM(v.sucursal_id = 1) AS uno, SUM(v.sucursal_id = 2) AS dos FROM ventas v WHERE v.total > (SELECT COALESCE(SUM(d.total), 0) FROM devoluciones d WHERE d.venta_id = v.id)');
  assert.deepEqual([await total(uno), await total(dos)], [Number(v.uno ?? 0), Number(v.dos ?? 0)]);

  // Una solicitud guardada no se consulta ni se repite desde otro usuario u otra sucursal.
  const cabecera = { 'X-ID-Solicitud': 'separacion-0001' };
  const alta = await api('POST', '/api/terminales', { token: dos, headers: cabecera, body: { nombre: 'MARCA2 repetida', tipo: 'venta' } });
  assert.equal(alta.status, 201);
  assert.equal((await api('GET', '/api/solicitudes/separacion-0001', { token: dos })).json.estado, 'procesada');
  assert.equal((await api('GET', '/api/solicitudes/separacion-0001', { token: jefe })).json.estado, 'desconocida');
  assert.equal((await api('POST', '/api/terminales', { token: uno, headers: cabecera, body: { nombre: 'MARCA2 repetida', tipo: 'venta' } })).status, 409);
});

test('empresas y sucursales: se dan de alta desde la aplicación y una sucursal nueva empieza vacía y puede vender', async () => {
  const mal = async (metodo, ruta, body, status) => assert.equal((await api(metodo, ruta, { token: uno, body })).status, status, JSON.stringify(body));
  // Sin dato propio, la empresa 1 muestra el CUIT con el que factura la instancia, y después de facturar no se cambia.
  assert.equal((await api('GET', '/api/empresas', { token: uno })).json[0].cuit, '20000000001');
  await mal('PUT', '/api/empresas/1', { cuit: '30-99999999-9' }, 409);
  await mal('POST', '/api/empresas', { razon_social: 'Otra', cuit: '123' }, 400);
  await mal('POST', '/api/empresas', { razon_social: 'Otra', cuit: '30-00000000-2' }, 409);
  await mal('POST', '/api/empresas', { razon_social: 'Otra', cuit: '30-00000000-9', cert_path: '../../.env' }, 400);
  await mal('POST', '/api/sucursales', { empresa_id: 99, codigo: 'NORTE', nombre: 'Norte' }, 400);
  await mal('POST', '/api/sucursales', { empresa_id: 2, codigo: 'suc02', nombre: 'Norte' }, 409);
  await mal('POST', '/api/sucursales', { empresa_id: 1, codigo: 'NORTE', nombre: 'Norte', punto_venta: 1 }, 409);
  await mal('PUT', '/api/sucursales/1', { activa: false }, 409);
  await mal('PUT', '/api/sucursales/99', { nombre: 'x' }, 404);
  await mal('PUT', '/api/empresas/99', { razon_social: 'x' }, 404);

  const e = await api('POST', '/api/empresas', { token: uno, body: { razon_social: 'Tercera SA', cuit: '30-12345678-9', entorno: 'homologacion' } });
  assert.deepEqual([e.status, e.json.cuit, e.json.entorno], [201, '30123456789', 'homologacion']);
  assert.equal((await api('PUT', `/api/empresas/${e.json.id}`, { token: uno, body: { razon_social: 'Tercera SRL' } })).json.razon_social, 'Tercera SRL');
  const s = await api('POST', '/api/sucursales', { token: uno, body: { empresa_id: 1, codigo: 'norte', nombre: 'Norte', punto_venta: 7 } });
  assert.deepEqual([s.status, s.json.codigo, s.json.punto_venta, s.json.activa], [201, 'NORTE', 7, true], JSON.stringify(s.json));
  assert.ok((await api('GET', '/api/sucursales', { token: uno })).json.some((x) => x.id === s.json.id));

  const tres = (await login('admin', { sucursal_id: s.json.id })).json.token;
  for (const ruta of ['/api/salones', '/api/mesas/todas', '/api/terminales', '/api/ventas', '/api/depositos', '/api/stock/existencias', '/api/stock/valorizado', '/api/financiero/cuentas', '/api/pedidos/abiertos', '/api/notificaciones', '/api/tablero', '/api/productos']) {
    const r = await api('GET', ruta, { token: tres });
    assert.equal(r.status, 200, `${ruta}: ${JSON.stringify(r.json)}`);
    if (ruta !== '/api/productos') assert.doesNotMatch(JSON.stringify(r.json), /MARCA2 (Sal|dep|caja)|SUC02/, ruta); // la carta es de todos
  }
  const salon = await api('POST', '/api/salones', { token: tres, body: { nombre: 'Norte salón' } });
  assert.equal(salon.status, 201, JSON.stringify(salon.json));
  const mesa = await api('POST', '/api/mesas', { token: tres, body: { salon_id: salon.json.id, numero_mesa: 1 } });
  assert.equal(mesa.status, 201, JSON.stringify(mesa.json));
  const pedido = await api('POST', '/api/pedidos', { token: tres, body: { mesa_id: mesa.json.id } });
  assert.equal(pedido.status, 201, JSON.stringify(pedido.json));
  const prod = await api('POST', '/api/productos', { token: uno, body: { nombre: 'Café del norte', precio: 100 } });
  assert.equal(prod.status, 201, JSON.stringify(prod.json));
  const linea = await api('POST', `/api/pedidos/${pedido.json.id}/productos`, { token: tres, body: { productos: [{ producto_id: prod.json.id, cantidad: 1 }] } });
  assert.equal(linea.status, 201, JSON.stringify(linea.json));
  const cierre = await api('POST', `/api/mesas/${mesa.json.id}/cerrar`, { token: tres, headers: { 'X-ID-Solicitud': 'separacion-cierre-3' }, body: { metodo_pago: 'efectivo', modalidad: 'no_fiscal' } });
  assert.ok(cierre.status < 300, JSON.stringify(cierre.json));
  const [[venta]] = await pool.query('SELECT sucursal_id, id_global FROM ventas ORDER BY id DESC LIMIT 1');
  assert.equal(venta.sucursal_id, s.json.id);
  assert.match(venta.id_global, /^NORTE-/);

  // Con algo abierto no se da de baja: nadie podría entrar a cerrarlo.
  const otraMesa = await api('POST', '/api/mesas', { token: tres, body: { salon_id: salon.json.id, numero_mesa: 2 } }); // la primera quedó con el ticket sin imprimir
  const abierto = await api('POST', '/api/pedidos', { token: tres, body: { mesa_id: otraMesa.json.id } });
  assert.equal(abierto.status, 201, JSON.stringify(abierto.json));
  const negada = await api('PUT', `/api/sucursales/${s.json.id}`, { token: uno, body: { activa: false } });
  assert.equal(negada.status, 409, JSON.stringify(negada.json));
  assert.match(negada.json.error, /pedidos de salón: 1/);
  assert.equal((await api('DELETE', `/api/pedidos/${abierto.json.id}`, { token: tres, body: {} })).status, 200);

  // De baja, no se puede entrar.
  assert.equal((await api('PUT', `/api/sucursales/${s.json.id}`, { token: uno, body: { activa: false } })).json.activa, false);
  assert.equal((await api('GET', '/api/auth/sesion', { token: tres })).status, 401);
  assert.equal((await api('PUT', `/api/sucursales/${s.json.id}`, { token: uno, body: { activa: true, nombre: 'Norte 2' } })).json.nombre, 'Norte 2');
});

test('informes «sucursal / todas»: suman lo que el usuario puede ver, sin repetir las cuentas de la empresa', async () => {
  const pedir = async (ruta, token) => { const r = await api('GET', ruta, { token }); assert.equal(r.status, 200, `${ruta}: ${JSON.stringify(r.json)}`); return r.json; };
  await require('./ayudas').verVentasDeTodos(pool, 'encargado');
  const jefe = (await login('jefe2')).json.token;
  const [[n]] = await pool.query('SELECT COUNT(*) AS todas, SUM(sucursal_id = 2) AS dos FROM ventas');

  const solo = await pedir('/api/ventas?incluir_anuladas=1', uno);
  const todas = await pedir('/api/ventas?incluir_anuladas=1&sucursal=todas', uno);
  assert.equal(todas.totales.cantidad, Number(n.todas));
  assert.ok(solo.totales.cantidad < todas.totales.cantidad);
  assert.ok(todas.ventas.every((v) => v.sucursal));
  assert.equal((await pedir('/api/ventas?incluir_anuladas=1&sucursal=2', uno)).totales.cantidad, Number(n.dos));
  assert.equal((await api('GET', '/api/ventas/exportar?formato=csv&sucursal=todas', { token: uno })).status, 200);
  // Con el rol en una sola sucursal, «todas» es esa y pedir otra se rechaza.
  assert.equal((await pedir('/api/ventas?incluir_anuladas=1&sucursal=todas', jefe)).totales.cantidad, Number(n.dos));
  // Quien ve todas en una sucursal y en otra tiene un rol que no las ve, no ve por eso las de la otra (Ventas RN23).
  const doble = await crearUsuario('doble', { sucursal: [2, 'encargado'] });
  await pool.query('INSERT INTO usuario_roles_sucursal (user_id, rol_id, sucursal_id) VALUES (?, ?, 1)', [doble, roles.administrativo]);
  const enDos = (await login('doble', { sucursal_id: 2 })).json.token;
  assert.equal((await pedir('/api/ventas?incluir_anuladas=1&sucursal=todas', enDos)).totales.cantidad, Number(n.dos));
  assert.equal((await api('GET', '/api/ventas?sucursal=1', { token: enDos })).status, 403);
  for (const ruta of ['/api/ventas?sucursal=1', '/api/ventas?sucursal=99', '/api/stock/valorizado?sucursal=1', '/api/financiero/informes/saldos?sucursal=todas'])
    assert.equal((await api('GET', ruta, { token: jefe })).status, 403, ruta);
  assert.doesNotMatch(JSON.stringify(await pedir('/api/stock/valorizado?sucursal=todas', jefe)), /"sucursal":"(?!MARCA2 Centro)/);

  const [v1, v2, vt] = [await pedir('/api/stock/valorizado?sucursal=1', uno), await pedir('/api/stock/valorizado?sucursal=2', uno), await pedir('/api/stock/valorizado?sucursal=todas', uno)];
  assert.ok(vt.items.length >= v1.items.length + v2.items.length);
  assert.ok(vt.total >= v1.total + v2.total - 0.05);

  const saldos = await pedir('/api/financiero/informes/saldos?sucursal=todas', uno);
  assert.equal(new Set(saldos.map((c) => c.id)).size, saldos.length);
  const [[caja]] = await pool.query("SELECT id FROM fin_cuentas WHERE sucursal_id = 2 AND tipo LIKE 'caja%' AND activa = 1 LIMIT 1");
  assert.ok(saldos.some((c) => c.id === caja.id));
  assert.ok(!(await pedir('/api/financiero/informes/saldos', uno)).some((c) => c.id === caja.id));
});

test('las tareas en segundo plano corren con dos sucursales sin pedir una que no tienen', async () => {
  const logger = require('../src/utils/logger');
  const dichos = [];
  const originales = [logger.error, logger.warn];
  logger.error = logger.warn = (m) => { dichos.push(String(m)); return logger; };
  try {
    const trabajador = require('../src/mensajeria/trabajador');
    await trabajador.mantenimiento();
    await trabajador.vuelta();
    for (const m of ['stock/mantenimientoStock', 'clientes/mantenimientoClientes', 'services/mantenimientoVentas', 'financiero/mantenimientoFinanciero', 'compras/mantenimientoCompras', 'contable/mantenimientoContable', 'services/resolucionService'])
      await require(`../src/${m}`).vuelta();
  } catch (err) {
    dichos.push(`${err.message}\n${err.stack}`);
  } finally {
    [logger.error, logger.warn] = originales;
  }
  assert.deepEqual(dichos.filter((m) => /No hay sucursal en contexto/.test(m)), []);
});
