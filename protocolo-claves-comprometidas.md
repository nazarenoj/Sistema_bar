# Protocolo: claves comprometidas

Qué hacer si se filtran `JWT_SECRET`, `CODIGO_PEPPER`, el archivo `.env`, la base de datos o el servidor de un cliente.
Lo ejecuta quien administra el servidor. Requiere el sistema en la versión 110.14.0 o posterior.

## 1. Qué protege cada clave

| Clave | Para qué sirve | Si se filtra |
|---|---|---|
| `JWT_SECRET` | Firma las sesiones del sistema y de las cuentas de la tienda online | Se pueden fabricar ingresos de clientes de la tienda y tomar sesiones abiertas del sistema |
| `CODIGO_PEPPER` | PIN y tarjetas, contraseña del correo, firma de consolidación, cadena de auditoría | Con la base: se adivinan los PIN, se lee la contraseña del correo, se pueden falsificar paquetes de sucursales y, con permiso de escritura, reescribir la auditoría |

Si `CODIGO_PEPPER` no está definido, `JWT_SECRET` cumple las dos funciones.

## 2. Qué hacer según lo que se filtró

| Se filtró | Hacer |
|---|---|
| Solo `JWT_SECRET`, y `CODIGO_PEPPER` es otro | Sección 3 |
| `CODIGO_PEPPER` | Secciones 4 y 5 |
| `JWT_SECRET` sin `CODIGO_PEPPER` definido | Secciones 4 y 5 |
| El `.env` o `instancias.json` | Secciones 4, 5 y 6 completas |
| La base de datos, una copia de seguridad junto con su clave, o el servidor | Secciones 4, 5 y 6 completas |

Ante la duda, tratarlo como el caso más grave.

## 3. Solo `JWT_SECRET`

1. Generar una clave nueva:
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. Reemplazar `JWT_SECRET` en `.env`. No tocar `CODIGO_PEPPER`.
3. Reiniciar la aplicación.

Todos vuelven a ingresar, incluidos los clientes de la tienda. Las sesiones viejas que sigan figurando se pueden cerrar en **Usuarios y accesos › Sesiones abiertas**.

## 4. Contener y guardar evidencia

Antes de cambiar nada:

1. **Detener la aplicación.**
2. Si se filtró el `.env`, la base o el servidor: **cambiar la contraseña de MySQL** (en MySQL o en el panel del hosting) y actualizar `DB_PASSWORD` en `.env` y `dbPassword` en `instancias.json`, si está.
3. Si se comprometió el servidor: cambiar las contraseñas del hosting y las claves SSH, y volver a instalar la aplicación desde el repositorio.
4. **Guardar una foto del estado**, fuera del servidor: `.env`, `instancias.json`, la carpeta `logs/` y un volcado de todas las bases:
   ```
   mysqldump -u <usuario> -p --triggers --routines --databases <base1> <base2> > evidencia.sql
   ```
5. Anotar fecha y hora en que se detectó y desde cuándo pudo estar expuesto.

Esa foto contiene secretos: guardarla cifrada.

## 5. Rotar las claves

1. Generar **dos** claves nuevas (correr dos veces el comando de la sección 3).
2. Editar `.env`:
   ```
   CODIGO_PEPPER_ANTERIORES=<el CODIGO_PEPPER viejo, o el JWT_SECRET viejo si no había pepper>
   CODIGO_PEPPER=<clave nueva 1>
   JWT_SECRET=<clave nueva 2>
   ```
   Si ya había claves en `CODIGO_PEPPER_ANTERIORES`, agregar la vieja **al final**, separada por coma. Si las variables se definen en el panel del hosting, cambiarlas ahí y verificar que el comando las vea.
3. Con la aplicación detenida, en la carpeta del sistema:
   ```
   npm run rotar-claves
   ```
4. **Guardar la salida**: lista por sucursal los usuarios que se quedaron sin PIN o tarjeta.
5. Iniciar la aplicación.

### Qué hace el comando
En todas las instancias de `instancias.json`:

- borra todos los PIN y códigos de tarjeta;
- vuelve a cifrar la contraseña del correo con la clave nueva;
- genera una clave de firma de consolidación nueva en las sucursales;
- agrega a la auditoría el evento `rotar_claves`, que sella el historial con la clave nueva.

### Si el comando falla

| Mensaje | Causa y solución |
|---|---|
| `Falta CODIGO_PEPPER_ANTERIORES` | Cargar la clave vieja |
| `CODIGO_PEPPER y JWT_SECRET tienen que ser distintas` | Generar otra |
| `Una clave anterior no se puede volver a usar` | Generar claves nuevas |
| `La auditoría no cierra en: …` | No se cambió nada. Revisar que la clave anterior esté bien copiada (y el orden, si hay varias). Si está bien, **la auditoría fue alterada**: confirmar que la foto de la sección 4 está guardada y recién entonces usar `npm run rotar-claves -- --forzar` |
| Se corta a la mitad (por ejemplo, se cae MySQL) | Volver a correrlo: las instancias ya hechas se saltean |

