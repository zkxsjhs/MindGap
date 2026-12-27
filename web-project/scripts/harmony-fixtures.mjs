// @vitest-environment jsdom
// 鸿蒙书桌的本机存储、引用和系统接口回归。只为系统 API 提供替身。
import { expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { createPinia, disposePinia } from 'pinia'
import { readFileSync, readdirSync } from 'node:fs'
import { compileFunction } from 'node:vm'
import { Blob } from 'node:buffer'
import ts from 'typescript'
import cases from '../../shared/test-cases.json'
import { renderNote } from '../../harmony-project/ui/src/notes-code/core/markdown/references'
import {
  createUser,
  startUser,
  userStorageKey,
  hasUnassignedData,
} from '../../harmony-project/ui/src/shell/services/users'
import { persist } from '../../harmony-project/ui/src/shell/plugins/persist'
import { createBackup, applyBackup } from '../../harmony-project/ui/src/shell/services/backup'
import { useNotesStore } from '../../harmony-project/ui/src/notes-code/stores/notes'
import { useSettingsStore } from '../../harmony-project/ui/src/shell/stores/settings'
import { downloadBlob } from '../../harmony-project/ui/src/shell/services/download'

it.each(cases.references)('渲染学习引用 $id', ({ type, id, page, exists, expected }) => {
  const link = '[[' + type + ':' + id + (page ? '#' + page : '') + ']]'
  const html = renderNote(link, [], [])
  expect(html).toContain(expected)
  expect(html.includes('href=')).toBe(exists)
})

it('只接管未分配的学习资料，失败时可重试，书桌间数据相互隔离', async () => {
  localStorage.setItem('mindgap-v3:migrated', '1')
  expect(hasUnassignedData()).toBe(false)
  const note = { id: 'n1', title: '课堂', content: '记录', tags: [], createdAt: 0, updatedAt: 1 }
  const raw = JSON.stringify({ version: 2, data: { notes: [note] } })
  localStorage.setItem('mindgap:notes', raw)
  expect(hasUnassignedData()).toBe(true)
  const original = Storage.prototype.setItem
  const fail = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (key, value) {
    if (key === 'mindgap:users') throw new DOMException('已满', 'QuotaExceededError')
    original.call(this, key, value)
  })
  try {
    await expect(createUser({ name: '同学', tone: 'notes' })).rejects.toThrow('存储空间')
    expect(localStorage.getItem('mindgap:notes')).toBe(raw)
  } finally {
    fail.mockRestore()
  }
  const first = await createUser({ name: '同学', tone: 'notes' })
  expect(first.adoptFiles).toBe(true)
  expect(startUser()).toBe(first.id)
  expect(localStorage.getItem('mindgap:notes')).toBeNull()
  expect(localStorage.getItem(userStorageKey('notes'))).toBe(raw)
  const other = await createUser({ name: '同桌', tone: 'focus' })
  expect(other.adoptFiles).toBeUndefined()
  expect(localStorage.getItem('mindgap:u:' + other.id + ':notes')).toBeNull()
  expect(localStorage.getItem('mindgap-v3:migrated')).toBe('1')
})

it('备份恢复过滤无关字段，损坏数据不能覆盖当前笔记', async () => {
  const app = createApp({})
  const pinia = createPinia().use(persist)
  app.use(pinia)
  try {
    const notes = useNotesStore()
    const settings = useSettingsStore()
    const record = { id: 'a', title: '课后', content: '笔记', tags: [], createdAt: 0, updatedAt: 0 }
    notes.notes = [record]
    settings.theme = 'dark'
    const snapshot = JSON.parse(localStorage.getItem(userStorageKey('notes')))
    expect(snapshot.data.notes).toEqual([record])
    const backup = {
      app: 'mindgap',
      version: 2,
      exportedAt: 1,
      stores: {
        settings: { theme: 'light', extra: 'private' },
        notes: { notes: [{ id: '损坏的条目' }] },
      },
    }
    await expect(applyBackup(backup)).rejects.toThrow('数据损坏')
    expect(settings.theme).toBe('dark')
    expect(notes.notes).toEqual([record])
    backup.stores.notes.notes = [{ ...record, title: '恢复', extra: 'private' }]
    await applyBackup(backup)
    expect(notes.notes).toEqual([{ ...record, title: '恢复' }])
    expect(settings.theme).toBe('light')
    vi.stubGlobal('Blob', Blob)
    const { blob } = await createBackup({ includeFiles: false })
    expect(await blob.text()).not.toContain('private')
  } finally {
    vi.unstubAllGlobals()
    disposePinia(pinia)
  }
})

// 原生服务是普通 ArkTS 类。将它们编译为内存模块，模拟系统文件、卡片与偏好设置。
const entry = '../harmony-project/entry/src/main'
function service(name, kits = {}, Response = undefined) {
  const file = entry + '/ets/service/' + name + '.ets'
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const exports = {}
  compileFunction(code, ['require', 'exports', 'WebResourceResponse'], { filename: file })(
    (id) => {
      if (!Object.hasOwn(kits, id)) throw new Error('未模拟的系统接口 ' + id)
      return kits[id]
    },
    exports,
    Response,
  )
  return exports
}

