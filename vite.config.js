/* eslint-env node */
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Runs netlify/functions/* inside the Vite dev server, so plain `npm start`
// has GitHub data too. `netlify dev` and production use the real functions.
const netlifyFunctionsDev = () => ({
  name: 'netlify-functions-dev',
  configureServer(server) {
    const { root, mode, envDir } = server.config
    // Unprefixed keys (the GitHub token) stay in this Node process; only
    // VITE_-prefixed ones are ever bundled for the browser.
    Object.assign(process.env, loadEnv(mode, envDir, ''))

    server.middlewares.use('/.netlify/functions', async (req, res, next) => {
      try {
        const url = new URL(req.originalUrl, `http://${req.headers.host}`)
        const name = url.pathname.split('/')[3] || ''
        const file = resolve(root, 'netlify/functions', `${name}.js`)
        if (!/^[\w-]+$/.test(name) || !existsSync(file)) return next()

        const { default: handler } = await server.ssrLoadModule(file)
        const response = await handler(
          new Request(url, { method: req.method, headers: req.headers })
        )
        res.statusCode = response.status
        response.headers.forEach((value, key) => res.setHeader(key, value))
        res.end(Buffer.from(await response.arrayBuffer()))
      } catch (error) {
        next(error)
      }
    })
  },
})

// Long-lived vendor chunks. They only change when a dependency does, so a
// returning visitor re-downloads just the app code. `react` is the only one
// loaded before first paint; `three` and `r3f` are the deferred shader, and
// `motion` is Activity's.
const vendorChunk = (id) => {
  // Rollup's shared helpers must sit in the always-loaded chunk. Left alone it
  // may put getDefaultExportFromCjs in `r3f`; `react` then imports `r3f` and
  // three.js is back in the initial load.
  if (/commonjsHelpers|vite\/preload-helper|vite\/modulepreload-polyfill/.test(id)) return 'react'
  if (!id.includes('/node_modules/')) return undefined
  if (/\/node_modules\/three\//.test(id)) return 'three'
  if (/\/node_modules\/(@react-three|react-reconciler|shadergradient|camera-controls|zustand|its-fine|suspend-react|react-use-measure|debounce|use-sync-external-store)\//.test(id)) return 'r3f'
  if (/\/node_modules\/framer-motion\//.test(id)) return 'motion'
  if (/\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return 'react'
  return undefined
}

export default defineConfig({
  plugins: [react(), netlifyFunctionsDev()],
  server: {
    host: true,
    strictPort: 3000,
    open: true,
  },
  build: {
    outDir: 'build',
    // three cannot be tree-shaken (shadergradient does `import * as THREE`), so
    // its chunk is ~610 KB on its own. It loads after first paint.
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      output: {
        manualChunks: vendorChunk,
      },
    },
  },
  define: {
    global: 'window'
  },
  // Absolute asset URLs: with './' a nested path such as /a/b would request
  // /a/assets/... and get index.html back. The site is served from the root.
  base: '/',
})
