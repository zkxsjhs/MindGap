// 把根目录 AGENTS.md 复制成各 AI 工具约定位置的规则文件，保证全组看到的是同一份规则。
// 用法（在 web-project 目录）：node scripts/sync-ai-rules.mjs          生成或更新副本
//                              node scripts/sync-ai-rules.mjs --check  只检查副本是否过期（CI 使用）
// Claude Code 用 CLAUDE.md 引入 AGENTS.md；Codex、Cursor 直接读取 AGENTS.md，不需要副本。
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('../../', import.meta.url))
const targets = [
  { file: '.github/copilot-instructions.md', tool: 'GitHub Copilot' },
  { file: '.trae/rules/project_rules.md', tool: 'Trae' },
  { file: '.lingma/rules/studydock.md', tool: '通义灵码', maxChars: 10000 },
  { file: 'GEMINI.md', tool: 'Gemini CLI' },
]

const source = await readFile(path.join(repo, 'AGENTS.md'), 'utf8')
const check = process.argv.includes('--check')
const stale = []
for (const target of targets) {
  const header = `<!-- 由 web-project/scripts/sync-ai-rules.mjs 根据 AGENTS.md 生成，供 ${target.tool} 读取。请修改 AGENTS.md 后重新生成，不要直接改这里。 -->\n\n`
  const content = header + source
  if (target.maxChars && content.length > target.maxChars) {
    process.stderr.write(
      `${target.file} 有 ${content.length} 字，超过 ${target.tool} 的 ${target.maxChars} 字上限，请精简 AGENTS.md。\n`,
    )
    process.exitCode = 1
  }
  const full = path.join(repo, target.file)
  let current = ''
  try {
    current = await readFile(full, 'utf8')
  } catch {
    /* 文件还不存在 */
  }
  if (current === content) continue
  if (check) stale.push(target.file)
  else {
    await mkdir(path.dirname(full), { recursive: true })
    await writeFile(full, content)
    process.stdout.write(`已更新 ${target.file}\n`)
  }
}
if (check && stale.length) {
  process.stderr.write(
    `这些规则副本和 AGENTS.md 不一致：${stale.join('、')}\n请在 web-project 运行 node scripts/sync-ai-rules.mjs 后一起提交。\n`,
  )
  process.exitCode = 1
} else if (check && !process.exitCode) process.stdout.write('AI 规则副本与 AGENTS.md 一致。\n')
