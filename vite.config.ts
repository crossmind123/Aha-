import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_DEV_API_TARGET || 'https://www.aha-idea.com'
  const proxyOrigin = env.VITE_DEV_PROXY_ORIGIN || 'https://www.aha-idea.com'
  const allowedHosts = ['aha-idea.com', 'www.aha-idea.com']
  const proxy: Record<string, ProxyOptions> = {
    '/api': {
      target: apiTarget,
      changeOrigin: true,
      ws: true,
      configure: (proxyServer) => {
        proxyServer.on('proxyReq', (proxyReq) => {
          proxyReq.setHeader('origin', proxyOrigin)
          proxyReq.setHeader('referer', `${proxyOrigin}/`)
        })
      },
    },
    '/uploads': {
      target: apiTarget,
      changeOrigin: true,
    },
  }

  return {
    base: env.VITE_PUBLIC_ASSET_BASE || '/',
    plugins: [
      react(),
      {
        name: 'community-page-route',
        configureServer(server) {
          server.middlewares.use((request, _response, next) => {
            const url = new URL(request.url ?? '/', 'http://localhost')
            if (url.pathname === '/community' || url.pathname === '/community/') {
              request.url = `/community/index.html${url.search}`
            }
            next()
          })
        },
        configurePreviewServer(server) {
          server.middlewares.use((request, _response, next) => {
            const url = new URL(request.url ?? '/', 'http://localhost')
            if (url.pathname === '/community' || url.pathname === '/community/') {
              request.url = `/community/index.html${url.search}`
            }
            next()
          })
        },
      },
    ],
    optimizeDeps: {
      include: ['qrcode'],
    },
    server: {
      host: '127.0.0.1',
      allowedHosts,
      proxy,
    },
    preview: {
      host: '127.0.0.1',
      allowedHosts,
      proxy,
    },
  }
})
