# Pendientes

Solo lo que falta de verdad. Lo resuelto está en el historial de commits y en `plan-checkpoints-opcionales.md`.

## Bloqueado por algo externo

- **Servicio de lectura de comprobantes** (Usuarios RF15): se hará más adelante con un paquete ya generado con Claude en otro proyecto. La pantalla para configurarlo se quitó; la API (`/api/lectura-comprobantes`) sigue.
- **Pantallas (React)**: Financiero, Compras, Ventas Online (panel de administración) y Contable tienen pantallas armadas con la configuración de `Modulo`; no hay pantallas propias para la tienda pública `/tienda/<código>` (la usan los clientes finales), ni cargas guiadas de líneas (asientos manuales, apertura) ni de documentos con foto/archivo. Falta probarlas con datos reales en el navegador.
- **Cliente de ARCA para constatar comprobantes recibidos** (Compras): el servicio es enchufable (`src/services/constatacionService.js`, `usarTransporte`) pero no hay cliente real; hace falta el certificado y las credenciales de producción. Mientras, todo comprobante queda «pendiente de constatar» (se reintenta solo cada hora cuando haya cliente).
- **Mercado Pago** (Ventas Online): está implementado detrás de una interfaz y probado con una pasarela simulada; falta probarlo con las credenciales de prueba reales.
- **Clientes de las plataformas de delivery** (Ventas Online): no existe el cliente que habla con cada plataforma (menú, precios, disponibilidad y estados). Sin él el conector figura desconectado y los envíos quedan en cola; el error lo dice: «Falta la conexión con la plataforma de delivery: no hay un cliente de integración (API y credenciales de la plataforma)». Hace falta la API, las credenciales y un comercio dado de alta en cada plataforma.
- **Prueba de periféricos con el equipo real** (checkpoint B0) y **versión exacta de MySQL/MariaDB** del plan de Hostinger.

## Límites que se aceptaron

- **Límites por IP de la tienda**: los contadores viven en la memoria del proceso y se pierden al reiniciar; alcanza con una sola app y llevarlos a la base sumaría una escritura por visita pública. Habría que cambiarlo si algún día corren varias instancias de la app.
- **Cupón no acumulable con una promoción**: el ítem conserva su promoción y queda fuera del cupón, en vez de elegir el menor precio final entre ambos.
- **Peso de un pesable en el salón y el mostrador**: se escribe a mano al agregar el ítem; no hay lectura de balanza y no se pide permiso ni motivo para el ingreso manual (Ventas RN04 y EX55 lo piden). El ítem es una unidad con su peso y su importe: para cambiar el peso se quita y se vuelve a agregar.
- **Fraccionables**: se venden por porciones con decimales en el salón, el mostrador y el celular (el stock descuenta la fracción de la unidad, con 3 decimales); la tienda online todavía los trata como un artículo común. La API de «Porciones» y «Fraccionar» de Stock (`/api/venta-stock/porciones`) sigue, pero ya no tiene pantalla.
- **Combos**: el stock de un combo es un estimado de sus productos; la API sigue aceptando un stock inicial para combos, elaborados y servicios (la pantalla lo bloquea).
- **Pesables**: el ajuste de Stock al peso real parte de que el pesable se descuenta en kilos en la unidad de Stock (la venta lo descuenta como 1 y el pesaje corrige la diferencia).
- **Transportistas** (ONL-ENVIOS-TRANSPORTISTA): apagada y sin implementación por decisión de proyecto; solo retiro y delivery propio.
- **Devolución sin efecto** (Compras EX24): un egreso anulado en Stock antes del vínculo no existe porque Stock no anula egresos.

## Contable: lo que no se informa o se aproxima

- **Cheques rechazados y gastos bancarios** de Financiero: no se informan a Contable.
- **Ingresos de stock** con motivo «otra» (ajustes positivos): no se informan; solo los egresos.
- **Órdenes de pago en moneda extranjera**: el evento no trae cotización; se imputan como pesos. Los gastos o cobros en divisa que no son compra o venta de moneda tampoco se informan.
- **Criterio por categoría de artículo** en ventas y costo: las líneas lo traen pero las reglas predeterminadas no lo usan.
- **Cierre de ejercicio**: el ejercicio siguiente es de año calendario.
- **Revaluación**: se registra a pedido y, si falta la cotización de cierre, el cierre del período no se bloquea.
- **Controles cruzados**: el de existencias compara el total, no por depósito.
- **Módulos instalados después de iniciar**: hay que correr `POST /api/contable/plan/actualizar` para sumar sus cuentas y reglas (no se corre solo).

## Base única: lo que dejó la Etapa 2

- **Precio propio de una sucursal:** vale sobre el precio del catálogo (se carga al editar el producto, con más de una sucursal); los precios de las demás listas son iguales en todas.
- **Devolver en otra sucursal del mismo CUIT:** se busca la venta por su ID en el registro de ventas; desde ese detalle solo se puede devolver (reimprimir o regularizar piden entrar en la sucursal de la venta).

## Base única: lo que dejó la Etapa 3

- **Existencia por sucursal calculada:** con más de una sucursal se suma el libro de movimientos en cada lectura; si el volumen lo pide, guardar el saldo por sucursal.
- **Números de serie:** activar y convertir un artículo valen para todo el cliente, porque la marca está en la ficha compartida.
- **Alcance por depósito:** el formulario de Alcances solo ofrece los depósitos de la sucursal en la que se está; para limitar los de otra hay que ingresar en ella.

## Base única: lo que dejó la Etapa 4

