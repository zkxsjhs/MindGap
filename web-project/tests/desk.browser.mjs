// 在独立浏览器上下文里，从新建用户和空白书桌开始走完一遍：设置学期、加课、文字导入、四种导出、
// 代码与笔记互相引用、AI 体验模式的写回预览、删除撤销、跨标签计时、三档宽度，
// 最后新建第二个用户，确认两人的数据互不影响。结束后丢弃测试数据。
// 用法：node tests/desk.browser.mjs [已启动的地址]；不传地址时自动启动开发服务器。
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import { checkShell } from './shell.browser.mjs'
const [url] = process.argv.slice(2)
const server = url
  ? undefined
  : await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
await server?.listen()
const base = (url ?? server.resolvedUrls.local[0]).replace(/\/?$/, '/')
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? 'chrome',
  headless: true,
  args: ['--no-proxy-server'],
})
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
  locale: 'zh-CN',
})
const page = await context.newPage()
await page.clock.install()
const errors = []
page.on('pageerror', (cause) => errors.push(String(cause)))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})
// 数据保存在当前用户名下：mindgap:u:<用户编号>:<store>
const readStored = (target, key) =>
  target.evaluate((k) => {
    const id = sessionStorage.getItem('mindgap:session')
    return JSON.parse(localStorage.getItem('mindgap:u:' + id + ':' + k) ?? 'null')?.data
  }, key)
const stored = (key) => readStored(page, key)

async function createUser(name, first) {
  await page.getByRole('heading', { name: first ? '欢迎使用 MindGap' : '新建用户' }).waitFor()
  await page.getByLabel('名字').fill(name)
  await page.getByRole('button', { name: '进入我的书桌' }).click()
  await page.getByRole('heading', { name: '开始使用 MindGap' }).waitFor()
}

async function visit(path, heading) {
  await page.goto(base + '#/' + path)
  if (heading) await page.getByRole('heading', { name: heading, exact: true }).first().waitFor()
}

async function download(button) {
  const waiting = page.waitForEvent('download', { timeout: 15000 })
  await button.click()
  const stream = await (await waiting).createReadStream()
  const parts = []
  for await (const part of stream) parts.push(part)
  return Buffer.concat(parts)
}

async function watchExportBounds() {
  await page.evaluate(() => {
    window.exportSizes = []
    const seen = new WeakSet()
    new MutationObserver(() => {
      const artwork = document.querySelector('.staging .artwork')
      if (!artwork || seen.has(artwork)) return
      seen.add(artwork)
      requestAnimationFrame(() => {
        const frame = artwork.getBoundingClientRect()
        const boxes = [...artwork.querySelectorAll('.lesson, .lesson > *, h2')]
        const clipped = boxes.some((node) => {
          const rect = node.getBoundingClientRect()
          return (
            rect.left < frame.left - 1 ||
            rect.right > frame.right + 1 ||
            rect.top < frame.top - 1 ||
            rect.bottom > frame.bottom + 1
          )
        })
        window.exportSizes.push({
          clipped,
          lessons: artwork.querySelectorAll('.lesson').length,
          days: artwork.querySelectorAll('h2').length,
        })
      })
    }).observe(document.body, { childList: true, subtree: true })
  })
}

async function checkBlankStart() {
  await page.goto(base)
  await createUser('测试同学', true)
  assert.equal(await page.evaluate(() => localStorage.getItem('mindgap:notes')), null)
  for (const key of ['schedule', 'notes', 'snippets', 'files']) {
    const data = await stored(key)
    for (const list of Object.values(data ?? {}))
      if (Array.isArray(list) && key !== 'schedule') assert.equal(list.length, 0, key + ' 应为空')
  }
  assert.deepEqual((await stored('schedule'))?.courses ?? [], [])
}

