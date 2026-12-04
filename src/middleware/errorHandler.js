const logger = require('../utils/logger');

// Red de seguridad: los controladores ya capturan sus propios errores, pero cualquier excepción
// sincrónica en un middleware, o un error pasado explícitamente con next(err), termina acá en vez
// de tumbar el proceso sin dejar rastro.
const errorHandler = (err, req, res, next) => {
  logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });

  if (res.headersSent) return next(err);
  if (err.codigo === 'ARCA_SIN_CONFIGURAR') return res.status(409).json({ error: err.message, codigo: err.codigo });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'El archivo o los datos enviados superan el tamaño permitido.' });
  res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
};

module.exports = errorHandler;
