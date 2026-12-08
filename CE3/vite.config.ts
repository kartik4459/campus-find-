import { defineConfig, type UserConfig } from 'vite'
import react from '@vitejs/plugin-react'

type VitestConfig = UserConfig & {
  test: {
    environment: 'jsdom'
    environmentOptions: { jsdom: { url: string } }
    setupFiles: string[]
    clearMocks: boolean
  }
}

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:3000' } },
  test: {
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'http://localhost/' } },
    setupFiles: ['./src/test/setup.ts'],
    clearMocks: true,
  },
} as VitestConfig)
