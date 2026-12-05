-- Base única por cliente, Etapa 5: las fichas de clientes y proveedores son compartidas; las cuentas corrientes, la fidelización, las compras,
-- los costos y el IVA son de cada empresa (CUIT); los recibos, los pedidos a proveedores, las devoluciones y los vínculos con ingresos llevan
-- la sucursal. Re-ejecutable. DEFAULT 1: lo existente es de la empresa (y la sucursal) 1.
-- La numeración de recibos sigue siendo por punto de emisión en todo el cliente: la referencia REC-punto-número no puede repetirse.

-- Clientes
SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cuentas_corrientes ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_cuenta_cliente_empresa (cliente_id, empresa_id, moneda), DROP INDEX uq_cuenta_cliente_moneda, ADD CONSTRAINT fk_cc_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cuentas_corrientes' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE movimientos_cc ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_mov_cc_sucursal (sucursal_id, tipo, estado), ADD CONSTRAINT fk_mov_cc_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'movimientos_cc' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE recibos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_recibo_sucursal (sucursal_id, id), ADD CONSTRAINT fk_recibo_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'recibos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE fid_programa ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_fid_programa_empresa (empresa_id), ADD CONSTRAINT fk_fid_prog_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fid_programa' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE fid_reglas_sellos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_fid_regla_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fid_reglas_sellos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE fid_instrumentos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD INDEX ix_fid_inst_empresa (empresa_id, estado), ADD CONSTRAINT fk_fid_inst_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fid_instrumentos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE fid_movimientos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD INDEX ix_fid_mov_empresa (empresa_id, cliente_id), ADD CONSTRAINT fk_fid_mov_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fid_movimientos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE fid_retenciones ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_fid_ret_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'fid_retenciones' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Compras
SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_config ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_cmp_config_empresa (empresa_id), ADD CONSTRAINT fk_cmp_config_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_config' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_numeracion ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, clave), ADD CONSTRAINT fk_cmp_num_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_numeracion' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_periodos_iva ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, periodo), ADD CONSTRAINT fk_cmp_periodo_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_periodos_iva' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_regimenes_retencion ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_cmp_regimen_empresa (empresa_id, codigo), DROP INDEX uq_cmp_regimen, ADD CONSTRAINT fk_cmp_regimen_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_regimenes_retencion' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_costos_reposicion ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, item_tipo, item_id), ADD CONSTRAINT fk_cmp_costo_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_costos_reposicion' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE ventas_costos_reposicion ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, item_tipo, item_id), ADD CONSTRAINT fk_ven_costo_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'ventas_costos_reposicion' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_costos_historial ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD INDEX ix_cmp_hist_empresa (empresa_id, item_tipo, item_id), ADD CONSTRAINT fk_cmp_hist_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_costos_historial' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_costos_pendientes ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD INDEX ix_cmp_pend_empresa (empresa_id, estado), ADD CONSTRAINT fk_cmp_pend_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_costos_pendientes' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_anticipos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_cmp_anticipo_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_anticipos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_comprobantes ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD INDEX ix_cmp_comp_empresa (empresa_id, periodo_iva), ADD CONSTRAINT fk_cmp_comp_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_comprobantes' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_listas_proveedor ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_cmp_lista_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_listas_proveedor' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_ordenes_pago ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_cmp_op_empresa_numero (empresa_id, numero), DROP INDEX uq_cmp_op_numero, ADD CONSTRAINT fk_cmp_op_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_ordenes_pago' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_mis_comprobantes_imp ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD UNIQUE KEY uq_cmp_mc_empresa (empresa_id, periodo, hash), DROP INDEX uq_cmp_mc_imp, ADD CONSTRAINT fk_cmp_mc_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_mis_comprobantes_imp' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_pedidos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_cmp_pedido_sucursal (sucursal_id, estado), ADD CONSTRAINT fk_cmp_pedido_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_pedidos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_devoluciones ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_cmp_dev_sucursal (sucursal_id, estado), ADD CONSTRAINT fk_cmp_dev_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_devoluciones' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE cmp_vinculos_ingreso ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_cmp_vinc_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'cmp_vinculos_ingreso' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
