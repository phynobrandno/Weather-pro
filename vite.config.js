
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Enable devtools during development
    apply: 'serve',
  },

  plugins: [react()],

  // Local development proxy for Photon location search
  server: {
    proxy: {
      '/api/photon': {
        target: 'https://photon.komoot.io',
        changeOrigin: true,
        secure: true,

        rewrite: (path) =>
          path.replace(/^\/api\/photon/, '/api/'),
      },
    },
  },
})
