# Antes de pasar a producción

Lista de lo que hay que hacer, en orden, antes de cargar datos reales de un cliente. Cada punto trae una descripción breve (qué es y por qué importa) y una guía corta (cómo se hace). Marcá cada casilla a medida que lo cierres.

Estado de referencia: versión 121.0.0, rama `main`. Todo lo que dice «pendiente» sale de `Pendientes.md`.

Cómo leerla:
- **Bloqueante**: sin esto no se puede abrir.
- **Recomendado**: se puede abrir sin esto, pero hay riesgo.
- **A confirmar**: depende de algo externo que todavía no está resuelto.

---

## 1. Claves y secretos (bloqueante)

- [ ] **Definir `JWT_SECRET` y `CODIGO_PEPPER`, distintas entre sí.**
  `JWT_SECRET` firma las sesiones; `CODIGO_PEPPER` protege PIN, tarjetas, contraseña del correo, credenciales de Mercado Pago y la cadena de auditoría. Si faltan, la app no arranca o usa una sola clave para todo. **Se fijan antes de cargar datos reales y después no se cambian**: lo cifrado con la clave anterior deja de leerse.
  *Guía:* generá cada una con `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` (dos veces) y cargalas en el `.env` o en las variables de entorno del hosting. Guardalas en un gestor de contraseñas fuera del servidor.
- [ ] **Saber qué hacer si se filtran.**
  *Guía:* leé `protocolo-claves-comprometidas.md` y dejá a mano el comando `npm run rotar-claves` (con la app detenida). Si ya hay datos, el cambio de claves es siempre por ese comando, nunca a mano.
- [ ] **Contraseña de MySQL propia y fuerte** (no `root`, no la de pruebas) en `DB_USER` / `DB_PASSWORD`.
- [ ] **`.env` e `instancias.json` fuera del repositorio.** Ya están en `.gitignore`; comprobá que no estén en ninguna copia ni backup compartido. No subas `.env.test_prod`.

## 2. Base de datos (bloqueante)

- [ ] **Confirmar la versión de MySQL/MariaDB del plan de Hostinger** (decisión pendiente del proyecto). El sistema se probó con MySQL 8.0; si el plan trae otra versión, correr `npm test` contra esa versión antes de abrir.
  *Guía:* pedí la versión en el panel de Hostinger y levantá una base igual en local para probar.
- [ ] **Conexión desde la app:** en Hostinger la app se conecta por `DB_HOST=127.0.0.1` (puerto 3306), no por el nombre `srvNNNN.hstgr.io`, que es solo para accesos desde afuera.
- [ ] **Aplicar las migraciones** (la última es la 134).
  *Guía:* arrancar la app las aplica sola; o `npm run migrar`. Las migraciones se pueden repetir sin dañar nada.
- [ ] **Zona horaria:** la app y la base tienen que usar la misma. Si no, los horarios de ventas, turnos y asientos se corren.
- [ ] **La sucursal de prueba actual no se migra.** La base de prueba que existe hoy no pasa a la base única; el cliente arranca con una base nueva y limpia (ver punto 3).

## 3. Alta del cliente (bloqueante)

- [ ] **Crear la instancia del cliente** (su base, el primer administrador y los datos de su empresa).
  *Guía:*
  ```
  npm run alta -- --db chepola_cliente --codigo CODIGO --razon-social "Razón social" --sucursal "Casa central" --cuit 30XXXXXXXXX --perfil cafeteria --registrar
  ```
  El código (2 a 10 letras o números) encabeza el identificador de todos los documentos y **no se puede cambiar después**. Si no pasás `--admin-password`, se genera una y se muestra una sola vez: guardala. El administrador debe cambiarla en su primer ingreso.
- [ ] **Cargar empresas y sucursales** en *Sistema › Sucursales*: razón social y CUIT de cada empresa, y nombre, código y punto de venta de cada sucursal. Dos sucursales del mismo CUIT no pueden repetir punto de venta.
- [ ] **Elegir bien el perfil de rubro** al dar de alta (determina plan de cuentas y funciones iniciales).
- [ ] **Activar solo las funciones que el cliente usa** (facturación, insumos y recetas, Compras, Financiero, Contable, Ventas Online) en *Sistema › Funciones*.

## 4. Facturación electrónica con ARCA (bloqueante si el cliente factura)

