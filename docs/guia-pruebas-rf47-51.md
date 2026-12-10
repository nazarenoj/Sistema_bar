# Guía rápida: probar Ventas RF47 a RF51

Revisado el 09/12/2026.

| RF | Qué es | Estado |
|----|--------|--------|
| 47 | Facturar desde varias cajas a la vez | ✅ Funciona (pruebas automáticas, ARCA simulado) |
| 48 | Elegir el lote al vender | ✅ Funciona. Se elige de una lista (v127.1.0) |
| 49 | Cómo se devuelve la plata | ✅ Funciona |
| 50 | Devolución con cambio | ✅ Hecho (v127.0.0) |
| 51 | Gift cards | ✅ Fallas corregidas (v127.0.0) |

Las funciones se activan en **Administración › Usuarios y accesos › Funciones**.

## RF47 · Facturar a la vez

Necesita ARCA en **homologación**.

1. Abrí el sistema en dos navegadores y armá una cuenta en cada uno.
2. Cobrá las dos con factura, una enseguida de la otra.
3. En **Facturación › Comprobantes**: los dos números son seguidos, sin repetir ni saltar.
4. En **Facturación › Numeración** podés usar «Validar numeración con ARCA».

El corte de conexión en mitad de una factura es difícil de provocar a mano. Lo cubren las pruebas: `node --test test/facturacion.test.js`.

## RF48 · Lote en la venta

Activá **Lotes y vencimiento**.

1. **Configuración de stock › Artículos** › en un producto, «Lotes» › marcá «Controla lote y vencimiento».
2. **Stock › + Ingreso**: 10 unidades del lote `A` (vence en 10 días). Otro ingreso: 10 del lote `B` (vence en 40 días).
3. En una mesa, buscá el producto, elegí el lote `B` en la lista y agregá 3. El pedido muestra «Lote B». Cobrá.
4. En **Calidad y trazabilidad › Lotes por vencer** (60 días): `A` = 10, `B` = 7.
5. Vendé 2 dejando «el que vence antes» → baja `A`: queda en 8.
6. Elegí `B` y pedí 20 → no te deja agregarlo y dice cuántos quedan.
7. Bloqueá `A` en **Lotes por vencer** → deja de aparecer en la lista.

## RF49 · Forma de reintegro

Todo desde **Registro de ventas** › abrir la venta › «Anular toda la venta» o «Devolver productos».

| Probá | Tiene que pasar |
|-------|-----------------|
| Venta en efectivo, dejar «Igual que se pagó» | Devuelve en efectivo, sin pedir supervisor |
| Elegir «Todo en Transferencia» | Pide la clave de un supervisor |
| Venta de $2000 pagada $1200 efectivo + $800 transferencia; devolver la mitad | Reparte $600 y $400 |
| «Repartir entre varias formas» con una suma distinta a lo devuelto | Lo rechaza y dice cuánto tiene que sumar |
| Elegir «Todo en Vale» (con Fidelización activa) | Pide supervisor y aparece el vale en **Fidelización › Vales y gift cards** |

Si tenés Finanzas y la caja no tiene saldo suficiente, también pide supervisor.

## RF50 · Devolución con cambio

El cliente trae algo y se lleva otra cosa: paga o recibe solo la diferencia.

1. **Registro de ventas** › abrir la venta › «Cambiar productos».
2. Poné cuántos devuelve y el motivo › «Elegir lo que se lleva».
3. En la ventana que se abre, agregá lo que se lleva y tocá «Cerrar Cuenta».

| El cliente trajo un café de $1000 y se lleva | Tiene que pasar |
|----------------------------------------------|-----------------|
| Una torta de $1500 | Cobra $500 |
| Un jugo de $600 | Muestra «A devolverle $400» |
| Otro café de $1000 | No se cobra ni se devuelve nada |

- Con factura: salen dos comprobantes, la factura de $1500 y la nota de crédito de $1000.
- Devolver la diferencia por una forma distinta de la original pide supervisor.
- Si ARCA falla, el cambio queda hecho y la nota de crédito se reintenta desde **Facturación**.
- Si cerrás la ventana sin cobrar, queda una venta «Cambio» vacía en **Mostrador** y no se devolvió nada.

## RF51 · Gift cards

Activá **Fidelización y vales**. Usá ARCA en homologación o cobrá sin factura.

1. **Productos** › nuevo, tipo «Gift card», precio $5000.
2. Vendela como cualquier producto. Al cobrar aparece el código y el botón «Imprimir gift card».
3. En **Fidelización › Vales y gift cards** está con saldo $5000.
4. Vendé algo de $1000 y pagá con «Vale / Gift card / Puntos» usando ese código → saldo $4000.

| Probá | Tiene que pasar |
|-------|-----------------|
| Facturar una gift card junto con un café | La factura es solo por el café |
| Vender solo una gift card | No se factura |
| Pagar una gift card con otra | Lo rechaza |
| Devolver la venta de una gift card ya usada | Lo rechaza |
| Devolver una sin usar | La anula |
| Mirar **Inicio** | La gift card no suma en las ventas |
| Publicarla en la tienda online | Lo rechaza |

El código se puede volver a imprimir desde **Registro de ventas** › abrir la venta.

Pendiente: el «precio libre» (que el cajero escriba el importe) no está; cada importe es un producto.
