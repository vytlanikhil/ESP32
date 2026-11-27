import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import basicSsl from '@vitejs/plugin-basic-ssl'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), basicSsl()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        secure: false,
      },
      '/esp32-stream': {
        target: 'http://esp32cam.local:81',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/esp32-stream/, '/stream'),
      },
    },
  },
})
