-- Base única por cliente, Etapa 8: la consolidación se quitó. Sus tablas quedan; lo sembrado en permisos y funciones se borra, porque el sistema
-- rechaza un permiso o una función que no conoce (guardar un rol que los conservara fallaría). Re-ejecutable.
DELETE FROM rol_permisos WHERE permiso IN ('usuarios.consolidacion.gestionar', 'usuarios.consolidacion.ver', 'contable.consolidacion.configurar');
DELETE FROM usuario_permisos WHERE permiso IN ('usuarios.consolidacion.gestionar', 'usuarios.consolidacion.ver', 'contable.consolidacion.configurar');
DELETE FROM estado_funcionalidades WHERE funcion_id IN ('USU-CONSOL', 'CON-CONSOL');
