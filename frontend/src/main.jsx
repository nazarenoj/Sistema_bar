import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import Tienda from './tienda/Tienda.jsx'

const Raiz = window.location.pathname.startsWith('/tienda/') ? Tienda : App

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
)
