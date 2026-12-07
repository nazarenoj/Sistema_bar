-- El ítem de un fraccionable guarda cuántas porciones tenía la unidad al venderse (con eso Stock descuenta la fracción exacta). Reemplaza a `factor_stock`
-- de la 136, que nunca se usó.

SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pedido_productos ADD COLUMN porciones_por_unidad DECIMAL(10,3) NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pedido_productos' AND column_name = 'porciones_por_unidad'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(COUNT(*) = 1, 'ALTER TABLE pedido_productos DROP COLUMN factor_stock', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pedido_productos' AND column_name = 'factor_stock'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
