import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // La app avisa cuando hay una versión nueva y recarga solo si el dueño
      // lo pide, para no perder un formulario a medio llenar.
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['icono.svg'],
      manifest: {
        name: 'Vértice',
        short_name: 'Vértice',
        description: 'Ventas, stock y plata del negocio y del bolsillo.',
        theme_color: '#151714',
        background_color: '#EEEDE7',
        lang: 'es-CL',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icono-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/api/],
        runtimeCaching: [
          {
            urlPattern: /\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
  preview: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
  },
})