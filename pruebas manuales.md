# Checklist de pruebas manuales — Sistema Chepola

> **🆕 (v110.3.0):** la marca ⚠ se dejó como estaba; «🆕 Pantalla creada» dice dónde probar ahora lo que faltaba. Se verificó que las pantallas abren y que la tienda llega a confirmar un pedido; los pasos de cada prueba faltan correrlos a mano.

## Contexto
Cada prueba corresponde a **un requisito funcional (RF)** de `SPECS/`. Cada ítem dice **qué hacer → qué debe pasar**.
Marcá `[x]` lo que pasa y anotá lo que falla citando módulo y número (ej. `Ventas RF12`).
Los RF eliminados del alcance (propinas y señas) no figuran: Ventas RF42, Financiero RF19 a RF22, Contable RF16 y Ventas Online RF23.

- **⚠** = limitación: algo no se puede probar desde la pantalla o depende de un servicio externo. Los 253 casos se revisaron
  leyendo pantallas y código, sin ejecutarlos. Sin ⚠ significa que no encontré un impedimento, no que ya funcione.
- Entre paréntesis, la función que tiene que estar activada.
- Los `[x]` de Usuarios vienen de la lista anterior. Lo que dice "Falta probar" no estaba en ella.
- Si un caso no tiene pantalla, se prueba por API.

**Preparación:** instancia de prueba con datos de ejemplo (nunca la base del cliente real); `npm test` en verde; usuarios de
prueba con cada rol (admin, encargado, mozo, cajero); ARCA en homologación; Mercado Pago en modo prueba. Probá cada módulo
también con un usuario sin permiso (debe negar la acción). Anotá cada falla con pasos, usuario y captura.

---

## Fallas probables

Las cuatro que se habían detectado leyendo el código se corrigieron en las pantallas (v110.3.0). Falta confirmarlas a mano:

1. Compras RF06: la orden de pago ahora pide la caja o cuenta.
2. Ventas RF41 / Financiero RF23: «Marcar pagada» ahora pide la caja.
3. Financiero RF06: la liquidación ahora carga los cupones.
4. Ventas Online RF18: «Pausar» y «Reanudar» son dos botones distintos.

## 1. Usuarios, roles y auditoría

- [x] **RF01 · Usuarios:** alta, edición y baja → se guardan; no se puede dejar el sistema sin administrador. Falta probar: PIN, tarjeta y fecha de baja programada.
- [x] **RF02 · Roles y permisos:** cambiar el nivel de una acción → rige en el acto; cada rol ve solo lo permitido y la API rechaza el resto. Observado: algunos botones siguen visibles sin permiso (crear salón, crear mesa). Repetir con 3 acciones críticas.
- [ ] **RF03 · Alcances de datos:** probar cada limitación con un usuario que no sea Administrador → "solo sus ventas", "su turno" y "caja": en Registro de ventas, Historial, Facturación y Turnos de caja ve solo lo que corresponde, también al exportar, y el Libro IVA y los informes de totales avisan que no están disponibles; "depósito": en Stock ve y mueve solo esos depósitos; "sector": en Cocina y comandas ve solo esos sectores. ⚠ Sin pantalla para asignar alcances: solo por API. 🆕 Pantalla creada: Usuarios y accesos › Alcances.
- [x] **RF04 · Autenticación:** login correcto e incorrecto (sin revelar qué falló), cambiar contraseña, cambiar de usuario sin cerrar la terminal. Falta probar: cambio rápido con PIN.
- [x] **RF05 · Autorización de supervisor:** hacer una acción restringida → pide la credencial de otro usuario y quedan los dos registrados.
- [x] **RF06 · Sesiones:** listar y cerrar una sesión remota; una sesión vencida vuelve al login.
- [x] **RF07 · Terminales:** alta y asignación a usuario o impresora. Falta probar: estado de conexión y último contacto. ⚠ La terminal solo pide nombre, tipo e inactividad: no se asigna usuario ni impresora en esa pantalla.
- [x] **RF08 · Registro de actividad:** hacer una acción sensible → queda quién, cuándo y el antes y después.
- [x] **RF09 · Consulta de auditoría:** combinar filtros. Falta probar: exportar CSV/Excel y ver el historial desde la ficha de un registro. ⚠ La pantalla solo filtra por módulo (sesiones, usuarios, permisos, terminales) y resultado: sin fecha ni usuario, sin exportar y sin historial por registro. 🆕 Pantalla creada: Usuarios y accesos › Auditoría: usuario, fechas, más módulos, CSV e historial al tocar el registro. (Excel: el servidor solo exporta CSV.)
- [x] **RF10 · Integridad:** correr el control → informa la cadena completa.
- [x] **RF11 · Copias de seguridad:** crear y listar copias cifradas. ⚠ Sin pantalla para programar las copias automáticas. 🆕 Pantalla creada: Copias de seguridad › Programación.
- [x] **RF12 · Restauración:** restaurar en la instancia de prueba → muestra fecha, versión y módulos, y antes copia el estado actual.
- [x] **RF13 · Configuración de instancia y módulos:** guardar credenciales de integraciones → se muestran enmascaradas. ⚠ En pantalla solo el correo guarda credenciales (enmascaradas); las de ARCA van en `instancias.json` y las demás integraciones se cargan por API. ARCA sigue en `instancias.json`.
- [ ] **RF14 · Monedas y cotizaciones:** dar de alta una moneda (el código sugiere los del Banco Central, por ejemplo «JPY - YENS», y admite escribir otro) y cargar una cotización → queda con fecha y se usa al cobrar. ⚠ En pantalla se cargan cotizaciones y se activan monedas; el alta de una moneda es solo por API. 🆕 Pantalla creada: Monedas y equivalencias › Monedas. La carga manual está en Sistema › Monedas y equivalencias › Cotizaciones.
- [ ] **RF15 · Lectura de comprobantes por foto** (USU-FOTO): subir foto o PDF → propone los datos con nivel de confianza y se pueden corregir. ⚠ Pendiente: el servicio de lectura se hará más adelante. Mientras, los datos se cargan a mano.
- [ ] **RF16 · Equivalencias de terceros:** relacionar un código de proveedor con un insumo → la próxima lectura lo reconoce. ⚠ Solo se asocia desde las líneas de «Ingreso por foto»; sin pantalla para ver o editar las equivalencias. 🆕 Pantalla creada: Monedas y equivalencias › Equivalencias de proveedores.
- [x] **RF17 · Centro de notificaciones:** provocar una alerta → aparece y se marca leída.
- [x] **RF18 · Funciones y perfiles de rubro:** prender y apagar; sin su requisito no activa; con datos vigentes no se apaga; cada perfil precarga las suyas.
- [x] **RF19 · Tablero de indicadores** (USU-TABLERO): abrirlo → muestra indicadores según el rol. Falta probar: personalizarlo. ⚠ Sin pantalla para personalizar el tablero (solo se elige el período). 🆕 Pantalla creada: Inicio › «Personalizar».
- [ ] **Claves comprometidas:** con la app detenida, mover la clave vieja a `CODIGO_PEPPER_ANTERIORES`, poner `CODIGO_PEPPER` y `JWT_SECRET` nuevos y correr `npm run rotar-claves` → hay que volver a ingresar, los PIN se asignan de nuevo, el correo sigue enviando y Auditoría dice «Cadena íntegra».
- [x] **RF21 · Segundo factor** (USU-2FA): alta, login con código y con código erróneo.
- [ ] **RF22 · Cotizaciones automáticas** (USU-COTIZ-AUTO): con la función activa, Monedas y equivalencias › Monedas › «Activar automática» en USD → «Cotización automática» queda en sí y en Cotizaciones aparece la del Banco Central, con comprador igual a vendedor. En una moneda que el Banco Central no publica (por ejemplo CUP) se niega. «Actualizar cotizaciones» vuelve a consultar; sin internet, avisa cuando la última supera las 24 h.
- [x] **RF23 · Copia en destino externo** (USU-NUBE): crear una copia → llega al destino. Falta probar: reintento sin conexión. ⚠ La pantalla solo muestra el destino: configurarlo y reenviar es solo por API. 🆕 Pantalla creada: Copias de seguridad › Destino externo.
- [ ] **RF24 · Notificaciones por correo** (USU-CORREO): Sistema › Correo: elegir el proveedor, cargar cuenta y contraseña, guardar, encender el interruptor de arriba y «Enviar prueba»; en «Remitente y destinatarios» marcar los puestos y generar una alerta → llega el correo. ⚠ Necesita una cuenta de correo real.
- [ ] **RF25 · Mensajería entre módulos:** apagar el receptor o forzar un error → queda en la bandeja de pendientes y al reintentar no duplica.
- [ ] **RF26 · Puertos y capas:** desinstalar o apagar un módulo → el resto sigue vendiendo sin errores. ⚠ Instalar y desinstalar módulos lo hace el proveedor desde el servidor (`npm run modulo`).
- [ ] **RF27 · Comprobantes de terceros:** cargar dos veces la misma factura de proveedor (por Compras y por gasto) → se detecta el duplicado. En Financiero › Gastos › Gasto: CUIT, clase, letra, punto de venta y número; con un parecido, escribir el motivo y guardar de nuevo (pide el permiso).
- [x] **RF28 · Acceso web:** usar desde PC, tablet y celular; cortar la conexión → avisa y se recupera; `/health` muestra la versión; dos instancias no mezclan datos; doble clic al guardar no duplica; ventanas y avisos cierran rápido.

