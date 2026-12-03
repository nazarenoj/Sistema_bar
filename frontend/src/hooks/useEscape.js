import { useEffect, useRef } from 'react'

// Pila de ventanas abiertas: Escape cierra solo la de arriba (una confirmación sobre un modal no cierra los dos).
const pila = []

export default function useEscape(onClose, activo = true) {
  const ref = useRef(onClose)
  ref.current = onClose
  useEffect(() => {
    if (!activo) return
    const item = () => ref.current?.()
    pila.push(item)
    const f = (e) => e.key === 'Escape' && pila[pila.length - 1] === item && item()
    window.addEventListener('keydown', f)
    return () => {
      pila.splice(pila.indexOf(item), 1)
      window.removeEventListener('keydown', f)
    }
  }, [activo])
}
