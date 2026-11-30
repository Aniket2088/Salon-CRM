import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'

const root = process.cwd()
const dist = path.join(root, 'dist')

await mkdir(dist, { recursive: true })

let html = await readFile(path.join(root, 'index.html'), 'utf8')
html = html
  .replace('/src/main.tsx', '/main.js')
  .replace(
    '</head>',
    '    <link rel="stylesheet" href="/main.css" />\n  </head>',
  )
await writeFile(path.join(dist, 'index.html'), html)

// Vite copies the contents of public/ to the site root; mirror that here.
const publicDir = path.join(root, 'public')
for (const entry of await readdir(publicDir)) {
  await cp(path.join(publicDir, entry), path.join(dist, entry), { recursive: true })
}

console.log('Static HTML prepared in dist/.')
