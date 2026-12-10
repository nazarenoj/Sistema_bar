-- Gift cards fuera de las ventas (Ventas RN77) y devolución con cambio (Ventas RF50). Re-ejecutable.
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE ventas ADD COLUMN importe_gift DECIMAL(12,2) NOT NULL DEFAULT 0', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'ventas' AND column_name = 'importe_gift');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE devoluciones ADD COLUMN importe_gift DECIMAL(12,2) NOT NULL DEFAULT 0', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'devoluciones' AND column_name = 'importe_gift');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- La venta nueva que se llevó el cliente a cambio de lo devuelto.
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE devoluciones ADD COLUMN venta_cambio_id_global VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'devoluciones' AND column_name = 'venta_cambio_id_global');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Línea de pago interna: lo devuelto paga la venta nueva y no mueve dinero. Nunca se ofrece en el cobro.
INSERT IGNORE INTO formas_pago (codigo, nombre, activa, requiere_referencia, admite_vuelto, orden) VALUES
  ('compensacion_cambio', 'Compensación por cambio', 0, 0, 0, 92);
