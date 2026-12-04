import { useState, useEffect } from 'react'
import * as api from '../../api'
import { Campo } from '../layout/Modal'
import Spinner from '../Spinner'
import Interruptor from '../layout/Interruptor'

const SEVERIDADES = [['baja', 'Baja'], ['media', 'Media'], ['alta', 'Alta'], ['critica', 'Crítica']]

// Servidores conocidos. Se prefiere la conexión cifrada desde el arranque (465); iCloud solo ofrece STARTTLS (587).
const PROVEEDORES = [
  { id: 'gmail', nombre: 'Gmail', host: 'smtp.gmail.com', puerto: 465, seguro: true, ayuda: 'Usá una contraseña para aplicaciones (se crea con la verificación en dos pasos activada).' },
  { id: 'hostinger', nombre: 'Correo de Hostinger', host: 'smtp.hostinger.com', puerto: 465, seguro: true },
  { id: 'yahoo', nombre: 'Yahoo Mail', host: 'smtp.mail.yahoo.com', puerto: 465, seguro: true, ayuda: 'Usá una contraseña para aplicaciones.' },
  { id: 'zoho', nombre: 'Zoho Mail', host: 'smtp.zoho.com', puerto: 465, seguro: true },
  { id: 'icloud', nombre: 'iCloud', host: 'smtp.mail.me.com', puerto: 587, seguro: false, ayuda: 'Usá una contraseña para aplicaciones.' },
]

const desde = (e) => ({
  proveedor: e.host ? (PROVEEDORES.find(p => p.host === e.host)?.id ?? 'otro') : '', host: e.host ?? '', usuario: e.usuario ?? '',
  remitente: e.remitente && e.remitente !== e.usuario ? e.remitente : '', severidad_minima: e.severidad_minima, activo: e.host ? e.activo : true,
  roles: e.host || e.roles.length ? e.roles : ['administrador'], tiene_password: e.tiene_password, password: '', borrar: false, guardada: !!e.host,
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

  const proveedor = PROVEEDORES.find(p => p.id === v.proveedor)
  const poner = (k) => (e) => { const x = e.target.type === 'checkbox' ? e.target.checked : e.target.value; setV(p => ({ ...p, [k]: x })) }
  const alternarRol = (codigo) => setV(p => ({ ...p, roles: p.roles.includes(codigo) ? p.roles.filter(x => x !== codigo) : [...p.roles, codigo] }))

  const encender = async (activo) => {
    try {
      const r = await api.llamar('/correo/activo', { method: 'PUT', body: { activo } })
      setV(p => ({ ...p, activo: r.activo }))
      addToast(r.activo ? 'Envío de correo encendido.' : 'Envío de correo apagado.')
    } catch (err) { addToast(err.message, 'error') }
  }

  const guardar = async (e) => {
    e.preventDefault()
    setEnviando(true)
    try {
      // Con un servidor propio no se manda el puerto: lo elige el sistema, probando primero la conexión cifrada.
      const conexion = proveedor ? { host: proveedor.host, puerto: proveedor.puerto, seguro: proveedor.seguro } : { host: v.host.trim() }
      const r = await api.llamar('/correo', { method: 'PUT', body: {
        ...conexion, usuario: v.usuario.trim() || null, remitente: v.remitente.trim(), severidad_minima: v.severidad_minima, activo: v.activo, roles: v.roles,
        ...(v.borrar ? { password: '' } : v.password && { password: v.password }),
      } })
      setV(desde(r))
      addToast('Configuración de correo guardada.')
    } catch (err) { addToast(err.message, 'error') } finally { setEnviando(false) }
  }

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <div className="flex bg-white border rounded-full shadow-sm px-4 py-2">
          <Interruptor activo={v.guardada && v.activo} disabled={!v.guardada} onChange={encender}
            etiqueta={!v.guardada ? 'Guardá la cuenta para encender el envío' : v.activo ? 'Envío de correo encendido' : 'Envío de correo apagado'} />
        </div>
      </div>
      <form onSubmit={guardar} className="bg-white rounded-2xl shadow-sm border p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl">
        <h2 className="sm:col-span-2 font-semibold text-stone-700">Cuenta que envía los avisos</h2>
        <Campo etiqueta="Proveedor de correo">
          <select required value={v.proveedor} onChange={poner('proveedor')} className="campo w-full">
            <option value="">Elegí…</option>
            {PROVEEDORES.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            <option value="otro">Otro servidor</option>
          </select>
        </Campo>
        {v.proveedor === 'otro'
          ? <Campo etiqueta="Servidor de correo saliente"><input required value={v.host} onChange={poner('host')} placeholder="smtp.ejemplo.com" className="campo w-full" /></Campo>
          : <p className="self-end text-xs text-stone-500">{proveedor ? 'La conexión se configura sola y viaja cifrada.' : ''}</p>}
        <Campo etiqueta="Usuario (la dirección de la cuenta)"><input required={v.proveedor !== 'otro'} value={v.usuario} onChange={poner('usuario')} autoComplete="off" className="campo w-full" /></Campo>
        <Campo etiqueta="Contraseña">
          <input type="password" value={v.password} onChange={poner('password')} disabled={v.borrar} autoComplete="new-password" maxLength={500}
            placeholder={v.tiene_password ? 'Guardada (vacío la conserva)' : 'Sin cargar'} className="campo w-full" />
        </Campo>
        {proveedor?.ayuda && <p className="sm:col-span-2 text-xs text-stone-500">{proveedor.ayuda}</p>}
        {v.tiene_password && <label className="sm:col-span-2 flex items-center gap-2 text-sm text-stone-700"><input type="checkbox" checked={v.borrar} onChange={poner('borrar')} className="accent-cafe-800" /> Borrar la contraseña guardada</label>}
        <Campo etiqueta="Avisar desde la severidad">
          <select value={v.severidad_minima} onChange={poner('severidad_minima')} className="campo w-full">
            {SEVERIDADES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
        </Campo>
        <details className="sm:col-span-2 border border-stone-200 rounded-xl" onInvalidCapture={e => { e.currentTarget.open = true }}>
          <summary className="cursor-pointer px-3 py-2 text-sm text-stone-700">
            Remitente y destinatarios <span className="text-stone-400">· {v.roles.length ? `${v.roles.length} puesto(s) reciben alertas` : 'nadie recibe alertas'}</span>
          </summary>
          <div className="px-3 pb-3 space-y-3">
            <Campo etiqueta="Remitente (opcional)"><input type="email" value={v.remitente} onChange={poner('remitente')} placeholder={v.usuario || 'La misma cuenta'} className="campo w-full" /></Campo>
            <fieldset>
              <legend className="text-sm text-stone-500 mb-2">Roles que reciben las alertas</legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {roles.map(r => <Interruptor key={r.codigo} etiqueta={r.nombre} activo={v.roles.includes(r.codigo)} onChange={() => alternarRol(r.codigo)} />)}
              </div>
            </fieldset>
          </div>
        </details>
        <div className="sm:col-span-2 flex justify-end"><button disabled={enviando} className="btn btn-azul">{enviando ? 'Guardando…' : 'Guardar'}</button></div>
      </form>
    </div>
  )
}
