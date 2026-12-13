import { useState } from 'react'
import useEscape from '../hooks/useEscape'

// Pide la credencial de un supervisor cuando una acción "requiere autorización" (Usuarios RF05).
// El supervisor tiene que ser otro usuario: el servidor rechaza la autorización propia.
export default function AutorizacionModal({ permiso, motivo, onResolve }) {
  useEscape(() => onResolve(null)) // cancelar equivale a no autorizar
  const [conPassword, setConPassword] = useState(false)
  const [usuario, setUsuario] = useState('')
  const [credencial, setCredencial] = useState('')

  const enviar = (e) => {
    e.preventDefault()
    onResolve({ credencial, ...(conPassword && { usuario: usuario.trim() }) })
  }
  const campo = 'w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500'

  return (
    // Por encima de la ventana de cobro (z-70): si no, queda tapada y no se puede autorizar.
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <form onSubmit={enviar} className="bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6 space-y-4">
        <h2 className="font-bold text-lg text-stone-800">Necesita autorización</h2>
        {motivo && <p className="text-sm font-semibold text-rose-600">{motivo}</p>}
        <p className="text-sm text-stone-500">
          Esta acción ({permiso}) la tiene que aprobar un supervisor. Que ponga su {conPassword ? 'usuario y contraseña' : 'PIN o pase su tarjeta'}.
        </p>
        {conPassword && <input value={usuario} onChange={(e) => setUsuario(e.target.value)} placeholder="Usuario del supervisor" required className={campo} />}
        <input type="password" value={credencial} onChange={(e) => setCredencial(e.target.value)} autoFocus required
          placeholder={conPassword ? 'Contraseña' : 'PIN o tarjeta'} autoComplete="off" className={campo} />
        <button type="button" onClick={() => setConPassword(!conPassword)} className="text-xs text-cafe-800">
          {conPassword ? 'Usar PIN o tarjeta' : 'Usar usuario y contraseña'}
        </button>
        <div className="flex gap-3">
          <button type="button" onClick={() => onResolve(null)} className="flex-1 border border-stone-300 text-stone-700 py-2 rounded-lg font-medium text-sm hover:bg-stone-50">Cancelar</button>
          <button type="submit" className="flex-1 bg-cafe-800 text-white py-2 rounded-lg font-medium text-sm hover:bg-cafe-700">Autorizar</button>
        </div>
      </form>
    </div>
  )
}
