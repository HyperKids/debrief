import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: loadEnv(mode, '..', '').BASE || '/',
  publicDir: '../assets',
  server: { fs: { allow: ['..'] }, proxy: { '/api/fhir': 'http://127.0.0.1:8793', '/api/draft': 'http://127.0.0.1:8794', '/api/push': 'http://127.0.0.1:8796' } },
}))
