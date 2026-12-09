// El ticket no fiscal impreso (no necesita base: se genera el PDF con datos fijos).
process.env.TICKET_NEGOCIO_NOMBRE = 'Mi Negocio';
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { PassThrough } = require('node:stream');
const { generarTicketVenta } = require('../src/services/ticketService');

// pdfkit comprime cada página y escribe el texto en hexadecimal, partido por el espaciado entre letras.
const textoPdf = async (tipo) => {
  const res = Object.assign(new PassThrough(), { setHeader() {} });
  const partes = [];
  res.on('data', (d) => partes.push(d));
  const fin = new Promise((r) => res.on('end', r));
  generarTicketVenta(res, { numeroMesa: 3, venta: { id_global: 'X', modalidad: 'salon', created_at: new Date(), total: 200, tipo_no_fiscal: tipo, numero_no_fiscal: 7, detalle: [{ nombre: 'Cafe', cantidad: 2, precio_unitario: 100 }] } });
  await fin;
  const crudo = Buffer.concat(partes).toString('latin1');
  return [...crudo.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map(([, s]) => zlib.inflateSync(Buffer.from(s, 'latin1')).toString('latin1'))
    .join('').split('\n').map((l) => [...l.matchAll(/<([0-9a-f]+)>/g)].map(([, h]) => Buffer.from(h, 'hex').toString('latin1')).join('')).join('\n');
};

test('Ventas: el ticket no fiscal sale numerado y con el nombre del negocio', async () => {
  assert.match(await textoPdf('ticket'), /Mi Negocio[\s\S]*TICKET N. 7[\s\S]*TOTAL: \$200/);
});
