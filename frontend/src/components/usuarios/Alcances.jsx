import Modulo from '../layout/Modulo'

// Alcances por usuario (RF03). Caja, depósito y sector se guardan uno por fila; «otro» (solo por API) se conserva.
const LISTAS = [['cajas', 'caja', 'Solo estas cajas', '/financiero/cuentas'], ['depositos', 'deposito', 'Solo estos depósitos', '/depositos'], ['sectores', 'sector', 'Solo estos sectores de comanda', '/sectores']]
const PROPIOS = ['propias', 'turno', 'caja', 'deposito', 'sector']
export default function Alcances(p) {
  return (
    <Modulo {...p} tabs={[{
      id: 'alcances', titulo: 'Alcances', ruta: '/usuarios', ocultar: ['password_hash'],
      ayuda: 'Por omisión, salvo el Administrador, cada usuario ve solo las ventas que registró; para que vea las de todos hay que darle «Ver las ventas de todos» en su rol. Marcar turno o caja le muestra en cambio lo cobrado ahí. Si marcás varias limitaciones, se aplican juntas. Al Administrador no se le aplican.',
      acciones: [{
        titulo: 'Alcances', metodo: 'PUT', permiso: 'usuarios.roles.gestionar', ruta: (f) => `/roles/usuarios/${f.id}`, detalle: (f) => `/roles/usuarios/${f.id}`,
        campos: [
          { k: 'propias', etiqueta: 'Ve solo las ventas que registró', tipo: 'checkbox', ancho: 'completo' },
          { k: 'turno', etiqueta: 'Ve solo lo cobrado en su turno de caja abierto', tipo: 'checkbox', ancho: 'completo' },
          ...LISTAS.map(([k, , etiqueta, ruta]) => ({ k, etiqueta, tipo: 'multi', fuente: { ruta }, ayuda: 'Sin marcar ninguno, no se limita.' })),
        ],
        inicial: (f, d) => {
          const a = d?.alcances ?? []
          return { propias: a.some(x => x.tipo === 'propias'), turno: a.some(x => x.tipo === 'turno'), otros: a.filter(x => !PROPIOS.includes(x.tipo)),
            // Un valor viejo sin número (nombre o vacío) no tiene casilla: si se reenviara, el servidor rechazaría todo el formulario sin que se pueda destildar.
            ...Object.fromEntries(LISTAS.map(([k, tipo]) => [k, a.filter(x => x.tipo === tipo && /^[1-9]\d*$/.test(x.valor)).map(x => x.valor)])) }
        },
        body: (f, v) => ({ alcances: [...(v.otros ?? []), ...['propias', 'turno'].filter(t => v[t]).map(tipo => ({ tipo })),
          ...LISTAS.flatMap(([k, tipo]) => (v[k] ?? []).map(valor => ({ tipo, valor: String(valor) })))] }),
      }],
    }]} />
  )
}
