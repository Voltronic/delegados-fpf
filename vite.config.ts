import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: true,
    allowedHosts: ['.trycloudflare.com'],
  },
  optimizeDeps: {
    // Recomendação comum para pdf.js + Vite: o worker é servido como
    // ficheiro à parte (não passa pelo pré-bundling do esbuild), por isso
    // exclui-se o pacote principal para evitar hash desalinhado entre os dois.
    exclude: ['pdfjs-dist'],
  },
})
