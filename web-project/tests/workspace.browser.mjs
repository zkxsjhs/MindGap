// 课件流程：新建用户后导入 PDF 与 PPTX、页旁 AI 草稿与回跳、刷新后课件仍在、删除课件后笔记保留、
// 三档屏宽、第二位用户看不到别人的课件，以及生产构建在子目录下的离线阅读。浏览器数据只存在临时上下文。
// 用法：先 npm run build，再 node tests/workspace.browser.mjs（启动生产预览并检查离线）；
//      或 node tests/workspace.browser.mjs <已启动的地址>（跳过离线检查，例如开发服务器）；
//      地址是生产版（例如 1-启动MindGap 打开的 4188 端口）时可加 --offline 一并检查离线阅读。
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
const [url] = process.argv.slice(2).filter((arg) => !arg.startsWith('--'))
const server = url
  ? undefined
  : await preview({
      base: '/classroom/mindgap/',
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
// 数据保存在当前用户名下：mindgap:u:<用户编号>:<store>
const stored = (key) =>
  page.evaluate((k) => {
    const id = sessionStorage.getItem('mindgap:session')
    return JSON.parse(localStorage.getItem('mindgap:u:' + id + ':' + k) ?? 'null')?.data
  }, key)
const fixture = (name) => fileURLToPath(new URL('./fixtures/' + name, import.meta.url))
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

async function createUser(name) {
  await page.getByLabel('名字').fill(name)
  await page.getByRole('button', { name: '进入我的书桌' }).click()
  await page.getByRole('heading', { level: 1, name: new RegExp(name) }).waitFor()
}

async function importFiles() {
  await page.goto(base)
  await page.getByRole('heading', { name: '欢迎使用 MindGap' }).waitFor()
  await createUser('小王')
  await visit('/library')
  await page.getByRole('button', { name: '导入课件', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '导入课件' })
  await dialog
    .locator('input[type=file]')
    .setInputFiles([fixture('structures.pdf'), fixture('networks.pptx')])
  await dialog.getByRole('button', { name: /导入 2 份课件/ }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByRole('link', { name: '阅读 structures.pdf' }).waitFor()
  await page.getByRole('link', { name: '阅读 networks.pptx' }).waitFor()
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
  await page.getByRole('link', { name: /structures\.pdf.*第 2 页/ }).click()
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

async function keepNotesAfterDelete() {
  await visit('/reader/' + pdfId + '?page=1')
  await ready()
  await page.reload()
  await ready()
  const notesToggle = page.getByRole('button', { name: /^笔记/ })
  if ((await notesToggle.getAttribute('aria-pressed')) !== 'true') await notesToggle.click()
  await page.getByPlaceholder(/在这一页记点什么/).fill('验证课件移除后保留笔记\n我的原文')
  await page.keyboard.press('Control+Enter')
  await page.getByText('验证课件移除后保留笔记', { exact: true }).waitFor()

  // 用完整编辑器改这条页旁笔记：加标签、补正文，关掉弹窗后已经保存
  await page.getByRole('button', { name: '编辑', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: '编辑第 1 页的笔记' })
  await dialog.getByLabel('笔记正文（Markdown）').fill('我的原文\n在完整编辑器里补充的一句')
  await dialog.getByRole('button', { name: '关闭' }).click()
  await dialog.waitFor({ state: 'hidden' })
  await page.getByText(/在完整编辑器里补充的一句/).waitFor()
  assert.ok(
    (await stored('notes')).notes.some((n) => n.content.includes('在完整编辑器里补充的一句')),
  )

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

// 第二位用户有自己的课件库（浏览器里单独的数据库），看不到第一位用户导入的课件
async function separateLibraries() {
  await visit('/')
  await page.getByRole('button', { name: /小王/ }).click()
  await page.getByRole('menuitem', { name: '切换用户' }).click()
  await page.getByRole('button', { name: /新建用户/ }).click()
  await createUser('小李')
  await visit('/library')
  await page.getByRole('heading', { name: '课件库还是空的' }).waitFor()
  assert.equal((await stored('files'))?.files?.length ?? 0, 0)
  await page.goto(base + '#/reader/' + pptxId)
  await page.getByRole('heading', { name: /没有找到|已经删除/ }).waitFor()

  await page.getByRole('button', { name: /小李/ }).click()
  await page.getByRole('menuitem', { name: '切换用户' }).click()
  await page.getByRole('button', { name: /小王/ }).click()
  await page.getByRole('heading', { level: 1, name: /小王/ }).waitFor()
  await visit('/reader/' + pptxId + '?page=2')
  await ready()
}

try {
  await importFiles()
  await screenChecks()
  await aiNote()
  if (!url || process.argv.includes('--offline')) await offline()
  await keepNotesAfterDelete()
  await separateLibraries()
  assert.deepEqual(errors, [])
  process.stdout.write(
    '新建用户与导入两种课件、12 次布局、页旁 AI 草稿与回跳、' +
      (url && !process.argv.includes('--offline') ? '' : '双格式离线阅读、') +
      '刷新后课件仍在、完整编辑器改页旁笔记、删除课件保留笔记、两位用户课件库分开、浏览器零 error 均通过。\n',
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
