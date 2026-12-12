import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if(id.includes('/@dimforge/rapier2d-compat/'))return 'physics'
          if(id.includes('/node_modules/three/'))return 'renderer'
        }
      }
    }
  }
})
