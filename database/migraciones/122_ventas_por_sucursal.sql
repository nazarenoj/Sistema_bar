-- Base única por cliente, Etapa 2c: ventas, devoluciones (la sucursal donde se hizo la devolución) y liquidaciones de comisiones.
-- Re-ejecutable. DEFAULT 1: lo existente es de la sucursal 1 (ver la nota en src/sucursales/contexto.js).

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE ventas ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_ventas_sucursal (sucursal_id, created_at), ADD CONSTRAINT fk_venta_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'ventas' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE devoluciones ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_devoluciones_sucursal (sucursal_id, created_at), ADD CONSTRAINT fk_devolucion_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'devoluciones' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE comision_liquidaciones ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_comision_liq_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'comision_liquidaciones' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
