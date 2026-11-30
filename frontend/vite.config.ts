import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const publicPath = process.env.VITE_PUBLIC_URL ? new URL(process.env.VITE_PUBLIC_URL).pathname : '/'

// https://vite.dev/config/
export default defineConfig({
  base: `${publicPath.replace(/\/+$/, '')}/`,
  plugins: [react(), tailwindcss()],
})
