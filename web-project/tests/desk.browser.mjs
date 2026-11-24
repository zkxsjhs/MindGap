// 使用独立浏览器上下文验收课表下载、持久化、计时与三个断点；结束后自动丢弃测试数据。
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
const [url] = process.argv.slice(2)
const server = url
  ? undefined
  : await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
await server?.listen()
const base = url ?? server.resolvedUrls.local[0]
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL ?? 'chrome',
  headless: true,
  args: ['--no-proxy-server'],
})
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
const page = await context.newPage()
await page.clock.install()
const errors = []
page.on('pageerror', (cause) => errors.push(String(cause)))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})

async function visit(path, heading) {
  await page.goto(base.replace(/\/?$/, '/') + '#/' + path)
  await page.getByRole('heading', { name: heading, exact: true }).waitFor()
}

async function download(label) {
  const waiting = page.waitForEvent('download', { timeout: 15000 })
  await page.getByRole('button', { name: label }).click()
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
      const frame = artwork.getBoundingClientRect()
      const boxes = [...artwork.querySelectorAll('.lesson, .lesson > *, h2, p')]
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
    }).observe(document.body, { childList: true, subtree: true })
  })
}

async function checkSchedule() {
  await visit('schedule', '课程表')
  await page.getByRole('button', { name: '文本导入' }).click()
  await page.getByLabel('每行一门课').fill('算法研讨 周日 1-2节 1-15单 R101 林老师')
  await page.getByRole('button', { name: '解析并预览' }).click()
  await page.getByRole('button', { name: '确认导入 1 行' }).click()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  await page.reload()
  await page.getByRole('button', { name: /算法研讨.*林老师/ }).waitFor()
  await page.getByLabel('查看周次').selectOption('1')
  await page.getByRole('button', { name: '导出课表' }).click()
  const calendar = await download(/全学期日历/)
  assert.match(calendar.toString(), /SUMMARY:算法研讨\r\n/)
  const csv = await download(/全学期 CSV/)
  assert.equal(csv.subarray(0, 3).toString('hex'), 'efbbbf')
  assert.match(csv.toString(), /算法研讨/)
  await watchExportBounds()
  const landscape = await download(/周横版图片/)
  assert.equal(landscape.readUInt32BE(16), 1920)
  const wallpaper = await download(/周手机壁纸/)
  assert.equal(wallpaper.readUInt32BE(16), 1080)
  assert.equal(wallpaper.readUInt32BE(20), 2400)
  const layouts = await page.evaluate(() => window.exportSizes)
  assert.equal(layouts.length, 2)
  assert.ok(
    layouts.every((layout) => !layout.clipped && layout.days === 7 && layout.lessons >= 10),
    '两种图片都应完整呈现本周所有时段',
  )
  const ink = await page.evaluate(
    async (data) => {
      const image = new Image()
      image.src = data
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = 108
      canvas.height = 240
      const ctx = canvas.getContext('2d')
      ctx.drawImage(image, 0, 0, 108, 240)
      const rgba = ctx.getImageData(0, 0, 108, 240).data
      let result = 0
      for (let i = 0; i < rgba.length; i += 4) if (rgba[i] < 190 && rgba[i + 3] > 0) result++
      return result
    },
    'data:image/png;base64,' + wallpaper.toString('base64'),
  )
  assert.ok(ink > 100, '导出的壁纸应含有可见文字与课程内容')
  await page.getByRole('button', { name: '关闭窗口' }).click()
}

async function checkNotesAndCode() {
  await visit('snippets', '代码库')
  await page.getByRole('button', { name: '＋ 新建片段' }).click()
  await page.getByLabel('片段标题').fill('冒烟测试片段')
  await page.getByLabel('代码', { exact: true }).fill('const message = "study";')
  await page.getByRole('button', { name: '保存片段' }).click()
  await page.getByRole('dialog', { name: '冒烟测试片段' }).waitFor()
  const id = new URLSearchParams(page.url().split('?')[1]).get('id')
  assert.ok(id)
  await page.getByRole('button', { name: '关闭窗口' }).click()
  await visit('notes', '笔记区')
  await page.getByRole('button', { name: '＋ 新建笔记' }).click()
  await page.getByLabel('标题', { exact: true }).fill('冒烟测试笔记')
  await page.getByLabel('正文', { exact: true }).fill('笔记引用 [[snippet:' + id + ']]')
  await page.getByRole('button', { name: '保存笔记' }).click()
  await page.reload()
  await page.getByRole('button', { name: '冒烟测试笔记' }).click()
  await page.getByRole('link', { name: '冒烟测试片段' }).click()
  await page.getByRole('dialog', { name: '冒烟测试片段' }).waitFor()
  await page.getByRole('button', { name: '关闭窗口' }).click()
}

async function checkTimer() {
  await visit('focus', '专注书桌')
  await page.getByLabel('专注任务').fill('跨页计时')
  await page.getByRole('button', { name: '开始专注', exact: true }).click()
  await page.getByRole('button', { name: '暂停', exact: true }).click()
  const before = await page.getByRole('timer').textContent()
  await page.reload()
  await page.getByRole('button', { name: '继续', exact: true }).waitFor()
  assert.equal(await page.getByRole('timer').textContent(), before)
  await page.getByRole('button', { name: '继续', exact: true }).click()
  await page.getByRole('button', { name: '提前结束', exact: true }).click()
  await page.getByRole('button', { name: '开始专注', exact: true }).waitFor()
}

