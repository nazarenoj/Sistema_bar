// Única fuente de verdad para la configuración de ARCA (ex AFIP). Es la de la empresa (CUIT) de la
// sucursal en contexto, y el punto de venta es de la sucursal. La empresa 1 y su sucursal 1 toman de
// la instancia (instancias.json o .env) lo que no tengan cargado en la base. Ningún otro archivo del
// módulo de facturación debe leer process.env directamente. Se lee en cada acceso, por eso es un Proxy.
const { actual } = require('../instancias/registro');
const Sucursal = require('../sucursales/contexto');
const afipDesdeEnv = require('./afipEnv');

// Otra empresa no hereda la identidad de la instancia: sin sus datos no emite con un CUIT ajeno.
const SIN_DATOS = { entorno: 'homologacion', condicionIvaEmisor: 'monotributista', cuit: '', certPath: '', keyPath: '', razonSocial: '', domicilioComercial: '', inicioActividades: '', ingresosBrutos: '' };

const deLaEmpresa = (s) => {
  const base = actual().afip;
  if (!s || (s.empresa_id === 1 && !s.arca)) return base;
  return afipDesdeEnv({ ...(s.empresa_id === 1 ? base : SIN_DATOS), ...JSON.parse(s.arca || '{}') });
};

// Pedirlo en una sucursal que no puede emitir falla: nunca sale un comprobante con el punto de venta de otra.
const puntoVenta = (s) => {
  if (!s) return actual().afip.puntoVenta;
  const numero = s.punto_venta ?? (s.id === 1 ? actual().afip.puntoVenta : null);
  if (!numero || (s.empresa_id !== 1 && !deLaEmpresa(s).cuit))
    throw Object.assign(new Error('Esta sucursal no tiene configurados el punto de venta y los datos de ARCA de su empresa.'), { status: 409, codigo: 'ARCA_SIN_CONFIGURAR' });
  return numero;
};

module.exports = new Proxy({}, {
  get: (_, clave) => (clave === 'puntoVenta' ? puntoVenta(Sucursal.enCurso()) : deLaEmpresa(Sucursal.enCurso())[clave]),
});
