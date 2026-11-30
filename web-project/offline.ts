// 将本版本构建出的本地资源提前缓存，安装完成后断网刷新仍可学习。
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
export function localAssets(): Plugin {
  return {
    name: 'study-local-assets',
    enforce: 'post',
    generateBundle(_opts, bundle) {
      const paths = Object.keys(bundle)
      const files = [...new Set([...paths, 'index.html', 'icon.svg'])]
      const id = createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0, 12)
      const source = readFileSync(new URL('./scripts/offline-worker.js', import.meta.url), 'utf8')
        .replace('__BUILD_VERSION__', id)
        .replace('__BUILD_FILES__', JSON.stringify(files))
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}
