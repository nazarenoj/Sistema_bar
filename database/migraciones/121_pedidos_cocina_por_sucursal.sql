-- Base única por cliente, Etapa 2b: pedidos, comandas, sectores de comanda, anulaciones y operaciones móviles son de una sucursal.
-- Re-ejecutable. DEFAULT 1: lo existente es de la sucursal 1 (ver la nota en src/sucursales/contexto.js).

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE pedidos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_pedidos_sucursal (sucursal_id, estado, fecha_cierre), ADD CONSTRAINT fk_pedido_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pedidos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE comandas ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_comandas_sucursal (sucursal_id, estado, avance), ADD CONSTRAINT fk_comanda_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'comandas' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE sectores_comanda ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_sector_sucursal (sucursal_id, nombre), ADD CONSTRAINT fk_sector_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'sectores_comanda' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- El nombre del sector se repite entre sucursales (Cocina, Barra).
SET @sql = (SELECT IF(COUNT(*) > 0, 'ALTER TABLE sectores_comanda DROP INDEX uq_sector_nombre', 'SELECT 1')
  FROM information_schema.statistics WHERE table_schema = DATABASE() AND table_name = 'sectores_comanda' AND index_name = 'uq_sector_nombre');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE item_anulaciones ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_anulacion_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'item_anulaciones' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE movil_operaciones ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_movil_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'movil_operaciones' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