## 6. Lo que el comando no hace

Aplicar lo que corresponda según lo filtrado.

| Qué | Cómo |
|---|---|
| Contraseñas de usuarios (si se filtró la base) | **Usuarios y accesos › Usuarios › Restablecer clave** a cada uno: obliga a cambiarla y cierra sus sesiones. Cada Administrador cambia también la propia |
| Contraseñas de clientes de la tienda | No hay cambio masivo: avisarles que usen «Recuperar contraseña» |
| Segundo factor (si se filtró la base: se guarda sin cifrar) | Solo por API, ver abajo. Cada usuario lo vuelve a enlazar en **Administración › Verificación en dos pasos** |
| Correo | Cambiar la contraseña en el proveedor y cargarla en **Sistema › Correo**; enviar una prueba |
| Mercado Pago (se guarda sin cifrar) | Renovar el access token y la clave de los avisos en el panel de Mercado Pago y cargarlos en **Ventas Online › Pasarela (Mercado Pago)** |
| ARCA (si se filtró el servidor o la carpeta de certificados) | Revocar el certificado en ARCA, generar clave y certificado nuevos y reemplazar los archivos de `AFIP_CERT_PATH` / `AFIP_KEY_PATH` (o `afip` en `instancias.json`) |
| Clave de las copias (`COPIAS_CLAVE`, `COPIAS_CLAVE_<CODIGO>`) | Cambiarla en `.env`, registrarla en cada sucursal (por API, ver abajo) y generar una copia nueva |
| Token del destino externo de copias (`COPIAS_NUBE_TOKEN`) | Renovarlo en el destino y en `.env` |

Las copias anteriores se siguen abriendo con la clave con la que se hicieron: si se filtraron junto con ella, su contenido está expuesto.

### Pasos que hoy son solo por API

Ingresar como Administrador (agregar `"codigo":"123456"` si usa segundo factor) y tomar el `token` de la respuesta:
```
curl -X POST https://<dominio>/api/auth/login -H "Content-Type: application/json" -H "X-Instancia: <CODIGO>" -d '{"username":"<admin>","password":"<contraseña>"}'
```
Restablecer el segundo factor de otro usuario (nadie puede restablecer el propio: hace falta un segundo Administrador):
```
curl -X DELETE https://<dominio>/api/2fa/usuarios/<id> -H "Authorization: Bearer <token>" -H "X-Instancia: <CODIGO>"
```
Registrar la clave nueva de las copias (mínimo 12 caracteres):
```
curl -X POST https://<dominio>/api/copias/configuracion -H "Authorization: Bearer <token>" -H "X-Instancia: <CODIGO>" -H "Content-Type: application/json" -d '{"clave":"<clave nueva>"}'
```
Con una sola instancia, omitir `X-Instancia`. Estos ejemplos son para Git Bash o Linux.

## 7. Comprobar

En la Casa Central y en cada sucursal:

- [ ] Se ingresa con usuario y contraseña.
- [ ] **Usuarios y accesos › Auditoría › Verificar integridad** dice «Cadena íntegra».
- [ ] Asignados los PIN y tarjetas nuevos; probar una autorización de supervisor.
- [ ] **Sistema › Correo**: la prueba llega.
- [ ] **Sistema › Sucursales › Actualizar ahora**: todas quedan «al día».
- [ ] Una copia de seguridad nueva se genera y se verifica.
- [ ] Facturación y cobros online funcionan, si se usan.

## 8. Después

- **Conservar `CODIGO_PEPPER_ANTERIORES`**: sin esas claves no se puede verificar la auditoría anterior. Solo sirven para eso.
- Guardar las claves nuevas en un gestor de contraseñas, fuera del servidor.
- Si se restaura una copia anterior a la rotación, detener la aplicación y volver a correr `npm run rotar-claves` (no probado de punta a punta).
- **Alcance de la auditoría**: el sello garantiza que desde la rotación no se puede alterar el historial sin que se note. No detecta lo que alguien haya reescrito **antes**, teniendo la clave y acceso a la base. Para eso, comparar con copias o exportaciones anteriores a la exposición.
- Revisar la auditoría del período expuesto: ingresos, usuarios creados, cambios de permisos, autorizaciones y devoluciones.
- Si hay datos personales de clientes expuestos, consultar con un abogado las obligaciones de aviso.

## 9. Prevenirlo

- `CODIGO_PEPPER` y `JWT_SECRET` definidos, distintos y propios de cada servidor, **antes de cargar datos reales**.
- `.env` e `instancias.json` nunca en el repositorio ni por chat o correo.
- Al menos dos usuarios Administradores.
- Copias de seguridad con su clave guardada aparte.
- Ensayar este protocolo una vez en una instalación de prueba.