## 2. Ventas

- [ ] **RF01 · Catálogo:** crear, editar y desactivar un artículo estándar, con serie, elaborado y servicio → se ofrece o se oculta en la venta. ⚠ Sin pantalla: variantes, pesable, fraccionable, combo, kit, gift card, porción, códigos, categoría y sector. 🆕 Pantalla creada: Productos › ficha: tipos variante, pesable, fraccionable, combo y gift card, códigos, categoría y sector; combos y porciones en Configuración de stock.
- [ ] **RF02 · Menú de venta:** buscar un producto por nombre al armar el pedido → aparece con su precio. ⚠ Falta menú por categorías, orden y búsqueda por código de barras. 🆕 Pantalla creada: Al armar el pedido: botones por categoría, orden alfabético y búsqueda por código (sirve el lector).
- [ ] **RF03 · Recetas:** cargar la receta de un elaborado y venderlo → descuenta los insumos.
- [ ] **RF04 · Diseño del salón:** crear, renombrar, colorear y ordenar salones; agregar, mover y borrar mesas y sillas → no deja borrar lo que tiene pedido abierto.
- [ ] **RF05 · Apertura de pedido:** abrir en mesa libre, mostrador y para llevar (y sin salón, con VEN-SALON apagada) → la mesa cambia de estado. ⚠ No se elige mozo en pantalla. 🆕 Pantalla creada: Selector «Atiende» al abrir mesa o venta de mostrador (necesita permiso para ver usuarios).
- [ ] **RF06 · Gestión del pedido:** agregar y quitar ítems, cambiar cantidad, poner una nota, dividir por silla, mover de mesa y unir con una ocupada → los totales cierran; un ítem enviado solo se anula, con permiso y motivo, y queda registrado.
- [ ] **RF07 · Comandas:** enviar a cocina → llega solo lo nuevo; reimprimir y anular con motivo. ⚠ El sector del producto no se asigna en pantalla. 🆕 Pantalla creada: Productos › ficha › Sector de comanda.
- [ ] **RF08 · Cierre y cobro:** cobrar una silla y la mesa completa, con descuento manual (con permiso y motivo) → se registra la venta, se descuenta stock y la mesa se libera al entregar el ticket. Flujo completo: producir → vender → cobrar → facturar → caja → asiento. ⚠ Sin recargo manual.
- [ ] **RF09 · Formas de pago:** crear una forma; cobrar en efectivo con vuelto, tarjeta con referencia, transferencia, QR y mixto → la suma debe igualar el total. ⚠ Sin recargo o descuento por forma.
- [ ] **RF10 · Factura con CAE:** emitir A, B y C según el cliente → CAE, número correlativo y QR; con ARCA caído el cobro no se pierde. ⚠ Necesita ARCA homologación.
- [ ] **RF11 · Factura con CAEA:** pedir el CAEA y facturar sin ARCA → queda "pendiente de informar" hasta informarlo. ⚠ Sin pantalla para pedir el CAEA ni para informarlo (solo se ve el vigente): por API. Necesita ARCA homologación. 🆕 Pantalla creada: Facturación › estado de ARCA: «Pedir el CAEA» e «Informar»; al cobrar, «facturar con CAEA».
- [ ] **RF12 · Comprobantes no fiscales:** emitir ticket y remito → numeración propia; un remito a cuenta sube la deuda. ⚠ Presupuesto sin pantalla. 🆕 Pantalla creada: Al cobrar sin factura: «Comprobante no fiscal» (ticket, presupuesto o remito).
- [ ] **RF13 · Libro IVA y control ARCA:** generar el período y comparar → archivos correctos y diferencias listadas. ⚠ El control necesita ARCA homologación.
- [ ] **RF14 · Actualización de precios** (por API): subir por porcentaje, con vista previa, programar y revertir → no cambia pedidos abiertos. ⚠ Sin pantalla. 🆕 Pantalla creada: Actualizar precios (vista previa, aplicar o programar, revertir, cancelar).
- [ ] **RF15 · Anulación y devolución:** anular todo y devolver una parte, con reingreso o merma → nota de crédito, stock y totales correctos.
- [ ] **RF16 · Cuenta corriente** (VEN-CC): cobrar a cuenta → exige cliente, pide veredicto de crédito y sube la deuda.
- [ ] **RF17 · Emisión para otros módulos:** facturar un recibo o pedido desde otro módulo → un solo comprobante, aunque se reintente. ⚠ Sin pantalla: se prueba desde el módulo que pide la emisión o por API.
- [ ] **RF18 · Pérdida de conexión:** cortar la red al cobrar, o reiniciar la app → avisa "Sin conexión", bloquea y al volver muestra si se registró; nunca queda doble.
- [ ] **RF19 · Registro de ventas:** abrir el detalle de una venta → coincide con ticket y factura; no se puede editar.
- [ ] **RF20 · Filtros del registro:** combinar fecha, hora, turno, número, tipo, forma de pago, usuario, mozo, salón, silla, artículo, categoría e importe, más caja, cliente, cuenta y remitos pendientes (con sus módulos) → la lista y los totales coinciden; con muchas ventas responde rápido.
- [ ] **RF21 · Totales y exportación:** exportar CSV, Excel y PDF → mismos totales que la pantalla, con acentos; las anuladas no suman.
- [ ] **RF22 · Reimpresión:** reimprimir ticket, A4 y PDF → dice copia, no cambia el número y queda contada; sin permiso se niega; una factura incompleta ofrece recuperarla de ARCA o avisa al administrador. ⚠ Recuperación sin probar contra ARCA real.
- [ ] **RF23 · Padrón ARCA:** consultar un CUIT → razón social, condición de IVA y domicilio. ⚠ Necesita ARCA con servicio de padrón.
- [ ] **RF24 · Constatación de comprobantes:** cargar en Compras una factura válida y una falsa → informa el resultado de ARCA. ⚠ No hay cliente real de ARCA para constatar: todo queda «pendiente de constatar».
- [ ] **RF25 · Pedidos externos:** ingresar un pedido online o de plataforma → entra con su origen, genera comanda y no duplica el cobro. ⚠ Sin cliente real de cada plataforma.
- [ ] **RF26 · Selección del receptor:** al cobrar, buscar cliente o cargar documento y condición de IVA → sale en la factura. ⚠ Sin QR ni consulta al padrón desde el cobro. 🆕 Pantalla creada: Al cobrar con CUIT: «Completar desde ARCA». El QR sigue sin pantalla.
- [ ] **RF27 · Facturación agrupada de remitos** (CLI-FACT-AGRUPADA): facturar varios remitos de un cliente → un comprobante y los remitos quedan facturados.
- [ ] **RF28 · Moneda extranjera** (VEN-DIVISA): cobrar en divisa → usa la cotización del día y el vuelto sale en pesos. ⚠ El alta de monedas es solo por API; la cotización se carga en «Monedas y equivalencias › Cotizaciones». 🆕 Pantalla creada: Monedas y equivalencias › Monedas.
- [ ] **RF29 · Franja horaria** (VEN-FRANJA): agregar fuera de horario → lo rechaza. ⚠ El buscador lo sigue mostrando. 🆕 Pantalla creada: El buscador del pedido oculta lo que está fuera de franja.
- [ ] **RF30 · Modificadores** (VEN-MODIF): elegir opciones obligatorias y múltiples → ajustan el precio y salen en la comanda. ⚠ Categoría e insumo de reemplazo sin pantalla. 🆕 Pantalla creada: Carta y modificadores (categoría) y Configuración de stock › Sustitutos.
- [ ] **RF31 · Alérgenos** (VEN-ALERGENOS): declararlos en un producto → se ven en el buscador, el pedido, la comanda y el ticket; filtrar "Sin…" oculta los que lo tienen.
- [ ] **RF32 · Precio por costo con margen** (VEN-PRECIO-COSTO): ⚠ No está hecho; no se puede probar.
- [ ] **RF33 · Número de serie** (VEN-SERIE): vender un artículo serializado → exige la serie y no permite repetirla.
- [ ] **RF34 · Listas de precios** (VEN-LISTAS): crear una lista con precios. ⚠ No se asigna a cliente ni a terminal en pantalla. 🆕 Pantalla creada: Ficha del cliente (lista) y Actualizar precios › Lista por terminal.
- [ ] **RF35 · Aplicación de la lista:** elegir la lista en el pedido → lo que se agrega toma ese precio; sin precio usa el base y avisa. ⚠ El pedido no muestra la lista usada. 🆕 Pantalla creada: El pedido muestra la lista de cada ítem y permite cambiarla.
- [ ] **RF36 · Promociones automáticas** (VEN-PROMOS): cumplir una promoción y cobrar → descuento visible en la venta y el ticket. ⚠ El formulario no marca "solo socios". 🆕 Pantalla creada: Actualizar precios › Promociones: editar › «Solo socios».
- [ ] **RF37 · Gestión de promociones:** crear y pausar → la pausada no aplica. ⚠ Sin editar ni informe de uso en pantalla. 🆕 Pantalla creada: Actualizar precios › Promociones: editar y Uso de promociones.
- [ ] **RF38 · Pantalla de cocina** (VEN-KDS): enviar un pedido → aparece, pasa a preparando, listo y entregado; marcar agotado.
- [ ] **RF39 · Pedidos desde celular** (VEN-MOVIL, por API): operar desde dos dispositivos → no se pisan y el conflicto queda listado. ⚠ Sin pantalla móvil. 🆕 Pantalla creada: Pedido desde el celular (con la terminal registrada como tablet/celular).
- [ ] **RF40 · Comisiones** (VEN-COMISIONES): vender con un vendedor → calcula su comisión; devolver la revierte.
- [ ] **RF41 · Liquidación de comisiones:** liquidar un período y marcarla pagada → no se liquida dos veces. ⚠ No se exporta a archivo. Según el código, «Marcar pagada» no pide la caja y Financiero rechaza el pago (ver Fallas probables). 🆕 Pantalla creada: Comisiones › Liquidaciones: «CSV» y «Marcar pagada» con caja.
- [ ] **RF43 · Reservas de mesa** (VEN-RESERVAS): crear, provocar un choque de horario, confirmar, no-show, lista de espera y asignar mesa. ⚠ El plano no marca la mesa reservada. 🆕 Pantalla creada: El plano de mesas marca «Reservada hh:mm» (próximas 3 horas).
- [ ] **RF44 · Turnos y pedidos especiales:** cargar un pedido especial con fecha de entrega → aparece en su día y cambia de estado.
- [ ] **RF45 · Indicadores:** abrir el tablero → total, ticket promedio, hora, turno, más vendidos y mozo cuadran con el registro. ⚠ Sin participación por modalidad ni plataformas.
- [ ] **RF47 · Emisión concurrente:** facturar a la vez desde dos terminales → números correlativos sin repetir; una emisión dudosa se resuelve sin duplicar. ⚠ Necesita dos terminales y ARCA homologación.
- [ ] **RF48 · Lote en la venta** (STK-LOTES, por API): vender indicando lote → descuenta de ese lote. ⚠ Sin pantalla. 🆕 Pantalla creada: Al agregar un artículo con lotes aparece el campo «Lote».
- [ ] **RF49 · Forma de reintegro:** devolver en la forma original, en otra y repartido → otra forma pide supervisor y la suma debe igualar lo devuelto.
- [ ] **RF50 · Devolución con cambio:** ⚠ No está hecho; no se puede probar.
- [ ] **RF51 · Gift cards** (CLI-FIDEL, por API): vender una → se emite el código y no cuenta como venta. ⚠ Sin pantalla. 🆕 Pantalla creada: Productos › ficha › tipo «Gift card»; se vende como cualquier artículo.

