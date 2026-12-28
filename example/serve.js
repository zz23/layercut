import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

// Serve only the demo and its dependencies on the loopback interface.
const routes = new Map([
  ['/', 'index.html'],
  ['/demo.js', 'demo.js'],
  ['/style.css', 'style.css'],
  ['/psd.js', 'psd.js'],
  ['/src/index.js', '../src/index.js'],
  ['/src/geometry.js', '../src/geometry.js'],
  ['/vendor/psd.js', '../node_modules/ag-psd/dist/bundle.js'],
])
const type = { js: 'text/javascript', css: 'text/css', html: 'text/html' }
const port = Number(process.env.PORT ?? 4173)
createServer(async (req, res) => {
  const file = routes.get(req.url.split('?')[0])
  if (!file || req.method !== 'GET') return res.writeHead(404).end()
  try {
    const data = await readFile(new URL(file, import.meta.url))
    res.writeHead(200, {
      'Content-Type': type[file.split('.').pop()] + '; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-cache',
      'Content-Security-Policy':
        "default-src 'self'; connect-src 'none'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
    })
    res.end(data)
  } catch {
    res.writeHead(500).end('Missing demo asset. Run npm ci first.')
  }
}).listen(port, '127.0.0.1', () => console.log('Layercut  http://127.0.0.1:' + port))
