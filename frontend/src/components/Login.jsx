import { useState, useEffect } from 'react'
import * as api from '../api'

export default function Login({ onLogin }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [terminal, setTerminal] = useState(api.getTerminal())
  const [instancia, setInstancia] = useState(api.getInstancia())
  const [verTerminal, setVerTerminal] = useState(false)
  const [codigo, setCodigo] = useState('')
  const [pide2fa, setPide2fa] = useState(false)
  const [error, setError] = useState('')
  const [aviso] = useState(api.getAviso())
  const [submitting, setSubmitting] = useState(false)
  const [sucursales, setSucursales] = useState([])
  const [locales, setLocales] = useState([]) // sucursales entre las que elegir, si el usuario entra en más de una
  const [local, setLocal] = useState('')

  // La primera es la Casa Central: es la que atiende cuando no se indica ninguna, por eso su valor queda vacío.
  const elegir = (valor) => { api.setInstancia(valor); setInstancia(valor); setTerminal(api.getTerminal()) }
  useEffect(() => {
    api.getSucursalesIngreso().then(l => {
      setSucursales(l)
      if (l.length && !l.slice(1).some(s => s.codigo === api.getInstancia())) elegir('')
    }).catch(() => {})
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      api.setInstancia(instancia.trim().toUpperCase())
      api.setTerminal(terminal.trim().toUpperCase())
      const data = await api.login(username.trim(), password, codigo.trim(), local)
      api.clearAviso()
      api.setToken(data.token)
      api.setUsuario(data.usuario)
      onLogin(data.usuario)
    } catch (err) {
      if (err.detalle?.requiere_2fa) setPide2fa(true)
      if (err.detalle?.requiere_sucursal) { setLocales(err.detalle.sucursales); setLocal(String(err.detalle.sucursales[0].id)) }
      setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-stone-50 px-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-sm">
        <p className="text-xs font-semibold text-cafe-800 uppercase tracking-widest mb-1">Sistema</p>
        <h1 className="text-2xl font-black text-stone-800 mb-6">Chapola</h1>

        {aviso && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 text-sm px-4 py-2.5 rounded-lg mb-4">
            {aviso}
          </div>
        )}

        {sucursales.length > 1 && (
          <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1">
            Sucursal
            <select value={instancia} onChange={(e) => elegir(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1 mb-3 text-sm bg-white normal-case focus:outline-none focus:ring-2 focus:ring-marca-500">
              {sucursales.map((s, i) => <option key={s.codigo} value={i === 0 ? '' : s.codigo}>{s.nombre}</option>)}
            </select>
          </label>
        )}

        <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1">
          Usuario
        </label>
        <input
          type="text"
          value={username}
          onChange={(e) => { setUsername(e.target.value); setLocales([]); setLocal('') }}
          autoFocus
          required
          className="w-full border rounded-lg px-3 py-2 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
        />

        <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1">
          Contraseña
        </label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          className="w-full border rounded-lg px-3 py-2 mb-4 text-sm focus:outline-none focus:ring-2 focus:ring-marca-500"
        />

        {locales.length > 0 && (
          <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1">
            Sucursal
            <select value={local} onChange={(e) => setLocal(e.target.value)} className="w-full border rounded-lg px-3 py-2 mt-1 mb-4 text-sm bg-white normal-case focus:outline-none focus:ring-2 focus:ring-marca-500">
              {locales.map(s => <option key={s.id} value={s.id}>{s.nombre}</option>)}
            </select>
          </label>
        )}

        {pide2fa && (
          <>
            <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1">
              Código de la aplicación (o de recuperación)
            </label>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              autoFocus
              required
              className="w-full border rounded-lg px-3 py-2 mb-4 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-marca-500"
            />
          </>
        )}

        {error && <p className="text-rose-600 text-sm mb-4">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="w-full bg-cafe-800 text-white py-2.5 rounded-xl font-bold hover:bg-cafe-700 transition disabled:opacity-50"
        >
          {submitting ? 'Ingresando…' : 'Ingresar'}
        </button>

        <div className="mt-5 text-center">
          {verTerminal || terminal || (instancia && !sucursales.length) ? (
            <div>
              <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1 text-left">
                Código de esta terminal
              </label>
              <input
                type="text"
                value={terminal}
                onChange={(e) => setTerminal(e.target.value.toUpperCase())}
                maxLength={8}
                placeholder="Lo da el Administrador"
                className="w-full border rounded-lg px-3 py-2 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-marca-500"
              />
              {!sucursales.length && (
                <>
                  <label className="block text-xs font-semibold text-stone-500 uppercase tracking-wide mb-1 mt-3 text-left">
                    Cliente (solo si el Administrador lo indica)
                  </label>
                  <input
                    type="text"
                    value={instancia}
                    onChange={(e) => setInstancia(e.target.value.toUpperCase())}
                    maxLength={10}
                    className="w-full border rounded-lg px-3 py-2 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-marca-500"
                  />
                </>
              )}
            </div>
          ) : (
            <button type="button" onClick={() => setVerTerminal(true)} className="text-xs text-stone-400 hover:text-stone-600">
              Configurar terminal
            </button>
          )}
        </div>
      </form>
    </div>
  )
}