async function checkCodeChanges() {
  await visit('snippets', '代码库')
  await page.getByRole('link', { name: '冒烟测试片段' }).click()
  const detail = page.getByRole('dialog', { name: '冒烟测试片段' })
  await detail.getByRole('button', { name: '添加注释' }).click()
  const ai = page.getByRole('dialog', { name: 'AI 学习助手' })
  await ai.getByRole('button', { name: '发送' }).click()
  await ai.getByLabel('可编辑草稿').waitFor()
  const saved = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem('studydock:snippets')).data.snippets.find(
        (item) => item.title === '冒烟测试片段',
      ).code,
  )
  assert.equal(saved, 'const message = "study";')
  await ai.getByLabel('可编辑草稿').fill('// 已复核\nconst message = "study";')
  await ai.getByRole('button', { name: '确认保存' }).click()
  await ai.getByRole('button', { name: '关闭窗口' }).click()
  assert.match(await detail.locator('code').textContent(), /已复核/)
  await detail.getByRole('button', { name: '编辑', exact: true }).click()
  await page.getByLabel('片段标题').fill('已修改片段')
  await page.getByRole('button', { name: '保存片段' }).click()
  const updated = page.getByRole('dialog', { name: '已修改片段' })
  page.once('dialog', (dialog) => dialog.accept())
  await updated.getByRole('button', { name: '删除', exact: true }).click()
  await updated.waitFor({ state: 'hidden' })
}

async function checkNoteChanges() {
  await visit('notes', '笔记区')
  const card = page
    .locator('.note-card')
    .filter({ has: page.getByRole('button', { name: '冒烟测试笔记' }) })
  await card.getByRole('button', { name: '冒烟测试笔记' }).click()
  await card.getByText('已失效', { exact: true }).waitFor()
  await card.getByRole('button', { name: '润色', exact: true }).click()
  const ai = page.getByRole('dialog', { name: 'AI 学习助手' })
  await ai.getByRole('button', { name: '发送' }).click()
  await ai.getByLabel('可编辑草稿').waitFor()
  await ai.getByRole('button', { name: '放弃草稿' }).click()
  await ai.getByRole('button', { name: '关闭窗口' }).click()
  await card.getByRole('button', { name: '编辑', exact: true }).click()
  await page.getByLabel('标题', { exact: true }).fill('手动修改笔记')
  await page.getByRole('button', { name: '保存笔记' }).click()
  const updated = page
    .locator('.note-card')
    .filter({ has: page.getByRole('button', { name: '手动修改笔记' }) })
  page.once('dialog', (dialog) => dialog.accept())
  await updated.getByRole('button', { name: '删除', exact: true }).click()
  await updated.waitFor({ state: 'detached' })
}

async function checkSharedTimer() {
  await visit('focus', '专注书桌')
  const other = await page.context().newPage()
  try {
    await other.goto(page.url())
    await other.getByRole('button', { name: '开始专注', exact: true }).waitFor()
    await page.getByRole('button', { name: '开始专注', exact: true }).click()
    await other.getByRole('button', { name: '暂停', exact: true }).click()
    await page.getByRole('button', { name: '继续', exact: true }).waitFor()
    await page.getByRole('button', { name: '继续', exact: true }).click()
    await other.getByRole('button', { name: '暂停', exact: true }).waitFor()
    const baseline = await page.evaluate(
      () => JSON.parse(localStorage.getItem('studydock:timer')).data.sessions.length,
    )
    await page.clock.fastForward('25:01')
    await other.getByRole('button', { name: '开始休息', exact: true }).waitFor()
    await page.getByRole('button', { name: '开始休息', exact: true }).waitFor()
    const records = await other.evaluate(
      () => JSON.parse(localStorage.getItem('studydock:timer')).data.sessions,
    )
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
      ['notes', '笔记区'],
      ['schedule', '课程表'],
      ['focus', '专注书桌'],
      ['snippets', '代码库'],
    ]) {
      await visit(path, heading)
      assert.ok(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        path + ' 横向溢出，宽度 ' + width,
      )
      if (path === 'schedule' && width === 375) {
        await page.getByRole('button', { name: '周日', exact: true }).click()
        assert.ok(
          (await page
            .getByRole('button', { name: '周日', exact: true })
            .getAttribute('aria-pressed')) === 'true',
        )
      }
    }
  }
}

try {
  await checkSchedule()
  await checkNotesAndCode()
  await checkCodeChanges()
  await checkNoteChanges()
  await checkTimer()
  await checkWidths()
  await checkSharedTimer()
  assert.deepEqual(errors, [])
  process.stdout.write(
    '课表四种导出与边界、笔记代码增删改查与 AI 预览、双标签计时及 12 个页面断点检查通过。\n',
  )
} finally {
  await browser.close()
  await server?.close()
}
