// 复用网页端的测试文件，把相对导入全部指向鸿蒙书桌的真实实现。
import { strict as assert } from 'node:assert'
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'
import vue from '@vitejs/plugin-vue'
import { normalizePath } from 'vite'
import { startVitest } from 'vitest/node'

const web = fileURLToPath(new URL('../', import.meta.url))
const source = normalizePath(path.resolve(web, 'src')) + '/'
const mobile = normalizePath(path.resolve(web, '../harmony-project/ui/src')) + '/'
const packages = JSON.parse(await readFile(path.join(web, 'package.json'), 'utf8'))

// 核对跨端共享的学习字段，书桌级别的其他设置由各自平台持有。
async function contracts(base) {
  const text = await readFile(base + 'shell/types/models.ts', 'utf8')
  const model = ts.createSourceFile('models.ts', text, ts.ScriptTarget.Latest, true)
  return Object.fromEntries(
    model.statements
      .filter(ts.isInterfaceDeclaration)
      .map((type) => [
        type.name.text,
        Object.fromEntries(
          type.members.map((f) => [f.name.text, [!!f.questionToken, f.type.getText()]]),
        ),
      ]),
  )
}
const desktop = await contracts(source)
const phone = await contracts(mobile)
for (const name of [
  'PeriodTime',
  'SemesterConfig',
  'CourseSession',
  'Course',
  'TimerSettings',
  'TimerState',
  'FocusSession',
  'StudyFile',
  'NoteAnchor',
  'Note',
  'Snippet',
]) {
  assert.ok(phone[name], '缺少数据契约 ' + name)
  assert.deepEqual(phone[name], desktop[name], '学习字段不一致 ' + name)
}
for (const [key, type] of Object.entries(phone.StudySeed))
  assert.deepEqual(type, desktop.StudySeed[key], '书桌字段不一致 ' + key)

// CI 只安装 web-project 的依赖，计算内核单独执行严格的类型检查。
const inputs = [
  'shell/services/seed.ts',
  'shell/plugins/snapshot.ts',
  'shell/plugins/migrate.ts',
  'notes-code/core/markdown/plain.ts',
]
for (const dir of ['shell/core', 'timeline/core', 'courseware/core']) {
  for (const file of await readdir(mobile + dir))
    if (file.endsWith('.ts')) inputs.push(dir + '/' + file)
}
const program = ts.createProgram(
  inputs.map((file) => mobile + file),
  {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    baseUrl: web,
    paths: { pptxtojson: ['node_modules/pptxtojson'] },
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    types: [],
  },
)
const errors = ts.getPreEmitDiagnostics(program)
if (errors.length)
  throw new Error(
    ts.formatDiagnostics(errors, {
      getCanonicalFileName: (file) => file,
      getCurrentDirectory: () => web,
      getNewLine: () => '\n',
    }),
  )

const tests = [
  'src/timeline/tests/core.spec.ts',
  'src/timeline/tests/schedule.spec.ts',
  'src/timeline/tests/forms.spec.ts',
  'src/timeline/tests/timer.spec.ts',
  'src/timeline/tests/export.spec.ts',
  'src/shell/tests/query.spec.ts',
  'src/shell/tests/storageUsage.spec.ts',
  'src/courseware/tests/format.test.ts',
  'src/courseware/tests/reader.test.ts',
  'src/notes-code-ai/tests/editors.spec.ts',
  'scripts/harmony-fixtures.mjs',
]
const project = {
  name: 'mindgap-harmony-sources',
  enforce: 'pre',
  async resolveId(id, importer) {
    if (!importer?.startsWith(source) || !id.startsWith('.')) return
    const file = normalizePath(path.resolve(path.dirname(importer), id))
    if (!file.startsWith(source) || file.includes('/tests/')) return
    const target = mobile + file.slice(source.length).replace(/^notes-code-ai\//, 'notes-code/')
    const resolved = await this.resolve(target, importer, { skipSelf: true })
    if (!resolved?.id.startsWith(mobile)) throw new Error('无法加载鸿蒙实现 ' + target)
    return resolved
  },
  transform(_code, id) {
    if (id.startsWith(source) && !id.includes('/tests/')) throw new Error('误载了网页端实现 ' + id)
  },
}
const run = await startVitest(
  'test',
  [],
  {
    root: web,
    mode: 'harmony',
    config: false,
    watch: false,
    passWithNoTests: false,
  },
  {
    test: { include: tests },
    plugins: [project, vue()],
    resolve: { dedupe: Object.keys(packages.dependencies) },
    server: { fs: { allow: [path.resolve(web, '..')] } },
  },
)
try {
  const files = run.state.getFiles()
  assert.equal(files.length, tests.length, '有共用测试文件未运行')
  for (const file of files) {
    assert.equal(file.result?.state, 'pass', '测试未通过 ' + file.name)
  }
} finally {
  await run.close()
}
process.stdout.write(
  '鸿蒙书桌行为及离线资源检查通过。原生系统接口使用测试替身，设备构建需单独验证。\n',
)
