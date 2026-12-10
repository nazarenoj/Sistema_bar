# Guía de pruebas manuales: Stock

Revisada el 10/12/2026 (versión 127.2.1). Cubre Stock RF01 a RF42 (el RF34 fue reemplazado y no existe).

Seguila en orden: cada parte usa los datos que cargaste antes. Marcá la casilla cuando el resultado coincida.

## Antes de empezar

1. Prendé MySQL y arrancá el sistema: `npm run dev:all`.
2. Entrá como administrador.
3. En **Usuarios y accesos › Funciones**, activá las de la parte que vayas a probar:

| Parte | Funciones |
|-------|-----------|
| 1 a 3 | Ninguna extra. Para «agotados automáticos»: Pantalla de cocina y barra. Para reposición: Reposición automática sugerida |
| 4 Lotes y series | Lotes y vencimiento · Trazabilidad y retiro de lote · Control de números de serie |
| 5 Producción | Tandas, rendimiento, ficha técnica y costeo |
| 6 Venta | Modificadores y opciones del producto · Alérgenos derivados por receta |
| 7 Calidad y otros | Registro de temperaturas · Etiquetas · App móvil de inventario · Tablero de indicadores |

Los datos de prueba quedan en tu base. Si tenés datos reales, hacé antes una copia en **Copias de seguridad**.

El descuento de stock al vender puede tardar unos segundos: si no lo ves, recargá.

---

## 1. Lo básico

### 1.1 Insumos y presentaciones (RF01, RF02)
1. En **Insumos**, creá `Leche` (litros) y `Café molido` (kg), sin stock.
2. Editá uno y creá otro de más para borrarlo.
3. En **Configuración de stock › Presentaciones**, creá `Caja x12` para Leche: 12 unidades base, se usa en Compra.

- [ ] El alta, la edición y la baja se guardan.

### 1.2 Ingresos (RF04)
En **Stock**, tocá **+ Ingreso** (motivo Compra):

| Ítem | Presentación | Cantidad | Costo unitario |
|------|--------------|----------|----------------|
| Leche | Unidad base | 10 | 1000 |
| Leche | Caja x12 | 1 | (vacío) |
| Café molido | Unidad base | 1 | 20000 |

- [ ] Leche queda en **22** y Café molido en **1**.
- [ ] El botón **Kardex** de Leche muestra los dos ingresos.

### 1.3 Receta y descuento por venta (RF09, RF07)
1. En **Productos**, creá `Café con leche`, tipo **Elaborado**.
2. En **Configuración de stock › Artículos**, en esa fila tocá **Receta**: Leche `0,2` y Café molido `0,02`.
3. Vendé 2 y cobrá.

- [ ] Leche queda en **21,6** y Café molido en **0,96**.
- [ ] En **Versiones** aparece la receta.
- [ ] Agregá `10` en **Merma %** del café y vendé otro: descuenta un poco más de 0,02.

### 1.4 Devoluciones (RF08)
1. Creá el producto `Alfajor` (Estándar) e ingresá 10 a costo 500.
2. Vendé 3 (queda en 7).
3. En **Registro de ventas**, abrí la venta › **Devolver productos**: 1 unidad, Mercadería **Vuelve al stock**.
4. Devolvé otra, con **Se da de baja (merma)**.

- [ ] Después del paso 3 queda en **8**.
- [ ] Después del paso 4 sigue en **8**.

### 1.5 Egresos (RF12)
En **Stock › − Egreso**, con Alfajor:
1. Motivo **Consumo interno**, cantidad 1.
2. Motivo **Rotura**, cantidad 1, sin observación. Después repetilo con observación.

- [ ] El consumo interno deja **7**.
- [ ] La rotura sin observación se rechaza; con observación deja **6**.
- [ ] La rotura aparece en **Inventario › Mermas**.

---

## 2. Control y avisos

### 2.1 Última unidad (RF36)
1. En **Configuración de stock › Artículos**, Alfajor › **Control**: destildá «Permite vender sin stock».
2. Intentá agregar 7 a un pedido.
3. Dejá 1 solo y tratá de venderlo desde dos navegadores.

- [ ] Pedir 7 dice «Sin disponible».
- [ ] La última unidad la vende solo una de las dos cajas.

Al terminar, volvé a dejar el stock en 6 con un ingreso.

### 2.2 Stock mínimo (RF16)
1. En **Configuración de stock › Insumos**, Leche › **Control y mínimos**: mínimo `25` en el depósito principal.
2. Registrá un egreso de 1 litro.

- [ ] Llega un aviso en **Notificaciones** (puede tardar unos minutos).

### 2.3 Agotados automáticos (RF32)
1. Sacá con un egreso toda la Leche.
2. Agregá un Café con leche a un pedido.
3. Volvé a ingresar 20 litros.

