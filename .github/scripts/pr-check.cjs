// 检查 PR 是否按协作规范填写：标题即合并后的提交信息、关联任务 issue、填写 AI 工具；并按改动的文件夹自动打模块标签。
const TYPES = 'feat|fix|refactor|style|test|docs|chore'
const SCOPES = 'shell|schedule|home|focus|library|reader|notes|snippets|ai|settings|harmony|docs|ci'
const TITLE = new RegExp(`^(${TYPES})\\((${SCOPES})\\): \\S`)
const BRANCH =
  /^(feat|fix|refactor|style|test|docs|chore)\/(shell|timeline|courseware|notes-code-ai|harmony|docs|ci)-[a-z0-9-]+$/

// 文件路径 → 模块标签；公共文件（package.json、docs、.github 等）不算任何模块
const MODULE_PATHS = [
  ['web-project/src/shell/', 'shell'],
  ['web-project/src/timeline/', 'timeline'],
  ['web-project/src/courseware/', 'courseware'],
  ['web-project/reader-assets/', 'courseware'],
  ['web-project/vite.reader.config.ts', 'courseware'],
  ['shared/mock/files/', 'courseware'],
  ['web-project/src/notes-code-ai/', 'notes-code-ai'],
  ['web-project/server/', 'notes-code-ai'],
  ['shared/prompts/', 'notes-code-ai'],
  ['harmony-project/', 'harmony'],
]

function section(body, heading) {
  const start = body.indexOf('## ' + heading)
  if (start < 0) return ''
  const rest = body.slice(start + heading.length + 3)
  const next = rest.search(/^## /m)
  return (next < 0 ? rest : rest.slice(0, next)).replace(/<!--[\s\S]*?-->/g, '').trim()
}

function checkPr({ title, body, branch, files }) {
  const errors = []
  const warnings = []
  const text = body ?? ''
  if (!TITLE.test(title)) {
    errors.push(
      `标题要写成“类型(范围): 中文说明”，例如 feat(reader): 搜索显示进度。类型：${TYPES.replace(/\|/g, '、')}；范围：${SCOPES.replace(/\|/g, '、')}。合并时标题就是 main 上的提交信息。`,
    )
  }
  const linked = section(text, '关联任务')
  if (!/#\d+/.test(linked)) {
    if (/^无/.test(linked))
      warnings.push('这个 PR 没有关联任务 issue。小修改可以这样，功能改动请先建 issue。')
    else
      errors.push(
        '在“关联任务”里写上 issue 编号，例如 Closes #12。合并后 issue 会自动关闭，开发过程才能对上任务。',
      )
  }
  const tool = /^\s*-\s*工具[:：][ \t]*(.*)$/m.exec(section(text, 'AI 使用'))?.[1]?.trim()
  if (!tool)
    errors.push('在“AI 使用”里填写用到的 AI 工具（没用就写“无”），以及 AI 生成和你人工修改的部分。')
  if (branch && !BRANCH.test(branch)) {
    warnings.push(
      `分支名建议写成 feat/<模块文件夹>-<姓名拼音>，例如 feat/courseware-zhangsan（当前：${branch}）。`,
    )
  }
  const modules = new Set()
  for (const file of files ?? []) {
    const hit = MODULE_PATHS.find(([prefix]) => file === prefix || file.startsWith(prefix))
    if (hit) modules.add(hit[1])
  }
  if (modules.size > 1) {
    warnings.push(
      `这次改动涉及 ${[...modules].join('、')} 多个模块，请在描述里说明原因，并请相关负责人审核。`,
    )
  }
  return { errors, warnings, modules: [...modules] }
}

async function prCheck({ github, context, core }) {
  const pr = context.payload.pull_request
  const { owner, repo } = context.repo
  const files = (
    await github.paginate(github.rest.pulls.listFiles, {
      owner,
      repo,
      pull_number: pr.number,
      per_page: 100,
    })
  ).map((f) => f.filename)
  const result = checkPr({ title: pr.title, body: pr.body, branch: pr.head?.ref, files })
  const labels = [...result.modules]
  if (result.modules.length > 1) labels.push('跨模块')
  if (labels.length) {
    try {
      await github.rest.issues.addLabels({ owner, repo, issue_number: pr.number, labels })
    } catch {
      core.warning(
        '无法自动添加模块标签（来自 fork 的 PR 没有写权限），请手动添加：' + labels.join('、'),
      )
    }
  }
  for (const w of result.warnings) core.warning(w)
  for (const e of result.errors) core.error(e)
  if (result.errors.length)
    core.setFailed(`PR 规范有 ${result.errors.length} 处需要修改，改完标题或描述后会自动重新检查。`)
  else core.info('PR 规范检查通过。')
  return result
}

module.exports = prCheck
module.exports.checkPr = checkPr
