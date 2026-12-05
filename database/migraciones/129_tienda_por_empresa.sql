-- Base única por cliente, Etapa 7: hay una tienda online por empresa (CUIT) y el comprador elige sucursal. Configuración, páginas, catálogo,
-- cuentas, cupones, carritos, pagos y visitas son de la empresa; pedidos, disponibilidad, zonas, plataformas y reservas, de la sucursal.
-- Re-ejecutable. DEFAULT 1: lo existente es de la empresa (y la sucursal) 1.

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_tienda MODIFY id INT NOT NULL AUTO_INCREMENT, ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_tienda_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD UNIQUE KEY uq_onl_tienda_empresa (empresa_id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_tienda' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_paginas ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_pagina_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, slug)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_paginas' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_publicados ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_pub_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD KEY ix_onl_pub_producto (producto_id), DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, producto_id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_publicados' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_ajustes_categoria ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_aj_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD KEY ix_onl_aj_categoria (categoria_id), DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, categoria_id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_ajustes_categoria' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_disponibilidad ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_disp_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id), DROP PRIMARY KEY, ADD PRIMARY KEY (sucursal_id, producto_id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_disponibilidad' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_sync ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_sync_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id), DROP PRIMARY KEY, MODIFY id TINYINT NOT NULL DEFAULT 1, ADD PRIMARY KEY (sucursal_id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_sync' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_visitas ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_visita_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, dia)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_visitas' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_visitantes ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_visitante_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), DROP PRIMARY KEY, ADD PRIMARY KEY (empresa_id, dia, huella)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_visitantes' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- La misma persona puede tener cuenta en las tiendas de dos empresas.
SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_clientes ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_cliente_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD UNIQUE KEY uq_onl_cliente_empresa_email (empresa_id, email), DROP INDEX uq_onl_cliente_email", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_clientes' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_carritos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_carrito_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_carritos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_cupones ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_cupon_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id), ADD UNIQUE KEY uq_onl_cupon_empresa_codigo (empresa_id, codigo), DROP INDEX uq_onl_cupon_codigo", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_cupones' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_pagos ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_pago_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_pagos' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_reintegros ADD COLUMN empresa_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_reintegro_empresa FOREIGN KEY (empresa_id) REFERENCES empresas(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_reintegros' AND column_name = 'empresa_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_pedidos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_pedido_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id), ADD INDEX ix_onl_pedido_sucursal (sucursal_id, estado, created_ms)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_pedidos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_zonas ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_zona_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id), ADD UNIQUE KEY uq_onl_zona_sucursal_nombre (sucursal_id, nombre), DROP INDEX uq_onl_zona_nombre", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_zonas' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_conectores ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_conector_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_conectores' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_conector_eventos ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_evento_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_conector_eventos' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE onl_reservas ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_onl_reserva_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'onl_reservas' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE ventas_pedidos_online ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_vpo_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'ventas_pedidos_online' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, "ALTER TABLE ventas_online_movs ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_vom_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)", 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'ventas_online_movs' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
