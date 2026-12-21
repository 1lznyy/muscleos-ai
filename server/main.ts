import { mkdirSync } from 'node:fs'
import { localStore } from './sqlite.ts'
import { serve } from '@hono/node-server'
import { createApp } from './api.ts'
mkdirSync('data', { recursive: true })
const app = createApp(localStore(), true, ['http://127.0.0.1:5173', 'http://localhost:5173'])
serve({ fetch: app.fetch, hostname: '127.0.0.1', port: 8787 }, () =>
  console.log('API ready on 127.0.0.1:8787'),
)
