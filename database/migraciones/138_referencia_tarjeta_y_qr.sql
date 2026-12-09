-- Las tarjetas piden la referencia (n.º de cupón o de operación) al cobrar, y se suma la forma de pago «QR / billetera virtual» (Ventas RF09), que también la pide.
-- Todo se puede cambiar desde Ventas › Formas de pago. Re-ejecutable.
UPDATE formas_pago SET requiere_referencia = 1 WHERE codigo IN ('tarjeta_debito', 'tarjeta_credito');
INSERT IGNORE INTO formas_pago (codigo, nombre, requiere_referencia, admite_vuelto, orden) VALUES ('qr', 'QR / billetera virtual', 1, 0, 5);
