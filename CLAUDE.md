# Proyecto: Sistema de Gestión para Cafetería

## Contexto del negocio
Producto para **vender a múltiples clientes** del rubro cafetería y producción de alimentos, de
distintos tamaños (incluye empresas más grandes, con varias sucursales y varios usuarios con
permisos distintos). Ya no es un sistema a medida para una sola cafetería: el código se diseña para
que dar de alta un cliente nuevo sea fácil y no requiera tocar código.

Origen: el sistema nació para una cafetería local (2 usuarios, una sucursal). Esa operación sigue
siendo el primer cliente y el piloto.

## Estado actual (qué existe hoy)
Mesas/salones/sillas, pedidos y cierre de cuenta con método de pago, carta de productos, insumos y
recetas (descuento de stock al cerrar), facturación electrónica ARCA/AFIP con CAE (A/B/C, PDF y QR),
tickets, historial paginado con gráficos y reportes (CSV/Excel/PDF/JSON), usuarios con sesiones, terminales, roles y
permisos reales, auditoría, funciones activables y varias instancias en la misma app (plataforma de la
Fase A completa, v6.0.0). Los módulos Ventas, Usuarios, Stock y Clientes están hechos (Fases A a F) y
**Financiero** también (Fase G de `plan-checkpoints-opcionales.md`, v72.0.0): cajas y cuentas, turnos de caja
con arqueo, cierre y reapertura, destinos de cobro, transferencias, acreditaciones y liquidaciones, gastos,
cheques, conciliación bancaria, flujo de fondos, moneda extranjera e informes. **Compras** también (Fase H,
v81.0.0): proveedores, comprobantes, vínculo con Stock, cuenta corriente, órdenes de pago y retenciones, listas y
costo de reposición, pedidos y pedido sugerido, Libro IVA y controles contra ARCA, devoluciones e informes (por API,
sin pantallas todavía). **Ventas Online** también (Fase I, v92.0.0): tienda pública bajo `/tienda/<código>`, catálogo y precios,
carrito, cupones y cuentas, checkout con reserva de stock, pagos por Mercado Pago, envíos propios y pedidos programados, gestión de
pedidos, facturación y pesaje, cancelaciones y arrepentimiento, plataformas, reservas, informes e indicadores (por API, sin pantallas). **Contable** también (Fase J, v100.0.0): plan de cuentas
por perfil de rubro, inicio de la contabilidad, ejercicios y períodos, reglas de imputación, asientos automáticos (individuales o resumidos), manuales y recurrentes, pendientes de imputar, libros
y balance, conceptos del rubro, controles cruzados y asiento de apertura, cierre de ejercicio, revaluación, exportación con plantillas (por API, sin pantallas).
Con esto termina el plan de módulos de `plan-checkpoints-opcionales.md`. Lo que quedó diferido está en `Pendientes.md`.

## Dirección del producto
- **Plan de referencia**: `plan-tecnico-desarrollo.md` (basado en los SPECS 00 a 08 y Anexos). Es la
  visión a largo plazo; no todo se implementa de golpe. Se avanza por fases y lo que ya existe se
  evoluciona, no se tira.
- **Cada cliente tiene su propio servidor y su propia base de datos** (usuarios, configuración y
  credenciales ARCA propios). Nada de datos de varios clientes mezclados en las mismas tablas.
- **Funciones activables por cliente**: lo que no todos usan (facturación, insumos/recetas, etc.) se
  prende o apaga por configuración, no con ramas de código por cliente.
- **Sin código específico de un cliente**: diferencias de precios, rubros, puntos de venta, textos o
  logos van en configuración/datos, nunca hardcodeadas.
- **Permisos reales por rol** pasan a ser necesarios (clientes grandes). El campo `rol` ya existe.
- **Multi-sucursal** pasa a estar en alcance (antes estaba descartado).
- Agregar un cliente debería ser un proceso repetible (script/comando de alta), no manual.

