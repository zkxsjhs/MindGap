// 项目规范的自动检查：把 AGENTS.md 和 docs/规范 里能机器判断的条目落到代码上。
// 用法（在 web-project 目录）：node scripts/check-conventions.mjs
// 出现“错误”时退出码为 1，CI 会失败；“提醒”只打印，不阻止合并，由模块负责人逐步清理。
// 确有理由破例时，在文件里写一行注释 `conventions-allow: <规则名>`，并在同一行说明原因。
import { readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const web = path.join(repo, 'web-project')

// 阈值集中在这里，调整前先在小组里说明
const LIMITS = {
  vueWarnLines: 400, // 超过即提醒拆分
  vueMaxLines: 900, // 超过即报错
  tsWarnLines: 300,
  tsMaxLines: 600,
}
const BREAKPOINTS = new Set([639, 899, 1099])
// 浏览器存储集中在持久化、备份、用户隔离、旧名迁移和跨标签同步等模块。
const LOCAL_STORAGE_ALLOWED = [
  'src/shell/plugins/persist.ts',
  'src/shell/services/backup.ts',
  'src/shell/services/legacyNames.ts',
  'src/shell/services/users.ts',
  'src/timeline/plugins/timerSync.ts',
  'src/notes-code-ai/components/notes/NoteEditor.vue',
]
// 允许发网络请求的位置：AI 服务、课件阅读内核、示例课件加载
const FETCH_ALLOWED = [
  'src/notes-code-ai/ai/',
  'src/courseware/reader-core/',
  'src/courseware/stores/files.ts',
]
// 允许 v-html 的位置：这些文件渲染的内容都经过 DOMPurify 或 highlight.js 转义
const V_HTML_ALLOWED = [
  'src/notes-code-ai/components/notes/MarkdownPreview.vue',
  'src/notes-code-ai/components/snippets/CodeBlock.vue',
  'src/notes-code-ai/components/snippets/CodeEditor.vue',
  'src/notes-code-ai/components/snippets/SnippetDetail.vue',
  'src/notes-code-ai/components/ai/AiDrawer.vue',
]

const problems = []
function report(level, rule, file, line, message) {
  problems.push({
    level,
    rule,
    file: path.relative(repo, file).replaceAll('\\', '/'),
    line,
    message,
  })
}

async function walk(dir, exts, skip = []) {
  const out = []
  let entries = []
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (
        ['node_modules', 'dist', 'dist-reader', 'coverage', '.git', 'build', 'oh_modules'].includes(
          entry.name,
        )
      )
        continue
      if (skip.some((s) => full.includes(s))) continue
      out.push(...(await walk(full, exts, skip)))
    } else if (exts.some((ext) => entry.name.endsWith(ext))) out.push(full)
  }
  return out
}

const rel = (file) => path.relative(web, file).replaceAll('\\', '/')
const allowed = (text, rule) => text.includes('conventions-allow: ' + rule)
function lineOf(text, index) {
  return text.slice(0, index).split('\n').length
}
// 只取 .vue 里的 <style> 块（保留原始行号）
function styleBlocks(text) {
  const blocks = []
  const re = /<style[^>]*>([\s\S]*?)<\/style>/g
  let m
  while ((m = re.exec(text))) blocks.push({ body: m[1], offset: m.index + m[0].indexOf('>') + 1 })
  return blocks
}

