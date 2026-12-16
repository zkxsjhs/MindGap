// 在 Node 执行纯计算对照和原生服务边界回归。ArkTS 编译与设备 Hypium 需另外验证。
import './harmony-fixtures.mjs'
import { strict as assert } from 'node:assert'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { compileFunction } from 'node:vm'
import ts from 'typescript'

const entry = fileURLToPath(new URL('../../harmony-project/entry/src/', import.meta.url))
const source = new Map()
const relative = (file) => path.relative(entry, file).split(path.sep).join('/')
for (const dir of ['main/ets/model', 'main/ets/core', 'test']) {
  const folder = path.join(entry, dir)
  for (const name of await readdir(folder)) {
    if (!name.endsWith('.ets')) continue
    // 只读取本项目的模型、业务函数和共享单测；模板测试可能包含系统 API。
    if (
      dir === 'test' &&
      !['FixtureTypes.ets', 'GeneratedFixtures.ets', 'SharedCore.test.ets'].includes(name)
    )
      continue
    const file = path.join(folder, name)
    source.set(relative(file).replace(/\.ets$/, '.ts'), await readFile(file, 'utf8'))
  }
}
const signature = `declare module '@ohos/hypium' {
  interface Matcher { assertTrue(): void; assertEqual(expected: string | number | boolean): void }
  export function describe(name: string, body: () => void): void
  export function it(name: string, level: number, body: () => void): void
  export function expect(value: string | number | boolean): Matcher
}`
source.set('hypium.d.ts', signature)
const options = {
  module: ts.ModuleKind.CommonJS,
  target: ts.ScriptTarget.ES2022,
  moduleResolution: ts.ModuleResolutionKind.Node10,
  strict: true,
  skipLibCheck: true,
  types: [],
}
const host = ts.createCompilerHost(options)
const originalRead = host.readFile.bind(host)
const originalExists = host.fileExists.bind(host)
host.readFile = (file) => source.get(relative(file)) ?? originalRead(file)
host.fileExists = (file) => source.has(relative(file)) || originalExists(file)
const compiled = new Map()
host.writeFile = (name, contents) => compiled.set(relative(name), contents)
const inputs = [...source.keys()].map((key) => path.join(entry, key))
const program = ts.createProgram(inputs, options, host)
const errors = ts.getPreEmitDiagnostics(program)
if (errors.length) {
  for (const error of errors) {
    const position = error.file?.getLineAndCharacterOfPosition(error.start ?? 0)
    const where = error.file
      ? relative(error.file.fileName) + ':' + ((position?.line ?? 0) + 1)
      : ''
    process.stderr.write(
      where + ' ' + ts.flattenDiagnosticMessageText(error.messageText, '\n') + '\n',
    )
  }
  throw new Error('纯函数未通过 TypeScript 对照检查')
}
program.emit()

let count = 0
const checks = {
  describe(_name, body) {
    body()
  },
  it(name, _level, body) {
    try {
      body()
      count++
    } catch (error) {
      throw new Error('对照断言失败 ' + name, { cause: error })
    }
  },
  expect(actual) {
    return {
      assertTrue() {
        assert.equal(actual, true)
      },
      assertEqual(expected) {
        assert.equal(actual, expected)
      },
    }
  },
}
const cache = new Map()
function load(id) {
  if (cache.has(id)) return cache.get(id)
  const code = compiled.get(id)
  if (!code) throw new Error('缺少测试依赖 ' + id)
  const module = { exports: {} }
  cache.set(id, module.exports)
  const requireLocal = (name) => {
    if (name === '@ohos/hypium') return checks
    if (!name.startsWith('.')) throw new Error('纯函数不能依赖宿主模块 ' + name)
    return load(path.posix.join(path.posix.dirname(id), name + '.js'))
  }
  // 只执行上面限定目录内的本地测试和纯函数，不接收网络或模型生成的文本。
  compileFunction(code, ['require', 'exports', 'module'], { filename: id })(
    requireLocal,
    module.exports,
    module,
  )
  return module.exports
}
load('test/SharedCore.test.js').default()
process.stdout.write(
  'Node 纯逻辑对照通过 ' + count + ' 项。DevEco 编译与 Hypium 原生运行仍待验证。\n',
)

await import('../../harmony-project/scripts/check-services.mjs')
