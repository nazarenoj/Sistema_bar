# Guía de pruebas manuales: Clientes y Cuentas Corrientes

Versión 127.3.0 · 13/12/2026. Una prueba por requisito, de RF01 a RF31.

Cada prueba crea sus propios datos (con el número del RF adelante), así que podés hacerlas sueltas. Las excepciones son RF15 (una parte usa el cliente de RF10) y RF24 (necesita RF22). RF10 y RF15 tienen pasos que se hacen **al día siguiente**.

## Resumen

| RF | Qué es | Cómo está |
|----|--------|-----------|
| [01](#rf01) | Alta y edición de clientes | Anda |
| [02](#rf02) | Padrón de ARCA | Anda |
| [03](#rf03) | Apertura de cuenta corriente | Anda |
| [04](#rf04) | Ventas a cuenta corriente | Anda |
| [05](#rf05) | Remitos y facturación agrupada | Anda |
| [06](#rf06) | Recibos de cobro | Anda |
| [07](#rf07) | Imputación de cobros | Anda |
| [08](#rf08) | Retenciones sufridas | Anda |
| [09](#rf09) | Notas de débito y crédito | Anda |
| [10](#rf10) | Intereses por mora | Anda |
| [11](#rf11) | Moneda extranjera | Anda |
| [12](#rf12) | Control de crédito | Anda |
| [13](#rf13) | Bloqueo de cuentas | Anda |
| [14](#rf14) | Estado de cuenta | Anda |
| [15](#rf15) | Antigüedad de deuda e informes | Anda en parte |
| [16](#rf16) | Recordatorios de vencimiento | Anda |
| [17](#rf17) | Anulación de recibos | Anda |
| [18](#rf18) | Unificación de fichas | Anda |
| [19](#rf19) | Buscar clientes al vender | Anda |
| [20](#rf20) | Lista de precios del cliente | Anda |
| [21](#rf21) | Clientes mayoristas | Anda |
| [22](#rf22) | Sellos y puntos | Anda |
| [23](#rf23) | Saldo a favor, gift cards y vales | Anda |
| [24](#rf24) | Canje, promos para socios e informes | Anda |
| [25](#rf25) | Indicador de deuda | Anda |
| [26](#rf26) | Reserva de crédito | Sin pantalla |
| [27](#rf27) | Venta en contingencia | Sin pantalla |
| [28](#rf28) | Que nada se registre dos veces | Sin pantalla |
| [29](#rf29) | Emisión de gift cards y vales | Anda |
| [30](#rf30) | Clientes alcanzados por un retiro de lote | Anda |
| [31](#rf31) | Retención del saldo al canjear | Anda |

## Antes de empezar

1. Prendé MySQL y arrancá el sistema con `npm run dev:all`.
2. Si en el menú no aparece **Clientes y cuentas**, instalá el módulo: `npm run modulo -- instalar clientes`.
3. Entrá como administrador.
4. Si tenés datos reales, hacé una copia en **Copias de seguridad**. Las pruebas cargan datos.
5. En **Usuarios y accesos › Funciones**, activá:
   - Venta a cuenta corriente
   - Listas de precios múltiples
   - Promociones automáticas
   - Fidelización y vales (sellos, puntos, gift cards)
   - Intereses por mora
   - Retenciones sufridas
   - Facturación agrupada de remitos
   - Cuentas en moneda extranjera
   - Tablero de indicadores
   - Lotes y vencimiento
   - Trazabilidad y retiro de lote
6. Creá un segundo usuario `supervisor`, con rol Administrador. Lo piden RF10, RF12 y RF29.

## Acciones que se repiten

Las pruebas usan estos nombres cortos.

| Cuando dice | Hacé esto |
|-------------|-----------|
| **Crear cliente** | **Clientes y cuentas › + Nuevo cliente**. DNI, Número, Nombre. **Guardar** |
| **Crear cliente con cuenta** | Igual, y tildá «¿Crear también una cuenta corriente?» con límite **10000** y plazo vacío |
| **Crear producto** | **Productos › + Nuevo producto**. Nombre, Precio, Tipo **Servicio**. Guardar |
| **Vender** | **Mostrador y para llevar › + Nueva venta**. Buscá el producto, poné la cantidad, **Añadir**. Después **Cerrar Cuenta**, Efectivo, destildá la factura electrónica y **Cerrar sin facturar** |
| **Vender a cuenta** | Igual, pero en **Cliente (opcional)** buscá al cliente y elegilo, y cobrá con **Cuenta Corriente** |
| **Abrir la cuenta** | **Recibos y remitos › Cuentas corrientes**, en **Cliente** buscalo y elegilo. Las opciones están en **Acciones ▾** |
| **Mirar la deuda** | **Clientes y cuentas**, buscá al cliente, **Ver**: «Deuda pendiente» y «Movimientos» |
| **Cobrar** | **Abrir la cuenta › Acciones ▾ › Cobrar**. En **Formas de pago**, **+ Agregar renglón**, Forma e Importe. **Cobrar** |

El **N.º de cliente** que piden algunos filtros es la columna **N°** de **Clientes y cuentas › Administrar fichas**.

Si un número no cambia apenas vendés, esperá unos segundos y recargá.

---

<a id="rf01"></a>
## RF01 · Alta y edición de clientes

**Verifica:** cada cliente se carga una sola vez, con un documento válido.

1. **Crear cliente** `R01 Ana`, DNI `30000001`.
2. Creá otro con el mismo DNI.
3. Creá `R01 Empresa` con CUIT `30111111111` y guardá.
4. Buscá `R01`, **Ver**, **Editar datos**, cambiá el teléfono y guardá.
5. **Administrar fichas**, buscá `R01`, **Agregar domicilio**: Dirección `Mitre 100`, lunes y jueves, de 08:00 a 10:00.
6. En la misma ficha: **Desactivar** (motivo `prueba`) y después **Activar**.

- [ ] Paso 2: «Ya hay un cliente con ese documento.»
- [ ] Paso 3: «El CUIT no es válido: 11 dígitos con dígito verificador.»
- [ ] Paso 4: el teléfono cambia. El documento no se puede editar.
- [ ] Paso 5: con **Ver** aparece el domicilio.
- [ ] Paso 6: el estado pasa a inactivo y vuelve a activo.

Las fichas no tienen campos de categoría ni observaciones.

<a id="rf02"></a>
## RF02 · Padrón de ARCA

**Verifica:** los datos fiscales se completan solos. Necesita ARCA configurado.

1. **+ Nuevo cliente**, tipo CUIT, un número real (el tuyo, por ejemplo).
2. Tocá **Completar desde ARCA** y guardá.
3. En **Administrar fichas**, tocá **Verificar en ARCA** en esa ficha.

- [ ] Se completan nombre, condición frente al IVA y domicilio. En homologación los datos vienen inventados.
- [ ] Sin conexión o sin ARCA configurado aparece un aviso y podés cargar los datos a mano.

<a id="rf03"></a>
## RF03 · Apertura de cuenta corriente

**Verifica:** cada cliente tiene su límite, su plazo y sus días de mora.

1. **Crear cliente** `R03`, DNI `30000003`.
2. **Recibos y remitos › Cuentas corrientes › + Abrir cuenta**: `R03`, límite **10000**, plazo **15**, moneda ARS.
3. Abrí otra igual.
4. **Acciones ▾ › Límite y plazo**: «Mora que pide autorización» **10**, «Mora que bloquea» **5**.
5. **Acciones ▾ › Cerrar cuenta**.

- [ ] Paso 2: «Cuenta abierta.»
- [ ] Paso 3: «El cliente ya tiene una cuenta en esa moneda.»
- [ ] Paso 4: «Los días de mora para pedir autorización tienen que ser menores que los del bloqueo (RN33).»
- [ ] Paso 5: «Cuenta cerrada.» (si tuviera saldo, no te dejaría).

<a id="rf04"></a>
## RF04 · Ventas a cuenta corriente

**Verifica:** la venta a cuenta queda como deuda del cliente.

1. Creá el producto `R04 Torta` a **3000**.
2. **Crear cliente con cuenta** `R04`, DNI `30000004`, y **Crear cliente** `R04 Sin cuenta`, DNI `30000104`.
3. Intentá cobrar con **Cuenta Corriente** sin elegir cliente.
4. Intentá lo mismo con `R04 Sin cuenta`.
5. **Vender a cuenta** una torta a `R04`.
6. Vendé otra con **Pagar con varias formas**: Cuenta Corriente **1000** y Efectivo **2000**.
7. **Mirar la deuda** de `R04`.

- [ ] Paso 3: «Para cobrar a cuenta corriente elegí el cliente.»
- [ ] Paso 4: «El cliente no tiene cuenta corriente en ARS.»
- [ ] Deuda pendiente: **$4000**.
- [ ] Hay dos movimientos de venta, de 3000 y de 1000.

<a id="rf05"></a>
## RF05 · Remitos y facturación agrupada

**Verifica:** se entrega con remito y después se factura todo junto. La factura necesita ARCA.

1. Creá `R05 Torta` a **3000** y `R05 Cafe` a **500**.
2. **Crear cliente con cuenta** `R05`, DNI `30000005`.
3. **Recibos y remitos › Remitos › + Nuevo remito**: `R05`, `R05 Torta` cantidad **2**, tildá «Asignar a la cuenta corriente del cliente».
4. Hacé otro con `R05 Cafe` cantidad **2**.
5. **Mirar la deuda**.
6. **Recibos y remitos › Remitos por facturar › + Facturar remitos de un cliente**: elegí `R05`, tildá los dos, **Solo vista previa**.
7. Volvé, tocá **Facturar remitos** y **Emitir factura**.

- [ ] Paso 5: deuda **$7000**, un movimiento por remito.
- [ ] Paso 6: total **7000**, sin diferencias.
- [ ] Paso 7: sale una sola factura por **$7000**.
- [ ] La deuda sigue en **$7000** (no se duplica): los remitos quedan sin pendiente y aparece un movimiento por la factura.

<a id="rf06"></a>
## RF06 · Recibos de cobro

**Verifica:** cada cobro genera un recibo numerado que baja la deuda.

1. Creá `R06 Torta` a **3000** y **Crear cliente con cuenta** `R06`, DNI `30000006`.
2. **Vender a cuenta** una torta.
3. **Cobrar** **1000** en Efectivo.
4. **Recibos y remitos › Recibos**, tocá **PDF**.
5. **Cobrar** con forma **Cheque**, importe 500, sin banco ni número.
6. **Cobrar** **5000** en Efectivo.

- [ ] Paso 3: «Recibo registrado.» y la deuda queda en **$2000**.
- [ ] Paso 4: baja el PDF con número de recibo.
- [ ] Paso 5: «El cheque lleva banco y número.»
- [ ] Paso 6: «El recibo (5000) supera la deuda pendiente (2000): confirmá que el excedente queda como saldo a favor.»

7. Repetí el paso 6 tildando «Si paga más de lo que debe, dejar el excedente como saldo a favor».

- [ ] Paso 7: «Recibo registrado.», la deuda queda en **$0** y en **Movimientos** quedan **3000** a favor sin imputar.

<a id="rf07"></a>
## RF07 · Imputación de cobros

**Verifica:** decidís qué comprobante paga cada cobro.

1. Creá `R07 Torta` a **3000** y `R07 Cafe` a **500**. **Crear cliente con cuenta** `R07`, DNI `30000007`.
2. **Vender a cuenta** una torta. Después, en otra venta, **2** cafés.
3. **Cobrar** **3500** con **Imputar: Dejar sin imputar**.
4. **Acciones ▾ › Movimientos**: anotá el N° del recibo y el N° de la venta de 1000.
5. **Acciones ▾ › Imputar**: el N° del recibo, **Eligiendo comprobantes**, un renglón con el N° de la venta de 1000 e importe **1000**.
6. **Imputar** de nuevo con el mismo recibo, **A lo más viejo**.
7. **Acciones ▾ › Pendientes**.
8. **Recibos**, **Ver** el recibo y anotá el N° de una imputación. Tocá **Desimputar** con ese número y motivo `prueba`.

- [ ] Paso 5: la venta de 1000 queda paga.
- [ ] Paso 7: queda solo la torta, con **500** pendientes.
- [ ] Paso 8: ese importe vuelve a estar pendiente.

<a id="rf08"></a>
## RF08 · Retenciones sufridas

**Verifica:** una retención cancela deuda igual que un pago.

1. Creá `R08 Torta` a **3000** y **Crear cliente con cuenta** `R08`, DNI `30000008`. **Vender a cuenta** una torta.
2. **Cobrar**: Efectivo **2700**, y en **Retenciones sufridas** un renglón IVA de **300**, con fecha de hoy y **sin** número de certificado.
3. Repetí con certificado `C1`.

- [ ] Paso 2: «Una retención exige el número de certificado.»
- [ ] Paso 3: se registra y la deuda queda en **$0**.

El informe de retenciones no tiene pantalla.

<a id="rf09"></a>
## RF09 · Notas de débito y crédito

**Verifica:** se corrige la deuda con una nota sobre un comprobante.

1. Creá `R09 Torta` a **3000** y **Crear cliente con cuenta** `R09`, DNI `30000009`. **Vender a cuenta** una torta.
2. **Acciones ▾ › Nota**: Nota de débito, en «Comprobante que corrige» elegí la venta, Bonificación, **100**.
3. Otra nota: Nota de crédito sobre la venta, Error de facturación, **5000**.
4. Otra nota de crédito sobre la venta por **500**.

- [ ] Paso 2: «Nota emitida.» y la deuda queda en **$3100**.
- [ ] Paso 3: se rechaza: supera lo que queda del comprobante.
- [ ] Paso 4: «Nota emitida.» y la deuda queda en **$2600**.

<a id="rf10"></a>
## RF10 · Intereses por mora

**Verifica:** el sistema propone los intereses y vos decidís.

**Hoy**

1. Creá `R10 Torta` a **3000**, `R10 Cafe` a **500** y **Crear cliente con cuenta** `R10`, DNI `30000010`.
2. **Límite y plazo**: plazo **0**, pide autorización **0**, bloquea **1**, tasa mensual **30**.
3. **Vender a cuenta** una torta.

**Mañana**

4. Intentá **vender a cuenta** un café.
5. **Recibos y remitos › Intereses por mora › + Calcular mora**, dejando la fecha vacía.
6. **Confirmar** el ajuste.
7. Calculá la mora otra vez.

- [ ] Paso 4: pide la autorización de un supervisor y dice «Mora sobre el umbral de autorización (0 días): 1 días de mora…». Cancelá.
- [ ] Paso 5: propone **$30** (3000 al 30% mensual por 1 día).
- [ ] Paso 6: «Ajuste confirmado.» y aparece en los movimientos de la cuenta.
- [ ] Paso 7: no propone nada nuevo.

**Pasado mañana:** intentá vender a cuenta otra vez.

- [ ] «La cuenta está bloqueada (por mora: …)».

Sin «Calcular hasta» calcula hasta hoy; con una fecha anterior, solo hasta ese día (y no acepta fechas futuras). El proceso diario vuelve a llevar las propuestas pendientes hasta hoy. Sin esperar:

```
node --test test/mora_moneda.test.js
```

- [ ] Termina con `fail 0`.

<a id="rf11"></a>
## RF11 · Moneda extranjera

**Verifica:** una cuenta puede llevarse en dólares.

1. **Sistema › Monedas y equivalencias › Cotizaciones › + Cargar cotización**: USD, comprador **1000**, vendedor **1000**.
2. **Crear cliente** `R11`, DNI `30000011`, y **+ Abrir cuenta** con moneda **USD**.
3. Creá `R11 Torta` a **3000** y **vendé a cuenta** una a `R11`. En «Cuenta a la que se carga» queda la de USD.
4. **Mirar la deuda** de `R11`.

- [ ] La cuenta en USD se abre.
- [ ] La venta se cierra y la deuda de la cuenta en dólares es **3** (3000 a 1000 por dólar).

Si el cliente tiene además una cuenta en pesos, se ofrece la de pesos y podés cambiarla. Para comprobar el cobro en pesos y la diferencia de cambio:

```
node --test test/mora_moneda.test.js
```

- [ ] Termina con `fail 0`.

<a id="rf12"></a>
## RF12 · Control de crédito

**Verifica:** no se vende por encima del límite sin que alguien lo autorice.

1. Creá `R12 Torta` a **3000** y **Crear cliente con cuenta** `R12`, DNI `30000012`, con límite **2000**.
2. Intentá **vender a cuenta** una torta.

3. En la ventana de autorización, poné tu propio usuario y contraseña.
4. Volvé a cobrar y autorizá con `supervisor`.

- [ ] Paso 2: pide autorización y dice «Crédito excedido: límite 2000, saldo 0, reservas vigentes 0, disponible 2000, excedente 1000.»
- [ ] Paso 3: «La autorización no es válida: tiene que ser otro usuario que pueda autorizar crédito.»
- [ ] Paso 4: la venta se cierra.

No hay pantalla para elegir el modo de control (bloquear, pedir autorización o solo avisar).

<a id="rf13"></a>
## RF13 · Bloqueo de cuentas

**Verifica:** una cuenta bloqueada no compra, pero sí paga.

1. Creá `R13 Cafe` a **500** y **Crear cliente con cuenta** `R13`, DNI `30000013`. **Vender a cuenta** **2** cafés.
2. **Acciones ▾ › Bloquear**, motivo `prueba`.
3. Intentá **vender a cuenta** otro café.
4. **Cobrar** **500**.
5. **Desbloquear** y volvé a vender a cuenta.

- [ ] Paso 3: «La cuenta está bloqueada (manualmente: prueba).»
- [ ] Paso 4: el cobro se registra.
- [ ] Paso 5: la venta se cierra.

El bloqueo automático por mora se prueba en RF10.

<a id="rf14"></a>
## RF14 · Estado de cuenta

**Verifica:** el cliente puede ver qué compró, qué pagó y cuánto debe.

1. Creá `R14 Torta` a **3000** y **Crear cliente con cuenta** `R14`, DNI `30000014`. **Vender a cuenta** una torta y **cobrar** **1000**.
2. **Acciones ▾ › Estado de cuenta**, sin fechas.
3. **Acciones ▾ › Exportar**: probá PDF, Excel y CSV.
4. **Acciones ▾ › Enviar por correo**.

- [ ] Saldo inicial 0, la venta en «Debe», el cobro en «Haber», saldo final **2000**.
- [ ] Bajan los tres archivos con los mismos datos.
- [ ] Paso 4 sin la función de correo: «El envío por correo necesita la función USU-CORREO.»

<a id="rf15"></a>
## RF15 · Antigüedad de deuda e informes

**Verifica:** cuánto te deben, desde cuándo y cuánto cobraste.

1. Creá `R15 Torta` a **3000** y **Crear cliente con cuenta** `R15`, DNI `30000015`. **Vender a cuenta** una torta y **cobrar** **1000**.
2. **Clientes y cuentas › Antigüedad de deuda**, filtrá por su N.º de cliente.
3. **Cobranzas** (la pestaña), con el mismo filtro.
4. En las dos, probá los botones **XLSX**, **CSV** y **PDF**.
5. **Al día siguiente de RF10:** pestaña **Deudores**.

- [ ] Paso 2: deuda total **2000**, toda en la primera columna.
- [ ] Paso 3: Efectivo, **1000**.
- [ ] Bajan los archivos.
- [ ] Paso 5: aparece `R10` con su importe vencido.

Las columnas de antigüedad se llaman **T0, T1, T2, T3**: son 0 a 30, 31 a 60, 61 a 90 y más de 90 días. La proyección de cobros no tiene pantalla.

<a id="rf16"></a>
## RF16 · Recordatorios de vencimiento

**Verifica:** el sistema avisa lo que está por vencer.

1. Creá `R16 Cafe` a **500** y **Crear cliente con cuenta** `R16`, DNI `30000016`.
2. **Límite y plazo**: plazo **1**.
3. **Vender a cuenta** **2** cafés.
4. **Clientes y cuentas › Administrar fichas › Envíos y recordatorios › + Generar recordatorios**.
5. Mirá **Notificaciones**.

- [ ] Paso 4 lista a `R16`.
- [ ] «R16: 1 comprobante(s) por vencer por 1000 ARS.»
- [ ] Repetir el paso 4 no duplica la notificación.

Se avisa lo que vence en los próximos 3 días. El correo necesita la función de correo y que el cliente tenga uno cargado.

<a id="rf17"></a>
## RF17 · Anulación de recibos

**Verifica:** un recibo mal hecho se anula sin borrarlo.

1. Creá `R17 Torta` a **3000** y **Crear cliente con cuenta** `R17`, DNI `30000017`. **Vender a cuenta** una torta y **cobrar** **1000**.
2. **Recibos**, **Anular**, motivo `prueba`.
3. **Mirar la deuda**.

- [ ] «Recibo anulado.»
- [ ] La deuda vuelve a **$3000**.
- [ ] El recibo sigue en la lista, con su número y estado anulado, sin botón **Anular**.

4. En **Recibos**, filtrá por **Estado: Anulado** y después por **Vigente**.

- [ ] El recibo aparece solo con **Anulado**.

<a id="rf18"></a>
## RF18 · Unificación de fichas

**Verifica:** dos fichas del mismo cliente se juntan sin perder historia.

1. Creá `R18 Torta` a **3000**.
2. **Crear cliente con cuenta** `R18 Vieja`, DNI `30000018`, y vendele a cuenta una torta.
3. **Crear cliente** `R18 Nueva`, DNI `30000118`, sin cuenta.
4. **Administrar fichas**, anotá los dos N°, **+ Unificar dos fichas**: desaparece la vieja, queda la nueva, motivo `duplicada`.
5. **Abrir la cuenta** de `R18 Nueva`.

- [ ] «Fichas unificadas.»
- [ ] La cuenta de `R18 Nueva` tiene saldo **3000**.
- [ ] Al vender, buscando `R18` aparece solo la nueva.

Si las dos tienen cuenta en pesos, no deja: «Las dos fichas tienen cuenta corriente en ARS: saldá y cerrá una antes de unificar.»

<a id="rf19"></a>
## RF19 · Buscar clientes al vender

**Verifica:** ventas encuentra al cliente por cualquier dato.

1. **Crear cliente** `R19 Juana`, DNI `30000019`, teléfono `1100001919`.
2. Empezá una venta y llegá a **Cerrar Cuenta**.
3. En **Cliente (opcional)** buscá por `R19`, por `30000019` y por `1100001919`.

- [ ] Las tres búsquedas la encuentran.
- [ ] Sin elegir cliente, la venta en efectivo se cierra igual.

<a id="rf20"></a>
## RF20 · Lista de precios del cliente

**Verifica:** cada cliente paga según su lista.

1. Creá `R20 Cafe` a **500**.
2. **Precios y pagos › Listas de precio › + Nueva lista** `R20 Lista`. En **Precios**, fijá `R20 Cafe` en **300**.
3. **Crear cliente** `R20`, DNI `30000020`. Después **Ver › Editar datos**, Lista de precios `R20 Lista`.
4. Empezá una venta. Antes de cargar nada, tocá **Cliente / precios**, elegí `R20` y cerrá.
5. Agregá un café.
6. En otra venta, agregá primero el café y elegí el cliente después.

- [ ] Paso 5: el café entra a **$300**.
- [ ] Paso 6: el café queda a **$500**. Lo que ya estaba cargado no cambia de precio.

Elegir el cliente recién al cobrar no aplica su lista.

<a id="rf21"></a>
## RF21 · Clientes mayoristas

**Verifica:** el mayorista tiene CUIT, domicilios de entrega y precios propios.

1. **Precios y pagos › Listas de precio › + Nueva lista** `R21 Mayorista`, tipo **Mayorista**.
2. Creá `R21 Kiosco`, DNI `30000021`, tipo **Mayorista**.
3. Creá `R21 Bar`, CUIT `30500010912`, tipo **Mayorista**, «Ciclo de facturación» **Mensual**, sin tocar la lista de precios.
4. **Ver › Editar datos** de `R21 Bar`.
5. **Administrar fichas**, **Agregar domicilio** con días y horario de entrega.

- [ ] Paso 2: «Un cliente mayorista requiere CUIT validado.»
- [ ] Paso 3: se crea.
- [ ] Paso 4: tiene la lista `R21 Mayorista` y el ciclo Mensual.
- [ ] Paso 5: el domicilio aparece en **Ver**.

<a id="rf22"></a>
## RF22 · Sellos y puntos

**Verifica:** los socios acumulan al comprar.

1. Creá `R22 Cafe` a **500**.
2. **Fidelización › Programa › + Configurar programa**: Activo, «Pesos gastados por punto» **100**, «Valor de un punto» **10**.
3. **+ Regla de sellos**: nombre `R22`, artículo `R22 Cafe`, **3** sellos para el premio, Producto gratis, premio `R22 Cafe`.
4. **+ Alta rápida de socio**: nombre `R22 Socia`, teléfono `1100002222`, sin tildar «Acepta el programa».
5. Repetí tildándolo.
6. Vendé **3** cafés en efectivo, eligiendo a `R22 Socia` en el cierre.
7. **Clientes y cuentas › Administrar fichas**, buscá `R22`, **Saldos de socio**.

- [ ] Paso 4: «El alta de socio exige el consentimiento.»
- [ ] Puntos: **15**.
- [ ] Sellos: **3** de 3, con **1** premio disponible.

<a id="rf23"></a>
## RF23 · Saldo a favor, gift cards y vales

**Verifica:** un saldo se guarda con un código y se usa para pagar.

1. Creá `R23 Te` a **500** y **Crear cliente** `R23`, DNI `30000023`.
2. **Administrar fichas**, buscá `R23`, **Saldo a favor**: **1000**, motivo `prueba`.
3. **Hacer socio** (tildá que acepta) y repetí el saldo a favor. Anotá el código.
4. Vendé un té cobrando con **Vale / Gift card / Puntos** y el código.
5. **Fidelización › Programa › + Consultar un código**.
6. **Vales y gift cards**, **Anular** ese saldo (motivo `prueba`) e intentá pagar otro té con el código.

- [ ] Paso 2: «El saldo a favor es de un socio identificado.»
- [ ] Paso 5: saldo **500**.
- [ ] Paso 6: «El instrumento está anulado.»

<a id="rf24"></a>
## RF24 · Canje, promos para socios e informes

**Verifica:** el socio usa su premio y tiene promos propias. Primero hacé RF22.

1. Empezá una venta de **2** `R22 Cafe` y, al cerrar, elegí a `R22 Socia`.
2. En **Premio de sellos disponible** elegí **Canjear: R22**, mirá el total y cobrá.
3. Miralo en **Registro de ventas** y en **Saldos de socio**.
4. Creá `R24 Te` a **500**. **Precios y pagos › Promociones › + Nueva promoción**: `R24 2x1`, tipo 2x1, `R24 Te`, tildá «Solo para clientes socios».
5. Empezá una venta de **2** tés y, al cerrar, mirá el total sin cliente y con `R22 Socia`.
6. **Fidelización › Informes**.

- [ ] Paso 2: el total baja a **$500** y muestra el premio.
- [ ] Paso 3: la venta quedó en **$500** y se consumieron los 3 sellos (queda 1, por el café pagado).
- [ ] Paso 5: sin cliente **$1000**, con la socia **$500**.
- [ ] Paso 6: aparecen los movimientos y el pasivo por puntos.

**Canje de puntos**

7. Vendé **1** `R22 Cafe` a `R22 Socia`: tocá **Pagar con varias formas**, «Vale / Gift card / Puntos» **100** con «Usar puntos del socio» tildado, y Efectivo **400**.

- [ ] La venta se cierra y los puntos bajan **10** (además suma 4 por los $400 pagados).

**Premio que cubre toda la cuenta**

8. Cuando `R22 Socia` vuelva a tener 3 sellos, vendele **1** solo café y elegí el premio.

- [ ] «A cobrar» queda en **$0**, no pide forma de pago ni factura, y **Cerrar sin facturar** cierra la venta.

<a id="rf25"></a>
## RF25 · Indicador de deuda

**Verifica:** la deuda de clientes se ve en el inicio.

1. Anotá el valor de **Deuda de clientes** en **Inicio** (si no está, agregalo con **Personalizar**).
2. Creá `R25 Torta` a **3000** y **Crear cliente con cuenta** `R25`, DNI `30000025`. **Vender a cuenta** una torta.
3. Volvé a **Inicio**.

- [ ] La deuda sube en **3000**.

<a id="rf26"></a>
## RF26 · Reserva de crédito

**Verifica:** dos cajas a la vez no pueden pasar el límite de un cliente.

No se puede forzar a mano: la reserva dura lo que tarda en cerrarse la venta.

```
node --test test/credito.test.js
```

- [ ] Termina con `fail 0`.

<a id="rf27"></a>
## RF27 · Venta en contingencia

**Verifica:** si Clientes no responde, la venta a cuenta solo sale con autorización, y la deuda se registra igual.

No se puede provocar desde la pantalla.

```
node --test test/credito.test.js
```

- [ ] Termina con `fail 0`.

Las ventas hechas así se listan en **Administrar fichas › Débitos recibidos**.

<a id="rf28"></a>
## RF28 · Que nada se registre dos veces

**Verifica:** si un mensaje de ventas llega repetido, la deuda no se duplica.

```
node --test test/cuenta_corriente.test.js test/credito.test.js
```

- [ ] Termina con `fail 0`.

<a id="rf29"></a>
## RF29 · Emisión de gift cards y vales

**Verifica:** una gift card se vende y una devolución puede dar un vale.

**Gift card**

1. Creá el producto `R29 Gift` a **5000**, Tipo **Gift card**.
2. **Vender** una.
3. **Registro de ventas**, abrí esa venta.

- [ ] Muestra el código y **Imprimir gift card**.

**Vale**

1. Creá `R29 Alfajor` a **500** y **vendé 2** en efectivo.
2. **Registro de ventas**, abrí la venta, **Devolver productos**: cantidad **1**, motivo `prueba`, Forma de reintegro **Todo en Vale / Gift card / Puntos**, **Confirmar**.
3. Autorizá con el usuario `supervisor`.
4. **Fidelización › Vales y gift cards**.

- [ ] Pide la autorización de un supervisor.
- [ ] Aparece un vale de **500**.

<a id="rf30"></a>
## RF30 · Clientes alcanzados por un retiro de lote

**Verifica:** ante un problema con un lote, saber a quién avisar.

1. Creá el producto `R30 Jugo` (**Estándar**, precio 500, Stock 0). En **Configuración de stock › Artículos**, jugo, **Lotes**: tildá «Controla lote y vencimiento».
2. **Stock › + Ingreso**: Compra, `R30 Jugo`, **10**, lote `J30`, vence en 20 días.
3. **Crear cliente** `R30`, DNI `30000030`, teléfono `1100003030`.
4. Vendé **2** eligiendo a `R30` al cerrar, y **1** sin cliente.
5. **Calidad y trazabilidad › Buscar lote**: el jugo, **Buscar**, **Retirar**, motivo `prueba`. En **Retiros** anotá el número.
6. **Clientes y cuentas › Administrar fichas › Retiros de lote**, con ese número.
7. En la línea de `R30`, **Avisado**: `teléfono`.

- [ ] Aparecen las dos ventas: una con `R30` y su teléfono, la otra sin contacto.
- [ ] La línea queda como avisada.
- [ ] Los botones **XLSX** y **PDF** bajan el listado.

<a id="rf31"></a>
## RF31 · Retención del saldo al canjear

**Verifica:** no se gasta más que el saldo de un código.

1. Creá `R31 Gift` a **5000** (Tipo **Gift card**) y `R31 Torta` a **3000**.
2. **Vender** la gift card y anotá el código (en **Registro de ventas**).
3. Pagá una torta con el código.
4. Pagá otra torta con el código.
5. Repetí con **Pagar con varias formas**: **2000** con el código y **1000** en efectivo.
6. Intentá pagar otra torta con el código.

- [ ] Paso 4: «El saldo disponible es 2000: usá ese importe y cobrá el resto con otra forma de pago.»
- [ ] Paso 5: se cierra.
- [ ] Paso 6: «El instrumento está agotado.»

Que dos cajas no usen el mismo saldo a la vez no se puede probar a mano:

```
node --test test/fidelizacion.test.js
```

- [ ] Termina con `fail 0`.

---

## Si algo no coincide

Anotá el RF, el paso, qué esperabas y qué pasó, con una captura.