async function checkSchedule() {
  await visit('schedule', '课程表')
  await page.getByRole('button', { name: '学期设置' }).click()
  const semester = page.getByRole('dialog', { name: '学期设置' })
  await semester.locator('input[type=date]').fill('2026-09-07')
  await semester.getByRole('button', { name: '保存学期设置' }).click()
  await semester.waitFor({ state: 'hidden' })
  assert.equal((await stored('schedule')).configured, true)

  await page.getByRole('button', { name: '添加课程', exact: true }).first().click()
  const form = page.getByRole('dialog', { name: '添加课程' })
  await form.getByPlaceholder('例如：数据结构').fill('数据结构')
  await form.getByRole('button', { name: '添加课程' }).click()
  await form.waitFor({ state: 'hidden' })

  await page.getByRole('button', { name: '文字导入' }).click()
  const importer = page.getByRole('dialog', { name: '从文字导入课程' })
  await importer
    .getByLabel('粘贴课表文字，每行一门课')
    .fill(
      [
        '算法研讨 周日 1-2节 1-15单 R101 林老师',
        '高等数学 周一 5-6节 1-16周 A201 王老师',
        '高等数学 周三 3-4节 1-16周 A201 王老师',
        '大学英语 周二 3-4节 1-16周 B105',
        '线性代数 周四 5-6节 1-16周 A305',
        '体育 周五 3-4节 1-16周 操场',
        '数字逻辑 周六 1-2节 1-8周 C101',
      ].join('\n'),
    )
  await importer.getByRole('button', { name: '解析并预览' }).click()
  await importer.getByRole('button', { name: '确认导入 7 行' }).click()
  await importer.waitFor({ state: 'hidden' })
  await page.reload()
  await page
    .getByRole('button', { name: /算法研讨/ })
    .first()
    .waitFor()
  const courses = (await stored('schedule')).courses
  assert.equal(courses.length, 7, '同名的高等数学应合并为一门课')

  await page.getByLabel('选择周次').selectOption('1')
  await page.getByRole('button', { name: '导出', exact: true }).click()
  const exporter = page.getByRole('dialog', { name: '导出课表' })
  const calendar = await download(
    exporter.getByRole('button', { name: '导出', exact: true }).nth(0),
  )
  assert.match(calendar.toString(), /SUMMARY:算法研讨\r\n/)
  const csv = await download(exporter.getByRole('button', { name: '导出', exact: true }).nth(1))
  assert.equal(csv.subarray(0, 3).toString('hex'), 'efbbbf')
  assert.match(csv.toString(), /算法研讨/)
  await watchExportBounds()
  const landscape = await download(exporter.getByRole('button', { name: '横版' }))
  assert.equal(landscape.readUInt32BE(16), 1920)
  const wallpaper = await download(exporter.getByRole('button', { name: '手机壁纸' }))
  assert.equal(wallpaper.readUInt32BE(16), 1080)
  assert.equal(wallpaper.readUInt32BE(20), 2400)
  const layouts = await page.evaluate(() => window.exportSizes)
  assert.equal(layouts.length, 2)
  assert.ok(
    layouts.every((layout) => !layout.clipped && layout.days === 7 && layout.lessons >= 8),
    '两种图片都应完整呈现本周所有时段：' + JSON.stringify(layouts),
  )
  await exporter.getByRole('button', { name: '关闭' }).click()
}

