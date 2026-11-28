/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'

const here = import.meta.dirname

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      /**
       * Multi-page: dashboard asli, modul pengujian, dan admin penguji adalah
       * tiga entry terpisah sehingga bundle dashboard tidak memuat Supabase.
       */
      input: {
        main: resolve(here, 'index.html'),
        testing: resolve(here, 'testing.html'),
        admin: resolve(here, 'admin.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
