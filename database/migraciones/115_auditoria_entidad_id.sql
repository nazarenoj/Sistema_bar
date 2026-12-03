-- La ID_Operacion de un mensaje (hasta 200) no entraba en auditoria.entidad_id y el evento se perdía.
ALTER TABLE auditoria MODIFY entidad_id VARCHAR(200) NULL;
