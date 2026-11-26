import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  server: {
    host: 'localhost', // ⭐ Cho phép máy khác trong mạng LAN truy cập
    port: 5173,
    strictPort: true, // Giữ nguyên cổng 5173
  }
})