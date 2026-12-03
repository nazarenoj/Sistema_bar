import { useState, useEffect } from 'react'
import * as api from '../../api'
import Modal from '../layout/Modal'
import Spinner from '../Spinner'

// Declaración de los alérgenos de un producto para menú, comanda y ticket (VEN-ALERGENOS).
export default function AlergenosProducto({ producto, onClose, addToast }) {
  const [catalogo, setCatalogo] = useState(null)
  const [marcados, setMarcados] = useState([])

  useEffect(() => {
    Promise.all([api.llamar('/venta-alergenos'), api.llamar(`/venta-alergenos/articulos/${producto.id}`)])
      .then(([lista, actual]) => {
        const codigos = (actual.declarados ?? []).map(a => a.codigo)
        setCatalogo(lista.filter(a => a.activo))
        setMarcados(lista.filter(a => a.activo && codigos.includes(a.codigo)).map(a => a.id))
      })
      .catch(err => { addToast(err.message, 'error'); onClose() })
  }, [producto.id]) // eslint-disable-line

  const guardar = async (e) => {
    e.preventDefault()
    try {
      await api.llamar(`/venta-alergenos/articulos/${producto.id}`, { method: 'PUT', body: { alergenos: marcados } })
      addToast('Alérgenos guardados.')
      onClose()
    } catch (err) { addToast(err.message, 'error') }
  }

  return (
    <Modal titulo={`Alérgenos · ${producto.nombre}`} onClose={onClose} ancho="max-w-md">
      {!catalogo ? <div className="flex justify-center py-8"><Spinner /></div> : (
        <form onSubmit={guardar} className="space-y-3">
          <div className="grid grid-cols-2 gap-2 text-sm">
            {catalogo.length === 0 && <p className="text-stone-500">No hay alérgenos cargados.</p>}
            {catalogo.map(a => (
              <label key={a.id} className="flex items-center gap-2">
                <input type="checkbox" checked={marcados.includes(a.id)} onChange={() => setMarcados(m => (m.includes(a.id) ? m.filter(x => x !== a.id) : [...m, a.id]))} />
                {a.nombre}
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="btn bg-stone-400 hover:bg-stone-500">Cancelar</button>
            <button className="btn btn-azul">Guardar</button>
          </div>
        </form>
      )}
    </Modal>
  )
}