- [ ] Avisa que figura sin existencias, pero **deja venderlo**.
- [ ] Después del ingreso, el aviso desaparece.

---

## 3. Depósitos, inventario e informes

### 3.1 Depósitos y sectores (RF03)
1. En **Configuración de stock › Depósitos**, creá `Barra`.
2. En **Sectores de comanda**, creá `Barra`.
3. En **Sectores**, a ese sector asignale el depósito Barra.
4. En **Productos**, poné el sector Barra a Café con leche.

### 3.2 Transferencias (RF13)
En **Inventario › Transferencias › Transferir**: del principal a Barra, 5 litros de Leche.

- [ ] En **Stock** baja 5 en el principal y aparecen 5 en Barra.
- [ ] Vendé un Café con leche: baja **0,2 de Barra**, no del principal (RF03).

### 3.3 Toma de inventario (RF14)
1. En **Inventario › Tomas de inventario › Nueva toma general**, en «Solo estos ítems» elegí Alfajor.
2. **Cargar conteo**: 2 unidades menos de las que figuran.
3. **Aprobar**.

- [ ] En **Stock**, Alfajor queda con la cantidad contada.
- [ ] El Kardex muestra el ajuste.

### 3.4 Valuación (RF17)
1. Creá el insumo `Azúcar`. Ingresá 10 a costo 100 y después 10 a costo 200.
2. Mirá **Stock › Valorizado**.
3. Hacé un egreso de 10.

- [ ] Con método **Promedio ponderado**, Azúcar vale **$3000** y después del egreso **$1500**.

El método se cambia en **Configuración de stock › Valuación**.

### 3.5 Informes (RF18, RF35)
- [ ] En **Stock**, los filtros por depósito y tipo funcionan.
- [ ] Desde **Kardex**, las descargas CSV, XLSX y PDF coinciden con la pantalla.
- [ ] En **Inventario › Diferencias**, **+ Revisar ahora** dice «todo coincide» si todo se descontó bien.

### 3.6 Reposición sugerida (RF29)
1. En **Configuración de stock › Insumos**, Leche › **Reposición**: stock de seguridad 5, plazo 3 días, cubrir 7 días.
2. Mirá **Stock › Reposición**.

- [ ] Sugiere una cantidad acorde a lo que vendiste. Con pocos días de ventas puede sugerir muy poco.

---

## 4. Lotes y series

### 4.1 Lotes y vencimiento (RF20)
1. Creá el producto `Yogur`. En **Configuración de stock › Artículos** › **Lotes**, marcá «Controla lote y vencimiento».
2. En **Stock › + Ingreso**: 10 del lote `A` (vence en 10 días) y 10 del lote `B` (vence en 40).
3. Vendé 2 dejando el lote en «el que vence antes».
4. Vendé 3 eligiendo `B` en la lista.
5. Intentá agregar 20 del lote `B`.

- [ ] En **Stock › Vencimientos** (60 días) quedan `A` = **8** y `B` = **7**.
- [ ] El pedido muestra «Lote B».
- [ ] Pedir 20 se rechaza al agregarlo.

6. Ingresá 5 del lote `C` con vencimiento hoy. En **Calidad y trazabilidad › Lotes por vencer**, tocá **Dar de baja lo vencido hoy**.

- [ ] `C` queda en 0 y aparece en **Inventario › Mermas**.

### 4.2 Trazabilidad y retiro (RF21, RF42)
1. En **Calidad y trazabilidad › Buscar lote**, elegí Yogur.
2. En `B`, tocá **Dónde se usó**.
3. Tocá **Retirar** y escribí un motivo.
4. En **Retiros**, tocá **Ver**; marcá una línea como **Avisado** y como **Recuperado** (1 unidad).
5. Tocá **Liberar**.

- [ ] «Dónde se usó» muestra la venta del paso 4.1.
- [ ] Con el retiro abierto, `B` no aparece en la lista al vender.
- [ ] Al liberar, vuelve a aparecer.

### 4.3 Números de serie (RF26, RF41, RF37)
1. Creá el producto `Molinillo`, tipo **Con número de serie**.
2. En **Calidad y trazabilidad › Series › Ingresar series**: `SN1`, `SN2`, `SN3`.
3. Vendé `SN1`. Intentá venderlo otra vez.
4. En **Series**, dá de baja `SN2` con un motivo.
5. En **Historial de series**, elegí Molinillo y abrí el **Historial** de `SN1`.
6. En **Configuración de stock › Artículos**, tocá **Quitar series**.

- [ ] La segunda venta de `SN1` se rechaza.
- [ ] El historial muestra ingreso, venta y garantía.
- [ ] Al quitar series conserva el stock y el costo.

---

## 5. Producción (RF10, RF11, RF23, RF24)