## 3. Stock

- [ ] **RF01 · Ítems:** alta, edición y baja de insumos y productos con stock. ⚠ La ficha de insumo solo tiene nombre, unidad (texto), costo y stock: sin mínimos ni demás configuración. 🆕 Pantalla creada: Configuración de stock › Insumos y Artículos.
- [ ] **RF02 · Unidades y presentaciones:** crear "caja x12" → las cantidades se convierten a la unidad base. ⚠ Las presentaciones solo se consultan en «Carta y modificadores»: el alta es por API. 🆕 Pantalla creada: Configuración de stock › Presentaciones.
- [ ] **RF03 · Depósitos:** crear depósitos y asignarlos a sectores → cada venta descuenta del que corresponde. ⚠ Sin pantalla para crear depósitos ni asignarlos a sectores: por API. 🆕 Pantalla creada: Configuración de stock › Depósitos y Sectores.
- [ ] **RF04 · Ingreso manual:** ingresar mercadería con costo → suben existencias y se actualiza el costo. ⚠ El ingreso manual no pide lote, vencimiento ni presentación. 🆕 Pantalla creada: Stock › ingreso manual: lote, elaboración, vencimiento y presentación.
- [ ] **RF05 · Ingreso por foto:** subir una factura → propone líneas, permite corregir y confirma; sin conexión avisa. ⚠ Necesita un servicio de lectura configurado; sin él la lectura se carga a mano.
- [ ] **RF06 · Vínculo con Compras:** ingresar con y sin Compras → queda el estado de facturación correcto y el proveedor vinculado. ⚠ Sin pantalla para vincular un ingreso con una factura ya cargada. 🆕 Pantalla creada: Comprobantes de compra › «Vincular ingreso».
- [ ] **RF07 · Descuento por venta:** cobrar un artículo con receta → descuenta una sola vez, aunque se reintente.
- [ ] **RF08 · Reingreso por devolución:** anular una venta con reingreso y otra con merma → solo la primera devuelve stock.
- [ ] **RF09 · Recetas:** definir componentes, merma y sub-receta → el consumo se calcula bien. ⚠ La ficha del producto solo agrega insumos y cantidad: sin merma, sub-recetas ni versiones. 🆕 Pantalla creada: Configuración de stock › Artículos › Receta y Versiones.
- [ ] **RF10 · Modo de producción** (STK-PRODUCCION): cambiar "en venta" por "previa" → cambia qué se descuenta al vender. ⚠ Sin pantalla para cambiar el modo de producción: por API. 🆕 Pantalla creada: Configuración de stock › Artículos › Producción.
- [ ] **RF11 · Órdenes de producción:** confirmar una orden con consumo real → descuenta insumos y suma producto con su costo. ⚠ La pantalla confirma con la cantidad producida y el lote: no edita el consumo real por insumo. 🆕 Pantalla creada: Producción › «Consumos reales» y pesos al confirmar.
- [ ] **RF12 · Egresos por motivo:** registrar merma, rotura y consumo interno → exige motivo y, si corresponde, autorización.
- [ ] **RF13 · Transferencias:** pasar stock entre depósitos → sale de uno y entra en otro con lote y costo. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Inventario › Transferencias.
- [ ] **RF14 · Toma de inventario:** contar con diferencias y confirmar → ajusta con motivo. ⚠ Solo toma general; el ítem se escribe como `insumo:3` o `producto:12`. 🆕 Pantalla creada: Inventario › Tomas: alcance por depósito, categoría o ítems, con selector.
- [ ] **RF15 · Reservas:** comprar online → reserva la cantidad y al vencer la libera. ⚠ La compra online se hace por API (la tienda pública no tiene pantallas). 🆕 Pantalla creada: Tienda `/tienda/<código>`.
- [ ] **RF16 · Alertas:** bajar del mínimo → llega la notificación. ⚠ Sin pantalla para cargar el mínimo: por API. 🆕 Pantalla creada: Configuración de stock › mínimos.
- [ ] **RF17 · Valuación:** ingresar a distintos costos → el valor sigue el método configurado. ⚠ Se ve el valorizado y el método; cambiar el método es por API. 🆕 Pantalla creada: Configuración de stock › Valuación.
- [ ] **RF18 · Consultas e informes:** filtrar existencias y movimientos y exportar → coinciden. ⚠ Sin pantalla para el informe de mermas. 🆕 Pantalla creada: Inventario › Mermas.
- [ ] **RF19 · Servicios a otros módulos:** vender y comprar → Ventas y Compras ven disponibilidad y costo correctos.
- [ ] **RF20 · Lotes y vencimiento** (STK-LOTES): ingresar dos lotes y vender → sale primero el que vence antes y alerta el vencimiento. ⚠ El ingreso manual no pide lote ni vencimiento: los lotes entran por producción o por API. En pantalla se ven, se bloquean y se da la merma. 🆕 Pantalla creada: Stock › ingreso manual.
- [ ] **RF21 · Trazabilidad y retiro** (STK-TRAZA): buscar un lote → muestra ventas y producciones que lo usaron. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Calidad y trazabilidad › Buscar lote.
- [ ] **RF22 · Alérgenos por receta** (STK-ALERGENOS): declarar en un insumo → el elaborado lo hereda.
- [ ] **RF23 · Tandas y rendimiento:** producir una tanda con pesos → informa rendimiento y merma de cocción. ⚠ La confirmación no pide pesos de la tanda: el rendimiento se carga por API. 🆕 Pantalla creada: Producción › peso crudo y final al confirmar.
- [ ] **RF24 · Ficha técnica y costeo:** abrir la ficha → costo de receta y margen correctos. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Configuración de stock › Artículos › ficha.
- [ ] **RF25 · Temperaturas** (STK-TEMP): registrar fuera de rango u omitir → alerta. ⚠ Se crean puntos y se registran temperaturas; sin pantalla para la acción correctiva ni las listas de control. 🆕 Pantalla creada: Calidad y trazabilidad: acción correctiva y Listas de control.
- [ ] **RF26 · Número de serie** (STK-SERIE): ingresar y vender series → cambian de estado y no se repiten.
- [ ] **RF27 · Etiquetas** (STK-ETIQUETAS): imprimir los dos tipos → datos y alérgenos correctos. ⚠ Sin pantalla para las plantillas; la impresión real depende de la impresora. 🆕 Pantalla creada: Configuración de stock › Plantillas de etiqueta.
- [ ] **RF28 · App móvil de inventario** (STK-APP): contar, recibir y mermar desde el celular → sin conexión se bloquea. ⚠ No hay app ni pantalla móvil de inventario: solo la API. 🆕 Pantalla creada: Inventario › Desde el celular.
- [ ] **RF29 · Reposición sugerida** (STK-REPO-AUTO): con consumo cargado → sugiere cantidades razonables.
- [ ] **RF30 · Venta por porción:** vender una porción de una torta → descuenta la fracción. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Configuración de stock › Artículos › porciones.
- [ ] **RF31 · Modificadores e insumos** (VEN-MODIF): elegir leche vegetal → descuenta el sustituto. ⚠ El formulario de modificadores no deja elegir el insumo sustituto. 🆕 Pantalla creada: Configuración de stock › Sustitutos.
- [ ] **RF32 · Agotados automáticos** (VEN-KDS): agotar un insumo → se marca agotado y al ingresar se quita; nunca bloquea la venta.
- [ ] **RF33 · Indicadores** (USU-TABLERO): revisar mermas, rendimiento y vencimientos en el tablero.
- [ ] **RF35 · Vendido contra descontado:** forzar un descuento pendiente → el informe muestra la diferencia.
- [ ] **RF36 · Última unidad:** con bloqueo, vender la última desde dos terminales → solo una lo logra. ⚠ Sin pantalla para activar el bloqueo: se configura por API. 🆕 Pantalla creada: Configuración de stock › Artículos › Control («última unidad»).
- [ ] **RF37 · Baja y conversión de series:** dar de baja series y convertir el artículo → conserva costo e historial. ⚠ La baja tiene pantalla; la conversión del artículo es por API. 🆕 Pantalla creada: Configuración de stock › Artículos › series.
- [ ] **RF38 · Envase por modalidad:** vender para llevar y en salón → descuenta el envase que corresponde. ⚠ Sin pantalla para configurar envases: por API. 🆕 Pantalla creada: Configuración de stock › Envases.
- [ ] **RF39 · Alérgenos de la línea** (STK-ALERGENOS): vender un combo con opciones → une todos los alérgenos y avisa si están incompletos. ⚠ Combos y opciones con alérgenos no se arman en pantalla. 🆕 Pantalla creada: Configuración de stock › Artículos › combo; Sustitutos para las opciones.
- [ ] **RF40 · Devolución a proveedor:** egresar referenciando el ingreso → sale a ese costo y Compras recibe el aviso. ⚠ Las devoluciones solo se consultan en «Proveedores»: crearlas es por API. 🆕 Pantalla creada: Proveedores › crear devolución y nota de crédito.
- [ ] **RF41 · Historial por serie** (STK-SERIE): consultar una serie → ingreso, venta, garantía y devolución. ⚠ Sin pantalla del historial: por API. 🆕 Pantalla creada: Calidad y trazabilidad › Historial de series.
- [ ] **RF42 · Alcance de un retiro** (STK-TRAZA): abrir un retiro → lista las ventas alcanzadas y permite seguir los avisos. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Calidad y trazabilidad › Retiros.