let snippetId = ''
let noteId = ''
async function checkCodeAndNotes() {
  await visit('snippets', '代码库')
  await page.getByRole('button', { name: '新建', exact: true }).click()
  await page.getByPlaceholder('例如：二分查找（左闭右开）').fill('冒烟测试片段')
  await page.getByLabel('代码', { exact: true }).fill('const message = "study";')
  await page.getByRole('button', { name: '存入代码库' }).click()
  await page.getByRole('heading', { name: '冒烟测试片段', level: 2 }).waitFor()
  snippetId = decodeURIComponent(page.url().split('/snippets/')[1] ?? '')
  assert.ok(snippetId && snippetId !== 'new')

  await visit('notes/new')
  await page.getByLabel('笔记标题').fill('冒烟测试笔记')
  await page
    .getByLabel('笔记正文（Markdown）')
    .fill('笔记引用 [[snippet:' + snippetId + ']]\n\n- [ ] 复习')
  await page.waitForURL(/#\/notes\/(?!new)/)
  noteId = decodeURIComponent(page.url().split('/notes/')[1])
  await page.getByText('已保存', { exact: false }).waitFor()
  await page.reload()
  await page.getByRole('button', { name: '预览', exact: true }).click()
  await page.getByRole('link', { name: '冒烟测试片段' }).click()
  await page.getByRole('heading', { name: '冒烟测试片段', level: 2 }).waitFor()
  // 代码详情里能看到引用了它的笔记
  await page.getByRole('link', { name: '冒烟测试笔记' }).waitFor()
}

async function checkAiDrafts() {
  await visit('settings?section=ai', '设置')
  await page.getByRole('checkbox', { name: /体验模式/ }).check()

  await visit('snippets/' + snippetId)
  await page.getByRole('button', { name: 'AI 讲解' }).click()
  await page.getByRole('menuitem', { name: /加上注释/ }).click()
  const draft = page.getByLabel('带注释的代码')
  await draft.waitFor({ timeout: 15000 })
  const before = (await stored('snippets')).snippets.find((s) => s.id === snippetId).code
  assert.equal(before, 'const message = "study";', '确认之前不能改动原代码')
  await draft.fill('// 已复核\nconst message = "study";')
  await page.getByRole('button', { name: '写回代码片段' }).click()
  await page.getByRole('button', { name: '关闭 AI 助手' }).click()
  assert.match(await page.locator('.code-block code').textContent(), /已复核/)

  await visit('notes/' + noteId)
  const noteMenu = page.getByRole('button', { name: 'AI 整理' })
  await noteMenu.press('Enter')
  await page.getByRole('menu').waitFor()
  assert.equal(await page.locator(':focus').getAttribute('role'), 'menuitem')
  await page.keyboard.press('Escape')
  assert.equal(await noteMenu.evaluate((button) => button === document.activeElement), true)
  await page.keyboard.press('Enter')
  const polish = page.getByRole('menuitem', { name: /润色改写/ })
  await polish.waitFor()
  await page.keyboard.press('Home')
  const steps = await page
    .getByRole('menuitem')
    .evaluateAll((items) => items.findIndex((item) => item.textContent.includes('润色改写')))
  assert.ok(steps >= 0)
  for (let index = 0; index < steps; index++) await page.keyboard.press('ArrowDown')
  assert.equal(await polish.evaluate((item) => item === document.activeElement), true)
  await page.keyboard.press('Enter')
  await page.getByLabel('笔记正文', { exact: true }).waitFor({ timeout: 15000 })
  await page.getByRole('button', { name: '放弃草稿' }).click()
  await page.getByRole('button', { name: '关闭 AI 助手' }).click()
  const note = (await stored('notes')).notes.find((n) => n.id === noteId)
  assert.match(note.content, /^笔记引用/, '放弃草稿后保留原文')
}

async function checkEditAndUndo() {
  await visit('snippets/' + snippetId)
  await page.getByRole('button', { name: '编辑', exact: true }).click()
  await page.getByPlaceholder('例如：二分查找（左闭右开）').fill('已修改片段')
  await page.getByRole('button', { name: '保存修改' }).click()
  await page.getByRole('heading', { name: '已修改片段', level: 2 }).waitFor()

  await page.getByRole('button', { name: '更多操作' }).click()
  await page.getByRole('menuitem', { name: '删除片段' }).click()
  await page.getByRole('button', { name: '撤销' }).click()
  await page.getByRole('heading', { name: '已修改片段', level: 2 }).waitFor()
  await page.getByRole('button', { name: '更多操作' }).click()
  await page.getByRole('menuitem', { name: '删除片段' }).click()
  await page.waitForURL(/#\/snippets$/)
  assert.equal((await stored('snippets')).snippets.length, 0)

  await visit('notes/' + noteId)
  await page.getByRole('button', { name: '预览', exact: true }).click()
  await page.locator('.preview').getByText('已失效', { exact: true }).waitFor()
  await page.getByRole('button', { name: '编辑', exact: true }).click()
  await page.getByLabel('笔记标题').fill('手动修改笔记')
  await page.keyboard.press('Control+s')
  await page.getByRole('link', { name: /手动修改笔记/ }).waitFor()
  await page.getByRole('button', { name: '更多操作' }).click()
  await page.getByRole('menuitem', { name: '删除笔记' }).click()
  await page.waitForURL(/#\/notes$/)
  assert.equal((await stored('notes')).notes.length, 0)
}

async function checkTimer() {
  await visit('focus', '专注')
  await page.getByPlaceholder(/这次要做什么/).fill('跨页计时')
  await page.getByRole('button', { name: '开始专注', exact: true }).click()
  await page.getByRole('button', { name: '暂停', exact: true }).click()
  await page.getByRole('button', { name: '继续', exact: true }).waitFor()
  const before = await page.getByRole('timer').textContent()
  await page.reload()
  await page.getByRole('button', { name: '继续', exact: true }).waitFor()
  assert.equal(await page.getByRole('timer').textContent(), before)
  await page.getByRole('button', { name: '继续', exact: true }).click()
  await page.getByRole('button', { name: '结束本轮', exact: true }).click()
  await page.getByRole('button', { name: '开始专注', exact: true }).waitFor()
}

async function checkSharedTimer() {
  await visit('focus', '专注')
  const other = await page.context().newPage()
  try {
    await other.goto(page.url())
    await other.getByRole('button', { name: '开始专注', exact: true }).waitFor()
    await page.getByRole('button', { name: '开始专注', exact: true }).click()
    await other.getByRole('button', { name: '暂停', exact: true }).click()
    await page.getByRole('button', { name: '继续', exact: true }).waitFor()
    await page.getByRole('button', { name: '继续', exact: true }).click()
    await other.getByRole('button', { name: '暂停', exact: true }).waitFor()
    const baseline = (await stored('timer')).sessions.length
    await page.clock.fastForward('25:01')
    await other.getByRole('button', { name: '开始休息', exact: true }).waitFor()
    await page.getByRole('button', { name: '开始休息', exact: true }).waitFor()
    const records = (await readStored(other, 'timer')).sessions
    assert.equal(records.length, baseline + 1)
    assert.equal(records[0].status, 'completed')
    await other.getByRole('button', { name: '跳过休息', exact: true }).click()
    await page.getByRole('button', { name: '开始专注', exact: true }).waitFor()
  } finally {
    await other.close()
  }
}

async function checkWidths() {
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    for (const [path, heading] of [
      ['', ''],
      ['schedule', '课程表'],
      ['focus', '专注'],
      ['library', '课件库'],
      ['notes', '笔记'],
      ['snippets', '代码库'],
      ['settings', '设置'],
    ]) {
      await visit(path, heading)
      await page.waitForTimeout(150)
      assert.equal(await page.locator('.topbar .menu-btn').isVisible(), width === 375)
      assert.equal(await page.locator('.topbar .mobile-search').isVisible(), width === 375)
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        (path || 'home') + ' 横向溢出，宽度 ' + width,
      )
    }
  }
}

async function checkStorageUsage() {
  await visit('settings?section=data', '设置')
  const usage = page.locator('#section-data').getByText('本机数据占用', { exact: true })
  await usage.waitFor()
  await page.getByText(/当前书桌的文本数据约占/).waitFor()
  const schedule = await page
    .locator('dl > div')
    .filter({ hasText: '课程表' })
    .locator('dd')
    .textContent()
  assert.ok(Number.parseFloat(schedule) > 0, '已有课表应计入当前书桌用量')
}

async function checkUsers() {
  await page.setViewportSize({ width: 1280, height: 900 })
  await visit('', '')
  await page.getByRole('button', { name: /测试同学/ }).click()
  await page.getByRole('menuitem', { name: '切换用户' }).click()
  await page.getByRole('heading', { name: '谁在用这张书桌？' }).waitFor()
  await page.getByRole('button', { name: /新建用户/ }).click()
  await createUser('第二位同学', false)
  assert.deepEqual((await stored('schedule'))?.courses ?? [], [], '新用户应从空白书桌开始')
  await visit('schedule', '课程表')
  await page.getByRole('button', { name: '添加课程', exact: true }).first().click()
  const form = page.getByRole('dialog', { name: '添加课程' })
  await form.getByPlaceholder('例如：数据结构').fill('第二位的课')
  await form.getByRole('button', { name: '添加课程' }).click()
  await form.waitFor({ state: 'hidden' })

  await page.getByRole('button', { name: /第二位同学/ }).click()
  await page.getByRole('menuitem', { name: '切换用户' }).click()
  await page.getByRole('button', { name: /测试同学/ }).click()
  await page.getByRole('heading', { level: 1, name: /测试同学/ }).waitFor()
  const mine = (await stored('schedule')).courses.map((c) => c.name)
  assert.equal(mine.length, 7)
  assert.ok(!mine.includes('第二位的课'), '另一个用户的课程不应出现在这里')
}

try {
  await checkBlankStart()
  await checkSchedule()
  await checkCodeAndNotes()
  await checkShell(page, visit, download, stored)
  await checkAiDrafts()
  await checkEditAndUndo()
  await checkTimer()
  await checkWidths()
  await checkStorageUsage()
  await checkSharedTimer()
  await checkUsers()
  assert.deepEqual(errors, [])
  process.stdout.write(
    '新建用户与空白起步、学期与加课、7 行文字导入、四种导出、代码笔记互引、搜索与备份、AI 写回预览、删除撤销、跨标签计时、21 个页面断点及两位用户数据分开检查通过。\n',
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
  await server?.close()
}
