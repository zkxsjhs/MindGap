// 将本版本构建出的本地资源提前缓存，安装完成后断网刷新仍可学习。
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
const samples = [
  { file: 'structures.pdf', path: 'file/structures' },
  { file: 'networks.pptx', path: 'file/networks' },
]
export function localAssets(): Plugin {
  return {
    name: 'study-local-assets',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = samples.find((s) => req.url?.split('?')[0] === '/' + s.path)
        if (!name) return next()
        res.setHeader('Content-Type', 'application/octet-stream')
        res.end(readFileSync(new URL('../shared/mock/files/' + name.file, import.meta.url)))
      })
    },
    generateBundle(_opts, bundle) {
      const paths = Object.keys(bundle)
      for (const name of samples) {
        this.emitFile({
          type: 'asset',
          fileName: name.path,
          source: readFileSync(new URL('../shared/mock/files/' + name.file, import.meta.url)),
        })
        paths.push(name.path)
      }
      const files = [...new Set([...paths, 'index.html', 'icon.svg'])]
      const id = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 12)
      const source = readFileSync(new URL('./scripts/offline-worker.js', import.meta.url), 'utf8')
        .replace('__BUILD_VERSION__', id)
        .replace('__BUILD_FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}
