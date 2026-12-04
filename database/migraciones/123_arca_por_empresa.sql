-- Base única por cliente, Etapa 2d: datos de ARCA por empresa (CUIT), punto de venta por sucursal, y comprobantes, remitos,
-- intentos y numeración de cada sucursal. Re-ejecutable. DEFAULT 1: lo existente es de la sucursal (o empresa) 1.

-- `arca`: JSON con las mismas claves que "afip" de instancias.json. Vacío en la empresa 1 = vale lo de la instancia.
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE empresas ADD COLUMN arca TEXT NULL', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'empresas' AND column_name = 'arca');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Vacío en la sucursal 1 = el de la instancia. Dos sucursales del mismo CUIT no comparten punto de venta.
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE sucursales ADD COLUMN punto_venta INT NULL, ADD UNIQUE KEY uq_sucursal_pv (empresa_id, punto_venta)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'sucursales' AND column_name = 'punto_venta');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE facturas ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_facturas_sucursal (sucursal_id, fecha_emision), ADD CONSTRAINT fk_factura_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'facturas' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE facturas_remitos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, DROP INDEX uq_factura_remitos_intento, ADD UNIQUE KEY uq_factura_remitos_intento (sucursal_id, id_intento), ADD CONSTRAINT fk_factura_remitos_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'facturas_remitos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE intento_emision ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, DROP INDEX uq_intento, ADD UNIQUE KEY uq_intento (sucursal_id, id_intento), ADD CONSTRAINT fk_intento_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'intento_emision' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE remitos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, DROP INDEX uq_remito_numero, ADD UNIQUE KEY uq_remito_numero (sucursal_id, numero), DROP INDEX uq_remito_solicitud, ADD UNIQUE KEY uq_remito_solicitud (sucursal_id, id_solicitud), ADD CONSTRAINT fk_remito_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'remitos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE contadores_comprobante ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, DROP PRIMARY KEY, ADD PRIMARY KEY (sucursal_id, clave), ADD CONSTRAINT fk_contador_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'contadores_comprobante' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE secuenciador_claves ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, DROP PRIMARY KEY, ADD PRIMARY KEY (sucursal_id, clave), ADD CONSTRAINT fk_secuenciador_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'secuenciador_claves' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- El CAEA y el acceso a ARCA son de la empresa.
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE caea ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, DROP INDEX uq_caea_periodo, ADD UNIQUE KEY uq_caea_periodo (empresa_id, punto_venta, periodo, orden), ADD CONSTRAINT fk_caea_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'caea' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE afip_token_cache ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, DROP INDEX uq_afip_token_cache, ADD UNIQUE KEY uq_afip_token_cache (empresa_id, servicio, entorno), ADD CONSTRAINT fk_afip_token_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'afip_token_cache' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
