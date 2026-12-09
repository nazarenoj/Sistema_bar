import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import Tienda from './tienda/Tienda.jsx'
import { cargarNegocio } from './utils/negocio'

const esTienda = window.location.pathname.startsWith('/tienda/') // la tienda pone su propio nombre
const Raiz = esTienda ? Tienda : App

const dibujar = () => createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
)
if (esTienda) dibujar()
else cargarNegocio().then(dibujar)
