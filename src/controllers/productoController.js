const Producto = require('../models/productoModel');
const Insumo = require('../models/insumoModel');
const Presentacion = require('../models/presentacionModel');
const puertos = require('../modulos/puertos');
const logger = require('../utils/logger');
const Funciones = require('../funciones/servicio');
const pool = require('../config/db');
const Sucursal = require('../sucursales/contexto');
const PorSucursal = require('../models/productoSucursalModel');
const { auditar } = require('../utils/auditar');

const TIPOS = ['estandar', 'variante', 'pesable', 'fraccionable', 'combo', 'elaborado', 'servicio', 'serializado', 'gift_card'];
const IVA = [0, 2.5, 5, 10.5, 21, 27]; // alícuotas vigentes de ARCA
const CAMPOS_TEXTO = ['sku', 'codigo_barras'];
const CAMPOS_ENTEROS = ['categoria_id', 'sector_id', 'producto_base_id', 'plazo_garantia_dias'];
const CAMPOS_PESO = ['tara', 'peso_minimo', 'peso_maximo'];
const UNIDADES_MEDIDA = ['kg', 'l']; // el precio de un pesable es siempre por kilo o por litro
const hasta3Decimales = (n) => Math.abs(n * 1000 - Math.round(n * 1000)) < 1e-6;

// Valida los campos del catálogo (B1) que vengan en el cuerpo; los que faltan no se tocan.
const validarCatalogo = (b) => {
  const e = [];
  const hay = (c) => b[c] !== undefined && b[c] !== null;
  if (b.tipo !== undefined && !TIPOS.includes(b.tipo)) e.push(`El campo "tipo" debe ser uno de: ${TIPOS.join(', ')}.`);
  if (b.alicuota_iva !== undefined && !IVA.includes(Number(b.alicuota_iva))) e.push(`El campo "alicuota_iva" debe ser una de: ${IVA.join(', ')}.`);
  for (const c of CAMPOS_TEXTO) if (hay(c) && typeof b[c] !== 'string') e.push(`El campo "${c}" debe ser texto.`);
  for (const c of CAMPOS_ENTEROS) if (hay(c) && !Number.isInteger(b[c])) e.push(`El campo "${c}" debe ser un entero.`);
  for (const c of CAMPOS_PESO) if (hay(c) && !(Number(b[c]) >= 0)) e.push(`El campo "${c}" debe ser un número mayor o igual a cero.`);
  if (hay('peso_minimo') && hay('peso_maximo') && Number(b.peso_minimo) > Number(b.peso_maximo))
    e.push('"peso_minimo" no puede ser mayor que "peso_maximo".');
  if (hay('unidad_medida') && !UNIDADES_MEDIDA.includes(b.unidad_medida)) e.push(`El campo "unidad_medida" debe ser una de: ${UNIDADES_MEDIDA.join(', ')}.`);
  if (hay('porciones_por_unidad') && !(Number(b.porciones_por_unidad) > 0 && hasta3Decimales(Number(b.porciones_por_unidad)))) e.push('El campo "porciones_por_unidad" debe ser un número mayor a cero, con hasta 3 decimales.');
  return e;
};

// Lista de componentes de un combo: al menos uno, sin repetir.
const errorDeComponentes = (componentes) => {
  if (!Array.isArray(componentes) || componentes.some((c) => !Number.isInteger(c?.componente_id) || !(c.cantidad > 0)))
    return 'El campo "componentes" debe ser una lista de { componente_id, cantidad > 0 }.';
  if (!componentes.length) return 'Un combo necesita al menos un producto.';
  if (new Set(componentes.map((c) => c.componente_id)).size !== componentes.length) return 'Hay componentes repetidos.';
  return null;
};

