import { useState, useEffect } from 'react'
import * as api from '../../api'
import { Campo } from '../layout/Modal'
import Spinner from '../Spinner'

const SEVERIDADES = [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta'], ['critica', 'Crítica']]

const desde = (e) => ({
  host: e.host ?? '', puerto: e.puerto, seguro: e.seguro, usuario: e.usuario ?? '', remitente: e.remitente ?? '',
  severidad_minima: e.severidad_minima, activo: e.host ? e.activo : true, roles: e.roles, tiene_password: e.tiene_password, password: '', borrar: false,
})

// Cuenta de correo que envía los avisos de esta instancia (Usuarios RF24; función USU-CORREO).
export default function CorreoConfig({ addToast }) {
  const [v, setV] = useState(null)
  const [roles, setRoles] = useState([])
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    Promise.all([api.llamar('/correo'), api.getRoles()])
      .then(([e, r]) => { setV(desde(e)); setRoles(r) })
      .catch(err => setError(err.message))
  }, [])

  if (error) return <p className="text-sm text-rose-600">{error}</p>
  if (!v) return <div className="flex justify-center py-8"><Spinner size="lg" /></div>

  const poner = (k) => (e) => { const x = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setV(p => ({ ...p, [k]: x })) }
  const alternarRol = (codigo) => setV(p => ({ ...p, roles: p.roles.includes(codigo) ? p.roles.filter(x => x !== codigo) : [...p.roles, codigo] }))

  const guardar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    try {
      const { password, borrar, tiene_password, puerto, usuario, ...resto } = v
      const r = await api.llamar('/correo', { method: 'PUT', body: {
        ...resto, puerto: Number(puerto), usuario: usuario.trim() || null,
        ...(borrar ? { password: '' } : password && { password }),
      } })
      setV(desde(r))
      addToast('Configuración de correo guardada.')
    } catch (err) { addToast(err.message, 'error') } finally { setEnviando(false) }
  }

  const casilla = (k, texto) => (
    <label className="flex items-center gap-2 text-sm text-stone-700"><input type="checkbox" checked={v[k]} onChange={poner(k)} className="accent-cafe-800" /> {texto}</label>
  )

  return (
    <form onSubmit={guardar} className="bg-white rounded-2xl shadow-sm border p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
      <h2 className="sm:col-span-2 font-semibold text-stone-700">Cuenta que envía los avisos</h2>
      <Campo etiqueta="Servidor SMTP"><input required value={v.host} onChange={poner('host')} placeholder="smtp.ejemplo.com" className="campo w-full" /></Campo>
      <Campo etiqueta="Puerto"><input required type="number" min="1" max="65535" value={v.puerto} onChange={poner('puerto')} className="campo w-full" /></Campo>
      <div className="sm:col-span-2">{casilla('seguro', 'TLS directo (puerto 465). Sin marcar usa STARTTLS (puerto 587).')}</div>
      <Campo etiqueta="Usuario"><input value={v.usuario} onChange={poner('usuario')} autoComplete="off" className="campo w-full" /></Campo>
      <Campo etiqueta="Contraseña">
        <input type="password" value={v.password} onChange={poner('password')} disabled={v.borrar} autoComplete="new-password" maxLength={500}
          placeholder={v.tiene_password ? 'Guardada (vacío la conserva)' : 'Sin cargar'} className="campo w-full" />
      </Campo>
      {v.tiene_password && <div className="sm:col-span-2">{casilla('borrar', 'Borrar la contraseña guardada')}</div>}
      <Campo etiqueta="Remitente"><input required type="email" value={v.remitente} onChange={poner('remitente')} className="campo w-full" /></Campo>
      <Campo etiqueta="Avisar desde la severidad">
        <select value={v.severidad_minima} onChange={poner('severidad_minima')} className="campo w-full">
          {SEVERIDADES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
        </select>
      </Campo>
      <fieldset className="sm:col-span-2">
        <legend className="text-sm text-stone-500 mb-1">Roles que reciben las alertas</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {roles.map(r => (
            <label key={r.codigo} className="flex items-center gap-2 text-sm text-stone-700"><input type="checkbox" checked={v.roles.includes(r.codigo)} onChange={() => alternarRol(r.codigo)} className="accent-cafe-800" /> {r.nombre}</label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">{casilla('activo', 'Envío de correo activo')}</div>
      <div className="sm:col-span-2 flex justify-end"><button disabled={enviando} className="btn btn-azul">{enviando ? 'Guardando…' : 'Guardar'}</button></div>
    </form>
  )
}