## 4. Clientes y cuentas corrientes

- [ ] **RF01 · Alta y edición:** crear con CUIT o DNI → valida el documento y evita duplicados. ⚠ Sin activar o desactivar ni domicilios; la condición de IVA es texto libre. 🆕 Pantalla creada: Clientes › Administrar fichas (activar, domicilios) y condición de IVA con lista.
- [ ] **RF02 · Padrón ARCA:** completar por CUIT; sin conexión permite cargar a mano. ⚠ La ficha del cliente no completa desde el padrón: solo existe «Consulta de CUIT» aparte. 🆕 Pantalla creada: Ficha del cliente › «Completar desde ARCA».
- [ ] **RF03 · Apertura de cuenta:** abrir con límite y plazo (y en divisa con CLI-MONEDA-EXT). ⚠ Pide el número de cliente a mano. 🆕 Pantalla creada: Recibos y remitos › Cuentas corrientes: el cliente se busca por nombre o documento.
- [ ] **RF04 · Asignación de ventas** (VEN-CC): vender a cuenta y mixto → se debita solo la parte a cuenta con su vencimiento.
- [ ] **RF05 · Remitos y facturación agrupada** (VEN-CC): asignar un remito → pide crédito y suma deuda. ⚠ El remito desde pantalla lleva un solo producto. 🆕 Pantalla creada: Recibos y remitos › Remitos con varios productos.
- [ ] **RF06 · Recibos:** cobrar con varias formas → recibo y baja de saldo. ⚠ El recibo desde pantalla admite una sola forma de pago. 🆕 Pantalla creada: Recibos y remitos › Cobrar con varias formas.
- [ ] **RF07 · Imputación:** imputar total y parcial → cambia el saldo de cada comprobante. ⚠ Sin pantalla para imputar o desimputar: por API. 🆕 Pantalla creada: Cuentas corrientes › Imputar; Recibos › Desimputar.
- [ ] **RF08 · Retenciones sufridas** (CLI-RETENCIONES): cargarlas en el recibo → cancelan deuda. ⚠ El recibo en pantalla no carga retenciones: por API. 🆕 Pantalla creada: Cobrar › retenciones.
- [ ] **RF09 · Notas de débito y crédito:** crear ambas → afectan el saldo.
- [ ] **RF10 · Intereses por mora** (CLI-MORA): calcular → propone notas y se confirman con permiso.
- [ ] **RF11 · Moneda extranjera** (CLI-MONEDA-EXT): vender y cobrar en divisa → convierte y registra la diferencia. ⚠ El recibo en pantalla no pide cotización: la prueba completa es por API. 🆕 Pantalla creada: Cobrar › datos de divisa.
- [ ] **RF12 · Control de crédito:** superar el límite o tener mora → veredicto de autorizar o bloquear. ⚠ Sin pantalla para cambiar el límite de una cuenta ya abierta. 🆕 Pantalla creada: Cuentas corrientes › Límite y plazo.
- [ ] **RF13 · Bloqueo:** bloquear a mano y por mora → no admite ventas a cuenta ni autorización. ⚠ Sin pantalla para bloquear o desbloquear: por API. 🆕 Pantalla creada: Cuentas corrientes › Bloquear / Desbloquear.
- [ ] **RF14 · Estado de cuenta:** emitir un período → saldos correctos; imprime, exporta y envía. ⚠ La ficha muestra movimientos; emitir por período, imprimir, exportar y enviar es por API. 🆕 Pantalla creada: Cuentas corrientes › Estado de cuenta, Exportar y Enviar.
- [ ] **RF15 · Antigüedad e informes:** filtrar y exportar → cuadra con las cuentas. ⚠ Los informes en pantalla no filtran ni exportan. 🆕 Pantalla creada: Clientes › informes: filtros y exportación.
- [ ] **RF16 · Recordatorios:** con vencimientos próximos → alerta y correo si está configurado. ⚠ Sin pantalla para generar recordatorios: por API. 🆕 Pantalla creada: Administrar fichas › Envíos y recordatorios.
- [ ] **RF17 · Anulación de recibos:** anular con motivo → desimputa y revierte en caja.
- [ ] **RF18 · Unificación:** unir dos fichas → conserva todo el historial. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Administrar fichas › unificar.
- [ ] **RF19 · Servicios a otros módulos:** buscar un cliente desde Ventas → mismos datos y condiciones.
- [ ] **RF20 · Lista de precios del cliente** (VEN-LISTAS): asignar una lista → rige al venderle. ⚠ Sin pantalla para asignar la lista: por API. 🆕 Pantalla creada: Ficha del cliente › lista de precios.
- [ ] **RF21 · Mayorista:** marcarlo → exige CUIT validado y aplica sus condiciones. ⚠ La ficha no tiene la marca de mayorista: por API. 🆕 Pantalla creada: Ficha del cliente › tipo de cliente.
- [ ] **RF22 · Sellos y puntos** (CLI-FIDEL): comprar → acumula según el programa. ⚠ La pantalla solo muestra el programa: reglas y socios por API. 🆕 Pantalla creada: Fidelización › Programa (reglas, alta rápida) y Administrar fichas › socio.
- [ ] **RF23 · Saldo a favor, gift cards y vales:** emitir → código único, saldo y vencimiento. ⚠ Se listan y anulan; emitir saldo a favor o gift card es por API. 🆕 Pantalla creada: Fidelización y Administrar fichas › saldo a favor; gift card desde Productos.
- [ ] **RF24 · Canje y promociones para socios:** canjear en una venta y ver el informe. ⚠ El cobro no tiene canje en pantalla: por API. Los informes sí. 🆕 Pantalla creada: Al cobrar: «Premio de sellos disponible»; vale o gift card como forma de pago.
- [ ] **RF25 · Indicador de deuda** (USU-TABLERO): total, vencida y mayores deudores.
- [ ] **RF26 · Reserva de crédito** (VEN-CC): vender a la vez desde dos terminales → no se supera el límite. ⚠ Necesita dos terminales vendiendo a la vez.
- [ ] **RF27 · Contingencia:** con Clientes sin responder → la venta a cuenta solo sale con supervisor y queda marcada. ⚠ Difícil de provocar a mano: hay que hacer fallar la consulta de crédito.
- [ ] **RF28 · Recepción idempotente:** reenviar un débito → no se duplica y se ve su estado. ⚠ Solo por API. 🆕 Pantalla creada: Administrar fichas › Débitos recibidos (ver estado); reenviar sigue siendo por API.
- [ ] **RF29 · Emisión desde Ventas** (CLI-FIDEL): vender una gift card y devolver con vale → se emiten. ⚠ La gift card se vende por API; el vale por devolución sí tiene pantalla. 🆕 Pantalla creada: Productos › tipo «Gift card».
- [ ] **RF30 · Clientes alcanzados por un retiro** (STK-TRAZA): consultar → lista clientes con contacto. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Administrar fichas › Retiros de lote.
- [ ] **RF31 · Retención de saldo** (CLI-FIDEL): canjear el mismo vale en dos lados → solo uno lo usa. ⚠ Solo por API. 🆕 Pantalla creada: El canje con vale se hace al cobrar (la doble vía requiere dos terminales).

