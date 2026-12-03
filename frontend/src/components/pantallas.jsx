// Pantallas de los módulos: una por entrada del menú (id = id de Menu.jsx y de utils/vistas.js).
import RegistroVentas from './ventas/RegistroVentas'
import Facturacion from './ventas/Facturacion'
import Existencias from './stock/Existencias'
import { StockConfig } from './modulos/stockExtra'
import Clientes from './clientes/Clientes'
import { Produccion, Inventario, Calidad, Proveedores } from './modulos/stockOperativo'
import { Reservas, Comisiones, Carta, Precios } from './modulos/ventasExtra'
import { Cobranzas, Fidelizacion } from './modulos/clientesExtra'
import { Copias, Correo, Padron, Consolidacion, Seguridad, Integraciones } from './modulos/sistema'
import { Contable } from './modulos/contable'
import { FinCajas, FinPagos, FinCobros, FinInformes } from './modulos/financiero'
import { ComProveedores, ComComprobantes, ComPagos, ComAbastecimiento } from './modulos/compras'
import { VentasOnline } from './modulos/ventasOnline'
import Alergenos from './stock/Alergenos'
import IngresoFoto from './stock/IngresoFoto'
import Inicio from './Inicio'
import Cocina from './ventas/Cocina'
import ConfigVentas from './ventas/ConfigVentas'
import Mostrador from './ventas/Mostrador'
import PedidoMovil from './ventas/PedidoMovil'

export const PANTALLAS = {
  ventas: RegistroVentas,
  facturacion: Facturacion,
  precios: Precios,
  movil: PedidoMovil,
  stock: Existencias,
  'stock-config': StockConfig,
  clientes: Clientes,
  inicio: Inicio,
  alergenos: Alergenos,
  'ingreso-foto': IngresoFoto,
  copias: Copias,
  integraciones: Integraciones,
  correo: Correo,
  padron: Padron,
  consolidacion: Consolidacion,
  seguridad: Seguridad,
  reservas: Reservas,
  comisiones: Comisiones,
  carta: Carta,
  cobranzas: Cobranzas,
  fidelizacion: Fidelizacion,
  produccion: Produccion,
  inventario: Inventario,
  calidad: Calidad,
  proveedores: Proveedores,
  cocina: Cocina,
  contable: Contable,
  'fin-cajas': FinCajas, 'fin-pagos': FinPagos, 'fin-cobros': FinCobros, 'fin-informes': FinInformes,
  'com-proveedores': ComProveedores, 'com-comprobantes': ComComprobantes, 'com-pagos': ComPagos, 'com-abastecimiento': ComAbastecimiento,
  'ventas-online': VentasOnline,
  'config-ventas': ConfigVentas,
  mostrador: Mostrador,
}