## Decisiones técnicas tomadas
- **Hosting**: Hostinger.
- **Un servidor y una base de datos por cliente** (decidido el 2026-12-04; reemplaza «una base por
  instancia» y Usuarios RN22, RN41, RN79 y RF20): dentro de la base hay **Empresa (CUIT) → Sucursal**
  y puede haber varios CUIT. Son compartidos los usuarios (con rol por sucursal), la carta, la ficha de
  clientes y de proveedores y la configuración general; son por CUIT las cuentas corrientes, puntos y
  vales, bancos, compras, contabilidad, ARCA y la tienda online (una por CUIT, el comprador elige
  sucursal); son por sucursal salones, ventas, stock, cajas y puntos de venta. El precio es uno para
  todas, con excepciones por sucursal. La clasificación tabla por tabla está en `src/sucursales/tablas.js`
  (explicada en `docs/clasificacion-tablas.md`): **toda tabla nueva se declara ahí**.
  **Se implementa por etapas; están hechas la Etapa 0** (documentos y clasificación), **la Etapa 1**
  (cimientos, v111.0.0), **la Etapa 2** (ventas y facturación, v112.0.0), **la Etapa 3** (stock,
  v113.0.0), **la Etapa 4** (financiero, v114.0.0), **la Etapa 5** (clientes y compras, v115.0.0), **la Etapa 6** (contable, v116.0.0), **la Etapa 7** (tienda online, v117.0.0) **y la Etapa 8** (cierre, v118.0.0): la plataforma, el salón, los pedidos, la cocina,
  las ventas, las devoluciones, la facturación, las reservas, el stock, el financiero, los clientes, las
  compras, la contabilidad y la tienda online distinguen sucursal o empresa. La tienda es una por empresa (configuración, páginas, catálogo publicado, cuentas, carritos, cupones, cobros y reintegros); el comprador elige la sucursal (cabecera `X-Sucursal`) y los pedidos, la disponibilidad, las zonas, los conectores y las reservas son de ella. La contabilidad es de la
  empresa (plan, ejercicios, períodos, reglas, libros) y cada asiento, pendiente y modelo recurrente lleva
  la sucursal; las plantillas de exportación son del cliente. Las fichas de clientes y
  proveedores son compartidas; cuentas corrientes, fidelización, comprobantes de compra, órdenes de pago,
  IVA, costos de reposición y la configuración de Compras son de la empresa; recibos, pedidos y
  devoluciones a proveedor son de la sucursal. En financiero las cajas, los turnos,
  los destinos de cobro y los gastos son de la sucursal, y los bancos, billeteras, procesadores, la
  configuración, los cheques, las divisas y las plataformas son de la empresa (`cuentaVisible` en
  `src/financiero/comun.js`). La existencia de una sucursal es la suma de los movimientos de sus depósitos
  (`src/stock/saldoSucursal.js`); `productos.stock` e `insumos.stock` son el total del cliente. ARCA es de la empresa
  (`empresas.arca`) y el punto de venta de la sucursal (`sucursales.punto_venta`); empresas y sucursales se
  cargan en Sistema › Sucursales (`src/models/sucursalModel.js`; la empresa 1 toma lo de la instancia mientras
  no tenga datos propios, y los certificados se copian a mano en `certs/` del servidor). Lo que una sucursal cambia de la carta compartida va en
  `producto_sucursal` y `sucursal_exclusiones` (`src/models/productoSucursalModel.js`). La sucursal viaja en `src/sucursales/contexto.js` y sin ella en contexto, habiendo más
  de una, la operación falla; los roles por sucursal van en `usuario_roles_sucursal`, y las acciones que
  puede dar un rol de sucursal son `DE_SUCURSAL` en el catálogo de permisos. Toda ruta nueva se prueba contra dos
  sucursales en `test/sucursales_separacion.test.js`, y toda alta en una tabla con sucursal o empresa la
  indica. El filtro «sucursal / todas» (`conSucursales`) está en el registro de ventas, el inventario
  valorizado y los saldos de cajas. Las etapas fueron: 1 cimientos (empresas,
  sucursales, contexto, rol por sucursal, ID_Global con el código de sucursal, pruebas de que no se
  mezclan datos) · 2 ventas y facturación · 3 stock · 4 financiero · 5 clientes y compras ·
  6 contable · 7 tienda online · 8 cierre (pantallas, informes «sucursal / todas», quitar
  consolidación y alta de sucursal como base). Quedan fuera las transferencias de stock entre
  sucursales, las operaciones entre sociedades y el balance conjunto de varios CUIT.