## 5. Financiero

- [ ] **RF01 · Cajas y cuentas:** alta con saldo inicial y terminal. ⚠ El alta no pide terminal ni cierre ciego y no hay edición. 🆕 Pantalla creada: Cajas y turnos › Cuentas: terminal, cierre ciego y Editar.
- [ ] **RF02 · Formas de pago:** asignar destino a cada una → cada cobro cae en su caja o cuenta. ⚠ Sin pantalla para asignar destinos: por API. 🆕 Pantalla creada: Cajas y turnos › Destinos de cobro.
- [ ] **RF03 · Turnos de caja:** abrir con fondo contado → no permite dos turnos en la misma caja.
- [ ] **RF04 · Arqueo y cierre:** cerrar con diferencia (y cierre ciego) → la registra y no muestra el esperado si es ciego. ⚠ Solo se cuenta efectivo; el cierre ciego no se configura en pantalla y no hay impresión del cierre. 🆕 Pantalla creada: Turnos de caja: Arqueo, Cerrar e Imprimir cierre.
- [ ] **RF05 · Transferencias:** mover entre cajas y bancos → saldos correctos en ambas.
- [ ] **RF06 · Acreditaciones:** cargar una liquidación → concilia cupones y registra comisiones y retenciones. ⚠ El alta en pantalla no carga cupones, que el servidor exige: se prueba por API (ver Fallas probables). 🆕 Pantalla creada: Cobros y conciliación › Liquidaciones con cupones.
- [ ] **RF07 · Cheques** (FIN-CHEQUES): recibir, depositar y endosar → cambia el estado. ⚠ Sin endoso en pantalla. 🆕 Pantalla creada: Cheques › Endosar.
- [ ] **RF08 · Cheques rechazados:** rechazar con motivo y gastos → revierte y avisa al origen. ⚠ El rechazo solo pide motivo: sin gastos bancarios. 🆕 Pantalla creada: Cheques › Rechazar con gastos bancarios.
- [ ] **RF09 · Conciliación bancaria** (FIN-CONCILIACION): importar un extracto y conciliar → muestra diferencias. ⚠ Importar el extracto y vincular a mano es por API; en pantalla, conciliar automático y desvincular. 🆕 Pantalla creada: Conciliación › Importar extracto, Línea a mano, Vincular y Registrar.
- [ ] **RF10 · Gastos:** registrar con comprobante → sale de la caja elegida. ⚠ Sin adjunto ni foto del comprobante en pantalla. 🆕 Pantalla creada: Gastos y pagos › Adjuntar.
- [ ] **RF11 · Categorías:** armar el árbol y usarlo en gastos y movimientos. ⚠ Sin pantalla para crear categorías: por API. 🆕 Pantalla creada: Categorías.
- [ ] **RF12 · Gastos recurrentes** (FIN-GASTOS-REC): definir uno → recuerda y figura en el flujo. ⚠ En pantalla solo se listan y se pagan: definirlos es por API. 🆕 Pantalla creada: Gastos recurrentes (alta y recordatorios).
- [ ] **RF13 · Flujo de fondos:** proyectar por día, semana y mes → parte del saldo actual. ⚠ Sin elegir agrupación por día, semana o mes: solo el rango. 🆕 Pantalla creada: Flujo de fondos › agrupar por día, semana o mes.
- [ ] **RF14 · Balance de actividad:** comparar períodos por categoría y caja. ⚠ Un solo rango: la comparación entre períodos se hace a mano. 🆕 Pantalla creada: Balance › «Comparar con el período anterior».
- [ ] **RF15 · Diferencia de cambio** (FIN-MONEDA-EXT): comprar o vender divisa → registra el resultado.
- [ ] **RF16 · Consultas:** filtrar y exportar movimientos → cuadran con las cajas. ⚠ Los movimientos no se exportan desde la pantalla. 🆕 Pantalla creada: Movimientos › botones de exportación.
- [ ] **RF17 · Servicios a otros módulos:** pagar y cobrar desde Compras y Clientes → mueve la caja correcta.
- [ ] **RF18 · Reapertura de turno:** reabrir con supervisor y motivo → al recerrar informa los ajustes.
- [ ] **RF23 · Pago de comisiones** (VEN-COMISIONES): pagar una liquidación → egreso vinculado; anularla lo revierte. ⚠ Según el código, «Marcar pagada» no pide la caja y Financiero rechaza el pago (ver Fallas probables). 🆕 Pantalla creada: Comisiones › «Marcar pagada» pide la caja.
- [ ] **RF24 · Pasarelas y plataformas:** cargar una liquidación online → comisión y neto correctos. ⚠ La pantalla lista y resuelve; la liquidación de la plataforma se carga por API. 🆕 Pantalla creada: Plataformas (Ventas Online) › Liquidación de plataforma.
- [ ] **RF25 · Indicadores** (USU-TABLERO): saldos, flujo, diferencias y acreditaciones pendientes.
- [ ] **RF27 · Cobros idempotentes:** reenviar un cobro → no se duplica. ⚠ La prueba completa es por API (reenviar la misma solicitud).
- [ ] **RF28 · Cierre con cobros pendientes:** cerrar con una integración sin completar → los lista antes de calcular la diferencia. ⚠ La pantalla no muestra la lista de pendientes antes del cierre. 🆕 Pantalla creada: Turnos de caja › «Pendientes», antes de cerrar.

## 6. Compras