- **Informes financieros:** saldos tiene filtro «sucursal / todas»; flujo, balance, turnos, movimientos y valuación muestran las cajas de la sucursal en la que se está y las cuentas de la empresa.
- **Rol de una sola sucursal:** no ve acreditaciones, liquidaciones, cheques ni conciliación (son de la empresa) y paga gastos solo desde sus cajas; la pantalla muestra el aviso de permiso, no oculta la sección.
- **Devolver efectivo en otra sucursal:** sale de la caja del local donde se devuelve.

## Base única: lo que dejó la Etapa 5

- **Informes de cobranzas y retenciones sufridas:** muestran los recibos de la sucursal en la que se está (sin filtro «sucursal / todas»); saldos y deuda, toda la empresa.
- **Avisos de la empresa** (mora, vencimientos de proveedores, pagos programados): salen una vez por empresa y se ven solo en su primera sucursal activa.
- **Costo de reposición en una sucursal nueva:** el stock recibe los costos publicados desde que existe; los anteriores hay que volver a publicarlos.
- **Numeración de recibos:** sigue por punto de emisión para todo el cliente; cada sucursal puede configurar su punto como parámetro propio, por API.
- **Devolver en otra sucursal:** la mercadería entra en el depósito principal de donde se recibe, sin el número de lote original (el vencimiento del original sí decide si va a merma).
- **Venta de un local, devolución a proveedor en otro:** las devoluciones a proveedor se ven en la sucursal que las hizo y la nota de crédito se puede vincular desde cualquiera de la misma empresa, por API.

## Base única: lo que dejó la Etapa 6

- **Libros por sucursal:** diario, mayor, balance y la lista de asientos tienen filtro «sucursal» (sin elegir, toda la empresa); los controles cruzados siguen siendo de toda la empresa.
- **Asientos de la empresa** (apertura, cierre de ejercicio, revaluación): quedan en la sucursal desde la que se registran. Un resumen diario hay uno por sucursal; un asiento recurrente, en la sucursal donde se creó el modelo.

## Base única: lo que dejó la Etapa 7

- **Horarios, capacidad por franja, envío gratis y demás ajustes de la tienda:** son uno por empresa; las zonas de delivery sí son por sucursal.
- **Terminal de cobro:** la tienda tiene una sola configurada; en las otras sucursales el efectivo entra a su primera caja con terminal.
- **Código de un conector de plataforma:** es único en todo el cliente (dos sucursales no pueden llamar igual al de la misma plataforma).
- **Informes de la tienda:** ventas, más vendidos e indicadores de pedidos son de la sucursal; visitas, carritos, conversión y cupones, de la empresa. Sin filtro «sucursal / todas».
- **Permisos:** con el rol en una sola sucursal se gestionan, cancelan y devuelven sus pedidos; confirmar cobros, facturar, plataformas y configurar piden el rol en todas.
- **Tareas de mantenimiento de la tienda** (vencer reservas, reintentos): las disparan rutas y pantallas, y cada una trabaja sobre su sucursal.

## Base única: lo que dejó la Etapa 8

- **Filtro «sucursal / todas»:** solo en el registro de ventas (y su exportación), el inventario valorizado y los saldos de cajas. El resto de los informes se mira entrando a cada sucursal.
- **Detalle de una venta de otra sucursal:** desde «Todas» no se abre; se busca por su ID en el registro o se entra a esa sucursal.
- **Certificados de ARCA de otra empresa:** se copian a mano en `certs/` del servidor; la pantalla solo guarda la ruta.
- **Sucursales creadas antes como bases aparte:** no se migran a la base única; siguen como instancias separadas (se entra escribiendo su código en «Configurar terminal») y ya no mandan totales a la Casa Central.
- **Tablas de la consolidación** (`consolidacion_*`, `paquetes_*`, `con_equivalencias_consol`): quedan sin uso; borrarlas es una migración aparte.
- **Valor por omisión 1 en `sucursal_id` y `empresa_id`:** sigue en la base para copias viejas; una prueba exige que toda alta de la aplicación indique la columna.

## Para correr las pruebas

- Con la misma zona horaria que la base: sin `TZ=UTC` si MySQL corre en hora local.
- El servicio `MySQL80` de esta máquina no arranca sin administrador; se levanta un `mysqld` descartable (`--initialize-insecure`, puerto 3306) en una carpeta temporal.
- Las pruebas de Ventas Online simulan ARCA (`test/ayudas_online.js`); sin eso cada pedido pagado espera su tiempo máximo.

## Alcances de datos (Usuarios RF03, Ventas RN23)

- **Ventas de cada uno:** por omisión ven las de todos el Administrador, el Gerente, el Contador y el Cajero. Los demás (Encargado, Administrativo, mozo) ven las propias: no encuentran en pantalla la venta de un compañero ni reciben los informes que totalizan (Libro IVA, financieros, comisiones, cobranzas) hasta que su rol tenga el permiso.
- Los indicadores que no son de importes (promociones, reservas, preparación) muestran lo de todos.
- **Depósito** no filtra: fotos de ingreso y devoluciones a proveedor (Stock), trazabilidad, porciones, diferencias de integración ni los indicadores de Stock; tampoco limita de qué depósito descuenta una venta.
- **Caja y turno** no filtran: gastos, cheques, transferencias, acreditaciones y conciliación (Financiero). Un remito no pasa por caja: con esos alcances cada uno ve los suyos.
- El alcance limita consultas; devolver o regularizar una venta ajena sigue dependiendo solo del permiso.
- El tipo «otro» se guarda por API y no lo usa ningún módulo.
