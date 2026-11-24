// 子路径静态部署，开发代理仅在本机加载环境变量时启用。
import { fileURLToPath } from 'node:url'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import { localAssets } from './offline'
import { readerResources } from './reader-assets/vitePlugin'
import {endpoint} from './src/ai/endpoint'
export default defineConfig(({ mode, command }) => {
  const configured = loadEnv(mode, process.cwd(), 'AI_PROXY_').AI_PROXY_TARGET
  const target = command==='serve' && configured ? endpoint(configured) : ''
  return {
    base: './',
    define: { 'import.meta.env.STUDY_PROXY_TARGET': JSON.stringify(target) },
    plugins: [vue(), readerResources(), localAssets()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: {
      fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
      proxy: target
        ? {
            '/ai-api': {
              target,
              changeOrigin: true,
              rewrite: (path: string) => path.replace(/^\/ai-api/, ''),
            },
          }
        : undefined,
    },
    build: { target: 'es2022', chunkSizeWarningLimit: 1600 },
  }
})
