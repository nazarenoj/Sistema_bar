-- Ventas RN23: además del Administrador, por omisión ven las ventas de todos el Gerente, el Contador y el Cajero. Es un permiso de sí o no:
-- un «requiere autorización» guardado valía como denegado y queda dicho así. Re-ejecutable.
UPDATE rol_permisos SET nivel = 'denegado' WHERE permiso = 'ventas.historial.ver_todas' AND nivel = 'requiere_autorizacion';

UPDATE usuario_permisos SET nivel = 'denegado' WHERE permiso = 'ventas.historial.ver_todas' AND nivel = 'requiere_autorizacion';

INSERT INTO rol_permisos (rol_id, permiso, nivel)
SELECT id, 'ventas.historial.ver_todas', 'permitido' FROM roles WHERE codigo IN ('gerente', 'contador', 'cajero')
ON DUPLICATE KEY UPDATE nivel = 'permitido';
