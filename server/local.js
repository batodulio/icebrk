// ============================================================================
// IceBrk — local production-like server (`npm start`)
//
// On Vercel, the CDN serves dist/ and api/index.js runs the API. This file
// does both jobs in one Node process, so a production build can be tried on
// your machine before it ships:
//
//   npm run build && npm start      # then open http://localhost:8080
//
// Environment variables come from .env.local when it exists; see .env.example.
// ============================================================================

import express from 'express'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import api from './app.js'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const dist = path.join(root, 'dist')

// Apply the same security headers Vercel does, read from vercel.json, so a
// CSP problem shows up here first instead of after a deploy.
const vercelConfig = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8'))
const siteHeaders = vercelConfig.headers.find((rule) => rule.source === '/(.*)').headers

const server = express()
server.disable('x-powered-by')

server.use((_req, res, next) => {
  for (const { key, value } of siteHeaders) res.setHeader(key, value)
  next()
})

server.use(api)

// Vite emits content-hashed filenames, so a long cache lifetime is safe here.
// index:false leaves "/" to the fallback below.
server.use(express.static(dist, { maxAge: '1y', index: false, dotfiles: 'ignore', redirect: false }))

// Everything else is a client-side route: /jeopardy, /login, …
server.get(/.*/, (_req, res) => {
  res.setHeader('Cache-Control', 'no-cache')
  res.sendFile(path.join(dist, 'index.html'))
})

const port = process.env.PORT || 8080
server.listen(port, () => {
  console.log(`IceBrk listening on http://localhost:${port}`)
})
