import { useState, useEffect, useCallback } from 'react'
import * as api from '../../api'
import Spinner from '../Spinner'
import DataTable from '../layout/DataTable'
import ProductoModal from './ProductoModal'
import AlergenosProducto from './AlergenosProducto'
import { sufijoPrecio } from '../../utils/menu'

const COLUMNAS = [
  { key: 'id', titulo: 'N°' },
  { key: 'nombre', titulo: 'Nombre', render: f => <>{f.nombre}{!!f.agotado && <span className="etiqueta bg-rose-400 ml-2">Agotado</span>}</> },
  { key: 'descripcion', titulo: 'Descripción' },
  { key: 'precio', titulo: 'Precio', align: 'right', render: f => `$${Number(f.precio).toFixed(2)}${sufijoPrecio(f)}` },
  { key: 'stock', titulo: 'Stock', align: 'center', render: f => f.tipo === 'servicio' ? <span className="text-stone-400" title="Un servicio no tiene stock">—</span> : f.stock_estimado
    ? <span title="Estimado: cuántas unidades alcanzan con los insumos que hay" className={`etiqueta ${f.stock === null || f.stock > 0 ? 'bg-marca-600' : 'bg-rose-400'}`}>{f.stock === null ? 'Sin límite' : `≈ ${f.stock}`}</span>
    : <span className={`etiqueta ${f.stock > 0 ? 'bg-marca-600' : 'bg-rose-400'}`}>{f.stock}{f.tipo === 'pesable' ? ` ${f.unidad_medida ?? 'kg'}` : f.tipo === 'fraccionable' ? ' u' : ''}</span> },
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

  // El spinner es solo de la primera carga: al recargar (agotar, editar, eliminar) la tabla sigue montada y conserva su página, búsqueda y orden.
  const fetchProductos = useCallback(async () => {
    try {
      const data = await api.llamar('/productos?estimado=1')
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
      <p className="text-sm text-stone-500 mb-3">
        Los servicios (—) no tienen stock. Los productos elaborados y los combos tampoco tienen stock propio: el que se muestra (con ≈) es un estimado de cuántas unidades alcanzan a prepararse con las existencias de los insumos de su receta, o de los productos del combo; «Sin límite» significa que ningún insumo controla stock.
      </p>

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
