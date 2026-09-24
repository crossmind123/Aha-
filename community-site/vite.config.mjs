import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root,
  base: '/community/',
  plugins: [react()],
  build: {
    outDir: '../public/community',
    emptyOutDir: false,
  },
})