// Reglas por tipo de artículo (Ventas RF01). Devuelve el motivo del rechazo ({ status, body }) o null.
// - gift card: solo con CLI-FIDEL activa (es la función que emite el vale). - fraccionable: cuántas porciones tiene cada unidad. - variante: de qué artículo deriva.
const reglasDeTipo = async (b, { id = null, componentesActuales = 0 } = {}) => {
  if (b.tipo === 'gift_card' && !(await Funciones.estaActiva('CLI-FIDEL')))
    return { status: 409, body: { error: 'Una gift card necesita la función CLI-FIDEL (Fidelización y vales) activa.', codigo: 'FUNCION_DESACTIVADA', funcion: 'CLI-FIDEL' } };
  if (b.tipo === 'fraccionable' && !(Number(b.porciones_por_unidad) > 0))
    return { status: 400, body: { errores: ['Un fraccionable necesita "porciones_por_unidad": cuántas porciones tiene cada unidad. El precio es por porción.'] } };
  if (b.tipo === 'variante') {
    const base = b.producto_base_id ? await Producto.getById(b.producto_base_id) : null;
    if (!base || base.id === id) return { status: 400, body: { errores: ['Una variante necesita el artículo del que deriva ("producto_base_id").'] } };
    if (base.tipo === 'variante') return { status: 400, body: { errores: ['El artículo base no puede ser a su vez una variante.'] } };
  }
  if (b.tipo === 'combo') {
    const e = b.componentes === undefined ? (componentesActuales ? null : 'Un combo necesita al menos un producto.') : errorDeComponentes(b.componentes);
    if (e) return { status: 400, body: { errores: [e] } };
  }
  return null;
};

// Una variante hereda por omisión las características del artículo base (categoría, sector, IVA y descripción); lo que se indique se respeta.
const heredarDeLaBase = async (b) => {
  if (b.tipo !== 'variante') return;
  const base = await Producto.getById(b.producto_base_id);
  for (const c of ['categoria_id', 'sector_id', 'alicuota_iva', 'descripcion']) if (b[c] === undefined || b[c] === null || b[c] === '') b[c] = base[c];
};

// Ventas RN04/EX55: el peso de un pesable debe ser una lectura estable, mayor que cero y dentro de [mínimo, máximo].
// Devuelve el peso neto (bruto - tara) o lanza con el motivo del rechazo.
const validarPeso = (producto, bruto, estable) => {
  if (!estable) throw new Error('La lectura de la balanza no es estable.');
  const neto = Number(bruto) - Number(producto.tara || 0);
  if (!(neto > 0)) throw new Error('El peso debe ser mayor que cero.');
  if (producto.peso_minimo !== null && neto < Number(producto.peso_minimo)) throw new Error(`El peso mínimo es ${producto.peso_minimo}.`);
  if (producto.peso_maximo !== null && neto > Number(producto.peso_maximo)) throw new Error(`El peso máximo es ${producto.peso_maximo}.`);
  return neto;
};

// Campos de catálogo del cuerpo; el texto se recorta y vacío = sin valor.
const catalogo = (b) => ({
  ...Object.fromEntries(['tipo', 'alicuota_iva', 'unidad_medida', 'porciones_por_unidad', ...CAMPOS_TEXTO, ...CAMPOS_ENTEROS, ...CAMPOS_PESO]
    .filter((c) => b[c] !== undefined).map((c) => [c, typeof b[c] === 'string' ? b[c].trim() || null : b[c]])),
  ...(b.agotado !== undefined && { agotado: b.agotado ? 1 : 0 }),
});

// SKU o código repetido, o categoría/sector/producto base inexistente.
const errorDeClave = (err, res) => {
  if (err.code === 'ER_DUP_ENTRY') {
    const campo = /sku/.test(err.message) ? 'SKU' : 'código de barras';
    res.status(409).json({ error: `Ya existe un producto con ese ${campo}.`, codigo: 'CODIGO_DUPLICADO' });
    return true;
  }
  if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    res.status(400).json({ error: 'La categoría, el sector o el producto base indicado no existe.' });
    return true;
  }
  return false;
};

const validarCampos = ({ nombre, precio }) => {
  const errores = [];

  if (nombre === undefined || nombre === null) {
    errores.push('El campo "nombre" es obligatorio.');
  } else if (typeof nombre !== 'string' || nombre.trim() === '') {
    errores.push('El campo "nombre" no puede estar vacío.');
  }

  if (precio === undefined || precio === null) {
    errores.push('El campo "precio" es obligatorio.');
  } else if (typeof precio !== 'number' || isNaN(precio) || precio < 0) {
    errores.push('El campo "precio" debe ser un número mayor o igual a cero.');
  }

  return errores;
};

// Un elaborado que se produce al vender y un combo no tienen stock propio: con ?estimado=1 su `stock` es cuántas unidades alcanzan a prepararse con las existencias de sus
// insumos (null si ninguno controla stock) y la fila lleva `stock_estimado`. Es opcional porque varias pantallas piden la lista solo para elegir un producto.
// shortcut: una consulta por elaborado; si la carta crece mucho, calcularlo en bloque.
const conStockEstimado = async (productos) => {
  const stock = await puertos.obtener('stock');
  for (const p of productos) {
    if (!(p.tipo === 'combo' || (p.tipo === 'elaborado' && p.modo_produccion !== 'previa'))) continue; // un combo rinde lo que rinde su componente más escaso
    p.stock = (await stock.disponibleUnidades(p.id)).cantidad;
    p.stock_estimado = true;
  }
  return productos;
};

