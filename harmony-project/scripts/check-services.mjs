// 在 Node 中执行真实原生模块，以边界替身验证存储、请求、卡片和确认交互。
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { compileFunction } from 'node:vm'
import { randomUUID } from 'node:crypto'

const root = fileURLToPath(new URL('../', import.meta.url))
const requireWeb = createRequire(new URL('../../web-project/package.json', import.meta.url))
const ts = requireWeb('typescript')
const ets = path.join(root, 'entry/src/main/ets')
const rawSeed = fs.readFileSync(
  path.join(root, 'entry/src/main/resources/rawfile/seed.json'),
  'utf8',
)
const tick = () => new Promise((resolve) => setImmediate(resolve))

function environment() {
  const files = new Map()
  const handles = new Map()
  const durablePreferences = new Map()
  const preferenceCache = new Map()
  const preferenceReads = []
  const requests = []
  const networkPlans = []
  const updates = []
  let fault = ''
  let failFlush = false
  let nextFlush
  let nextFd = 1
  let activeFlushes = 0
  let maximumFlushes = 0
  let activeUpdates = 0
  let maximumUpdates = 0
  let failUpdate = false
  const context = {
    filesDir: '/sandbox',
    resourceManager: {
      getRawFileContentSync: () => new Uint8Array(Buffer.from(rawSeed)),
      getRawFileContent: async () => new Uint8Array(Buffer.from(rawSeed)),
      getColorSync: () => 0xff1f5b4a,
    },
  }
  const fileIo = {
    OpenMode: { CREATE: 1, WRITE_ONLY: 2, TRUNC: 4 },
    accessSync: (name) => files.has(name),
    readTextSync: (name) => {
      if (!files.has(name)) throw new Error('missing file')
      return files.get(name)
    },
    openSync: (name) => {
      const fd = nextFd++
      files.set(name, '')
      handles.set(fd, name)
      return { fd }
    },
    writeSync: (fd, text) => {
      if (fault === 'write') throw new Error('disk full')
      const value = fault === 'short' ? text.slice(0, 1) : text
      files.set(handles.get(fd), value)
      return Buffer.byteLength(value)
    },
    fsyncSync: () => {
      if (fault === 'sync') throw new Error('sync failed')
    },
    closeSync: (file) => {
      handles.delete(typeof file === 'number' ? file : file.fd)
    },
    renameSync: (from, to) => {
      if (fault === 'rename') throw new Error('rename failed')
      files.set(to, files.get(from))
      files.delete(from)
    },
  }
  const preferences = {
    removePreferencesFromCacheSync: (_context, name) => {
      preferenceCache.delete(name)
    },
    getPreferencesSync: (_context, options) => {
      const name = options.name
      preferenceReads.push(name)
      if (preferenceCache.has(name)) return preferenceCache.get(name)
      const values = new Map(durablePreferences.get(name) ?? [])
      const prefs = {
        getSync: (key, fallback) => (values.has(key) ? values.get(key) : fallback),
        putSync: (key, value) => {
          values.set(key, value)
        },
        deleteSync: (key) => {
          values.delete(key)
        },
        getAll: async () => Object.fromEntries(values),
        flush: async () => {
          activeFlushes++
          maximumFlushes = Math.max(maximumFlushes, activeFlushes)
          try {
            const hook = nextFlush
            nextFlush = undefined
            if (hook) {
              hook.started()
              await hook.wait
            }
            await tick()
            if (failFlush) {
              failFlush = false
              throw new Error('preferences full')
            }
            durablePreferences.set(name, new Map(values))
          } finally {
            activeFlushes--
          }
        },
      }
      preferenceCache.set(name, prefs)
      return prefs
    },
  }
  const http = {
    RequestMethod: { GET: 'GET', POST: 'POST' },
    HttpDataType: { STRING: 'string' },
    createHttp() {
      const entry = { destroyed: 0 }
      const request = {
        request: (url, options) => {
          entry.url = url
          entry.options = options
          requests.push(entry)
          return new Promise((resolve, reject) => {
            entry.reject = reject
            const plan = networkPlans.shift() ?? {
              responseCode: 200,
              result: '{"data":[{"id":"model"}]}',
            }
            if (plan !== 'pending') queueMicrotask(() => resolve(plan))
          })
        },
        destroy() {
          entry.destroyed++
          entry.reject?.(new Error('request cancelled'))
        },
      }
      return request
    },
  }
  const forms = {
    formBindingData: { createFormBindingData: (data) => ({ data }) },
    formProvider: {
      async updateForm(id, data) {
        activeUpdates++
        maximumUpdates = Math.max(maximumUpdates, activeUpdates)
        try {
          await tick()
          if (failUpdate) {
            failUpdate = false
            throw new Error('form unavailable')
          }
          updates.push({ id, data })
        } finally {
          activeUpdates--
        }
      },
    },
  }
  const kits = {
    '@kit.AbilityKit': {},
    '@kit.ArkData': { preferences },
    '@kit.ArkTS': {
      util: {
        TextEncoder: class {
          encodeInto(value) {
            return new TextEncoder().encode(value)
          }
        },
        TextDecoder: {
          create: () => ({
            decodeToString: (bytes) => new TextDecoder().decode(bytes),
          }),
        },
        generateRandomUUID: randomUUID,
      },
    },
    '@kit.CoreFileKit': { fileIo, fileUri: {}, picker: {} },
    '@kit.NetworkKit': { http },
    '@kit.FormKit': forms,
  }
  const cache = new Map()
  const silentConsole = { debug() {}, info() {}, warn() {}, error() {} }
  function load(file) {
    if (cache.has(file)) return cache.get(file).exports
    assert.ok(file.startsWith(ets + path.sep), '只执行本地原生模块')
    const source = fs.readFileSync(file, 'utf8')
    const compiled = ts.transpileModule(source, {
      compilerOptions: {
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.CommonJS,
        experimentalDecorators: true,
      },
    }).outputText
    const module = { exports: {} }
    cache.set(file, module)
    const requireLocal = (name) => {
      if (Object.hasOwn(kits, name)) return kits[name]
      assert.ok(name.startsWith('.'), name)
      return load(path.resolve(path.dirname(file), name + '.ets'))
    }
    compileFunction(compiled, ['require', 'module', 'exports', 'Observed', '$r', 'console'], {
      filename: file,
    })(
      requireLocal,
      module,
      module.exports,
      (value) => value,
      () => ({ id: 1 }),
      silentConsole,
    )
    return module.exports
  }
  return {
    context,
    files,
    handles,
    preferenceReads,
    durablePreferences,
    requests,
    networkPlans,
    updates,
    module: (name) => load(path.join(ets, 'service', name + '.ets')),
    component: (name) => load(path.join(ets, 'components', name + '.ets')),
    seed: () => JSON.parse(rawSeed),
    fault: (value) => {
      fault = value
    },
    failNextFlush: () => {
      failFlush = true
    },
    failNextUpdate: () => {
      failUpdate = true
    },
    maximumUpdates: () => maximumUpdates,
    maximumFlushes: () => maximumFlushes,
    holdNextFlush() {
      let started, release
      const wait = new Promise((resolve) => {
        release = resolve
      })
      const ready = new Promise((resolve) => {
        started = resolve
      })
      nextFlush = { wait, started }
      return { ready, release }
    },
  }
}

