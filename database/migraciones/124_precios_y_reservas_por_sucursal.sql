-- Base única por cliente, Etapa 2e: lo que cada sucursal cambia de la carta compartida, y sus reservas. Re-ejecutable.

-- Precio propio, sector de comanda y agotado (manual y de Stock) de un artículo en una sucursal. Vacío = vale la ficha.
CREATE TABLE IF NOT EXISTS producto_sucursal (
  sucursal_id  INT           NOT NULL,
  producto_id  INT           NOT NULL,
  precio       DECIMAL(10,2) NULL,
  sector_id    INT           NULL,
  agotado      TINYINT(1)    NULL,
  agotado_auto TINYINT(1)    NULL,
  PRIMARY KEY (sucursal_id, producto_id),
  CONSTRAINT fk_prodsuc_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id),
  CONSTRAINT fk_prodsuc_producto FOREIGN KEY (producto_id) REFERENCES productos(id) ON DELETE CASCADE,
  CONSTRAINT fk_prodsuc_sector   FOREIGN KEY (sector_id)   REFERENCES sectores_comanda(id) ON DELETE SET NULL
);

-- Listas de precios, promociones y franjas son de todo el cliente; acá, las que una sucursal no usa.
CREATE TABLE IF NOT EXISTS sucursal_exclusiones (
  sucursal_id INT         NOT NULL,
  tipo        VARCHAR(20) NOT NULL,
  objeto_id   INT         NOT NULL,
  PRIMARY KEY (sucursal_id, tipo, objeto_id),
  CONSTRAINT fk_exclusion_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)
);

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE reservas_mesa ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD INDEX ix_reservas_sucursal (sucursal_id, fecha_hora), ADD CONSTRAINT fk_reserva_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'reservas_mesa' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE turnos_servicio ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_turno_servicio_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'turnos_servicio' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql = (SELECT IF(COUNT(*) = 0, 'ALTER TABLE pedidos_especiales ADD COLUMN sucursal_id INT NOT NULL DEFAULT 1, ADD CONSTRAINT fk_especial_sucursal FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)', 'SELECT 1')
  FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name = 'pedidos_especiales' AND column_name = 'sucursal_id');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
