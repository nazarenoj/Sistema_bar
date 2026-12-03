-- La contraseña del correo pasa a ser de cada instancia: se guarda cifrada en su base. Re-ejecutable.
SET @sql = (
  SELECT IF(COUNT(*) = 0, 'ALTER TABLE correo_config ADD COLUMN password_cifrada VARCHAR(3000) NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'correo_config' AND column_name = 'password_cifrada'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
