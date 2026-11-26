// ArkWeb 离线加载 IIFE 和相邻的 worker，不引用 Web 端域名。
import { defineConfig } from 'vite'
import { copyFile } from 'node:fs/promises'
import { fileURLToPath, URL } from 'node:url'
import { createRequire } from 'node:module'
import { readerResources } from './reader-assets/vitePlugin'
const local = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const resolvePackage = createRequire(import.meta.url).resolve
const worker = 'pdfjs-dist/legacy/build/pdf.worker.min.mjs'

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [
    readerResources(),
    {
      name: 'local-reader-assets',
      enforce: 'pre',
      resolveId(source) {
        if (source === worker + '?url') return '\0study-pdf-worker'
      },
      load(id) {
        if (id === '\0study-pdf-worker') return 'export default "./pdf.worker.min.mjs"'
      },
      async closeBundle() {
        await Promise.all([
          copyFile(local('./reader-assets/viewer.html'), local('./dist-reader/viewer.html')),
          copyFile(resolvePackage(worker), local('./dist-reader/pdf.worker.min.mjs')),
        ])
      },
    },
  ],
  build: {
    target: 'es2020',
    outDir: 'dist-reader',
    emptyOutDir: false,
    lib: {
      entry: local('./src/courseware/reader-core/standalone.ts'),
      formats: ['iife'],
      name: 'StudyReader',
      fileName: () => 'study-reader.js',
    },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
