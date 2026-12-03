import { useState, useEffect, useCallback } from 'react'
import * as api from '../../api'
import Spinner from '../Spinner'
import DataTable from '../layout/DataTable'
import ProductoModal from './ProductoModal'
import AlergenosProducto from './AlergenosProducto'

const COLUMNAS = [
  { key: 'id', titulo: 'N°' },
  { key: 'nombre', titulo: 'Nombre', render: f => <>{f.nombre}{!!f.agotado && <span className="etiqueta bg-rose-400 ml-2">Agotado</span>}</> },
  { key: 'descripcion', titulo: 'Descripción' },
  { key: 'precio', titulo: 'Precio', align: 'right', render: f => `$${Number(f.precio).toFixed(2)}` },
  { key: 'stock', titulo: 'Stock', align: 'center', render: f => <span className={`etiqueta ${f.stock > 0 ? 'bg-marca-600' : 'bg-rose-400'}`}>{f.stock}</span> },
]

export default function ProductoTabla({ addToast, confirm, onProductosChange }) {
  const [productos, setProductos] = useState([])
  const [insumos, setInsumos] = useState([])
  const [loading, setLoading] = useState(true)
  const [modalProducto, setModalProducto] = useState(undefined) // undefined=closed, null=new, obj=edit

  const [activas, setActivas] = useState(new Set())
  const [alergenosDe, setAlergenosDe] = useState(null)
  const usuario = api.getUsuario()
  useEffect(() => { api.getFunciones().then(r => setActivas(new Set(r.funciones.filter(f => f.activa).map(f => f.id)))).catch(() => {}) }, [])

  const fetchProductos = useCallback(async () => {
    setLoading(true)
    try {
      const data = await api.getProductos()
      setProductos(data)
      onProductosChange?.()
    } catch (err) {
      addToast(err.message, 'error')
    } finally {
      setLoading(false)
    }
  }, [addToast, onProductosChange])

  const fetchInsumos = useCallback(async () => {
    try {
      setInsumos(await api.getInsumos())
    } catch {
      // silencioso: el editor de receta simplemente no tendrá sugerencias
    }
  }, [])

  useEffect(() => { fetchProductos() }, [fetchProductos])
  useEffect(() => { fetchInsumos() }, [fetchInsumos])

  const handleAgotado = async (p) => {
    try {
      await api.llamar(`/cocina/agotados/${p.id}`, { method: 'PUT', body: { agotado: !p.agotado } })
      addToast(p.agotado ? 'Producto disponible otra vez.' : 'Producto marcado como agotado.')
      fetchProductos()
    } catch (err) { addToast(err.message, 'error') }
  }

  const handleDelete = async (p) => {
    if (!(await confirm(`¿Eliminar "${p.nombre}"?`, { title: 'Eliminar producto' }))) return
    try {
      await api.deleteProducto(p.id)
      addToast('Producto eliminado.')
      fetchProductos()
    } catch (err) {
      addToast(err.message, 'error')
    }
  }

  return (
    <div>
      <div className="mb-4">
        <button onClick={() => setModalProducto(null)} className="btn btn-azul">+ Nuevo producto</button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner size="lg" /></div>
      ) : (
        <DataTable
          filas={productos}
          columnas={COLUMNAS}
          vacio="No hay productos registrados."
          acciones={p => (
            <>
              <button onClick={() => setModalProducto(p)} className="btn btn-azul btn-chico mr-1">Editar</button>
              {activas.has('VEN-KDS') && api.can(usuario, 'ventas.agotados.marcar') && <button onClick={() => handleAgotado(p)} className="btn bg-marca-600 hover:bg-marca-700 btn-chico mr-1">{p.agotado ? 'Disponible' : 'Agotado'}</button>}
              {activas.has('VEN-ALERGENOS') && api.can(usuario, 'ventas.catalogo.editar') && <button onClick={() => setAlergenosDe(p)} className="btn bg-marca-600 hover:bg-marca-700 btn-chico mr-1">Alérgenos</button>}
              <button onClick={() => handleDelete(p)} className="btn btn-rojo btn-chico">Eliminar</button>
            </>
          )}
        />
      )}

      {alergenosDe && <AlergenosProducto producto={alergenosDe} onClose={() => setAlergenosDe(null)} addToast={addToast} />}

      {modalProducto !== undefined && (
        <ProductoModal
          producto={modalProducto}
          insumos={insumos}
          onClose={() => setModalProducto(undefined)}
          onSaved={fetchProductos}
          addToast={addToast}
          confirm={confirm}
        />
      )}
    </div>
  )
}
