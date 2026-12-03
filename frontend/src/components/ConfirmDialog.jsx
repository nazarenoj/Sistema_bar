import { useEffect } from 'react'
import useEscape from '../hooks/useEscape'

export default function ConfirmDialog({ state, onResolve }) {
  const open = !!state
  useEscape(() => onResolve(false), open)

  useEffect(() => {
    if (!open || state.input) return // al pedir un texto, Enter lo envía el formulario
    const onKeyDown = (e) => {
      if (e.key === 'Enter') onResolve(true)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, state, onResolve])

  if (!open) return null

  const {
    message,
    title = 'Confirmar',
    confirmLabel = 'Confirmar',
    cancelLabel = 'Cancelar',
    danger = true,
    input, // { valor?, opcional? }: pide un texto y resuelve con él en lugar de true
  } = state

  return (
    <div
      className="fixed inset-0 z-[300] flex items-center justify-center bg-black/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onResolve(false)}
    >
      <form
        onSubmit={(e) => { e.preventDefault(); onResolve(input ? e.target.elements.texto.value.trim() : true) /* cancelar devuelve false; texto opcional vacío, '' */ }}
        className="animate-fade-in bg-white rounded-2xl shadow-2xl w-full max-w-sm mx-4 overflow-hidden"
      >
        <div className="px-6 pt-6 pb-2">
          <h2 className="font-bold text-lg text-stone-900">{title}</h2>
          <label htmlFor="texto" className="block mt-2 text-sm text-stone-600">{message}</label>
          {input && (
            <input id="texto" name="texto" autoFocus required={!input.opcional} pattern={input.opcional ? undefined : '.*\\S.*'} maxLength={255} defaultValue={input.valor ?? ''}
              onFocus={(e) => e.target.select()} className="campo w-full mt-2" />
          )}
        </div>
        <div className="flex gap-3 px-6 pb-6 pt-4">
          <button
            type="button"
            onClick={() => onResolve(false)}
            className="flex-1 border border-stone-300 text-stone-700 py-2 rounded-lg font-medium text-sm hover:bg-stone-50 transition"
          >
            {cancelLabel}
          </button>
          <button
            type="submit"
            autoFocus={!input}
            className={`flex-1 py-2 rounded-lg font-medium text-sm text-white transition ${
              danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-cafe-800 hover:bg-cafe-700'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </form>
    </div>
  )
}