- **Motor**: se queda en **MySQL** (Hostinger no ofrece PostgreSQL fuera de un VPS). Mantener el SQL
  simple y concentrado en `src/models` para poder migrar a PostgreSQL más adelante. Dinero siempre
  `DECIMAL`, nunca flotantes. Los scripts de migración deben ser idempotentes (`IF NOT EXISTS`),
  porque el DDL de MySQL no es transaccional.
- **Evolutivo, no reescritura**: se evoluciona el código actual en lugar de rehacerlo según el plan
  (TypeScript/NestJS). TypeScript, si se usa, se suma de a poco. Se reconsidera solo si un módulo
  se vuelve inmanejable.
- **Tienda online**: se publica como **subruta** (`<dominio>/<codigo-de-la-tienda>`), sin dominio
  propio.
- **Módulos opcionales**: Contable se puede instalar en cualquier momento, como los demás, pero
  sin contabilidad retroactiva (parte de su fecha de inicio, con asiento de apertura). Ventas
  Online cobra con Mercado Pago y no integra transportistas (retiro y delivery propio).
- **ID_Global** de todo documento: `<CODIGO_INSTANCIA>-<ULID>`, con la hora del servidor, columna
  `id_global` única. Ninguna integración, mensaje ni clave de idempotencia usa el id interno
  autoincremental ni el número visible (que puede repetirse tras restaurar una copia).
- **Periféricos desde el navegador** (sin instalar nada en el local): lector de códigos como
  teclado USB; impresoras de tickets y comandas por una cola de impresión que consume la terminal
  a la que pertenecen (Web Serial/WebUSB con ESC/POS, o impresión silenciosa del navegador de
  respaldo); cajón por el pulso de la impresora; balanza por Web Serial con lectura estable, y
  peso manual con permiso como respaldo. Detalle en `plan-checkpoints.md`.
- **Llamadas entre módulos que fallan**: la lista cerrada y la política de falla de cada una
  (cerrar, abrir con autorización o degradar) están en el Anexo B.5 del índice de SPECS y en
  `plan-checkpoints.md`; una llamada que no figura ahí no puede existir.
- **Migraciones**: el esquema vive en `database/migraciones/NNN_*.sql` y lo aplica
  `src/db/migrador.js` (al arrancar la app, con `npm run migrar` o con `npm run alta` para una
  instancia nueva). Una migración ya aplicada no se edita: los cambios van en una migración nueva,
  y como el DDL de MySQL no es transaccional, cada archivo tiene que poder re-ejecutarse (ver el
  patrón de la 002). `database/legacy/` es solo historia.
- **Pruebas**: `npm test` (node:test) corre contra un MySQL/MariaDB local descartable, con las
  variables `DB_HOST`, `DB_USER`, `DB_PASSWORD` y `DB_PORT`; crea y borra su propia base y se niega a
  correr contra un servidor remoto salvo `TEST_PERMITIR_REMOTO=1`.
- **Instancias**: cada cliente es una instancia (su propia base); las sucursales son filas dentro de ella. `instancias.json` (no se
  versiona; ejemplo en `instancias.example.json`) las lista con su código, base, direcciones web y datos de
  ARCA; sin archivo hay una sola instancia `DEFAULT` con el `.env`. La app resuelve la instancia de cada
  request (cabecera `X-Instancia` o dirección web) y los modelos usan `pool` sin saber de instancias
  (`src/instancias/registro.js`). Alta: `npm run alta -- ... --registrar`. La consolidación en Casa Central
  y el alta de sucursales como bases se quitaron (sus tablas quedan, sin uso). La app nunca borra bases.
- **Plataforma (Fase A)**: permisos por rol con `requierePermiso(accion)` (catálogo en
  `src/permisos/catalogo.js`; las acciones nuevas de cada módulo se suman ahí y en una migración con
  los niveles de cada rol), auditoría encadenada con `auditar(req, ...)`, funciones activables
  (`src/funciones/catalogo.js`, estado en la base), módulos y llamadas entre módulos
  (`src/modulos/`: solo por `llamar(n, ...)` o por un puerto), mensajería entre módulos
  (`src/mensajeria/`: `publicar` dentro de la transacción del documento y un receptor idempotente),
  reservas con vencimiento (`src/reservas/`), idempotencia por `X-ID-Solicitud` y notificaciones. La
  prueba `test/arquitectura.test.js` rechaza cruces de capas que no estén en el registro.
