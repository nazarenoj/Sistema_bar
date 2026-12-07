# Ventas: requisitos (RF) contra el sistema y las pruebas manuales

Versión 110.2.0 (incluye RF06, RF20, RF22, RF31 y RF49 completados).

**Estado:** Sí = funciona · Parcial = falta algo · Solo servidor = no hay pantalla · No = no está hecho.
La revisión es por código y pruebas automáticas. No es una prueba con clics de cada requisito.
**Prueba** = caso de `pruebas manuales - ventas.md`. "Falta" = ningún caso lo cubre.

| RF | Tema | Estado | Qué falta | Prueba |
|----|------|--------|-----------|--------|
| 01 | Catálogo | Parcial | La pantalla solo crea estándar, con serie, elaborado y servicio. Faltan variantes, pesable, fraccionable, combo, kit, gift card, porción, códigos, categoría y sector | H1-H6 |
| 02 | Menú de venta | Parcial | Solo busca por nombre. Sin menú por categorías, orden ni código de barras | C2, C13 |
| 03 | Recetas | Sí | | H4, E6 |
| 04 | Diseño del salón | Sí | | B1-B13, F5 |
| 05 | Apertura de pedido | Parcial | No se elige mozo o vendedor en pantalla | C1, F4 |
| 06 | Gestión del pedido | Sí | | C6-C8, F1, F2 |
| 07 | Comandas | Parcial | El sector de cada producto no se asigna en pantalla | D1-D9 |
| 08 | Cierre y cobro | Parcial | Sin recargo manual. Cobro por ítem solo dividiendo antes la cuenta | E1-E18 |
| 09 | Formas de pago | Parcial | Sin recargo o descuento propio de la forma (se puede simular con una promoción) | I1 |
| 10 | Factura con CAE | Sí | Falta probar en homologación de ARCA | E8-E10 |
| 11 | Factura con CAEA | Sí | | Falta |
| 12 | Comprobantes no fiscales | Parcial | Ticket y remito sí. Presupuesto sin pantalla | E2 (remito y presupuesto: falta) |
| 13 | Libro IVA y control ARCA | Sí | | Falta |
| 14 | Actualización de precios | Solo servidor | Pantalla completa | Falta |
| 15 | Anulación y devolución | Sí | | Falta |
| 16 | Cuenta corriente | Sí | | G13 |
| 17 | Emisión para otros módulos | Sí | Es interno | No aplica |
| 18 | Pérdida de conexión | Sí | | E13 |
| 19 | Registro de ventas | Sí | No revisé el detalle campo por campo | E5 |
| 20 | Filtros del registro | Sí | | Falta |
| 21 | Totales y exportación | Sí | | Falta |
| 22 | Reimpresión | Sí | Falta probar la recuperación contra ARCA real | Falta |
| 23 | Padrón ARCA | Sí | | Falta |
| 24 | Constatación de comprobantes | Sí | Se usa desde Compras | No aplica |
| 25 | Pedidos online y plataformas | Sí | Falta el cliente real de cada plataforma (ver `Pendientes.md`) | Falta |
| 26 | Selección del receptor | Parcial | Sin búsqueda por QR ni consulta al padrón desde el cobro | E9, E10 |
| 27 | Facturación agrupada de remitos | Sí | | Falta |
| 28 | Moneda extranjera | Sí | | G14 |
| 29 | Franja horaria | Parcial | Fuera de hora rechaza al agregar, pero el buscador lo sigue ofreciendo | G5, G6 |
| 30 | Modificadores | Parcial | Asignar a una categoría o a un insumo de reemplazo: sin pantalla | G1-G3 |
| 31 | Alérgenos | Sí | | G4 |
| 32 | Precio por costo con margen | No | La función figura en el catálogo, pero no calcula | G23 |
| 33 | Número de serie | Sí | | G12 |
| 34 | Listas de precios | Parcial | No se asigna lista a un cliente ni a una terminal en pantalla | G7, G8 |
| 35 | Lista aplicada en la venta | Parcial | El pedido no muestra qué lista está usando | G7 |
| 36 | Promociones automáticas | Sí | El formulario no permite marcar "solo socios" | G9-G11 |
| 37 | Gestión de promociones | Parcial | Sin editar ni informe de uso en pantalla | G9, G11 |
| 38 | Pantalla de cocina | Sí | | D4-D6 |
| 39 | Pedidos desde celular | Solo servidor | Pantalla móvil, PIN y lista de conflictos | G22 |
| 40 | Comisiones | Sí | | G20 |
| 41 | Liquidación de comisiones | Parcial | No se exporta a archivo | G21 |
| 42 | (Eliminada: propinas) | No aplica | Sacar "propina" de las pruebas manuales | |
| 43 | Reservas de mesa | Parcial | El plano del salón no muestra la mesa reservada | G16, G19 |
| 44 | Turnos y pedidos especiales | Sí | | G17, G18 |
| 45 | Indicadores del tablero | Parcial | Falta la participación salón / mostrador / delivery / plataformas | Falta |
| 46 | Consolidación a Casa Central | Quitada | Reemplazada en la v118 por una sola base por cliente, con informes «sucursal / todas» en vivo | — |
| 47 | Emisión concurrente | Sí | | E11, E12 |
| 48 | Lote en la línea de venta | Solo servidor | Pantalla | Falta |
| 49 | Forma de reintegro | Sí | | Falta |
| 50 | Devolución con cambio | No | Todo | Falta |
| 51 | Venta de gift cards | Solo servidor | Alta del artículo y venta en pantalla | Falta |

## Resumen

| Estado | Cantidad |
|--------|----------|
| Sí | 27 |
| Parcial | 17 |
| Solo servidor | 4 |
| No | 2 |
| Eliminada | 1 |
| **Total** | **51** |
