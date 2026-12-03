-- El nombre del servicio de padrón (ws_sr_constancia_inscripcion) no entraba en VARCHAR(20): el TA de ARCA no se guardaba.
ALTER TABLE afip_token_cache MODIFY servicio VARCHAR(60) NOT NULL DEFAULT 'wsfe';
