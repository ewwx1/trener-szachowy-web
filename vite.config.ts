import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // adres podkatalogu, gdy aplikacja stoi np. na GitHub Pages
  base: process.env.BAZA ?? '/',
  plugins: [react()],
  worker: { format: 'es' },
  // bez tego Vite w trybie dev odkrywa zależności workera dopiero w trakcie i przeładowuje stronę
  optimizeDeps: { include: ['react', 'react-dom/client', 'react-chessboard', 'chess.js', 'onnxruntime-web/wasm'] },
})
