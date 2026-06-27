import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type ProxyOptions } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiTarget = env.VITE_DEV_API_TARGET || 'https://lychee-memoir.cn'
  const proxyOrigin = env.VITE_DEV_PROXY_ORIGIN || 'https://lychee-memoir.cn'
  const allowedHosts = ['lychee-memoir.cn', 'www.lychee-memoir.cn']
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
    plugins: [react()],
    optimizeDeps: {
      include: ['qrcode'],
      exclude: ['html2canvas'],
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
