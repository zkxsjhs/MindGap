// 从生产预览验证课件、AI 草稿、离线恢复和三档屏宽；浏览器数据仅存于临时上下文。
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
const server = await preview({
  base: '/classroom/studydock/',
  preview: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
})
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
  args: ['--no-proxy-server'],
})
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'zh-CN' })
const page = await ctx.newPage()
page.setDefaultTimeout(12000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url)
})
async function visit(path) {
  await page.goto(base + '#' + path)
  await page.locator('main h1').waitFor()
}
async function ready() {
  await page.waitForFunction(
    () =>
      !document.querySelector('.reading .btn.primary')?.disabled &&
      !!document.querySelector('.reader-paper')?.children.length,
  )
}
async function openPdf() {
  await visit('/reader/demo-pdf?page=2')
  await ready()
}
async function capture(name) {
  if (!process.argv.includes('--screenshots')) return
  await mkdir('screenshots', { recursive: true })
  await page.screenshot({ path: 'screenshots/' + name + '.png', animations: 'disabled' })
}
async function screenChecks() {
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/', '/library', '/settings', '/reader/demo-pdf?page=2']) {
      await visit(path)
      if (path.startsWith('/reader')) await ready()
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        width + ' ' + path,
      )
      if (path === '/') await capture('home-' + width)
    }
  }
}
async function aiNote() {
  await openPdf()
  await page.getByRole('button', { name: '开始专注', exact: true }).click()
  await page.getByRole('button', { name: 'AI 生成笔记草稿' }).click()
  const dialog = page.getByRole('dialog', { name: 'AI 学习助手' })
  await dialog.getByRole('button', { name: '发送', exact: true }).click()
  await dialog.getByLabel('笔记标题').fill('第 2 页复习验证')
  await dialog.getByLabel('可编辑草稿').fill('检查顺序与页锚点')
  assert.equal(await page.getByRole('link', { name: /第 2 页复习验证/ }).count(), 0)
  await dialog.getByRole('button', { name: '确认保存' }).click()
  await dialog.getByRole('button', { name: '关闭窗口' }).click()
  await page.getByRole('link', { name: /第 2 页复习验证/ }).click()
  await page
    .getByRole('dialog', { name: '编辑笔记' })
    .getByRole('button', { name: '取消', exact: true })
    .click()
  await page
    .locator('article')
    .filter({ has: page.getByRole('button', { name: '第 2 页复习验证', exact: true }) })
    .getByRole('link', { name: /回到课件/ })
    .click()
  await ready()
  assert.ok(page.url().endsWith('demo-pdf?page=2'))
  await capture('reader-note')
}
async function offline() {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise((r) =>
        navigator.serviceWorker.addEventListener('controllerchange', r, { once: true }),
      )
  })
  await ctx.setOffline(true)
  await page.reload()
  await ready()
  await visit('/reader/demo-pptx?page=2')
  await ready()
  assert.ok((await page.locator('.reader-paper').innerText()).length > 0)
  await ctx.setOffline(false)
}
async function importedFile() {
  await visit('/library')
  await page.getByRole('button', { name: '导入课件', exact: true }).click()
  await page.getByLabel('课件文件').setInputFiles('../shared/mock/files/structures.pdf')
  await page.getByRole('button', { name: '确认导入' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  const card = page.locator('.file-card').filter({ hasText: '首次打开后统计' })
  await card.getByRole('link', { name: '阅读课件' }).click()
  await ready()
  const id = page.url().split('/reader/')[1].split('?')[0]
  assert.notEqual(id, 'demo-pdf')
  await page.reload()
  await ready()
  await page.getByRole('button', { name: '写本页笔记' }).click()
  const editor = page.getByRole('dialog', { name: '写本页笔记' })
  await editor.getByLabel('标题', { exact: true }).fill('验证课件移除后保留笔记')
  await editor.getByLabel('正文').fill('我的原文')
  await editor.getByRole('button', { name: '保存笔记' }).click()
  await visit('/library')
  await page
    .locator('.file-card')
    .filter({ has: page.locator('a[href*="' + id + '"]') })
    .getByRole('button', { name: '删除', exact: true })
    .click()
  await page.getByRole('button', { name: '确认删除' }).click()
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  await visit('/notes')
  await page
    .locator('article')
    .filter({ hasText: '验证课件移除后保留笔记' })
    .getByText('课件已删除')
    .waitFor()
}
try {
  await screenChecks()
  await aiNote()
  await offline()
  await importedFile()
  assert.deepEqual(errors, [])
  process.stdout.write(
    '12 次布局、页旁 AI 草稿与回跳、双格式离线阅读、导入持久化、删除课件保留笔记、浏览器零 error 均通过。\n',
  )
} catch (cause) {
  process.stderr.write(
    JSON.stringify(
      { url: page.url(), body: (await page.locator('body').innerText()).slice(-2000), errors },
      null,
      2,
    ) + '\n',
  )
  throw cause
} finally {
  await browser.close()
  await new Promise((resolve) => server.httpServer.close(resolve))
}
