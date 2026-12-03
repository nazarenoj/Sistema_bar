import { useState, useEffect } from 'react'
import * as api from '../../api'
import DataTable from '../layout/DataTable'
import { dinero, fecha } from '../../utils/formato'

// Remitos asignados a una cuenta que esperan la facturación agrupada (Ventas RF20, RF27). No son ventas: van en su propia lista,
// con el cliente y las fechas del filtro.
export default function RemitosPendientes({ filtros, addToast }) {
  const [remitos, setRemitos] = useState([])
  const { cliente_id, desde, hasta } = filtros
  useEffect(() => {
    api.llamar(`/remitos${api.qs({ facturacion: 'pendiente', estado: 'emitido', cuenta: '1', cliente_id, desde, hasta })}`)
      .then(setRemitos).catch(err => addToast(err.message, 'error'))
  }, [cliente_id, desde, hasta, addToast])
  return (
    <section className="mb-5">
      <h3 className="font-semibold text-stone-700 mb-2">Remitos de cuenta pendientes de facturar · {dinero(remitos.reduce((a, r) => a + r.total, 0))}</h3>
      <DataTable filas={remitos.map(r => ({ ...r, id: r.id_global }))} vacio="No hay remitos pendientes con esos filtros." columnas={[
        { key: 'created_at', titulo: 'Fecha', render: r => fecha(r.created_at) },
        { key: 'numero', titulo: 'Remito' },
        { key: 'cliente_id', titulo: 'Cliente', render: r => r.cliente ?? `#${r.cliente_id}` },
        { key: 'total', titulo: 'Total', align: 'right', render: r => dinero(r.total) },
      ]} />
    </section>
  )
}
