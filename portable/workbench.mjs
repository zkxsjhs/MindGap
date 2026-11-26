// 离线开发与重建沿用 package.json 中的工具。依赖解包在临时目录完成后再整体就位。
import { access, lstat, mkdtemp, rename, rm } from 'node:fs/promises'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { web, root, autoOpen, portFor } from './options.mjs'

const modules = path.join(web, 'node_modules')
const vite = 'vite/bin/vite.js'
const tsc = 'vue-tsc/bin/vue-tsc.js'
// 提交前检查与 npm run check 相同：格式、ESLint、类型、单元测试、项目规范、AI 规则副本
const checks = [
  ['格式', 'prettier/bin/prettier.cjs', ['--check', 'src', 'tests', 'server', 'scripts']],
  ['ESLint', 'eslint/bin/eslint.js', ['src', 'tests', 'server', 'scripts']],
  ['类型', tsc, ['--noEmit']],
  ['单元测试', 'vitest/vitest.mjs', ['run']],
]
const scripts = [
  ['项目规范', 'scripts/check-conventions.mjs', []],
  ['AI 规则副本', 'scripts/sync-ai-rules.mjs', ['--check']],
]
const portableDir = path.join(root, 'portable')

function execute(program, args, cwd = web) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, args, {
      cwd, stdio: 'inherit',
      env: { ...process.env, PATH: portableDir + path.delimiter + process.env.PATH }
    })
    child.once('error', reject)
    child.once('exit', (code, signal) => {
      if (code === 0) resolve()
      else reject(new Error(path.basename(program) + ' 退出：' + (code ?? signal)))
    })
  })
}

async function exists(directory) {
  try { await lstat(directory); return true }
  catch (error) { if (error.code === 'ENOENT') return false; throw error }
}

async function validate(directory) {
  try { await Promise.all([vite, tsc, 'vue/package.json', 'typescript/lib/typescript.js'].map(file => access(path.join(directory, file)))) }
  catch { throw new Error('依赖目录缺失文件。请先备份并移走 web-project/node_modules，再重新运行。') }
}

async function dependencies() {
  if (await exists(modules)) { await validate(modules); return }
  const bundle = path.join(portableDir, 'web-deps.tar.gz')
  await access(bundle)
  process.stdout.write('首次离线展开 Web 开发依赖，请稍候…\n')
  const stage = await mkdtemp(path.join(web, '.studydock-unpack-'))
  try {
    const tar = path.join(process.env.SystemRoot, 'System32', 'tar.exe')
    await execute(tar, ['-xzf', bundle, '-C', stage])
    const unpacked = path.join(stage, 'node_modules')
    await validate(unpacked)
    try { await rename(unpacked, modules) }
    catch (error) {
      if (!(await exists(modules))) throw error
      await validate(modules)
    }
  } finally {
    if (path.dirname(stage) === web && path.basename(stage).startsWith('.studydock-unpack-')) {
      await rm(stage, { recursive: true, force: true, maxRetries: 3 })
    }
  }
}

async function main() {
  const task = process.argv[2]
  if (task !== 'dev' && task !== 'build' && task !== 'check') throw new Error('请使用根目录的开发、构建或检查入口。')
  await dependencies()
  if (task === 'check') {
    const failed = []
    for (const [name, file, args] of checks) {
      process.stdout.write('\n== ' + name + ' ==\n')
      try { await execute(process.execPath, [path.join(modules, file), ...args]) }
      catch { failed.push(name) }
    }
    for (const [name, file, args] of scripts) {
      process.stdout.write('\n== ' + name + ' ==\n')
      try { await execute(process.execPath, [path.join(web, file), ...args]) }
      catch { failed.push(name) }
    }
    if (failed.length) throw new Error('未通过：' + failed.join('、') + '。格式问题可在 web-project 运行 ..\\portable\\node.exe node_modules/prettier/bin/prettier.cjs --write src tests server scripts 自动修正。')
    process.stdout.write('\n全部检查通过，可以提交。\n')
    return
  }
  if (task === 'build') {
    await execute(process.execPath, [path.join(modules, tsc), '--noEmit'])
    await execute(process.execPath, [path.join(modules, vite), 'build'])
    process.stdout.write('已重新生成 web-project/dist。使用启动入口查看，已打开的预览页面可刷新。\n')
    return
  }
  const args = [path.join(modules, vite), '--host', '127.0.0.1', '--port', String(portFor(5188)), '--strictPort']
  if (autoOpen) args.push('--open')
  await execute(process.execPath, args)
}
main().catch(error => {
  process.stderr.write('运行失败：' + error.message + '\n')
  process.exitCode = 1
})
