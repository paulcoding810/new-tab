import { crx } from '@crxjs/vite-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { patchManifest } from './src/convert.js'
import manifest from './src/manifest.js'
import svgr from 'vite-plugin-svgr'

const browser = process.env.BROWSER ?? 'chrome'
const DEV_PORT = Number(process.env.DEV_PORT ?? 5173)
// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const convertedManifest = browser === 'firefox' ? patchManifest(manifest) : manifest

  return {
    build: {
      emptyOutDir: true,
      outDir: `build/${browser}`,
      rollupOptions: {
        output: {
          chunkFileNames: 'assets/chunk-[hash].js',
        },
      },
    },

    resolve: {
      alias: [
        { find: '@', replacement: '/src' },
        { find: '@assets', replacement: 'src/assets' },
        { find: '@components', replacement: 'src/components' },
      ],
    },

    // CRXJS writes the dev server's port into the extension, so it must be fixed
    server: {
      port: DEV_PORT,
      strictPort: true,
      hmr: { port: DEV_PORT },
    },

    plugins: [crx({ manifest: convertedManifest, browser }), react(), svgr()],
    legacy: {
      skipWebSocketTokenCheck: true,
    },
  }
})
