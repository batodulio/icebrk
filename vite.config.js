import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // `npm run dev` serves the pages; `npm start` alongside it answers /api, so
  // logging in and saving work in development too.
  server: { proxy: { '/api': 'http://localhost:8080' } },
})
