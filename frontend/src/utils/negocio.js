// Nombre del negocio, el del .env del servidor. Se carga antes de dibujar la app, así los componentes lo leen directo.
export let negocio = 'Cafetería'

export const cargarNegocio = () => fetch('/api')
  .then(r => r.json())
  .then(r => { negocio = r.negocio || negocio })
  .catch(() => {}) // sin servidor la app abre igual, con el nombre genérico
  .finally(() => { document.title = negocio })
