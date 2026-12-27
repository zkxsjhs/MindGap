// 将全部页面、图标、阅读器和字库一起打进本机资源，不依赖外部服务器。
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { readerResources } from './reader-assets/vitePlugin'

export default defineConfig({
  base: './',
  plugins: [vue(), readerResources()],
  build: {
    target: 'es2022',
    outDir: '../entry/src/main/resources/rawfile/desk',
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/start.js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
})
