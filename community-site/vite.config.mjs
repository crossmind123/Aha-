import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const root = fileURLToPath(new URL('.', import.meta.url))
const envDir = fileURLToPath(new URL('..', import.meta.url))

export default defineConfig(({ mode }) => ({
  root,
  base: `${loadEnv(mode, envDir, 'VITE_').VITE_PUBLIC_ASSET_BASE || '/'}community/`,
  plugins: [react()],
  build: {
    outDir: '../public/community',
    emptyOutDir: false,
  },
}))
