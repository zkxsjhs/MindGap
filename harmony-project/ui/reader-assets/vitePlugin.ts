// 随包携带字体与字符映射；从已锁定的本地依赖取文件，离线时也能显示中文。
import type { Plugin } from 'vite'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const packages = fileURLToPath(new URL('../node_modules/', import.meta.url))
const resources = ['cmaps', 'standard_fonts']
const libraries = [
  'vue',
  'vue-router',
  'pinia',
  '@vue/shared',
  '@vue/reactivity',
  '@vue/runtime-core',
  '@vue/runtime-dom',
  'markdown-it',
  'linkify-it',
  'mdurl',
  'punycode.js',
  'entities',
  'uc.micro',
  'highlight.js',
  'idb',
  'echarts',
  'zrender',
  'tslib',
  'pdfjs-dist',
  'pptxtojson',
  'dompurify',
  'html2canvas',
  'css-line-break',
  'text-segmentation',
  'utrie',
  'base64-arraybuffer',
  'jszip',
  'lie',
  'immediate',
  'setimmediate',
  'readable-stream',
  'safe-buffer',
  'core-util-is',
  'inherits',
  'util-deprecate',
  'string_decoder',
  'isarray',
  'pako',
  'txml',
  'tinycolor2',
  'process-nextick-args',
]

async function notices(): Promise<string> {
  const sections = ['MindGap 3.0 · 第三方组件与许可证']
  for (const name of libraries) {
    const directory = path.join(packages, name)
    const meta = JSON.parse(await readFile(path.join(directory, 'package.json'), 'utf8')) as {
      version: string
      license: string
    }
    const files = (await readdir(directory)).filter((file) => /^licen[cs]e([.-]|$)/i.test(file))
    sections.push(name + ' ' + meta.version + ' · ' + meta.license)
    for (const file of files) sections.push(await readFile(path.join(directory, file), 'utf8'))
    if (name === 'isarray') {
      const readme = await readFile(path.join(directory, 'README.md'), 'utf8')
      sections.push(readme.substring(readme.indexOf('Copyright (c)')))
    }
  }
  return sections.join('\n\n').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trimEnd() + '\n'
}

export function readerResources(): Plugin {
  return {
    name: 'mindgap-offline-pdf-resources',
    async generateBundle() {
      for (const group of resources) {
        const directory = path.join(packages, 'pdfjs-dist', group)
        for (const name of (await readdir(directory)).sort()) {
          this.emitFile({
            type: 'asset',
            fileName: 'reader-resources/' + group + '/' + name,
            source: await readFile(path.join(directory, name)),
          })
        }
      }
      this.emitFile({
        type: 'asset',
        fileName: 'reader-resources/THIRD_PARTY_NOTICES.txt',
        source: await notices(),
      })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const match = req.url?.match(/\/reader-resources\/(cmaps|standard_fonts)\/([\w.-]+)$/)
        if (!match || !match[2] || match[2].startsWith('.')) return next()
        const absolute = path.join(packages, 'pdfjs-dist', match[1]!, match[2])
        void readFile(absolute)
          .then((bytes) => {
            res.setHeader('Content-Type', 'application/octet-stream')
            res.end(bytes)
          })
          .catch(next)
      })
    },
  }
}