let passed = 0
async function check(name, run) {
  await run(environment())
  console.log('通过 ' + name)
  passed++
}

await check('中文快照完整写入且业务文件不含任何密钥', async (env) => {
  const { StudyStorage } = env.module('StudyStorage')
  const seed = env.seed()
  seed.aiSettings.apiKey = 'test-private'
  seed.notes = [
    {
      id: 'note',
      title: '中文学习',
      content: '认真记录。',
      tags: [],
      createdAt: 0,
      updatedAt: 0,
    },
  ]
  StudyStorage.save(env.context, seed)
  assert.equal(StudyStorage.load(env.context, false).notes[0].title, '中文学习')
  assert.ok(!env.files.get('/sandbox/study.json').includes('test-private'))
  assert.equal(env.handles.size, 0)
})
await check('短写、磁盘写入、同步及重命名失败时保留上一份快照', async (env) => {
  const { StudyStorage } = env.module('StudyStorage')
  const seed = env.seed()
  StudyStorage.save(env.context, seed)
  const previous = env.files.get('/sandbox/study.json')
  seed.notes = [
    {
      id: 'new',
      title: '未提交',
      content: '',
      tags: [],
      createdAt: 0,
      updatedAt: 0,
    },
  ]
  for (const failure of ['short', 'write', 'sync', 'rename']) {
    env.fault(failure)
    assert.throws(() => StudyStorage.save(env.context, seed))
    assert.equal(env.files.get('/sandbox/study.json'), previous)
    assert.equal(env.handles.size, 0)
  }
})
await check('损坏快照不会被空白数据覆盖', async (env) => {
  const { StudyStorage } = env.module('StudyStorage')
  env.files.set('/sandbox/study.json', '{"notes":[null]}')
  assert.throws(() => StudyStorage.load(env.context))
  assert.equal(env.files.get('/sandbox/study.json'), '{"notes":[null]}')
})
await check('损坏 AI 私有配置不会阻止打开其他学习数据', async (env) => {
  const { StudyStore } = env.module('StudyStore')
  env.durablePreferences.set('mindgap_ai', new Map([['settings', 'broken-private-config']]))
  const store = new StudyStore(env.context)
  assert.equal(store.data.notes.length, 0)
  assert.match(store.error, /到设置中/)
  assert.equal(store.data.aiSettings.apiKey, '')
  assert.ok(await store.saveAi(structuredClone(env.seed().aiSettings)))
  assert.equal(store.error, '')
})
await check('较慢的旧课件读取不能覆盖较新的列表', async (env) => {
  const { FileService } = env.module('FileService')
  const { StudyStore } = env.module('StudyStore')
  const store = new StudyStore(env.context)
  const file = {
    id: 'new',
    name: 'new.pdf',
    type: 'pdf',
    size: 10,
    pageCount: 1,
    lastPage: 1,
    lastOpenedAt: 0,
    createdAt: 0,
  }
  let resolveOld,
    resolveNew,
    calls = 0
  FileService.list = () =>
    new Promise((resolve) => {
      if (calls++ === 0) resolveOld = resolve
      else resolveNew = resolve
    })
  const old = store.refreshFiles()
  const current = store.refreshFiles()
  resolveNew([file])
  await current
  resolveOld([])
  await old
  assert.equal(store.files[0].id, 'new')
})
await check('AI 凭据保存失败时恢复 preferences 内存值', async (env) => {
  const { StudyStorage } = env.module('StudyStorage')
  const seed = env.seed()
  seed.aiSettings.apiKey = 'old-private'
  await StudyStorage.saveAi(env.context, seed.aiSettings)
  const next = structuredClone(seed.aiSettings)
  next.apiKey = 'new-private'
  env.failNextFlush()
  await assert.rejects(StudyStorage.saveAi(env.context, next))
  assert.equal(StudyStorage.load(env.context).aiSettings.apiKey, 'old-private')
})
await check('保存 AI 期间新增的笔记不会被旧状态覆盖', async (env) => {
  const { StudyStore } = env.module('StudyStore')
  const store = new StudyStore(env.context)
  const hold = env.holdNextFlush()
  const settings = structuredClone(store.data.aiSettings)
  settings.model = 'next'
  const saving = store.saveAi(settings)
  await hold.ready
  assert.ok(
    store.update((seed) => {
      seed.notes.push({
        id: 'concurrent',
        title: '同时编辑',
        content: '',
        tags: [],
        createdAt: 0,
        updatedAt: 0,
      })
    }),
  )
  hold.release()
  assert.equal(await saving, true)
  assert.equal(store.data.notes[0].id, 'concurrent')
  assert.equal(store.data.aiSettings.model, 'next')
})
await check('连续保存 AI 按调用顺序落盘并保留调用时的值', async (env) => {
  const { StudyStorage } = env.module('StudyStorage')
  const hold = env.holdNextFlush()
  const first = env.seed().aiSettings
  first.model = 'first'
  const one = StudyStorage.saveAi(env.context, first)
  await hold.ready
  const next = structuredClone(first)
  next.model = 'second'
  const two = StudyStorage.saveAi(env.context, next)
  next.model = 'later-mutation'
  assert.equal(env.maximumFlushes(), 1)
  hold.release()
  await Promise.all([one, two])
  assert.equal(StudyStorage.load(env.context).aiSettings.model, 'second')
  assert.equal(env.maximumFlushes(), 1)
})
await check('阅读位置按顺序保存，写入失败保留上一页', async (env) => {
  const { FileService } = env.module('FileService')
  const file = {
    id: 'u-00000000-0000-4000-8000-000000000001',
    name: 'reader.pdf',
    type: 'pdf',
    size: 32,
    pageCount: 3,
    lastPage: 1,
    lastOpenedAt: 0,
    createdAt: 0,
  }
  const hold = env.holdNextFlush()
  const first = FileService.save(env.context, file)
  await hold.ready
  file.lastPage = 2
  const second = FileService.save(env.context, file)
  file.lastPage = 3
  hold.release()
  await Promise.all([first, second])
  assert.equal(JSON.parse(env.durablePreferences.get('mindgap_reader').get(file.id)).lastPage, 2)
  assert.equal(env.maximumFlushes(), 1)
  env.failNextFlush()
  await assert.rejects(FileService.save(env.context, file))
  assert.equal(JSON.parse(env.durablePreferences.get('mindgap_reader').get(file.id)).lastPage, 2)
})
await check('删除清理失败后课件列表仍与实际文件同步', async (env) => {
  const { StudyStore } = env.module('StudyStore')
  const store = new StudyStore(env.context)
  const file = {
    id: 'u-00000000-0000-4000-8000-000000000001',
    name: 'reader.pdf',
    type: 'pdf',
    size: 32,
    pageCount: 3,
    lastPage: 1,
    lastOpenedAt: 0,
    createdAt: 0,
  }
  store.files = [file]
  env.failNextFlush()
  await store.deleteFile(file)
  assert.equal(store.files.length, 0)
  assert.match(store.error, /删除课件失败/)
})
await check('专注设置与开始事件只发布和保存一次', async (env) => {
  const { StudyStore } = env.module('StudyStore')
  const store = new StudyStore(env.context)
  let changes = 0
  store.onChanged = () => {
    changes++
  }
  store.dispatch(
    { type: 'start', title: '阅读' },
    { ...store.data.timerSettings, focusMinutes: 45 },
  )
  assert.equal(changes, 1)
  assert.equal(store.data.timerState.plannedMinutes, 45)
  assert.equal(store.data.timerSettings.focusMinutes, 45)
})
await check('本机无 Key 连接以及远端版本路径均保持正确', async (env) => {
  const { AiService } = env.module('AiService')
  const settings = env.seed().aiSettings
  settings.baseUrl = 'http://localhost:11434/v1'
  assert.deepEqual(await new AiService().test(settings), ['model'])
  assert.equal(env.requests[0].url, 'http://localhost:11434/v1/models')
  assert.equal(env.requests[0].options.header.Authorization, undefined)
  settings.baseUrl = 'https://api.example.com/v4'
  settings.apiKey = 'fixture-private'
  await new AiService().test(settings)
  assert.equal(env.requests[1].url, 'https://api.example.com/v4/models')
  assert.ok(!env.requests[1].url.includes('fixture-private'))
})
await check('取消旧请求不会销毁新请求且各连接只释放一次', async (env) => {
  const { AiService } = env.module('AiService')
  const settings = env.seed().aiSettings
  settings.apiKey = 'fixture-private'
  const service = new AiService()
  env.networkPlans.push('pending')
  const previous = service.test(settings)
  const rejected = assert.rejects(previous)
  service.cancel()
  assert.deepEqual(await service.test(settings), ['model'])
  await rejected
  assert.deepEqual(
    env.requests.map((row) => row.destroyed),
    [1, 1],
  )
})
await check('HTTP 及无效返回不会产生假回答', async (env) => {
  const { AiService } = env.module('AiService')
  const settings = env.seed().aiSettings
  settings.apiKey = 'fixture-private'
  settings.model = 'model'
  env.networkPlans.push({ responseCode: 401, result: 'not authorized' })
  await assert.rejects(new AiService().test(settings), /HTTP 401/)
  env.networkPlans.push({ responseCode: 200, result: '{"choices":[null]}' })
  await assert.rejects(
    new AiService().chat(settings, [{ role: 'user', content: 'test' }]),
    /回答内容/,
  )
  assert.equal(
    env.requests.every((row) => row.destroyed === 1),
    true,
  )
})
await check('并发添加卡片保留全部 ID，刷新串行且不读取 AI 凭据', async (env) => {
  const { WidgetService } = env.module('WidgetService')
  await Promise.all([
    WidgetService.remember(env.context, 'one'),
    WidgetService.remember(env.context, 'two'),
  ])
  assert.equal(env.durablePreferences.get('mindgap_forms').size, 2)
  await Promise.all([WidgetService.refresh(env.context), WidgetService.refresh(env.context)])
  assert.equal(env.updates.length, 4)
  assert.equal(env.maximumUpdates(), 1)
  assert.ok(!env.preferenceReads.includes('mindgap_ai'))
})
await check('卡片失败后后续队列仍能继续', async (env) => {
  const { WidgetService } = env.module('WidgetService')
  env.failNextFlush()
  await assert.rejects(WidgetService.remember(env.context, 'failed'))
  await WidgetService.remember(env.context, 'alive')
  env.failNextUpdate()
  await assert.rejects(WidgetService.refresh(env.context))
  await WidgetService.refresh(env.context)
  assert.equal(env.updates.at(-1).id, 'alive')
})

