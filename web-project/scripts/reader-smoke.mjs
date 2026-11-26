// 用真实 Chromium 读取构建产物，检查双格式翻页、文本、查找与离线桥接事件。
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const files = new Map([
  ['/viewer.html', ['text/html', '../dist-reader/viewer.html']],
  ['/study-reader.js', ['text/javascript', '../dist-reader/study-reader.js']],
  ['/pdf.worker.min.mjs', ['text/javascript', '../dist-reader/pdf.worker.min.mjs']],
  ['/file/structures', ['application/octet-stream', '../../shared/mock/files/structures.pdf']],
  ['/file/networks', ['application/octet-stream', '../../shared/mock/files/networks.pptx']],
  ['/file/cjk', ['application/octet-stream', '../src/courseware/tests/fixtures/cjk-cmap.pdf']],
])
const resourceRequests = []

async function serve(request, response) {
  let asset = files.get(request.url)
  if (/^\/reader-resources\/(cmaps|standard_fonts)\/[\w-]+\.[\w]+$/.test(request.url)) {
    resourceRequests.push(request.url)
    asset = ['application/octet-stream', '../dist-reader' + request.url]
  }
  if (!asset) {
    response.writeHead(request.url === '/favicon.ico' ? 204 : 404).end()
    return
  }
  const content = await readFile(new URL(asset[1], import.meta.url))
  response
    .writeHead(200, {
      'Content-Length': content.length,
      'Cache-Control': 'no-store',
      'Content-Type': asset[0] + (asset[0].startsWith('text/') ? '; charset=utf-8' : ''),
    })
    .end(content)
}

const server = createServer((req, res) => {
  serve(req, res).catch(() => res.writeHead(500).end())
})
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.STUDY_CHROMIUM || undefined,
    headless: true,
  })
  const page = await browser.newPage({ viewport: { width: 960, height: 640 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  await page.goto('http://127.0.0.1:' + server.address().port + '/viewer.html')
  await page.evaluate(() => {
    window.readerEvents = []
    window.harmonyBridge = Object.fromEntries(
      ['onReady', 'onPageChange', 'onPageText', 'onError'].map((key) => [
        key,
        (value) => window.readerEvents.push([key, value]),
      ]),
    )
  })
  for (const [file, type, count, term] of [
    ['file/structures', 'pdf', 4, '下标'],
    ['file/networks', 'pptx', 3, '同网段判断'],
  ]) {
    const result = await page.evaluate(
      async ({ file, type, term }) => {
        await window.StudyReader.open('./' + file, type)
        const failure = window.readerEvents.find(([key]) => key === 'onError')
        if (failure) throw new Error(file + '：' + JSON.stringify(window.readerEvents))
        await window.StudyReader.goTo(2)
        return {
          text: await window.StudyReader.getPageText(2),
          hits: await window.StudyReader.search(term),
          events: window.readerEvents.splice(0),
        }
      },
      { file, type, term },
    )
    assert.equal(
      result.events.some(([key, value]) => key === 'onReady' && value === count),
      true,
    )
    assert.deepEqual(
      result.events.filter(([key]) => key === 'onError'),
      [],
    )
    assert.ok(result.text.includes(term), result.text)
    assert.ok(result.hits.includes(2))
    assert.ok(result.events.some(([key, value]) => key === 'onPageChange' && value === 2))
    assert.ok(result.events.some(([key, value]) => key === 'onPageText' && value.includes(term)))
    if (process.env.STUDY_READER_SHOTS)
      await page.screenshot({ path: process.env.STUDY_READER_SHOTS + '/reader-' + type + '.png' })
    await page.getByRole('button', { name: '下一页' }).click()
    await page.waitForFunction(() =>
      document.getElementById('status').textContent.includes('第 3 /'),
    )
    process.stdout.write(file + '：渲染、页数、翻页、查找、桥接均通过。\n')
  }
  const errorMessage = await page.evaluate(async () => {
    await window.StudyReader.goTo(99)
    await window.StudyReader.destroy()
    return window.readerEvents.find(([key]) => key === 'onError')?.[1]
  })
  assert.match(errorMessage, /页码/)
  const cjk = await page.evaluate(async () => {
    await window.StudyReader.open('./file/cjk', 'pdf')
    return window.StudyReader.getPageText(1)
  })
  assert.ok(cjk.includes('中文映射与字体回退'), cjk)
  assert.ok(resourceRequests.some((url) => url.endsWith('.bcmap')))
  const font = await page.request.get(
    new URL('/reader-resources/standard_fonts/FoxitSerif.pfb', page.url()).href,
  )
  assert.ok((await font.body()).length > 1000)
  if (process.env.STUDY_READER_SHOTS)
    await page.screenshot({ path: process.env.STUDY_READER_SHOTS + '/reader-cjk.png' })
  process.stdout.write('未嵌入的中文 CID 字体：本地 CMap、文字提取与标准字体资源均通过。\n')
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  server.close()
}