- [ ] **RF01 · Proveedores:** alta y edición con CUIT validado y condiciones. ⚠ Sin editar un proveedor en pantalla. 🆕 Pantalla creada: Proveedores (compras) › Editar.
- [ ] **RF02 · Cuenta corriente:** ver saldo, composición y antigüedad por moneda. ⚠ Hay deuda y vencimientos generales; la cuenta de un proveedor es por API. 🆕 Pantalla creada: Proveedores › «Cuenta».
- [ ] **RF03 · Comprobantes:** cargar factura, notas y ticket → rechaza duplicados. ⚠ El alta solo admite factura y notas A, B o C con una alícuota del 21 %: sin ticket, otras alícuotas, percepciones, renglones ni foto o QR. 🆕 Pantalla creada: Comprobantes: tipos, alícuotas, renglones, foto y QR.
- [ ] **RF04 · Vínculo con ingresos:** cargar factura de mercadería → crea o vincula el ingreso con su costo. ⚠ Sin pantalla para vincular o generar el ingreso: por API. 🆕 Pantalla creada: Comprobantes › Vincular o Generar ingreso.
- [ ] **RF05 · Vencimientos:** cargar cuotas → aparecen en la agenda y alertan. ⚠ Se ven los vencimientos; definir cuotas es por API. 🆕 Pantalla creada: Comprobantes › Cuotas.
- [ ] **RF06 · Órdenes de pago:** pagar total y parcial → baja deuda y sale de caja. Flujo completo: pedido → comprobante → stock → pago → caja → asiento. ⚠ Según el código, con Financiero la orden desde pantalla se rechaza porque no pide la caja (ver Fallas probables). Además, un solo medio, sin importe parcial. 🆕 Pantalla creada: Órdenes de pago: piden la caja o cuenta.
- [ ] **RF07 · Pagos programados** (CMP-PAGOS-PROGRAMADOS): programar, aprobar y pagar → nunca se paga solo. ⚠ La orden en pantalla no pide fecha programada: por API. 🆕 Pantalla creada: Órdenes de pago › fecha programada y Aprobar.
- [ ] **RF08 · Anticipos:** pagar a cuenta e imputar después. ⚠ La orden en pantalla exige un vencimiento: el anticipo es por API. 🆕 Pantalla creada: Órdenes de pago › Anticipo.
- [ ] **RF09 · Retenciones practicadas** (CMP-RETENCIONES): pagar siendo agente → calcula y emite certificado. ⚠ Se ven y exportan certificados; configurar regímenes es por API. 🆕 Pantalla creada: Regímenes.
- [ ] **RF10 · Listas de proveedor** (CMP-LISTAS-PROVEEDOR): importar → vista previa y equivalencias. ⚠ Las listas solo se consultan: importar es por API. 🆕 Pantalla creada: Listas de precios › importar.
- [ ] **RF11 · Costo de reposición:** cargar factura y lista → actualiza el costo según la regla.
- [ ] **RF12 · Pedidos** (CMP-PEDIDOS): armar, enviar en PDF y recibir parcial. ⚠ Sin crear pedidos a mano, bajar el PDF ni recibir en pantalla (se arman desde el sugerido). 🆕 Pantalla creada: Pedidos: crear, PDF, enviar y recepción.
- [ ] **RF13 · Libro IVA Compras:** generar el período. ⚠ Cerrar el período es por API. 🆕 Pantalla creada: Períodos de IVA › Cerrar período.
- [ ] **RF14 · Controles contra ARCA** (CMP-CONTROL-ARCA): cargar un comprobante inválido → lo señala. ⚠ No hay cliente real de ARCA; importar «Mis comprobantes» es por API. 🆕 Pantalla creada: Control ARCA › Importar «Mis comprobantes».
- [ ] **RF15 · Registro desde otros módulos:** cargar factura desde Stock y desde Financiero → una sola vez en el Libro IVA. ⚠ El gasto de Financiero en pantalla no carga datos fiscales: por API. 🆕 Pantalla creada: Gastos y pagos › gasto con datos del comprobante.
- [ ] **RF16 · Consultas e informes:** filtrar y exportar. ⚠ Los informes no se exportan desde la pantalla. 🆕 Pantalla creada: Informes con exportación.
- [ ] **RF17 · Entrega y rubro:** cargar plazo y rubro → se usan en pedidos y reposición. ⚠ La ficha no tiene plazo de entrega ni rubro: por API. 🆕 Pantalla creada: Proveedores: plazo de entrega y rubro.
- [ ] **RF18 · Unidades de compra** (CMP-UNIDADES-COMPRA): comprar por bulto → convierte con la presentación de Stock. ⚠ Las presentaciones solo se consultan y el comprobante no lleva renglones: por API. 🆕 Pantalla creada: Configuración de stock › Presentaciones y renglones del comprobante.
- [ ] **RF19 · Lotes en la recepción** (CMP-RECEPCION-LOTES): cargar lotes y vencimientos por línea. ⚠ Sin pantalla de recepción: por API. 🆕 Pantalla creada: Generar ingreso › lotes por línea.
- [ ] **RF20 · Pedido sugerido** (CMP-PEDIDO-SUGERIDO): generar desde la reposición.
- [ ] **RF21 · Costo para precios y márgenes:** consultar el costo de un artículo → neto, con moneda y fecha.
- [ ] **RF22 · Indicadores** (USU-TABLERO): revisar los de compras.
- [ ] **RF23 · Funciones de Compras:** activar y desactivar; probar el perfil de rubro.
- [ ] **RF24 · Series en el ingreso** (STK-SERIE): no confirma la línea sin sus series. ⚠ Sin pantalla de la línea de ingreso: por API. 🆕 Pantalla creada: Generar ingreso › series por línea.
- [ ] **RF25 · Devolución y nota de crédito:** devolver desde Stock → Compras espera y vincula la nota de crédito. ⚠ Sin pantalla para crear la devolución ni vincular la nota de crédito. 🆕 Pantalla creada: Proveedores (Stock) › devolución y nota de crédito; Comprobantes › Vincular devoluciones.

## 7. Ventas Online

