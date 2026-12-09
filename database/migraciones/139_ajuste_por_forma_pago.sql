-- Recargo o descuento por forma de pago (Ventas RF09): porcentaje que se aplica solo al cobrar. Positivo recarga, negativo descuenta. Re-ejecutable.
SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE formas_pago ADD COLUMN ajuste_porcentaje DECIMAL(5,2) NOT NULL DEFAULT 0', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'formas_pago' AND column_name = 'ajuste_porcentaje'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