- [ ] **Trámites del dueño ante ARCA:** punto de venta de «Factura electrónica – Web Services» y certificado digital de **producción** (el de homologación no sirve). Detalle en `docs/facturacion-electronica.md` y en `CLAUDE.md` (sección ARCA).
- [ ] **Copiar el certificado y la clave** (`.pem` y `.key`) a `certs/<cliente>/` **en el servidor**, nunca en el repositorio. Para empresas adicionales también se copian a mano; la pantalla solo guarda la ruta.
- [ ] **Configurar la empresa** (Sucursales › Empresas › Datos y ARCA): entorno `produccion`, condición de IVA (monotributista o responsable inscripto), rutas del certificado y la clave (`./certs/...`), domicilio comercial, inicio de actividades e ingresos brutos.
- [ ] **Probar la conexión real** sin emitir una factura de verdad.
  *Guía:* `node scripts/test-afip-prod.js` (lee un archivo `.env.test_prod` con los datos de producción; borralo del servidor al terminar). Verifica el acceso a ARCA y el último número autorizado.
- [ ] **Emitir una primera factura de prueba controlada** (un monto mínimo, anotado) y comprobar CAE, QR y PDF.
- [ ] **Constatación de comprobantes recibidos (Compras): pendiente.** No hay cliente real de ARCA; hasta entonces cada comprobante de compra queda «pendiente de constatar». *A confirmar:* hace falta el certificado y las credenciales de producción.

## 5. Cobros online y tienda (solo si el cliente usa Ventas Online)

- [ ] **Mercado Pago con credenciales de producción.** Está probado con una pasarela simulada; **falta probarlo con las credenciales de prueba reales** y recién después pasar a las de producción.
  *Guía:* cargá las credenciales en la configuración de la tienda (se guardan cifradas), hacé pagos de prueba con las tarjetas de prueba de Mercado Pago, configurá el webhook de notificaciones y comprobá que un pago aprobado confirma el pedido.
- [ ] **Revisar la tienda pública** `/tienda/<código>`: horarios, zonas de delivery, costos de envío, medios de pago, textos legales y de arrepentimiento.
- [ ] **Plataformas de delivery: pendiente.** No existe el cliente que habla con cada plataforma; mientras tanto el conector figura desconectado y los envíos quedan en cola. *A confirmar:* hace falta la API, credenciales y el comercio dado de alta en la plataforma.
- [ ] **Límites por IP de la tienda** viven en la memoria del proceso: sirven con **una sola instancia** de la app. Si algún día se corren varias, hay que moverlos a la base.

## 6. Servidor y despliegue (bloqueante)

- [ ] **Variables de entorno de producción:** `NODE_ENV=production`, `PORT`, `DB_*`, `JWT_SECRET`, `CODIGO_PEPPER`, `TICKET_NEGOCIO_NOMBRE`. Opcionales: `LOG_LEVEL`, `INSTANCIAS_FILE`.
- [ ] **Construir el frontend:** `npm run build` (genera `frontend/dist`, que no se versiona; el mismo servidor lo sirve, sin CORS).
- [ ] **Arranque con `npm start`** bajo un gestor que lo reinicie si se cae (el panel de Node.js de Hostinger o similar). Comprobá `GET /health` después de arrancar.
- [ ] **HTTPS obligatorio** (certificado SSL del dominio y redirección a https). Sin eso las contraseñas y las sesiones viajan sin cifrar.
- [ ] **Dominio o subdominio del cliente** apuntando al servidor y listado en `instancias.json` (`hosts`).
- [ ] **Logs:** la carpeta `logs/` crece; definir rotación o limpieza periódica y quién los revisa.
- [ ] **Un solo proceso de la app por cliente** (los trabajos programados de mantenimiento, mora, vencimientos y asientos recurrentes corren dentro de la app; dos procesos los duplicarían).

## 7. Copias de seguridad (bloqueante)

- [ ] **Configurar las copias:** `COPIAS_CLAVE` (cifrado de los archivos; guardala aparte), `COPIAS_DIR` (carpeta, idealmente fuera de la del sistema) y, si se envían a la nube, `COPIAS_NUBE_TOKEN`.
- [ ] **Programar la frecuencia** y comprobar que se generan.
- [ ] **Probar una restauración completa en un entorno aparte** antes de abrir. Una copia que nunca se restauró no es una copia. Recordá que restaurar afecta a todas las sucursales del cliente.
- [ ] **Copia fuera del servidor** (otra ubicación) y copia del `.env` y los certificados.

## 8. Usuarios, permisos y datos iniciales (bloqueante)