- [ ] **RF01 · Configuración de la tienda:** editar datos, horarios y medios → se ven en `/tienda/<código>`. ⚠ La pantalla solo carga código, nombre, datos fiscales y activa: sin horarios, medios ni páginas. 🆕 Pantalla creada: Ventas Online › Tienda (horarios, terminal, lista) y Páginas.
- [ ] **RF02 · Publicación de catálogo:** publicar y ocultar artículos → cambia la tienda; no muestra otra instancia. ⚠ Publicar solo pide la categoría; la disponibilidad es por API. Ver la tienda es por API. 🆕 Pantalla creada: Ventas Online › Catálogo (publicar, fotos, disponibilidad) y Tienda `/tienda/<código>`.
- [ ] **RF03 · Precios online:** aplicar ajuste o lista "Online". ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Catálogo › Ajuste de precios online.
- [ ] **RF04 · Sincronización:** cambiar precio o stock → llega a la tienda.
- [ ] **RF05 · Navegación y búsqueda:** recorrer y buscar desde el celular. ⚠ La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Tienda `/tienda/<código>`.
- [ ] **RF06 · Carrito:** agregar, cambiar y quitar; volver otro día → se conserva y recalcula. ⚠ La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Tienda `/tienda/<código>` › Carrito.
- [ ] **RF07 · Cupones y envío gratis** (ONL-CUPONES): usar válido, vencido y repetido. ⚠ En pantalla solo se crean cupones: editar y envío gratis general por API; usarlos, por API. 🆕 Pantalla creada: Cupones (editar, envío gratis) y Tienda `/tienda/<código>` › Carrito.
- [ ] **RF08 · Cuentas de cliente** (ONL-CUENTA-CLIENTE): invitado, registro, recuperar contraseña e historial. ⚠ La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Tienda `/tienda/<código>` › Mi cuenta. El historial de compras sigue sin estar (no hay ruta en el servidor).
- [ ] **RF09 · Checkout:** completar datos → reserva stock; abandonar la libera. ⚠ La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Tienda `/tienda/<código>` › Continuar compra.
- [ ] **RF10 · Pagos** (ONL-PASARELA): Mercado Pago aprobado, rechazado y pendiente → una sola acreditación. ⚠ Sin pantalla para configurar la pasarela; falta probar con credenciales reales de Mercado Pago. 🆕 Pantalla creada: Ventas Online › Tienda › pasarela.
- [ ] **RF11 · Envíos:** retiro y delivery por zona → costo correcto. ⚠ Solo se crean zonas: sin editar ni configurar retiro y delivery. La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Zonas de envío (crear y editar) y Tienda `/tienda/<código>` › Entrega.
- [ ] **RF12 · Gestión de pedidos:** filtrar y recorrer los estados. ⚠ Solo filtra por estado; el pedido se genera por API. 🆕 Pantalla creada: El pedido se genera desde Tienda `/tienda/<código>`.
- [ ] **RF13 · Notificaciones:** cambiar estados → llegan los correos y el comprobante. ⚠ Necesita correo SMTP real.
- [ ] **RF14 · Facturación del pedido:** al pago o al despacho → un comprobante; pesables después del pesaje. Flujo: tienda → pago → stock → factura → caja. ⚠ Configurar cuándo facturar es por API. 🆕 Pantalla creada: Ventas Online › Tienda › facturación.
- [ ] **RF15 · Cancelaciones y arrepentimiento:** cancelar y arrepentirse → reintegro y stock. ⚠ En pantalla se cancela y se listan arrepentimientos; la devolución y el pedido de arrepentimiento son por API. 🆕 Pantalla creada: Pedidos › Devolver; Tienda `/tienda/<código>` › seguir pedido (cancelar y arrepentimiento).
- [ ] **RF16 · Elaborados:** pedir un café → baja como pedido con comanda al sector. ⚠ El pedido se genera por API. 🆕 Pantalla creada: Se pide desde Tienda `/tienda/<código>`.
- [ ] **RF17 · Informes:** filtrar y exportar. ⚠ Los informes no se exportan desde la pantalla. 🆕 Pantalla creada: Informes › exportar.
- [ ] **RF18 · Conectores de plataformas** (ONL-MARKETPLACES): configurar uno. ⚠ Falta el cliente real de cada plataforma. Sin pantalla para crear el conector; «Pausar / reanudar» solo pausa (ver Fallas probables). No hay cliente real de plataforma. 🆕 Pantalla creada: Plataformas: crear, Pausar y Reanudar.
- [ ] **RF19 · Pedidos de plataforma:** aceptar, rechazar y conciliar comisiones. ⚠ Aceptar, rechazar y conciliar es por API; sin cliente real de plataforma. 🆕 Pantalla creada: Pedidos › Aceptar / Rechazar (plataforma) y Plataformas › Liquidación.
- [ ] **RF20 · Reservas desde la tienda** (ONL-RESERVAS): reservar mesa y pedido especial → llegan a Ventas. ⚠ En pantalla solo se confirman: crearlas y configurar cupos es por API. 🆕 Pantalla creada: Tienda `/tienda/<código>` › Reservas; Ventas Online › configuración de reservas.
- [ ] **RF21 · Lista y promociones** (VEN-LISTAS, VEN-PROMOS): mismo precio y promoción que en Ventas. ⚠ La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Tienda `/tienda/<código>`.
- [ ] **RF22 · Alérgenos y modificadores** (VEN-ALERGENOS, VEN-MODIF): se ven en ficha y checkout. ⚠ La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Tienda `/tienda/<código>` (ficha del artículo y confirmación).
- [ ] **RF24 · Canje de vales y puntos** (CLI-FIDEL): pagar total y parcial. ⚠ La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Tienda `/tienda/<código>` › Pago › vale, gift card o puntos.
- [ ] **RF25 · Pedidos en cocina** (VEN-KDS): aparecen con origen y hora; cambiar estado actualiza el pedido.
- [ ] **RF26 · Programados, retiro y delivery:** elegir horario → respeta cupos y disponibilidad. ⚠ Cupos y horarios se configuran por API. La tienda pública no tiene pantallas: se prueba por API. 🆕 Pantalla creada: Tienda `/tienda/<código>` › programar horario; franjas en Zonas de envío.
- [ ] **RF27 · Café en grano y packs:** publicar a granel, envasado con molienda y un pack. ⚠ Molienda y packs no se arman en pantalla. 🆕 Pantalla creada: Catálogo › «Características» (molienda); packs como combo en Configuración de stock.
- [ ] **RF28 · Indicadores** (USU-TABLERO): revisar los de la tienda.
- [ ] **RF29 · Pesaje real:** cargar el peso → calcula la diferencia y pide aceptación si corresponde. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Pedidos › Pesaje y Pedir aceptación; el cliente responde en la tienda con el enlace del correo.

## 8. Contable

- [ ] **RF01 · Plan de cuentas:** crear cuentas en el árbol; el perfil de rubro lo precarga.
- [ ] **RF02 · Ejercicios y períodos:** abrir y cerrar un período → no admite asientos cerrado.
- [ ] **RF03 · Reglas de imputación:** definir cuentas por formulario → solo de módulos instalados. ⚠ En pantalla solo se pausan o activan reglas: crearlas y editarlas es por API. 🆕 Pantalla creada: Contable › Reglas de imputación (crear, editar, borrar).
- [ ] **RF04 · Asientos automáticos** (CON-ASIENTOS-RESUMIDOS): vender, comprar y cobrar → asientos individuales y resumidos. ⚠ No se informan cheques rechazados, gastos bancarios ni ingresos de stock «otra»; los pagos en divisa se imputan como pesos.
- [ ] **RF05 · Asientos manuales:** con modelo y recurrente → debe igual a haber. ⚠ Las líneas se escriben a mano (n.º de cuenta; debe; haber). Sin modelos, recurrentes ni adjuntos en pantalla. 🆕 Pantalla creada: Asientos (renglones con selector, adjuntos) y Modelos y recurrentes.
- [ ] **RF06 · Libro diario:** consultar, imprimir y exportar con numeración correlativa. ⚠ Se consulta y exporta a Excel; sin impresión. 🆕 Pantalla creada: Libros / Sumas y saldos › Diario (PDF para imprimir).
- [ ] **RF07 · Libro mayor:** saldos por cuenta y salto al documento de origen. ⚠ Sin pantalla ni botón del mayor: por API. 🆕 Pantalla creada: Contable › Mayor y Asientos › Origen.
- [ ] **RF08 · Balance de sumas y saldos:** a una fecha y comparando períodos. ⚠ Un solo rango: sin columnas para comparar períodos. 🆕 Pantalla creada: Sumas y saldos › comparar desde/hasta.
- [ ] **RF09 · Revaluación** (CON-REVALUACION): proponer el asiento de diferencia de cambio. ⚠ Si falta la cotización de cierre, el cierre del período no se bloquea.
- [ ] **RF10 · Cierre y apertura de ejercicio:** valida y genera los tres asientos. ⚠ Cerrar el ejercicio es por API (en pantalla solo períodos); el siguiente es año calendario. 🆕 Pantalla creada: Contable › Cierre de ejercicio.
- [ ] **RF11 · Controles cruzados** (CON-CONTROLES-CRUZADOS): provocar una diferencia → la lista. ⚠ El control de existencias compara el total, no por depósito.
- [ ] **RF12 · Exportación:** diario y plan a CSV/Excel; con plantilla (CON-EXPORT-PLANTILLAS). ⚠ En pantalla: plan en CSV y diario en Excel; las plantillas son por API. 🆕 Pantalla creada: Contable › Plantillas de exportación.
- [ ] **RF13 · Inicio de la contabilidad:** elegir fecha y asiento de apertura → nada anterior. ⚠ La apertura se escribe a mano (n.º de cuenta; debe; haber). 🆕 Pantalla creada: Asiento de apertura con renglones.
- [ ] **RF14 · Reprocesamiento:** cambiar una regla → vista previa y regenera períodos abiertos. ⚠ Sin pantalla: por API. 🆕 Pantalla creada: Contable › Reprocesar.
- [ ] **RF15 · Pendientes de imputar:** vender sin regla → aparece y se resuelve.
- [ ] **RF17 · Gift cards y vales** (CLI-FIDEL): quedan como deuda hasta el canje. ⚠ La gift card se vende y canjea por API. 🆕 Pantalla creada: La gift card se vende desde Productos y se canjea al cobrar.
- [ ] **RF18 · Comisiones de vendedores** (VEN-COMISIONES): liquidar y pagar → gasto y pasivo cancelado. ⚠ El pago desde pantalla probablemente falla (Financiero RF23). 🆕 Pantalla creada: Comisiones › «Marcar pagada» pide la caja.
- [ ] **RF19 · Comisiones de plataformas** (ONL-MARKETPLACES): contabiliza pedido y liquidación. ⚠ No hay cliente real de plataforma: por API. 🆕 Pantalla creada: Ventas Online › Plataformas › Liquidación.
- [ ] **RF20 · Producción y mermas:** producir y mermar → asientos valorizados.
- [ ] **RF21 · Reapertura de turno:** reabrir y recerrar → ajustes sin tocar lo anterior.
- [ ] **RF24 · Remitos a facturar** (VEN-CC): remito y factura → la venta se reconoce con la factura.
- [ ] **RF25 · Emisión de gift card:** vender una → deuda, nunca venta. ⚠ La gift card se vende por API. 🆕 Pantalla creada: Productos › tipo «Gift card».
- [ ] **RF26 · Ventas sin comprobante fiscal:** vender no fiscal → no genera asiento.

