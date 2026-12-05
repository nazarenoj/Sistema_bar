import { Campo } from './Modal'

// Informes «sucursal / todas»: solo aparece si el usuario entra a más de una. Vacío = la de la sesión.
export default function FiltroSucursal({ usuario, value, onChange }) {
  if (!(usuario?.sucursales?.length > 1)) return null
  return (
    <Campo etiqueta="Sucursal">
      <select value={value ?? ''} onChange={e => onChange(e.target.value)} className="campo w-full">
        <option value="">{usuario.sucursal?.nombre}</option>
        <option value="todas">Todas</option>
        {usuario.sucursales.filter(s => s.id !== usuario.sucursal?.id).map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
      </select>
    </Campo>
  )
}
