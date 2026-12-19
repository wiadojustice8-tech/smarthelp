import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  // './' makes the built site work from any folder, e.g. https://<you>.github.io/smarthelp/
  base: './',
  plugins: [react(), tailwindcss()],
  // The 3D chunk is big (Three.js) but it's loaded lazily, after the page is already visible.
  build: { chunkSizeWarningLimit: 1100 },
})
