-- Base única por cliente, Etapa 2a: cada salón es de una sucursal (mesas, grupos y estructuras lo heredan). Re-ejecutable.
-- DEFAULT 1: lo existente es de la sucursal 1 (ver la nota en src/sucursales/contexto.js).

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE salones ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_salon_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'salones' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
