-- Base única por cliente, Etapa 4: las cajas, los turnos, los destinos de cobro y los gastos son de cada sucursal; los bancos, billeteras
-- y procesadores, la configuración, los cheques, las divisas, los vencimientos y las plataformas son de cada empresa (CUIT). Re-ejecutable.
-- DEFAULT 1: lo existente es de la sucursal (y la empresa) 1.

-- Cajas y bancos comparten tabla: una caja es de su sucursal y una cuenta de su empresa. `ambito` hace que el nombre sea único donde se ve.
SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE fin_cuentas ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD COLUMN ambito INT AS (IF(tipo IN ('caja_efectivo', 'caja_reparto', 'caja_fuerte'), sucursal_id, 0)) STORED, DROP INDEX uq_fin_cuenta_nombre, ADD UNIQUE KEY uq_fin_cuenta_ambito (empresa_id, ambito, nombre), ADD CONSTRAINT fk_fin_cuenta_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD CONSTRAINT fk_fin_cuenta_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_cuentas' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Una configuración por empresa. La fila de cada una tiene como id el de la empresa.
SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_config ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_fin_config_empresa (empresa_id), ADD CONSTRAINT fk_fin_config_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_config' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_turnos_servicio ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_fin_turno_servicio_sucursal (sucursal_id, nombre), DROP INDEX uq_fin_turno_servicio, ADD CONSTRAINT fk_fin_turno_serv_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_turnos_servicio' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_destino_forma_pago ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_fin_destino_sucursal (sucursal_id, forma_codigo, terminal_clave), DROP INDEX uq_fin_destino, ADD CONSTRAINT fk_fin_destino_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_destino_forma_pago' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_gastos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_fin_gasto_sucursal (sucursal_id, fecha), ADD CONSTRAINT fk_fin_gasto_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_gastos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_gastos_recurrentes ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_fin_gasto_rec_sucursal (sucursal_id, nombre), DROP INDEX uq_fin_gasto_rec_nombre, ADD CONSTRAINT fk_fin_gasto_rec_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_gastos_recurrentes' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_cheques ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_fin_cheque_empresa_clave (empresa_id, clave_unica), DROP INDEX uq_fin_cheque_clave, ADD CONSTRAINT fk_fin_cheque_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_cheques' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_operaciones_divisa ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD INDEX ix_fin_opdiv_empresa (empresa_id, ts_ms), ADD CONSTRAINT fk_fin_opdiv_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_operaciones_divisa' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_vencimientos_externos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD INDEX ix_fin_venc_empresa (empresa_id, origen, version_ms), ADD CONSTRAINT fk_fin_venc_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_vencimientos_externos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_plataforma_comisiones ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD INDEX ix_fin_pc_empresa (empresa_id, plataforma, fecha), ADD CONSTRAINT fk_fin_pc_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_plataforma_comisiones' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE fin_plataforma_liquidaciones ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_fin_pl_empresa_liq (empresa_id, id_liquidacion), DROP INDEX uq_fin_pl_liquidacion, ADD CONSTRAINT fk_fin_pl_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fin_plataforma_liquidaciones' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