class Response {
  setResponseHeader(headers) {
    this.headers = headers
  }
  setResponseCode(code) {
    this.code = code
  }
  setReasonMessage(reason) {
    this.reason = reason
  }
  setResponseMimeType(mime) {
    this.mime = mime
  }
  setResponseEncoding(encoding) {
    this.encoding = encoding
  }
  setResponseData(data) {
    this.data = data
  }
}
const { serve, HOME, ORIGIN } = service(
  'DeskResources',
  {
    '@kit.CoreFileKit': { fileIo: { accessSync: () => false } },
    '@kit.ArkData': {},
  },
  Response,
)

function get(url) {
  return serve(url, {
    resourceManager: {
      getRawFileContentSync(name) {
        return Uint8Array.from(readFileSync(entry + '/resources/rawfile/' + name))
      },
    },
  })
}

it('资源仅映射到本机书桌，缺失文件、错误源和无效路径均不加载', () => {
  expect(HOME).toBe(ORIGIN + 'index.html')
  expect(get(HOME + '#/notes').code).toBe(200)
  expect(get(ORIGIN + 'upgrade/desk').mime).toBe('application/json')
  for (const url of [
    'https://example.invalid/index.html',
    ORIGIN + 'missing.js',
    ORIGIN + '../index.html',
  ])
    expect(get(url).code).toBe(404)
})

it('沿入口解析静态引用与懒加载页面，所有脚本及样式都由随包资源提供', () => {
  const visited = new Set()
  const types = {
    html: 'text/html',
    js: 'text/javascript',
    mjs: 'text/javascript',
    css: 'text/css',
    svg: 'image/svg+xml',
  }
  function visit(url) {
    if (visited.has(url)) return
    visited.add(url)
    const response = get(url)
    expect(response.code, url).toBe(200)
    const ext = url.split('.').at(-1)
    expect(response.mime, url).toBe(types[ext])
    const text = Buffer.from(response.data).toString('utf8')
    expect(text.length, url).toBeGreaterThan(0)
    const follow = (id) => visit(new URL(id, url).href)
    if (ext === 'html') {
      const doc = new DOMParser().parseFromString(text, 'text/html')
      expect(doc.querySelector('#app')).toBeTruthy()
      for (const node of doc.querySelectorAll('script[src],link[href]'))
        follow(node.getAttribute('src') || node.getAttribute('href'))
    } else if (ext === 'js') {
      const parsed = ts.createSourceFile(url, text, ts.ScriptTarget.Latest, false, ts.ScriptKind.JS)
      expect(parsed.parseDiagnostics, url).toHaveLength(0)
      function walk(node) {
        if (ts.isImportDeclaration(node) || (ts.isExportDeclaration(node) && node.moduleSpecifier))
          follow(node.moduleSpecifier.text)
        if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
          const module = node.arguments[0]
          if (ts.isStringLiteral(module)) follow(module.text)
          else {
            // PDF.js 的备用加载分支使用运行时指定的 worker 地址。
            expect(url).toBe(ORIGIN + 'assets/pdfEngine.js')
            expect(module.getText(parsed)).toBe('this.workerSrc')
            expect(text).toContain('new URL("pdf.worker.min.mjs",import.meta.url)')
          }
        }
        if (ts.isStringLiteral(node) && /^\.\/[^/]+\.css$/.test(node.text)) follow(node.text)
        ts.forEachChild(node, walk)
      }
      walk(parsed)
    }
  }
  visit(HOME)
  for (const name of [
    'start',
    'HomeView',
    'ScheduleView',
    'FocusView',
    'NotesView',
    'SnippetsView',
    'LibraryView',
    'ReaderView',
    'SettingsView',
    'CommandPalette',
    'pdfEngine',
    'pptxEngine',
  ])
    expect(visited).toContain(ORIGIN + 'assets/' + name + '.js')
  expect(visited).toContain(ORIGIN + 'assets/index.css')
}, 15000)

it('PDF 工作线程、中文字符映射和标准字体与锁定的依赖一致', () => {
  const root = 'node_modules/pdfjs-dist/'
  function same(asset, original) {
    const response = get(ORIGIN + asset)
    expect(response.code, asset).toBe(200)
    expect(Buffer.from(response.data).equals(readFileSync(root + original)), asset).toBe(true)
  }
  same('assets/pdf.worker.min.mjs', 'legacy/build/pdf.worker.min.mjs')
  expect(get(ORIGIN + 'assets/pdf.worker.min.mjs').mime).toBe('text/javascript')
  expect(get(ORIGIN + 'reader-resources/THIRD_PARTY_NOTICES.txt').code).toBe(200)
  for (const group of ['cmaps', 'standard_fonts']) {
    const files = readdirSync(root + group)
    expect(files.length).toBeGreaterThan(1)
    for (const name of files) {
      const file = group + '/' + name
      same('reader-resources/' + file, file)
    }
  }
})

