import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En développement, Vite relaie /api vers le backend Spring Boot (port 8090) :
// le navigateur ne voit qu'une seule origine (http://localhost:5173).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // three.js (scène 3D de la landing page) pèse ~900 Ko : il est isolé dans son propre fichier,
    // chargé à la demande sur la landing page uniquement. Le seuil d'alerte est relevé en conséquence.
    chunkSizeWarningLimit: 1000,
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:8090',
    },
  },
})
