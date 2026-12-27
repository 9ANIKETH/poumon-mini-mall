import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/voxora': {
        target: 'https://voxora.deyaniketh320.workers.dev',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/voxora/, ''),
      },
      '/api/db': {
        target: 'http://127.0.0.1:5174',
        changeOrigin: true,
      },
    },
  },
})