await check('课件校验失败通过 Promise 返回给阅读页', async (env) => {
  const { FileService } = env.module('FileService')
  const file = {
    id: 'file',
    name: 'bad.pdf',
    type: 'pdf',
    size: 0,
    pageCount: 0,
    lastPage: 1,
    lastOpenedAt: 0,
    createdAt: 0,
  }
  await assert.rejects(FileService.save(env.context, file), /元数据/)
  assert.equal(env.durablePreferences.size, 0)
})

await check('持久化后的刷新异常不会被报告为保存失败', async (env) => {
  const { StudyStore } = env.module('StudyStore')
  const { StudyStorage } = env.module('StudyStorage')
  const store = new StudyStore(env.context)
  store.onChanged = () => {
    throw new Error('observer failed')
  }
  const saved = store.update((seed) => {
    seed.notes.push({
      id: 'committed',
      title: '已保存',
      content: '',
      tags: [],
      createdAt: 0,
      updatedAt: 0,
    })
  })
  assert.equal(saved, true)
  assert.equal(store.error, '')
  assert.match(store.cardError, /已保存/)
  assert.equal(StudyStorage.load(env.context, false).notes[0].id, 'committed')
})

await check('保存 AI 时调用方后续修改不会造成内存与磁盘不一致', async (env) => {
  const { StudyStore } = env.module('StudyStore')
  const { StudyStorage } = env.module('StudyStorage')
  const store = new StudyStore(env.context)
  const settings = structuredClone(store.data.aiSettings)
  settings.model = 'submitted'
  const hold = env.holdNextFlush()
  const pending = store.saveAi(settings)
  await hold.ready
  settings.model = 'later-mutation'
  hold.release()
  assert.equal(await pending, true)
  assert.equal(store.data.aiSettings.model, 'submitted')
  assert.equal(StudyStorage.load(env.context).aiSettings.model, 'submitted')
})

