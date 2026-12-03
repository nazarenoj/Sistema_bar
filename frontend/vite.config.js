import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'

const { version } = JSON.parse(readFileSync('./package.json', 'utf8'))

export default defineConfig({
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(version) },
  server: {
    port: 5173,
    proxy: {
      // La tienda: el navegador recibe la página y sus pedidos de datos van al backend.
      '/tienda': { target: 'http://localhost:3000', bypass: (req) => (req.headers.accept?.includes('text/html') ? '/index.html' : null) },
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
