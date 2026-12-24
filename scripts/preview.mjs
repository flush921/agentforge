import { access, cp } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Run the built UI alongside next dev, with a fixed loopback host. Next's
// standalone server changes cwd, so resolve the shared local database first.
const root = fileURLToPath(new URL('../', import.meta.url))
const server = path.join(root, '.next', 'standalone')
try {
  await access(path.join(server, 'server.js'))
} catch {
  throw new Error('请先在 web 目录运行 npm run build。')
}
process.env.HOSTNAME = '127.0.0.1'
process.env.PORT = '3211'
process.env.WENBIAN_DB_DIR = path.resolve(root, process.env.WENBIAN_DB_DIR || '.wenbian/qa')
for (const dir of ['public', '.next/static']) {
  await cp(path.join(root, dir), path.join(server, dir), { recursive: true })
}
await import('../.next/standalone/server.js')
