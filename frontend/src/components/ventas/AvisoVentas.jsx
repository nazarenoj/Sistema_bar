import * as api from '../../api'

// Ventas RN23: quien no ve las ventas de todos tiene que saber que lo que mira es parcial.
export const veTodasLasVentas = (usuario = api.getUsuario()) => usuario?.permisos?.['ventas.historial.ver_todas'] === 'permitido'

export default function AvisoVentas() {
  if (veTodasLasVentas()) return null
  return (
    <p role="note" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
      <strong>Estás viendo solo tus ventas</strong> (o las de tu turno o caja, si te asignaron ese alcance). Para ver las de todos hace falta el permiso «Ver las ventas de todos», que por omisión tiene solo el Administrador.
    </p>
  )
}
