/**
 * Tiny static server + API proxy for local previews.
 * Keeps everything on one origin so the refresh-token cookie works.
 *
 *   node scripts/preview-server.mjs 4173 http://localhost:8080
 */
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import path from 'node:path'

const port = Number(process.argv[2] || 4173)
const apiTarget = process.argv[3] || 'http://localhost:8080'
const root = path.resolve(process.cwd(), 'dist')

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
}

async function sendFile(response, filePath) {
  const info = await stat(filePath)
  response.writeHead(200, {
    'Content-Type': MIME[path.extname(filePath)] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': 'no-store',
  })
  createReadStream(filePath).pipe(response)
}

const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`)

  if (url.pathname.startsWith('/api/')) {
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const body = Buffer.concat(chunks)
    try {
      const upstream = await fetch(`${apiTarget}${url.pathname}${url.search}`, {
        method: request.method,
        headers: {
          'content-type': request.headers['content-type'] || 'application/json',
          authorization: request.headers.authorization || '',
          cookie: request.headers.cookie || '',
          'user-agent': request.headers['user-agent'] || 'preview',
        },
        body: ['GET', 'HEAD'].includes(request.method || 'GET') ? undefined : body,
        redirect: 'manual',
      })
      const headers = {}
      upstream.headers.forEach((value, key) => {
        if (key === 'set-cookie') return
        if (key === 'content-encoding' || key === 'content-length' || key === 'transfer-encoding') return
        headers[key] = value
      })
      const cookies = upstream.headers.getSetCookie?.() ?? []
      if (cookies.length) headers['set-cookie'] = cookies
      response.writeHead(upstream.status, headers)
      const buffer = Buffer.from(await upstream.arrayBuffer())
      response.end(buffer)
    } catch (error) {
      response.writeHead(502, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify({ message: `API proxy failed: ${error.message}` }))
    }
    return
  }

  let filePath = path.join(root, decodeURIComponent(url.pathname))
  if (!filePath.startsWith(root)) {
    response.writeHead(403)
    response.end('Forbidden')
    return
  }
  try {
    const info = await stat(filePath)
    if (info.isDirectory()) filePath = path.join(filePath, 'index.html')
    await sendFile(response, filePath)
  } catch {
    await sendFile(response, path.join(root, 'index.html'))
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Preview ready at http://127.0.0.1:${port} (API → ${apiTarget})`)
})
