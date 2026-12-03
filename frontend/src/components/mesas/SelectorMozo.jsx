import { useState, useEffect } from 'react'
import * as api from '../../api'

// Mozo o vendedor del pedido (Ventas RF05). Sin elegir, queda quien lo abre; sin permiso para ver usuarios no se muestra.
export default function SelectorMozo({ valor, onChange, className = '' }) {
  const [usuarios, setUsuarios] = useState([])
  useEffect(() => {
    if (!api.can(api.getUsuario(), 'usuarios.gestionar')) return
    api.getUsuarios().then(u => setUsuarios(u.filter(x => x.activo !== 0 && x.activo !== false))).catch(() => {})
  }, [])
  if (!usuarios.length) return null
  return (
    <select aria-label="Mozo o vendedor" value={valor} onChange={e => onChange(e.target.value)} className={`campo text-stone-800 ${className}`}>
      <option value="">Atiende: yo</option>
      {usuarios.map(u => <option key={u.id} value={u.id}>Atiende: {u.username}</option>)}
    </select>
  )
}