1. Creá el insumo `Harina` (kg) e ingresá 5 a costo 1000.
2. Creá el producto `Budín` (Elaborado) con receta: Harina `0,1`.
3. En **Configuración de stock › Artículos**, Budín › **Producción**: «Antes (producción previa)».
4. En **Producción › Órdenes › Nueva orden**: Budín, cantidad 10.
5. **Confirmar**: producido 10, peso crudo 2, peso final 1,8.
6. Vendé 1 Budín.

- [ ] Al confirmar: Harina queda en **4** y Budín en **10**.
- [ ] Al vender: Budín queda en **9** y Harina sigue en **4**.
- [ ] En **Producción › Informe** aparecen el rendimiento y la merma de cocción.
- [ ] En **Artículos › Ficha técnica**, el costo es **$100** por unidad.

Probá además **Consumos reales** en una orden sin confirmar: si cargás más harina, descuenta esa cantidad.

---

## 6. Al vender

### 6.1 Venta por porción (RF30)
1. Creá `Torta`, tipo **Fraccionable**, 8 porciones por unidad. Ingresá 2.
2. Vendé 1 porción.

- [ ] Queda en **1,875**.

### 6.2 Sustitutos de modificadores (RF31)
1. Creá el insumo `Leche de almendras` e ingresá 5.
2. En **Carta y modificadores**, creá la opción `Almendras` para Café con leche.
3. En **Configuración de stock › Sustitutos**, esa opción › **Insumos**: Sustituir Leche `0,2` por Leche de almendras `0,2`.
4. Vendé un Café con leche con Almendras.

- [ ] Baja la leche de almendras y **no** la común.

### 6.3 Envases (RF38)
1. Creá el insumo `Vaso` e ingresá 50.
2. En **Configuración de stock › Envases**: Café con leche, modalidad **Para llevar**, 1 Vaso.
3. Vendé uno para llevar y otro en mesa.

- [ ] Los vasos quedan en **49**.

### 6.4 Alérgenos (RF22, RF39)
1. En **Alérgenos por artículo**, a Leche tocá **Declarar** y marcá lácteos.
2. Buscá Café con leche en un pedido.

- [ ] Muestra que contiene lácteos, heredado de la receta.
- [ ] Un combo que lo incluya junta los alérgenos de todo.

---

## 7. Calidad y otros

### 7.1 Temperaturas (RF25)
1. En **Calidad y trazabilidad › Puntos de temperatura › Nuevo punto**: heladera, de 0 a 5 °C.
2. **Registrar** 10 °C.
3. En **Registros de temperatura**, cargá la **Acción correctiva**.
4. En **Listas de control**, creá una y **Completar** dejando un ítem sin cumplir.

- [ ] Los 10 °C generan un aviso.
- [ ] Un control sin cumplir pide observación.

### 7.2 Etiquetas (RF27)
1. En **Configuración de stock › Plantillas de etiqueta**, creá una de góndola.
2. En **Calidad y trazabilidad › Etiquetas por artículo**, generá la de **Góndola** de Alfajor.
3. Cambiale el precio al Alfajor.

- [ ] La etiqueta sale con nombre y precio.
- [ ] Alfajor aparece en **Etiquetas desactualizadas**.

### 7.3 Desde el celular (RF28)
1. Abrí **Inventario › Desde el celular**.
2. Buscá Alfajor, registrá una merma y cargá un conteo en una toma abierta.
3. Cortá la conexión.

- [ ] La merma y el conteo se reflejan en **Stock**.
- [ ] Sin conexión avisa y no deja registrar.

### 7.4 Indicadores (RF33)
- [ ] En **Inicio**, las mermas, el rendimiento y los vencimientos coinciden con lo que hiciste.

---

## 8. Con otros módulos

| RF | Qué probar | Resultado esperado | Necesita |
|----|------------|--------------------|----------|
| 05 | **Ingreso por foto** › Subir comprobante › Revisar › Cargar datos › asociar artículos › Confirmar ingreso | Sube el stock | Sin servicio de lectura, los datos se cargan a mano |
| 06 | Cargá una factura en **Comprobantes de compra** › **Vincular ingreso** | El ingreso queda como facturado, con su proveedor | Módulo Compras |
| 15 | Comprá en la tienda (`/tienda/<código>`) sin pagar | Sube «Comprometido» en **Stock** y se libera al vencer | Tienda online configurada |
| 19 | Vendé y comprá lo mismo | Ventas y Compras muestran la misma disponibilidad y costo | Módulo Compras |
| 40 | En **Stock › Kardex**, anotá el «N.º de ingreso». Cargalo en **Proveedores › Devoluciones a proveedor › Devolución** | Sale el stock al costo de ese ingreso | Un ingreso con stock sin consumir |

---

## Fallas conocidas

- **Pedido desde el celular:** no deja elegir lote; sale siempre el que vence antes.

## Si algo no coincide

Anotá: el número de la prueba, qué hiciste, qué esperabas y qué pasó, con una captura.
