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

// One year, immutable, for each file this build puts under /assets, listed by
// name in build/_headers. A "/assets/*" rule in netlify.toml would also cover
// the 404 for a name that doesn't exist, and a browser would keep that 404 for
// a year: after a rollback, the file it stands for can be back.
const immutableAssetHeaders = () => ({
  name: 'immutable-asset-headers',
  apply: 'build',
  generateBundle(_, bundle) {
    const rules = Object.keys(bundle)
      .filter((file) => file.startsWith('assets/'))
      .sort()
      .map((file) => `/${file}\n  Cache-Control: public, max-age=31536000, immutable`)
    this.emitFile({
      type: 'asset',
      fileName: '_headers',
      source: `# Written by vite.config.js (immutableAssetHeaders); do not edit.\n${rules.join('\n')}\n`,
    })
  },
})

// Long-lived vendor chunks. They only change when a dependency does, so a
// returning visitor re-downloads just the app code. `react` is the only one
// loaded before first paint; `motion` is Activity's.
const vendorChunk = (id) => {
  // Rollup's shared helpers must sit in the always-loaded chunk, or `react`
  // ends up importing whichever lazy chunk they landed in.
  if (/commonjsHelpers|vite\/preload-helper|vite\/modulepreload-polyfill/.test(id)) return 'react'
  if (!id.includes('/node_modules/')) return undefined
  if (/\/node_modules\/framer-motion\//.test(id)) return 'motion'
  if (/\/node_modules\/(react|react-dom|scheduler|react-router|react-router-dom|@remix-run)\//.test(id)) return 'react'
  return undefined
}

export default defineConfig({
  plugins: [react(), netlifyFunctionsDev(), immutableAssetHeaders()],
  server: {
    host: true,
    strictPort: 3000,
    open: true,
  },
  build: {
    outDir: 'build',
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