async function checkWeb() {
  const files = await walk(path.join(web, 'src'), ['.vue', '.ts', '.css'])
  for (const file of files) {
    const text = await readFile(file, 'utf8')
    const name = rel(file)
    const lines = text.split('\n').length
    const isVue = name.endsWith('.vue')
    const isTs = name.endsWith('.ts') && !name.endsWith('.d.ts')
    const styles = isVue
      ? styleBlocks(text)
      : name.endsWith('.css')
        ? [{ body: text, offset: 0 }]
        : []
    // 单元测试放在各模块的 tests/ 里，可以直接操作浏览器存储和模拟网络
    const isTest = name.includes('/tests/')

    // 1. 文件开头必须有一句中文说明，告诉读者这个文件负责什么
    if (isVue && !text.startsWith('<!--'))
      report('error', 'header', file, 1, '.vue 文件第一行要写 <!-- 说明 -->，概括组件职责')
    if (isTs && !/^(\/\/|\/\*)/.test(text))
      report('error', 'header', file, 1, '.ts 文件第一行要写 // 说明，概括模块职责')

    // 2. 文件长度
    if (isVue && lines > LIMITS.vueMaxLines)
      report(
        'error',
        'size',
        file,
        lines,
        `组件 ${lines} 行，超过 ${LIMITS.vueMaxLines} 行上限，必须拆分`,
      )
    else if (isVue && lines > LIMITS.vueWarnLines)
      report(
        'warn',
        'size',
        file,
        lines,
        `组件 ${lines} 行，建议拆成子组件或组合式函数（≤${LIMITS.vueWarnLines}）`,
      )
    if (isTs && lines > LIMITS.tsMaxLines)
      report(
        'error',
        'size',
        file,
        lines,
        `模块 ${lines} 行，超过 ${LIMITS.tsMaxLines} 行上限，必须拆分`,
      )
    else if (isTs && lines > LIMITS.tsWarnLines)
      report(
        'warn',
        'size',
        file,
        lines,
        `模块 ${lines} 行，建议按职责拆分（≤${LIMITS.tsWarnLines}）`,
      )

    // 3. 颜色只能来自 styles/tokens.css
    if (name !== 'src/shell/styles/tokens.css' && !allowed(text, 'color')) {
      for (const { body, offset } of styles) {
        const re = /(?<![&\w])#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\(/g
        let m
        while ((m = re.exec(body)))
          report(
            'error',
            'color',
            file,
            lineOf(text, offset + m.index),
            `写死的颜色 ${m[0]}：请改用 tokens.css 里的变量，缺少就先在 tokens.css 补浅色和深色两套值`,
          )
      }
    }

    // 只检查媒体查询的宽度条件，普通组件宽度和系统动效偏好不受影响。
    for (const { body, offset } of styles) {
      const css = body.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/[^\n]/g, ' '))
      for (const media of css.matchAll(/@media\s+([^{]+)/g)) {
        for (const condition of media[1].matchAll(
          /\(([^()]*(?<![\w-])(?:min-|max-)?width\b[^()]*)\)/g,
        )) {
          for (const value of condition[1].matchAll(/(\d+(?:\.\d+)?)\s*(px|r?em)\b/g)) {
            if (value[2] === 'px' && BREAKPOINTS.has(Number(value[1]))) continue
            report(
              'warn',
              'breakpoint',
              file,
              lineOf(text, offset + media.index + media[0].indexOf(media[1]) + condition.index),
              `断点 ${value[0]}，请使用 639px、899px 或 1099px`,
            )
          }
        }
      }
    }

    // 4. !important 只是权宜之计
    if ((isVue || name.endsWith('.css')) && !allowed(text, 'important')) {
      const count = (text.match(/!important/g) ?? []).length
      if (count)
        report(
          'warn',
          'important',
          file,
          1,
          `${count} 处 !important，优先调整选择器或使用全局样式的变体类`,
        )
    }

    // 5. 数据持久化统一走 Pinia store + persist 插件
    if (
      !isTest &&
      !LOCAL_STORAGE_ALLOWED.includes(name) &&
      /\blocalStorage\b/.test(text) &&
      !allowed(text, 'storage')
    )
      report(
        'error',
        'storage',
        file,
        lineOf(text, text.search(/\blocalStorage\b/)),
        '不要直接读写 localStorage，把数据放进 store，由 persist 插件保存',
      )

    // 6. 网络请求集中在 AI 服务和阅读内核
    if (
      !isTest &&
      !FETCH_ALLOWED.some((p) => name.startsWith(p)) &&
      /\bfetch\(/.test(text) &&
      !allowed(text, 'fetch')
    )
      report(
        'error',
        'fetch',
        file,
        lineOf(text, text.search(/\bfetch\(/)),
        '网络请求只放在 notes-code-ai/ai/ 或 courseware/reader-core/ 里，页面通过它们调用',
      )

    // 7. v-html 只用于已净化的内容
    if (
      isVue &&
      /\bv-html\b/.test(text) &&
      !V_HTML_ALLOWED.includes(name) &&
      !allowed(text, 'v-html')
    )
      report(
        'error',
        'v-html',
        file,
        lineOf(text, text.search(/\bv-html\b/)),
        'v-html 有注入风险：用 renderMarkdown()/highlight() 的结果，并把文件加入白名单说明原因',
      )

    // 8. 字体统一用变量
    if ((isVue || name.endsWith('.css')) && name !== 'src/shell/styles/tokens.css') {
      const m = /font-family:(?!\s*(?:var\(|inherit))/.exec(text)
      if (m)
        report(
          'error',
          'font',
          file,
          lineOf(text, m.index),
          'font-family 请使用 var(--font-ui) / var(--font-num) / var(--font-code)',
        )
    }

    // 9. 组件写法统一为 <script setup lang="ts">
    if (isVue && /<script(?![^>]*setup)[^>]*>/.test(text) && !allowed(text, 'script'))
      report('error', 'script-setup', file, 1, '组件统一使用 <script setup lang="ts">')
    if (isVue && /<script[^>]*setup(?![^>]*lang="ts")[^>]*>/.test(text))
      report('error', 'script-setup', file, 1, '<script setup> 需要 lang="ts"')
  }
}

// 10. 整个仓库：密钥与本机绝对路径
async function checkRepo() {
  const roots = [
    'web-project/src',
    'web-project/tests',
    'web-project/server',
    'web-project/scripts',
    'shared',
    'docs',
    'harmony-project',
    'portable',
  ]
  const exts = [
    '.ts',
    '.vue',
    '.mjs',
    '.js',
    '.json',
    '.md',
    '.ets',
    '.json5',
    '.css',
    '.html',
    '.txt',
    '.yml',
  ]
  const files = []
  for (const r of roots)
    files.push(...(await walk(path.join(repo, r), exts, ['rawfile' + path.sep + 'reader'])))
  for (const r of await readdir(repo)) if (/\.(md|txt|cmd)$/.test(r)) files.push(path.join(repo, r))
  const secret = /\bsk-[A-Za-z0-9_-]{20,}|\bAKIA[0-9A-Z]{16}\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/
  const absPath = /(["'`])([A-Za-z]:[\\/](?!\/)|\/Users\/[^"'`]+|\/home\/[^"'`/]+\/)/
  for (const file of files) {
    if (file.endsWith('check-conventions.mjs')) continue
    const text = await readFile(file, 'utf8')
    const s = secret.exec(text)
    if (s)
      report(
        'error',
        'secret',
        file,
        lineOf(text, s.index),
        '疑似真实密钥，立刻删除并在服务商处作废；Key 只能保存在浏览器设置里',
      )
    if (/\.(ts|vue|mjs|js|ets)$/.test(file) && !file.includes(path.sep + 'tests' + path.sep)) {
      const a = absPath.exec(text)
      if (a && !allowed(text, 'path'))
        report(
          'error',
          'abs-path',
          file,
          lineOf(text, a.index),
          `本机绝对路径 ${a[2]}：换电脑就会失效，请改成相对路径`,
        )
    }
    if (
      /\.(ts|vue|mjs|js)$/.test(file) &&
      /import\.meta\.env\.VITE_\w*(KEY|TOKEN|SECRET)/.test(text)
    )
      report('error', 'secret', file, 1, 'VITE_ 变量会被打包进前端，不能用来放密钥')
  }
}

await checkWeb()
await checkRepo()
const errors = problems.filter((p) => p.level === 'error')
const warns = problems.filter((p) => p.level === 'warn')
const show = (p) => `  ${p.file}:${p.line}  [${p.rule}] ${p.message}`
if (warns.length && !process.argv.includes('--quiet')) {
  process.stdout.write(
    `提醒 ${warns.length} 条（不阻止合并，请负责人逐步处理）：\n${warns.map(show).join('\n')}\n`,
  )
}
if (errors.length) {
  process.stderr.write(
    `\n错误 ${errors.length} 条，必须修正后再提交：\n${errors.map(show).join('\n')}\n`,
  )
  process.exitCode = 1
} else {
  process.stdout.write(`\n规范检查通过（${warns.length} 条提醒）。\n`)
}
