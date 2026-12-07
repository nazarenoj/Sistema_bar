-- Artículos fraccionables vendidos por porción: cuántas porciones tiene cada unidad del artículo y, en cada ítem del pedido, el factor con que se
-- pasa lo vendido a unidades de stock (1 / porciones por unidad). El ítem usa las columnas `peso`, `unidad` y `precio_medida` de la 135: `peso` es la
-- cantidad vendida en la unidad de medida del ítem (kilos o porciones).

SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE productos ADD COLUMN porciones_por_unidad DECIMAL(10,3) NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'productos' AND column_name = 'porciones_por_unidad'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pedido_productos ADD COLUMN factor_stock DECIMAL(12,6) NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pedido_productos' AND column_name = 'factor_stock'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
