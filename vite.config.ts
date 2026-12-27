import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { findSecretEnvKeys } from './src/core/supabase/secretEnv.ts'

// https://vite.dev/config/
export default defineConfig(({ command, mode }) => {
  const secretKeys = findSecretEnvKeys(loadEnv(mode, process.cwd()))
  if (command === 'build' && secretKeys.length > 0) {
    throw new Error(`Build detenido: ${secretKeys.join(', ')} contiene una clave secreta de Supabase (sb_secret_...) que quedaría pública.`)
  }
  return {
    plugins: [react()],
    base: './',
  }
})