const getAll = async (req, res) => {
  try {
    const productos = await Producto.getAll();
    res.json(req.query.estimado === '1' ? await conStockEstimado(productos) : productos);
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// GET /api/productos/:identifier — resuelve por ID (numérico) o por nombre (texto)
const getOne = async (req, res) => {
  const { identifier } = req.params;

  try {
    if (/^\d+$/.test(identifier)) {
      const id = parseInt(identifier, 10);
      const producto = await Producto.getById(id);
      if (!producto) {
        return res.status(404).json({ error: `Producto con id ${id} no encontrado.` });
      }
      return res.json(producto);
    }

    const productos = await Producto.getByNombre(identifier);
    if (!productos.length) {
      return res.status(404).json({ error: `No se encontraron productos con nombre "${identifier}".` });
    }
    return res.json(productos);
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// Lo que la sucursal en contexto cambia de la ficha compartida: `precio` y `sector_id`; con null vuelve a valer la ficha.
const deSucursal = async (req, res, next) => {
  const id = Number(req.params.id);
  const { precio, sector_id } = req.body;
  if (precio !== undefined && precio !== null && !(typeof precio === 'number' && precio >= 0))
    return res.status(400).json({ error: '"precio" es un número mayor o igual a cero, o null.' });
  try {
    if (!(await Producto.getById(id))) return res.status(404).json({ error: `Producto con id ${id} no encontrado.` });
    if (sector_id && !(await pool.query('SELECT 1 FROM sectores_comanda WHERE id = ? AND sucursal_id = ?', [sector_id, await Sucursal.id()]))[0].length)
      return res.status(404).json({ error: 'El sector no existe en esta sucursal.' });
    await PorSucursal.fijar(id, { precio, sector_id });
    await auditar(req, { modulo: 'ventas', accion: 'producto_sucursal', entidad: 'producto', entidad_id: String(id), detalle: JSON.stringify({ precio, sector_id }) });
    res.json(await Producto.getById(id));
  } catch (err) { next(err); }
};

const create = async (req, res) => {
  const { nombre, precio, descripcion, stock } = req.body;

  const errores = [...validarCampos({ nombre, precio }), ...validarCatalogo(req.body)];
  if (errores.length) return res.status(400).json({ errores });
  if (req.body.tipo === 'serializado' && !(await Funciones.estaActiva('VEN-SERIE')))
    return res.status(409).json({ error: 'El tipo "serializado" necesita la función VEN-SERIE.', codigo: 'FUNCION_DESACTIVADA', funcion: 'VEN-SERIE' });

  const rechazo = await reglasDeTipo(req.body);
  if (rechazo) return res.status(rechazo.status).json(rechazo.body);

  // Un pesable se vende por peso: pide su unidad de medida (el precio es por esa unidad). Pesable y fraccionable llevan stock con hasta 3 decimales.
  const pesable = ['pesable', 'fraccionable'].includes(req.body.tipo);
  if (req.body.tipo === 'pesable' && !req.body.unidad_medida) return res.status(400).json({ errores: [`Un pesable necesita su "unidad_medida" (${UNIDADES_MEDIDA.join(', ')}): el precio y el stock son por esa unidad.`] });
  if (stock !== undefined && (pesable ? !(Number.isFinite(stock) && stock >= 0 && hasta3Decimales(stock)) : (!Number.isInteger(stock) || stock < 0))) {
    return res.status(400).json({ errores: [pesable ? 'El campo "stock" debe ser un número mayor o igual a cero, con hasta 3 decimales.' : 'El campo "stock" debe ser un entero mayor o igual a cero.'] });
  }

  try {
    await heredarDeLaBase(req.body);
    const nuevo = await Producto.create({
      nombre: nombre.trim(),
      precio,
      descripcion: req.body.descripcion?.trim() ?? null,
      stock: stock ?? 0,
      ...catalogo(req.body),
    });
    if (req.body.tipo === 'combo') { // un combo no existe sin componentes: si no se pueden guardar, el artículo no se crea
      const motivo = await Producto.setComponentes(nuevo.id, req.body.componentes).catch(async (err) => { await Producto.remove(nuevo.id).catch(() => {}); throw err; });
      if (motivo) { await Producto.remove(nuevo.id); return res.status(400).json({ errores: [motivo] }); }
    }
    res.status(201).json(nuevo);
  } catch (err) {
    if (errorDeClave(err, res)) return;
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// El stock no se recibe acá: se fija al crear el producto y luego solo se descuenta
// automáticamente al cerrar cuentas (ver mesaController.cerrarCuenta).
const update = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'El parámetro "id" debe ser un número entero válido.' });

  const { nombre, precio, descripcion } = req.body;

  const errores = [...validarCampos({ nombre, precio }), ...validarCatalogo(req.body)];
  if (errores.length) return res.status(400).json({ errores });
  if (req.body.tipo === 'serializado' && !(await Funciones.estaActiva('VEN-SERIE')))
    return res.status(409).json({ error: 'El tipo "serializado" necesita la función VEN-SERIE.', codigo: 'FUNCION_DESACTIVADA', funcion: 'VEN-SERIE' });
  const rechazo = await reglasDeTipo(req.body, { id, componentesActuales: (await Producto.getComponentes(id)).length });
  if (rechazo) return res.status(rechazo.status).json(rechazo.body);

  try {
    const afectados = await Producto.update(id, {
      nombre: nombre.trim(),
      precio,
      descripcion: descripcion?.trim() ?? null,
      ...catalogo(req.body),
    });

    if (!afectados) return res.status(404).json({ error: `Producto con id ${id} no encontrado.` });
    if (req.body.tipo === 'combo' && req.body.componentes !== undefined) {
      const motivo = await Producto.setComponentes(id, req.body.componentes);
      if (motivo) return res.status(400).json({ errores: [motivo] });
    }

    const actualizado = await Producto.getById(id);
    res.json(actualizado);
  } catch (err) {
    if (errorDeClave(err, res)) return;
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const remove = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'El parámetro "id" debe ser un número entero válido.' });

  try {
    const afectados = await Producto.remove(id);
    if (!afectados) return res.status(404).json({ error: `Producto con id ${id} no encontrado.` });

    res.status(200).json({ message: `Producto con id ${id} eliminado correctamente.` });
  } catch (err) {
    if (err.code === 'PRODUCTO_CON_PEDIDOS') {
      return res.status(409).json({
        error: 'Este producto ya fue usado en pedidos y no se puede eliminar. Marcalo como "no disponible" (stock 0) en su lugar.',
      });
    }
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// --- Combo: componentes (Ventas RN03)

const getComponentes = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'El parámetro "id" debe ser un número entero válido.' });
  try {
    res.json(await Producto.getComponentes(id));
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// PUT /api/productos/:id/componentes  { componentes: [{ componente_id, cantidad }] } — reemplaza la lista completa.
const setComponentes = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: 'El parámetro "id" debe ser un número entero válido.' });
  const { componentes } = req.body;
  const mal = errorDeComponentes(componentes);
  if (mal) return res.status(400).json({ error: mal });

  try {
    const combo = await Producto.getById(id);
    if (!combo) return res.status(404).json({ error: `Producto con id ${id} no encontrado.` });
    if (combo.tipo !== 'combo') return res.status(400).json({ error: 'Solo un producto de tipo "combo" tiene componentes.' });
    const rechazo = await Producto.setComponentes(id, componentes);
    if (rechazo) return res.status(400).json({ error: rechazo });
    res.json(await Producto.getComponentes(id));
  } catch (err) {
    if (errorDeClave(err, res)) return;
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

// --- Receta: insumos que consume este producto (producto_insumos) ---

const getInsumosDeProducto = async (req, res) => {
  const producto_id = parseInt(req.params.id, 10);
  if (isNaN(producto_id)) return res.status(400).json({ error: 'El parámetro "id" debe ser un número entero válido.' });

  try {
    const producto = await Producto.getById(producto_id);
    if (!producto) return res.status(404).json({ error: `Producto con id ${producto_id} no encontrado.` });

    const insumos = await Insumo.getByProducto(producto_id);
    res.json(insumos);
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const addInsumoAProducto = async (req, res) => {
  const producto_id = parseInt(req.params.id, 10);
  if (isNaN(producto_id)) return res.status(400).json({ error: 'El parámetro "id" debe ser un número entero válido.' });

  const { insumo_id, cantidad_consumida, presentacion_id } = req.body;
  if (!Number.isInteger(insumo_id) || insumo_id <= 0)
    return res.status(400).json({ error: 'El campo "insumo_id" debe ser un entero positivo.' });
  if (typeof cantidad_consumida !== 'number' || isNaN(cantidad_consumida) || cantidad_consumida <= 0)
    return res.status(400).json({ error: 'El campo "cantidad_consumida" debe ser un número mayor a cero.' });

  try {
    const producto = await Producto.getById(producto_id);
    if (!producto) return res.status(404).json({ error: `Producto con id ${producto_id} no encontrado.` });

    const insumo = await Insumo.getById(insumo_id);
    if (!insumo) return res.status(404).json({ error: `Insumo con id ${insumo_id} no encontrado.` });

    // La cantidad puede estar en una presentación de uso "receta" del insumo (gramos de un ítem que se controla en kg):
    // se guarda su ID y el factor de esa versión (RF02).
    let presentacion = null;
    if (presentacion_id !== undefined && presentacion_id !== null) {
      presentacion = await Presentacion.getById(presentacion_id);
      const vigente = presentacion && (!presentacion.vigente_hasta || new Date(presentacion.vigente_hasta) > new Date());
      if (!presentacion || presentacion.insumo_id !== insumo_id || !String(presentacion.usos).split(',').includes('receta') || !vigente)
        return res.status(400).json({ error: 'La presentación debe ser una presentación vigente de uso "receta" de ese insumo.' });
    }
    const linea = await Insumo.addToProducto(producto_id, insumo_id, cantidad_consumida, undefined, presentacion ? { presentacion_id: presentacion.id, factor_aplicado: presentacion.factor } : {});
    await (await puertos.obtener('stock')).recetaCambiada(producto_id, req.usuario?.sub);
    res.status(201).json(linea);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY')
      return res.status(409).json({ error: 'Ese insumo ya está en la receta de este producto. Editá la cantidad en su lugar.' });
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const updateInsumoDeProducto = async (req, res) => {
  const producto_id = parseInt(req.params.id, 10);
  const linea_id = parseInt(req.params.insumoProductoId, 10);
  if (isNaN(producto_id) || isNaN(linea_id))
    return res.status(400).json({ error: 'Los parámetros "id" e "insumoProductoId" deben ser enteros válidos.' });

  const { cantidad_consumida } = req.body;
  if (typeof cantidad_consumida !== 'number' || isNaN(cantidad_consumida) || cantidad_consumida <= 0)
    return res.status(400).json({ error: 'El campo "cantidad_consumida" debe ser un número mayor a cero.' });

  try {
    const linea = await Insumo.getLinea(linea_id);
    if (!linea || linea.producto_id !== producto_id)
      return res.status(404).json({ error: `Insumo con id de línea ${linea_id} no encontrado en la receta de este producto.` });

    await Insumo.updateCantidad(linea_id, cantidad_consumida);
    await (await puertos.obtener('stock')).recetaCambiada(producto_id, req.usuario?.sub);
    res.json({ ...linea, cantidad_consumida });
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

const removeInsumoDeProducto = async (req, res) => {
  const producto_id = parseInt(req.params.id, 10);
  const linea_id = parseInt(req.params.insumoProductoId, 10);
  if (isNaN(producto_id) || isNaN(linea_id))
    return res.status(400).json({ error: 'Los parámetros "id" e "insumoProductoId" deben ser enteros válidos.' });

  try {
    const linea = await Insumo.getLinea(linea_id);
    if (!linea || linea.producto_id !== producto_id)
      return res.status(404).json({ error: `Insumo con id de línea ${linea_id} no encontrado en la receta de este producto.` });

    await Insumo.removeFromProducto(linea_id);
    await (await puertos.obtener('stock')).recetaCambiada(producto_id, req.usuario?.sub);
    res.json({ message: 'Insumo quitado de la receta.', producto_id, id: linea_id });
  } catch (err) {
    logger.error(`${req.method} ${req.originalUrl} - ${err.message}`, { stack: err.stack });
    res.status(500).json({ error: 'Error interno del servidor', detail: err.message });
  }
};

module.exports = {
  getAll, getOne, create, update, remove, deSucursal,
  getComponentes, setComponentes, validarPeso,
  getInsumosDeProducto, addInsumoAProducto, updateInsumoDeProducto, removeInsumoDeProducto,
};
