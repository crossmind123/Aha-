import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const root = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
  root,
  base: '/community/site/',
  plugins: [react()],
  build: {
    outDir: '../public/community/site',
    emptyOutDir: true,
  },
})