await check('专注设置不保留调用方可变对象的引用', async (env) => {
  const { StudyStore } = env.module('StudyStore')
  const { StudyStorage } = env.module('StudyStorage')
  const store = new StudyStore(env.context)
  const settings = { ...store.data.timerSettings, focusMinutes: 45 }
  store.dispatch({ type: 'start', title: '学习' }, settings)
  settings.focusMinutes = 99
  assert.equal(store.data.timerSettings.focusMinutes, 45)
  assert.equal(StudyStorage.load(env.context, false).timerSettings.focusMinutes, 45)
})

await check('未修改的草稿直接切换且不弹出确认框', async (env) => {
  const { confirmDiscard } = env.component('StudyDialogs')
  let changes = 0
  const context = {
    showAlertDialog() {
      assert.fail('未修改草稿不应阻止切换')
    },
  }
  confirmDiscard(context, false, () => {
    changes++
  })
  assert.equal(changes, 1)
})

await check('未保存草稿只有明确放弃后才执行切换', async (env) => {
  const { confirmDiscard } = env.component('StudyDialogs')
  let dialog
  let changes = 0
  const context = {
    showAlertDialog: (options) => {
      dialog = options
    },
  }
  confirmDiscard(context, true, () => {
    changes++
  })
  assert.equal(changes, 0)
  dialog.primaryButton.action()
  assert.equal(changes, 0)
  confirmDiscard(context, true, () => {
    changes++
  })
  dialog.secondaryButton.action()
  assert.equal(changes, 1)
})

await check('删除和另存回答均等待用户确认，取消不执行写入', async (env) => {
  const { confirmAction, confirmDelete } = env.component('StudyDialogs')
  let dialog
  let changes = 0
  const context = {
    showAlertDialog: (options) => {
      dialog = options
    },
  }
  const action = () => {
    changes++
  }
  confirmDelete(context, '删除课件？', '原件与笔记保留', action)
  assert.equal(changes, 0)
  dialog.primaryButton.action()
  assert.equal(changes, 0)
  confirmDelete(context, '删除课件？', '原件与笔记保留', action)
  dialog.secondaryButton.action()
  assert.equal(changes, 1)
  confirmAction(context, {
    title: '另存为笔记？',
    message: '请核对回答',
    confirmLabel: '保存',
    cancelLabel: '继续核对',
    onConfirm: action,
  })
  assert.equal(dialog.primaryButton.value, '继续核对')
  assert.equal(dialog.secondaryButton.value, '保存')
  dialog.primaryButton.action()
  assert.equal(changes, 1)
  dialog.secondaryButton.action()
  assert.equal(changes, 2)
})

console.log(
  '原生服务及确认交互回归通过 ' + passed + ' 项。平台 API 使用替身，设备运行仍需另外验证。',
)