- **Arranque limpio de datos**: esquema nuevo desde cero (migración `001`), sin migrar pedidos ni
  facturas del cliente actual. Los scripts viejos de `database/` pasan a `database/legacy/`.
- **Cotización automática** (Usuarios RF22): la única fuente es el Banco Central (un solo valor:
  comprador igual a vendedor), activable por moneda y solo si el Banco la publica. No hay fuentes
  configurables.
- **Mensajería entre módulos**: bandeja de salida en la misma base, con un trabajador dentro de la
  misma app, sin broker externo.

## Alcance y prioridad
Se desarrollan **en su totalidad**, según `SPECS/`, estos módulos y en este orden de importancia:
**Ventas, Usuarios y Auditoría, Stock, Clientes y CC** (Fases A a F, hechas). Después se
desarrollan, en este orden, **Financiero, Compras, Ventas Online y Contable** (Fases G a J);
mientras un módulo no esté instalado se trata como puerto con implementación nula (la venta
funciona igual sin él). El plan de trabajo, con checkpoints y criterios de aceptación, está en
`plan-checkpoints.md` (Fases A a F) y `plan-checkpoints-opcionales.md` (Fases G a J); son la
referencia para saber qué sigue. Los SPECS están en `SPECS/`
(`00-indice-y-decisiones.md` trae el catálogo de funciones, los perfiles de rubro, las capas, los
puertos, los eventos y la lista cerrada de llamadas entre módulos). Los números RF/RN/EX nunca se
renumeran: se citan siempre por módulo y número (ej. `Ventas RN12`).

## Decisiones técnicas pendientes (no asumir, consultar antes)
- Versión exacta de MySQL/MariaDB del plan de Hostinger.
- Prueba de campo de los periféricos con el equipo real del cliente piloto (checkpoint B0): si la
  balanza no habla por puerto serie, se reabre la decisión de periféricos.

## Stack tecnológico (actual)
- **Backend**: Node.js
- **Frontend**: React
- **Base de datos**: MySQL
- **Hosting**: Hostinger
- Desarrollo asistido por Claude Code (sin equipo adicional)

## Versionado del sistema
El sistema usa un único número de versión `MAJOR.MINOR.PATCH`, arrancando en **1.0.0**. No es
semver estándar (no indica compatibilidad hacia atrás): cada posición identifica qué capa cambió.

- **MAJOR** (primer número): cambios en la base de datos — esquema, migraciones, cualquier script
  en `database/*.sql` (`ALTER TABLE`, tabla nueva, columna nueva, índice nuevo, etc.).
- **MINOR** (segundo número): cambios en el backend (Node.js: `src/controllers`, `src/models`,
  `src/services`, `src/routes`, `src/middleware`) que NO tocan el esquema de la base de datos.
- **PATCH** (tercer número): cambios en el frontend (React, `frontend/src`) que no tocan backend
  ni base de datos.

Reglas:
- Subir un número más significativo reinicia los de la derecha a 0 (ej: un cambio de base de
  datos lleva 1.3.7 → 2.0.0, no 2.3.7).
- Si un cambio toca más de una capa a la vez (ej: una migración nueva + el endpoint que la usa),
  se sube el número de la capa más significativa involucrada — en ese ejemplo, MAJOR, porque
  incluye base de datos.
- La versión vive en el campo `"version"` de `package.json` (raíz del repo); `frontend/package.json`
  se mantiene igual a ese mismo número por consistencia, aunque no se lee de ahí en tiempo de
  ejecución. El backend expone ese valor en `GET /api` y `GET /health` (leído directo de
  `package.json`, no hardcodeado).
- Cada vez que se haga un cambio que corresponda a una de estas categorías, hay que actualizar
  `package.json` (raíz) como parte del mismo commit.


## Frontend
-Proposito y audiencia: Debe ser amigable e intuitiva, pensada para personas sin experiencia, debe transmitir orden
-Tono:Tradicional y contraste medio
-Fuentes:una fuente de letra clara y legible, una mas imponente para titulares
-Colores:colores neutros calidos con un color de acento que destaque
-Filosofia de movimiento: contenido,con salidas rapidas.
