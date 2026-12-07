-- Artículos pesables vendidos por peso: unidad de medida del producto (kg, g, l...), stock con decimales y, en cada ítem del pedido,
-- el peso vendido, la unidad y el precio por unidad con que se calculó. El ítem sigue siendo de cantidad 1 con su importe en `precio_unitario`
-- (así todo lo que multiplica cantidad por precio sigue valiendo); lo que Stock descuenta es el peso.

SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE productos ADD COLUMN unidad_medida VARCHAR(10) NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'productos' AND column_name = 'unidad_medida'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Re-ejecutable: dejarla en DECIMAL otra vez no cambia nada.
ALTER TABLE productos MODIFY COLUMN stock DECIMAL(14,3) NOT NULL DEFAULT 0;

SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pedido_productos ADD COLUMN peso DECIMAL(10,3) NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pedido_productos' AND column_name = 'peso'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pedido_productos ADD COLUMN unidad VARCHAR(10) NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pedido_productos' AND column_name = 'unidad'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE pedido_productos ADD COLUMN precio_medida DECIMAL(12,2) NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pedido_productos' AND column_name = 'precio_medida'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Los pesables que ya existían se miden en kilos, que es como la tienda los descuenta.
UPDATE productos SET unidad_medida = 'kg' WHERE tipo = 'pesable' AND unidad_medida IS NULL;