- [ ] **Cambiar la contraseña del administrador inicial** y crear a los usuarios reales; dar de baja o no crear los de prueba.
- [ ] **Revisar los roles:** por omisión ven las ventas de todos Administrador, Gerente, Contador y Cajero; Encargado, Administrativo y mozo ven solo las propias. Ajustalo por cliente en *Usuarios › Roles*. Con varias sucursales, asigná el rol por sucursal (lo que toca datos de empresa pide el rol en todas).
- [ ] **Segundo factor** para administradores (*Sistema › Segundo factor*), recomendado.
- [ ] **Carga inicial:** salones y mesas, carta de productos con precios, insumos y recetas (si usa stock), depósitos, cajas y turnos, formas de pago, destinos de cobro, mínimos de reposición, proveedores y clientes.
- [ ] **Precios y excepciones por sucursal:** el precio es uno para todas; si una sucursal difiere, cargarlo al editar el producto.
- [ ] **Correo saliente** (si se envían tickets o avisos): configurarlo y probar un envío.
- [ ] **Cotización automática** (Banco Central) si maneja moneda extranjera: activarla por moneda.
- [ ] **Contabilidad (si se instala):** definir la fecha de inicio, el asiento de apertura y revisar el plan de cuentas del perfil. No es retroactiva.

## 9. Equipos del local (a confirmar)

- [ ] **Prueba de periféricos con el equipo real** (checkpoint B0): lector de códigos, impresora de tickets y comandas, cajón y balanza. Si la balanza no habla por puerto serie, se reabre la decisión de periféricos.
- [ ] **Terminales:** dar de alta cada puesto (mostrador, cocina, mozos) y asociar impresoras y sectores.
- [ ] **Navegador soportado** para impresión y Web Serial/WebUSB (Chrome o Edge) en los equipos del local.

## 10. Pruebas finales antes de abrir (bloqueante)

- [ ] **`npm test` en verde** contra una base descartable con la misma versión de MySQL que producción (nunca contra la base real).
- [ ] **Recorrido manual completo** con `pruebas manuales.md` en el servidor ya desplegado: abrir turno, tomar pedido, cobrar de cada forma, facturar, devolver, anular, cerrar turno, ver informes.
- [ ] **Ensayo con el personal** usando `docs/manual-de-usuario.md`: que cada rol haga sus tareas sin ayuda y anotar dudas.
- [ ] **Limpiar datos de prueba:** pedidos, facturas de homologación y usuarios que se hayan creado durante los ensayos, o mejor, hacerlos sobre una instancia aparte y abrir con la base limpia.

## 11. El día de apertura

- [ ] Copia de seguridad hecha justo antes de abrir.
- [ ] Alguien de soporte disponible durante el primer turno.
- [ ] Revisar `logs/error.log` y las notificaciones del sistema al cerrar el primer día.
- [ ] Controlar el primer cierre de caja y el primer asiento contable contra lo real.

## 12. Después de abrir

- [ ] **Monitoreo:** revisar `GET /health`, el espacio en disco (logs y copias) y los errores.
- [ ] **Actualizaciones:** antes de cada versión, hacer copia y correr las pruebas; subir la versión en `package.json` según la regla MAJOR/MINOR/PATCH.
- [ ] **Rotación periódica de claves** según `protocolo-claves-comprometidas.md` si hubo cualquier sospecha.
- [ ] **Pendientes que siguen abiertos** (no bloquean abrir): cliente de ARCA para constatar comprobantes, plataformas de delivery, servicio de lectura de comprobantes con foto (`FOTO_API_KEY`, se hará con un paquete externo), tablas de la consolidación sin uso (`consolidacion_*`, `paquetes_*`) y los límites aceptados de `Pendientes.md`.

---

## Resumen: lo mínimo para abrir un local que solo vende en salón y mostrador

1. Claves definidas (1) y base con contraseña propia (1, 2).
2. Alta del cliente y carga de empresa y sucursal (3).
3. ARCA en producción probado, si factura (4).
4. App desplegada con HTTPS, build y reinicio automático (6).
5. Copias configuradas y **restauración probada** (7).
6. Usuarios, roles y carta cargados (8).
7. Prueba completa de punta a punta y capacitación (10).

Todo lo de Ventas Online, Compras con constatación, periféricos y Contable se suma cuando el cliente lo active.

> Nota: los puntos de despliegue en Hostinger (panel de Node.js, SSL, versión de MySQL) no están verificados contra el plan real del cliente; confirmalos al contratarlo.
