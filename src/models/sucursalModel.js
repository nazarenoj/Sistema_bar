// Alta y cambios de empresas (CUIT) y sucursales dentro de la base del cliente. Una sucursal nueva no necesita nada más: su depósito y la
// configuración por empresa se crean la primera vez que hacen falta.
const pool = require('../config/db');
const registro = require('../instancias/registro');
const Sucursal = require('../sucursales/contexto');

class SucursalInvalida extends Error {}
const invalida = (m, status = 400) => Object.assign(new SucursalInvalida(m), { status });
const digitos = (c) => String(c ?? '').replace(/\D/g, '');
const texto = (v, que, max) => {
  const t = String(v ?? '').trim();
  if (!t || t.length > max) throw invalida(`${que} es obligatorio (hasta ${max} letras).`);
  return t;
};
// nombre en la API -> clave en `empresas.arca` (las de "afip" en instancias.json)
const ARCA = { entorno: 'entorno', condicion_iva: 'condicionIvaEmisor', cert_path: 'certPath', key_path: 'keyPath', domicilio_comercial: 'domicilioComercial', inicio_actividades: 'inicioActividades', ingresos_brutos: 'ingresosBrutos' };
const VALIDO = {
  entorno: (v) => ['homologacion', 'produccion'].includes(v),
  condicion_iva: (v) => ['monotributista', 'responsable_inscripto'].includes(v),
  // El certificado se lee del disco del servidor: solo desde la carpeta certs del sistema.
  cert_path: (v) => /^\.\/certs\/[\w./-]+$/.test(v) && !v.includes('..'),
  key_path: (v) => /^\.\/certs\/[\w./-]+$/.test(v) && !v.includes('..'),
};

// La empresa 1 y la sucursal 1 usan los datos de la instancia mientras no tengan propios.
const instancia = async () => (await pool.query('SELECT codigo_instancia, razon_social, cuit, sucursal FROM configuracion_instancia WHERE id = 1'))[0][0] ?? {};

const filasEmpresa = async () => {
  const p = await instancia();
  const { afip } = registro.actual(); // el CUIT con el que factura: puede estar solo en el .env o en instancias.json
  return (await pool.query('SELECT id, razon_social, cuit, arca FROM empresas ORDER BY id'))[0]
    .map((e) => (e.id === 1 ? { ...e, razon_social: e.razon_social ?? p.razon_social ?? (afip.razonSocial || null), cuit: e.cuit ?? p.cuit ?? (afip.cuit || null) } : e));
};
const vistaEmpresa = ({ arca, ...e }) => {
  const a = JSON.parse(arca || '{}');
  return { ...e, ...Object.fromEntries(Object.entries(ARCA).map(([k, j]) => [k, a[j] ?? null])) };
};
const empresas = async () => (await filasEmpresa()).map(vistaEmpresa);

const sucursales = async () => {
  const porId = new Map((await filasEmpresa()).map((e) => [e.id, e]));
  const aqui = (await Sucursal.actual())?.id;
  const p = await instancia();
  return (await pool.query('SELECT id, empresa_id, codigo, nombre, punto_venta, activa FROM sucursales ORDER BY id'))[0]
    .map((s) => ({ ...s, codigo: s.codigo ?? p.codigo_instancia, nombre: s.nombre ?? p.sucursal, activa: !!s.activa, empresa: porId.get(s.empresa_id)?.razon_social ?? null, esta: s.id === aqui }));
};

const guardarEmpresa = async (id, d) => {
  const lista = await filasEmpresa();
  const previa = id === null ? null : lista.find((e) => e.id === id);
  if (id !== null && !previa) throw invalida('Empresa no encontrada.', 404);
  const razon = texto(d.razon_social ?? previa?.razon_social, 'La razón social', 120);
  const cuit = digitos(d.cuit ?? previa?.cuit);
  if (cuit.length !== 11) throw invalida('El CUIT tiene 11 números.');
  if (lista.some((e) => e.id !== id && digitos(e.cuit) === cuit)) throw invalida('Ya hay una empresa con ese CUIT.', 409);
  if (previa?.cuit && digitos(previa.cuit) !== cuit) {
    const [[f]] = await pool.query('SELECT 1 AS hay FROM facturas f JOIN sucursales s ON s.id = f.sucursal_id WHERE s.empresa_id = ? LIMIT 1', [id]);
    if (f) throw invalida('El CUIT no se cambia después de haber facturado: cargá otra empresa.', 409);
  }
  const arca = JSON.parse(previa?.arca || '{}');
  let propia = !!previa?.arca;
  for (const [k, clave] of Object.entries(ARCA)) {
    if (d[k] === undefined) continue;
    const v = String(d[k] ?? '').trim();
    if (!v) { delete arca[clave]; continue; }
    if (v.length > 120 || (VALIDO[k] && !VALIDO[k](v))) throw invalida(k.endsWith('_path') ? 'El certificado y la clave van como ./certs/carpeta/archivo.' : `${k} no es válido.`);
    arca[clave] = v;
    propia = true;
  }
  const json = propia ? JSON.stringify({ ...arca, cuit, razonSocial: razon }) : null;
  if (id === null) id = (await pool.query('INSERT INTO empresas (razon_social, cuit, arca) VALUES (?, ?, ?)', [razon, cuit, json]))[0].insertId;
  else await pool.query('UPDATE empresas SET razon_social = ?, cuit = ?, arca = ? WHERE id = ?', [razon, cuit, json, id]);
  Sucursal.invalidar();
  return (await empresas()).find((e) => e.id === id);
};