## 9. Base única: Etapa 1 (v111.0.0)

Con una sola sucursal todo tiene que verse y funcionar igual que antes. Lo de dos sucursales solo lo cubren las pruebas automáticas, porque la aplicación todavía no permite crear la segunda.

- [ ] **Actualización:** hacer una copia, arrancar la versión nueva sobre la base existente → migra sola y se ingresa como siempre, sin pedir sucursal.
- [ ] **Terminales y sesiones:** se listan las que había; crear una terminal y cerrar una sesión remota.
- [ ] **Avisos, integración y auditoría:** los avisos y pendientes anteriores siguen visibles y Auditoría › «Verificar» dice que la cadena está íntegra.
- [ ] **Sucursales (las de hoy):** Sistema › Sucursales sigue listando y actualizando las creadas antes.
- [ ] **Copia anterior:** restaurar en la instancia de prueba una copia hecha antes de actualizar → termina bien y se puede ingresar.

## 10. Base única: Etapa 2, ventas y facturación (v112.0.0)

Igual que la anterior: con una sola sucursal nada tiene que cambiar.

- [ ] **Actualización:** con datos de ventas y facturas cargados, arrancar la versión nueva → el salón, el historial y las facturas se ven como antes.
- [ ] **Venta completa:** abrir mesa, comandar, cobrar y facturar contra ARCA de homologación → sale con el punto de venta configurado y el número que sigue.
- [ ] **No fiscal y remito:** su numeración sigue desde donde estaba, sin volver a 1.
- [ ] **Devolución** de una venta facturada → nota de crédito en el mismo punto de venta.
- [ ] **Agotados:** marcar y quitar en cocina; editar el precio de un producto y ver que el pedido nuevo lo toma.
- [ ] **Reservas:** una reserva, un turno y un pedido especial anteriores siguen listados.

## 11. Base única: Etapa 3, stock (v113.0.0)

Con una sola sucursal las existencias, los costos y los lotes tienen que dar lo mismo que antes.

- [ ] **Actualización:** anotar existencias y valorizado, arrancar la versión nueva → dan lo mismo.
- [ ] **Movimientos:** un ingreso, un egreso y una transferencia entre depósitos; el kardex anterior sigue completo.
- [ ] **Venta:** cobrar un producto con receta → descuenta del depósito de su sector.
- [ ] **Toma de inventario, producción y vencimientos:** una toma aprobada, una orden confirmada y la lista de lotes por vencer.
- [ ] **Copia anterior:** restaurar una copia hecha antes de actualizar → termina bien y las existencias coinciden.
- [ ] **Fechas tras restaurar (v113.1.0):** una venta y un movimiento anteriores conservan su fecha y hora originales.

## 12. Base única: Etapa 4, cajas y bancos (v114.0.0)

Con una sola sucursal las cajas, los saldos y los informes tienen que dar lo mismo que antes.

- [ ] **Actualización:** anotar los saldos y los movimientos, arrancar la versión nueva → dan lo mismo.
- [ ] **Turno que estaba abierto:** sigue abierto; registrar un retiro, contar y cerrarlo.
- [ ] **Cobros:** una venta en efectivo entra a la caja y una con tarjeta queda pendiente de acreditar.
- [ ] **Banco:** una transferencia de la caja al banco, un cheque cargado y una línea de extracto conciliada.
- [ ] **Gastos:** uno pagado desde la caja y un recurrente anterior que se pueda pagar.
- [ ] **Configuración:** la tolerancia y los destinos de cobro siguen como estaban.
- [ ] **Copia anterior:** restaurar una copia hecha antes de actualizar → termina bien y los saldos coinciden.

## 13. Base única: Etapa 5, clientes y compras (v115.0.0)

Con una sola sucursal las cuentas, los puntos, las compras y los costos tienen que dar lo mismo que antes.

- [ ] **Actualización:** anotar saldos de cuentas corrientes y de proveedores, puntos y costos, arrancar la versión nueva → dan lo mismo.
- [ ] **Cuenta corriente:** una venta a cuenta, un recibo que la cancele (sigue el número) y el estado de cuenta en PDF.
- [ ] **Fidelización:** la ficha de un socio muestra sus puntos; sumar y canjear.
- [ ] **Compras:** una factura nueva, una orden de pago (sigue el número), el Libro IVA de un mes cerrado y otro abierto.
- [ ] **Pedidos y devoluciones a proveedor** anteriores siguen listados.
- [ ] **Copia anterior:** restaurar una copia hecha antes de actualizar → termina bien y los saldos coinciden.

## 14. Base única: Etapa 6, contabilidad (v116.0.0)

Con una sola sucursal los libros tienen que dar lo mismo que antes.

- [ ] **Actualización:** exportar el balance y el plan de cuentas, arrancar la versión nueva → dan lo mismo.
- [ ] **Asientos:** una venta genera su asiento con el número siguiente; un asiento manual y su anulación.
- [ ] **Pendientes y recurrentes** que estaban abiertos siguen ahí; imputar uno.
- [ ] **Períodos:** cerrar el mes anterior y reabrirlo.
- [ ] **Copia anterior:** restaurar una copia hecha antes de actualizar → termina bien y el balance coincide.

## 15. Base única: Etapa 7, tienda online (v117.0.0)

Con una sola sucursal la tienda se tiene que ver y comportar igual que antes: sin pedir sucursal.

- [ ] **Actualización:** la tienda abre con el mismo código, catálogo, precios y páginas.
- [ ] **Compra completa** como invitado: carrito, checkout, aviso de pago y seguimiento con el enlace del correo.
- [ ] **Cuenta anterior** de un comprador: ingresa con la misma clave y ve sus datos.
- [ ] **Panel:** los pedidos anteriores siguen listados; aceptar uno, pasarlo a listo y facturarlo.
- [ ] **Zonas, cupones, conectores y reservas** anteriores siguen ahí.
- [ ] **Sin selector:** con una sola sucursal no aparece la elección de sucursal.

## 16. Base única: Etapa 8, empresas y sucursales (v118.0.0)

Reemplaza a las pruebas de consolidación (Ventas RF46, Stock RF34, Financiero RF26, Usuarios RF20, Contable RF22 y RF23).

- [ ] **Una sola sucursal:** el ingreso no pide sucursal y no aparece el filtro «Sucursal» en los informes.
- [ ] **Alta:** Sistema › Sucursales › Nueva sucursal (código y punto de venta propios) → al ingresar pide cuál; la nueva entra vacía, con la misma carta y clientes.
- [ ] **Vender en la nueva:** salón, mesa, pedido y cierre → la venta figura solo ahí.
- [ ] **Todas:** en Ventas, Existencias › Valorizado y Saldos elegir «Todas» → suma las dos, con la columna Sucursal; el total coincide con la suma por forma de pago.
- [ ] **Cambiar de sucursal** desde el menú de usuario.
- [ ] **Tienda en la sucursal nueva:** entrar en ella y apretar Ventas Online › Catálogo › «Sincronizar con la carta» → la tienda muestra agotado lo que ahí no hay.
- [ ] **Roles por sucursal:** quitar el rol general a un usuario y darle uno en la nueva → solo entra ahí.
- [ ] **Segunda empresa:** cargar CUIT y datos de ARCA, copiar el certificado a `certs/`, crear su sucursal y facturar en homologación.
- [ ] **Baja:** con un turno de caja o un pedido abierto en la sucursal, la baja se rechaza diciendo qué queda; cerrado todo, se da de baja, no se puede ingresar y reactivarla recupera sus datos.
- [ ] **Ventas de cada uno (RN23, v121):** Administrador, Gerente, Contador y Cajero ven todas, sin aviso. Con Encargado o Administrativo, Registro de ventas, Historial de pedidos, Facturación e Inicio muestran solo lo propio y lo avisan arriba; el Libro IVA y los informes financieros se niegan diciendo qué permiso falta. Al dar «Ver las ventas de todos» en el rol (e ingresar de nuevo) se ve todo. Con alcance de turno o caja se ve lo de ese turno o caja.
- [ ] **Presentación (v121):** una venta online o de mostrador no figura como «Mesa 0»; las formas de pago y los estados se leen con palabras; las fechas sin hora no muestran «12:00 a. m.»; al pagar una cuota a un proveedor su aviso queda resuelto.
- [ ] **Mercado Pago (v119):** después de actualizar, la pasarela sigue figurando configurada y cobra; en la base las credenciales empiezan con `cif:`.
