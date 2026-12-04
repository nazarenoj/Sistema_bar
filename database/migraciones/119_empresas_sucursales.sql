-- Base única por cliente, Etapa 1: Empresa (CUIT) y Sucursal dentro de la base. Re-ejecutable.

-- La tabla `sucursales` que había es el registro de la consolidación: cambia de nombre.
SET @sql = (SELECT IF(COUNT(*) = 1, 'RENAME TABLE sucursales TO consolidacion_sucursales', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'sucursales' AND column_name = 'clave_publica');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Los datos vacíos de la empresa 1 y la sucursal 1 se toman de `configuracion_instancia`.
CREATE TABLE IF NOT EXISTS empresas (
  id           INT          AUTO_INCREMENT PRIMARY KEY,
  razon_social VARCHAR(120) NULL,
  cuit         VARCHAR(13)  NULL,
  activa       TINYINT(1)   NOT NULL DEFAULT 1,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sucursales (
  id         INT         AUTO_INCREMENT PRIMARY KEY,
  empresa_id INT         NOT NULL,
  codigo     VARCHAR(10) CHARACTER SET ascii COLLATE ascii_bin NULL UNIQUE,
  nombre     VARCHAR(80) NULL,
  activa     TINYINT(1)  NOT NULL DEFAULT 1,
  created_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sucursal_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)
);

INSERT IGNORE INTO empresas (id) VALUES (1);
INSERT IGNORE INTO sucursales (id, empresa_id) VALUES (1, 1);

-- Roles que valen en una sola sucursal. Los de `usuario_roles` siguen valiendo en todas.
CREATE TABLE IF NOT EXISTS usuario_roles_sucursal (
  user_id     INT NOT NULL,
  rol_id      INT NOT NULL,
  sucursal_id INT NOT NULL,
  PRIMARY KEY (user_id, rol_id, sucursal_id),
  CONSTRAINT fk_urs_user     FOREIGN KEY (user_id)     REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_urs_rol      FOREIGN KEY (rol_id)      REFERENCES roles(id),
  CONSTRAINT fk_urs_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)
);

-- Parámetros que una sucursal cambia respecto del valor común.
CREATE TABLE IF NOT EXISTS parametros_sucursal (
  sucursal_id INT          NOT NULL,
  clave       VARCHAR(60)  NOT NULL,
  valor       VARCHAR(255) NOT NULL,
  PRIMARY KEY (sucursal_id, clave),
  CONSTRAINT fk_ps_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)
);

-- Terminales y sesiones son de una sucursal; lo existente queda en la 1.
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE terminales ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_terminal_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'terminales' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- El nombre de la terminal se repite entre sucursales ("Caja 1").
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE terminales ADD UNIQUE KEY uq_terminal_nombre (sucursal_id, nombre)', 'SELECT 1')
  FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'terminales' AND index_name = 'uq_terminal_nombre');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) > 0, 'ALTER TABLE terminales DROP INDEX nombre', 'SELECT 1')
  FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'terminales' AND index_name = 'nombre');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE sesiones ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_sesion_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'sesiones' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

ALTER TABLE sesiones MODIFY motivo_fin ENUM('cierre', 'inactividad', 'forzado', 'cambio_usuario', 'cambio_sucursal') NULL;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE mensajes_integracion ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'mensajes_integracion' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- En bandeja, avisos y auditoría, sin sucursal significa "del cliente entero".
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE bandeja_pendientes ADD COLUMN sucursal_id INT NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'bandeja_pendientes' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE bandeja_pendientes SET sucursal_id = 1 WHERE sucursal_id IS NULL AND mensaje_id IS NOT NULL;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE notificaciones ADD COLUMN sucursal_id INT NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'notificaciones' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE auditoria ADD COLUMN sucursal_id INT NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'auditoria' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
