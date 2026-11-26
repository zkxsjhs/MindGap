// 课件流程：示例课件、页旁 AI 草稿与回跳、导入自己的课件、删除课件后笔记保留、三档屏宽，
// 以及生产构建在子目录下的离线阅读。浏览器数据只存在临时上下文。
// 用法：先 npm run build，再 node tests/workspace.browser.mjs（启动生产预览并检查离线）；
//      或 node tests/workspace.browser.mjs <已启动的地址>（跳过离线检查，例如开发服务器）；
//      地址是生产版（例如 1-启动知台 打开的 4188 端口）时可加 --offline 一并检查离线阅读。
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
const [url] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const server = url
  ? undefined
  : await preview({
      base: '/classroom/studydock/',
      preview: { host: '127.0.0.1', port: 0 },
      logLevel: 'error',
    })
const base = (url ?? server.resolvedUrls.local[0]).replace(/\/?$/, '/')
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'chrome',
  headless: true,
  args: ['--no-proxy-server'],
})
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'zh-CN' })
const page = await ctx.newPage()
page.setDefaultTimeout(15000)
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(m.text() + ' ' + m.location().url)
})
const stored = (key) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem('studydock:' + k) ?? 'null')?.data, key)
let pdfId = ''
let pptxId = ''

async function visit(path) {
  await page.goto(base + '#' + path)
  await page.locator('main h1').first().waitFor()
}
// 阅读页就绪：页面已绘制，AI 按钮可用（说明本页文字已提取）
async function ready() {
  await page.waitForFunction(() => {
    const ai = [...document.querySelectorAll('button[aria-haspopup="menu"]')].find(
      (b) => b.textContent?.trim() === 'AI',
    )
    return !!ai && !ai.disabled && !!document.querySelector('.paper')?.children.length
  })
}
async function capture(name) {
  if (!process.argv.includes('--screenshots')) return
  await mkdir('screenshots', { recursive: true })
  await page.screenshot({ path: 'screenshots/' + name + '.png', animations: 'disabled' })
}

async function samples() {
  await visit('/library')
  await page.getByRole('button', { name: '先看看示例课件' }).click()
  await page.getByRole('link', { name: /阅读 示例课件 · 数据结构\.pdf/ }).waitFor()
  await page.getByRole('link', { name: /阅读 示例课件 · 计算机网络\.pptx/ }).waitFor()
  const files = (await stored('files')).files
  pdfId = files.find((f) => f.type === 'pdf').id
  pptxId = files.find((f) => f.type === 'pptx').id
}

async function screenChecks() {
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 })
    for (const path of ['/', '/library', '/settings', '/reader/' + pdfId + '?page=2']) {
      await visit(path)
      if (path.startsWith('/reader')) await ready()
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        width + ' ' + path,
      )
      if (path === '/') await capture('home-' + width)
    }
  }
  await page.setViewportSize({ width: 1280, height: 900 })
}

async function aiNote() {
  await visit('/settings?section=ai')
  await page.getByRole('checkbox', { name: /体验模式/ }).check()
  await visit('/reader/' + pdfId + '?page=2')
  await ready()
  await page.getByRole('button', { name: 'AI', exact: true }).click()
  await page.getByRole('menuitem', { name: /生成本页笔记/ }).click()
  const drawer = page.getByRole('complementary', { name: 'AI 助手' })
  await drawer.getByLabel('笔记标题').fill('第 2 页复习验证')
  await drawer.getByLabel('笔记正文').fill('检查顺序与页锚点')
  assert.equal((await stored('notes'))?.notes?.length ?? 0, 0, '确认之前不能写入笔记')
  await drawer.getByRole('button', { name: '保存笔记' }).click()
  await drawer.getByRole('button', { name: '关闭 AI 助手' }).click()
  const note = (await stored('notes')).notes[0]
  assert.deepEqual(note.anchor, { fileId: pdfId, page: 2 })
  await visit('/notes/' + note.id)
  await page.getByRole('link', { name: /数据结构\.pdf.*第 2 页/ }).click()
  await ready()
  assert.ok(page.url().endsWith(pdfId + '?page=2'), page.url())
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
  await visit('/reader/' + pptxId + '?page=2')
  await ready()
  assert.ok((await page.locator('.paper').innerText()).length > 0)
  await ctx.setOffline(false)
}

async function importedFile() {
  await visit('/library')
  await page.getByRole('button', { name: '导入课件', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '导入课件' })
  await dialog.locator('input[type=file]').setInputFiles('../shared/mock/files/structures.pdf')
  await dialog.getByRole('button', { name: /导入 1 份课件/ }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByRole('link', { name: '阅读 structures.pdf' }).click()
  await ready()
  const id = page.url().split('/reader/')[1].split('?')[0]
  assert.notEqual(id, pdfId)
  await page.reload()
  await ready()
  const notesToggle = page.getByRole('button', { name: /^笔记/ })
  if ((await notesToggle.getAttribute('aria-pressed')) !== 'true') await notesToggle.click()
  await page.getByPlaceholder(/在这一页记点什么/).fill('验证课件移除后保留笔记\n我的原文')
  await page.keyboard.press('Control+Enter')
  await page.getByText('验证课件移除后保留笔记', { exact: true }).waitFor()

  await visit('/library')
  await page.getByRole('button', { name: '编辑 structures.pdf' }).click()
  await page
    .getByRole('dialog', { name: '课件信息' })
    .getByRole('button', { name: '删除课件' })
    .click()
  const confirm = page.getByRole('dialog', { name: /删除「structures\.pdf」/ })
  await confirm.getByRole('button', { name: '删除课件' }).click()
  await confirm.waitFor({ state: 'hidden' })
  await visit('/notes')
  await page.getByRole('link', { name: /验证课件移除后保留笔记/ }).click()
  await page
    .getByText(/课件已删除/)
    .first()
    .waitFor()
}

try {
  await samples()
  await screenChecks()
  await aiNote()
  if (!url || process.argv.includes('--offline')) await offline()
  await importedFile()
  assert.deepEqual(errors, [])
  process.stdout.write(
    '示例课件、12 次布局、页旁 AI 草稿与回跳、' +
      (url && !process.argv.includes('--offline') ? '' : '双格式离线阅读、') +
      '导入持久化、删除课件保留笔记、浏览器零 error 均通过。\n',
  )
} catch (cause) {
  process.stderr.write(
    JSON.stringify(
      { url: page.url(), body: (await page.locator('body').innerText()).slice(-1500), errors },
      null,
      2,
    ) + '\n',
  )
  throw cause
} finally {
  await browser.close()
  if (server) await new Promise((resolve) => server.httpServer.close(resolve))
}
