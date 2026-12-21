import { mkdirSync } from 'node:fs'
import { localStore } from './sqlite.ts'
import { execFile } from 'node:child_process'
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { createApp } from './api.ts'
mkdirSync('data', { recursive: true })
const app = createApp(localStore(),true)
app.get('/', serveStatic({ path: './dist/index.html' }))
app.get('/assets/*', serveStatic({ root: './dist' }))
serve({ hostname: '127.0.0.1', port: 5187, fetch: app.fetch }, () => {
  const url = 'http://127.0.0.1:5187/'
  console.log('MuscleOS is ready at ' + url + '  |  Press Ctrl+C to stop.')
  if (process.platform === 'win32') execFile('explorer.exe', [url], () => {})
})
