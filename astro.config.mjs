import { defineConfig } from 'astro/config'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  site: 'https://portafolio-giancarlo-larios.vercel.app',
  output: 'static',
  vite: { plugins: [tailwindcss()] },
})
