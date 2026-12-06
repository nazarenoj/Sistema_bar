-- Ventas RN23: por omisión solo el Administrador ve las ventas de todos. Quita lo que repartió la 131; después se da a mano, en un rol o en
-- un usuario. Re-ejecutable.
DELETE rp FROM rol_permisos rp JOIN roles r ON r.id = rp.rol_id WHERE rp.permiso = 'ventas.historial.ver_todas' AND r.codigo <> 'administrador';

DELETE FROM usuario_permisos WHERE permiso = 'ventas.historial.ver_todas' AND nivel = 'permitido';