it('导出经系统选择器分批保存，大小、内容与原件一致，取消后可以重试', async () => {
  let uris = []
  const chunks = []
  const files = {
    OpenMode: { WRITE_ONLY: 1, TRUNC: 2 },
    open: vi.fn(async () => ({ fd: 5 })),
    closeSync: vi.fn(),
    write: vi.fn(async (_fd, data) => {
      chunks.push(Buffer.from(data))
      return data.byteLength
    }),
  }
  const { DeskBridge } = service('DeskBridge', {
    '@kit.ArkTS': {
      util: {
        Base64Helper: class {
          decodeSync(text) {
            return Uint8Array.from(Buffer.from(text, 'base64'))
          }
        },
      },
    },
    '@kit.CoreFileKit': {
      fileIo: files,
      picker: {
        DocumentSaveOptions: class {},
        DocumentViewPicker: class {
          async save() {
            return uris
          }
        },
      },
    },
    '@kit.BasicServicesKit': {},
    './WidgetService': {},
  })
  const bridge = new DeskBridge()
  bridge.context = {}
  bridge.respond = window.deskReply
  window.MindGapHost = bridge
  try {
    const bytes = Buffer.from('课程记录\n'.repeat(19000))
    const save = () => downloadBlob(new Blob([bytes]), '记录.json')
    await expect(save()).rejects.toMatchObject({ name: 'AbortError' })
    expect(files.open).not.toHaveBeenCalled()
    uris = ['file://selected']
    await save()
    expect(chunks.length).toBeGreaterThan(1)
    expect(Buffer.concat(chunks).equals(bytes)).toBe(true)
    expect(files.closeSync).toHaveBeenCalledOnce()
    files.write.mockResolvedValueOnce(1)
    await expect(save()).rejects.toThrow('写入')
    expect(files.closeSync).toHaveBeenCalledTimes(2)
    await downloadBlob(new Blob([]), '空白.md')
    expect(files.closeSync).toHaveBeenCalledTimes(3)
  } finally {
    delete window.MindGapHost
  }
})

it('多张卡片串行更新，某张失败仍可继续，过期倒计时和课程停止显示', async () => {
  const stores = new Map()
  let busy = 0
  const updates = []
  const updateForm = vi.fn(async (id, data) => {
    expect(++busy).toBe(1)
    await Promise.resolve()
    updates.push({ id, data })
    busy--
  })
  const preferences = {
    removePreferencesFromCacheSync() {},
    getPreferencesSync(_ctx, { name }) {
      if (!stores.has(name)) stores.set(name, new Map())
      const data = stores.get(name)
      return {
        getSync: (id, fallback) => data.get(id) ?? fallback,
        putSync: (id, value) => data.set(id, value),
        deleteSync: (id) => data.delete(id),
        getAll: async () => Object.fromEntries(data),
        flush: async () => {},
      }
    },
  }
  const { WidgetService } = service('WidgetService', {
    '@kit.ArkData': { preferences },
    '@kit.FormKit': {
      formBindingData: { createFormBindingData: (v) => v },
      formProvider: { updateForm },
    },
  })
  const ctx = {}
  vi.useFakeTimers()
  try {
    vi.setSystemTime(new Date('2026-12-27T08:00:00+08:00'))
    const now = Date.now()
    await Promise.all(['first', 'other'].map((id) => WidgetService.remember(ctx, id)))
    const payload = JSON.stringify({
      title: '晨读',
      endAt: now + 61000,
      nextAt: now + 120000,
      nextName: '课程',
      nextLocation: 'A1',
    })
    updateForm.mockRejectedValueOnce(new Error('刷新失败'))
    await expect(WidgetService.publish(ctx, payload)).rejects.toThrow()
    expect(updates.map((u) => u.id)).toEqual(['other'])
    expect(updates[0].data).toMatchObject({ timerText: '01:01', running: true, nextLocation: 'A1' })
    vi.setSystemTime(now + 130000)
    await Promise.all(['first', 'other'].map((id) => WidgetService.update(ctx, id)))
    expect(updates.map((u) => u.id)).toEqual(['other', 'first', 'other'])
    expect(updates.at(-1).data).toMatchObject({
      running: false,
      remainingMs: 0,
      nextLocation: '',
      title: '本轮已结束',
    })
    await WidgetService.remove(ctx, 'other')
    await WidgetService.publish(ctx, '{}')
    expect(updates.map((u) => u.id)).toEqual(['other', 'first', 'other', 'first'])
    expect(updates.at(-1).data).toMatchObject({ timerText: '开始专注', nextName: '暂无下一节课' })
  } finally {
    vi.useRealTimers()
  }
})
