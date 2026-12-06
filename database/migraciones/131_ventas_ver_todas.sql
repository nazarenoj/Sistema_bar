-- Ventas RN23: ver las ventas de todos pasa a ser un permiso. Lo reciben quienes ya consultaban ventas o comprobantes, menos el Cajero, que
-- desde ahora ve las propias (o las de su turno o caja, si tiene ese alcance). Re-ejecutable.
INSERT IGNORE INTO rol_permisos (rol_id, permiso, nivel)
SELECT DISTINCT rp.rol_id, 'ventas.historial.ver_todas', 'permitido' FROM rol_permisos rp JOIN roles r ON r.id = rp.rol_id
WHERE rp.permiso IN ('ventas.historial.ver', 'facturacion.ver') AND rp.nivel = 'permitido' AND r.codigo <> 'cajero';

INSERT IGNORE INTO usuario_permisos (user_id, permiso, nivel)
SELECT DISTINCT user_id, 'ventas.historial.ver_todas', 'permitido' FROM usuario_permisos
WHERE permiso IN ('ventas.historial.ver', 'facturacion.ver') AND nivel = 'permitido';
