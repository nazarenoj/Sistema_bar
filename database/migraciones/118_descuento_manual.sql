-- Descuento manual al cobrar: queda quién lo hizo, quién lo autorizó, cuánto y por qué. El importe se reparte en
-- `pedido_productos.importe_descuento`, así que venta, ticket, factura y devoluciones ya lo toman. Re-ejecutable.
CREATE TABLE IF NOT EXISTS descuentos_manuales (
  id              INT           AUTO_INCREMENT PRIMARY KEY,
  venta_id_global VARCHAR(40)   CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tipo            ENUM('porcentaje', 'importe') NOT NULL,
  valor           DECIMAL(12,2) NOT NULL,
  importe         DECIMAL(12,2) NOT NULL,
  motivo          VARCHAR(255)  NOT NULL,
  user_id         INT           NULL,
  autorizado_por  INT           NULL,
  created_at      TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_descman_venta (venta_id_global)
);

-- Permiso nuevo: arranca con el mismo nivel que «anular pedidos o ítems» en cada rol.
INSERT IGNORE INTO rol_permisos (rol_id, permiso, nivel)
SELECT rol_id, 'ventas.descuentos.aplicar', nivel FROM rol_permisos WHERE permiso = 'ventas.pedidos.anular';
