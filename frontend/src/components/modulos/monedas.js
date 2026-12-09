// Listas de monedas para los formularios de los módulos: solo las activas, con su nombre.
const texto = (m) => `${m.codigo} - ${m.nombre}`
export const MONEDAS_TODAS = { ruta: '/monedas', valor: 'codigo', texto, filas: (d) => d.filter(m => m.es_local || m.activa) }
