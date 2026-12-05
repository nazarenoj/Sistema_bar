-- Base única por cliente, Etapa 6: la contabilidad es de cada empresa (CUIT): plan de cuentas, ejercicios, períodos, reglas, pendientes,
-- controles y configuración. Cada asiento, cada pendiente y cada modelo recurrente llevan además la sucursal. Las plantillas de exportación
-- son del cliente. Re-ejecutable. DEFAULT 1: lo existente es de la empresa (y la sucursal) 1.

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_config MODIFY id INT NOT NULL AUTO_INCREMENT, ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_config_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD UNIQUE KEY uq_con_config_empresa (empresa_id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_config' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_cuentas ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_cuenta_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD UNIQUE KEY uq_con_cuenta_empresa_codigo (empresa_id, codigo), DROP INDEX uq_con_cuenta_codigo, ADD INDEX ix_con_cuenta_empresa_clave (empresa_id, clave)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_cuentas' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_ejercicios ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_ejercicio_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD INDEX ix_con_ejercicio_empresa (empresa_id, desde)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_ejercicios' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_periodos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_periodo_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD UNIQUE KEY uq_con_periodo_empresa (empresa_id, anio, mes), DROP INDEX uq_con_periodo", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_periodos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_asientos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_asiento_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id), ADD INDEX ix_con_asiento_sucursal (sucursal_id, resumen_clave)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_asientos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_reglas ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_regla_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD UNIQUE KEY uq_con_regla_empresa (empresa_id, formulario, componente, criterio, vigencia_desde), DROP INDEX uq_con_regla", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_reglas' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_modos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_modo_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, formulario)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_modos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_modelos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_modelo_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD UNIQUE KEY uq_con_modelo_empresa_nombre (empresa_id, nombre), DROP INDEX uq_con_modelo_nombre", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_modelos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_modelos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_modelo_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_modelos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_pendientes ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_pendiente_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD INDEX ix_con_pendiente_empresa (empresa_id, estado)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_pendientes' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_pendientes ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_pendiente_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_pendientes' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_previos_inicio ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_previo_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_previos_inicio' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_controles ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_control_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_controles' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE con_reprocesos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_con_reproceso_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'con_reprocesos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
