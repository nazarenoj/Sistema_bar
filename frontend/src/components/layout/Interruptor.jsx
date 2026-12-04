// Interruptor de encendido/apagado: una casilla común (accesible con teclado) con forma de llave.
export default function Interruptor({ activo, onChange, etiqueta, disabled = false }) {
  return (
    <label className={`relative inline-flex items-center gap-2 text-sm text-stone-700 select-none ${disabled ? 'opacity-50' : 'cursor-pointer'}`}>
      <input type="checkbox" role="switch" checked={activo} disabled={disabled} onChange={e => onChange(e.target.checked)} className="peer sr-only" />
      <span aria-hidden="true" className="relative h-5 w-9 shrink-0 rounded-full bg-stone-300 transition peer-checked:bg-marca-600 peer-focus-visible:ring-2 peer-focus-visible:ring-cafe-700 peer-focus-visible:ring-offset-1 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform after:content-[''] peer-checked:after:translate-x-4" />
      {etiqueta}
    </label>
  )
}