// Dos sucursales del mismo CUIT no comparten punto de venta (la 1 sin uno propio usa el de la instancia).
const revisarPuntoVenta = async (numero, empresaId, id) => {
  if (numero === null) return;
  if (!Number.isInteger(numero) || numero < 1 || numero > 99998) throw invalida('El punto de venta es un número entre 1 y 99998.');
  const otra = (await sucursales()).find((s) => s.id !== id && s.empresa_id === empresaId && (s.punto_venta ?? (s.id === 1 ? registro.actual().afip.puntoVenta : null)) === numero);
  if (otra) throw invalida(`El punto de venta ${numero} ya lo usa ${otra.nombre}.`, 409);
};
const numeroDe = (v) => (v === null || v === '' ? null : Number(v));

const crear = async (d) => {
  const empresaId = Number(d.empresa_id);
  if (!(await filasEmpresa()).some((e) => e.id === empresaId)) throw invalida('Elegí la empresa de la sucursal.');
  const nombre = texto(d.nombre, 'El nombre', 80);
  const codigo = String(d.codigo ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{2,10}$/.test(codigo)) throw invalida('El código son 2 a 10 letras mayúsculas o números.');
  // El código encabeza el identificador de cada documento: no se repite ni se cambia.
  if (codigo === (await instancia()).codigo_instancia || (await sucursales()).some((s) => s.codigo === codigo)) throw invalida('Ese código ya está en uso.', 409);
  const pv = numeroDe(d.punto_venta ?? null);
  await revisarPuntoVenta(pv, empresaId, null);
  const [r] = await pool.query('INSERT INTO sucursales (empresa_id, codigo, nombre, punto_venta) VALUES (?, ?, ?, ?)', [empresaId, codigo, nombre, pv]);
  Sucursal.invalidar();
  return (await sucursales()).find((s) => s.id === r.insertId);
};

// De baja no se puede entrar: lo que quede abierto no se podría cerrar.
const abiertoEn = async (id) => {
  const [[f]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM fin_turnos t JOIN fin_cuentas c ON c.id = t.cuenta_id WHERE t.estado = 'abierto' AND c.sucursal_id = ?) AS turnos,
            (SELECT COUNT(*) FROM pedidos WHERE estado = 'activo' AND sucursal_id = ?) AS mesas,
            (SELECT COUNT(*) FROM onl_pedidos WHERE estado NOT IN ('entregado', 'cancelado', 'devuelto') AND sucursal_id = ?) AS online`, [id, id, id]);
  return [[f.turnos, 'turnos de caja'], [f.mesas, 'pedidos de salón'], [f.online, 'pedidos online']].filter(([n]) => Number(n)).map(([n, que]) => `${que}: ${n}`);
};

const editar = async (id, d) => {
  const s = (await sucursales()).find((x) => x.id === id);
  if (!s) throw invalida('Sucursal no encontrada.', 404);
  const campos = {};
  if (d.nombre !== undefined) campos.nombre = texto(d.nombre, 'El nombre', 80);
  if (d.punto_venta !== undefined) { campos.punto_venta = numeroDe(d.punto_venta); await revisarPuntoVenta(campos.punto_venta, s.empresa_id, id); }
  if (d.activa !== undefined) {
    // Como no se puede dar de baja la sucursal desde la que se está, siempre queda al menos una activa.
    if (!d.activa && s.esta) throw invalida('No se puede dar de baja la sucursal en la que estás.', 409);
    const abierto = d.activa ? [] : await abiertoEn(id);
    if (abierto.length) throw invalida(`No se puede dar de baja con cosas abiertas (${abierto.join(', ')}). Entrá en esa sucursal y cerralas.`, 409);
    campos.activa = d.activa ? 1 : 0;
  }
  const claves = Object.keys(campos);
  if (claves.length) await pool.query(`UPDATE sucursales SET ${claves.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...claves.map((k) => campos[k]), id]);
  Sucursal.invalidar();
  return (await sucursales()).find((x) => x.id === id);
};

module.exports = { SucursalInvalida, empresas, sucursales, guardarEmpresa, crear, editar };
