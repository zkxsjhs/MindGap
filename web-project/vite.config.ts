// 子路径静态部署。开发与预览服务额外提供本机 AI 转发，解决浏览器直连模型服务的跨域限制。
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { localAssets } from './offline'
import { readerResources } from './reader-assets/vitePlugin'
import { createAiProxy } from './server/aiProxy.mjs'

function aiLocalProxy(): Plugin {
  return {
    name: 'studydock-ai-local-proxy',
    configureServer(server) {
      server.middlewares.use(createAiProxy())
    },
    configurePreviewServer(server) {
      server.middlewares.use(createAiProxy())
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [vue(), readerResources(), localAssets(), aiLocalProxy()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
})
