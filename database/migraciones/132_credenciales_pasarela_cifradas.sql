-- Las credenciales de Mercado Pago pasan a guardarse cifradas y ocupan más. El cifrado de las que ya están lo hace la aplicación al arrancar
-- (la clave no está en la base). Re-ejecutable.
ALTER TABLE onl_tienda MODIFY mp_access_token VARCHAR(500) NULL, MODIFY mp_webhook_secret VARCHAR(500) NULL;
