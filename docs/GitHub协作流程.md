# 用 GitHub 记录开发过程

整个开发过程都留在 GitHub 上：任务是 issue，每次改动是一个 PR，检查结果在 Actions 里，每周一自动生成一期周报。写项目报告、整理个人贡献、准备答辩时，直接引用这些链接。

## 过程记录在哪里

| 想看什么 | 在 GitHub 的位置 | 怎么产生 |
| --- | --- | --- |
| 每人负责的任务、做到哪一步 | Issues（按标签 `shell`、`timeline`、`courseware`、`notes-code-ai`、`harmony` 筛选）、Milestones | “初始化任务”工作流按分工任务书一次建好；负责人勾选验收项、在评论里写进展 |
| 每次改了什么、为什么改、谁审核的 | Pull requests | PR 模板；“PR 规范”检查标题、关联任务和 AI 使用 |
| AI 用在了哪里 | 每个 PR 的“AI 使用”一节，每期周报的汇总 | PR 规范要求必须填写 |
| 代码是否通过检查 | Actions → StudyDock Web | 每次推送和 PR 自动运行 `npm run check`、构建和浏览器流程测试 |
| 每周进展 | 带 `周报` 标签的 issue | 每周一 9:00（北京时间）自动生成，也可以手动运行 |
| 个人贡献 | Insights → Contributors；PR 列表搜索 `is:pr is:merged author:用户名` | Git 提交作者和 PR 作者 |
| 阶段版本 | Releases | 组长在每个里程碑结束时发布 |
| 完整历史 | Commits | 便携包本身就是 Git 仓库，带有 V1 到 V3 的提交 |

群聊里的讨论不会留进开发记录。进展、卡住的问题、和别人约定的接口，都写在对应 issue 或 PR 的评论里。

## 一、组长一次性设置（约 20 分钟）

1. **建仓库**：GitHub 右上角 + → New repository，名称例如 `StudyDock`，选 Public（课程要求开源）。不要勾选添加 README、.gitignore 或 License，包里已经有了。
2. **推送**：电脑上需要安装 [Git for Windows](https://git-scm.com/download/win)。在解压出的 StudyDock 文件夹空白处右键 → 在终端中打开，依次执行：

   ```sh
   git config --global user.name "你的名字"
   git config --global user.email "你的 GitHub 邮箱"
   git status
   git remote add origin https://github.com/<你的用户名>/StudyDock.git
   git push -u origin main
   ```

   `git status` 应该显示 “nothing to commit”。包里的 `.git` 已经带有从 V1 到 V3 的提交历史，推上去后在 Commits 页面就能看到。

3. **邀请组员**：Settings → Collaborators → Add people，四位组员接受邀请后才能被分配任务和审核。
4. **合并方式**：Settings → General → Pull Requests，只勾选 Allow squash merging，提交信息选 “Default to pull request title and description”，并勾选 Automatically delete head branches。这样 main 上每个提交对应一个 PR，标题就是提交信息。
5. **网站发布**：Settings → Pages → Source 选 GitHub Actions。之后每次合并到 main 都会自动更新线上地址。
6. **生成任务**：Actions → 初始化任务 → Run workflow，填上五位组员的 GitHub 用户名（可以留空，之后在 issue 右侧手动分配）。运行完成后会有 5 个里程碑、12 个标签和 30 个 issue：每人一个开工清单，加上分工任务书里的 25 个编号任务。重复运行不会重复创建。
7. **填 CODEOWNERS**：把 `.github/CODEOWNERS` 里的 `@成员1` 等占位换成真实用户名，删掉每行开头的 `# `，同时把姓名、用户名、AI 工具填进 `docs/分工计划.md`。这个改动按下面第三节走一遍 PR，正好给全组示范流程。
8. **保护 main**：Settings → Branches → Add classic branch protection rule，分支名填 `main`，勾选：
   - Require a pull request before merging，审核数 1，并勾选 Require review from Code Owners；
   - Require status checks to pass，搜索并加入 `web` 和 `检查标题和描述`（检查至少运行过一次才搜得到）；浏览器流程测试 `e2e` 在 GitHub 上稳定通过后再加入；
   - Do not allow bypassing the above settings（组长也走 PR）。
9. **项目看板（推荐）**：仓库 Projects → New project → Board。在看板的 Workflows 里打开 Auto-add to project，过滤条件填 `is:issue,pr is:open`；保留默认的 “Item closed → Done”。周会时直接看这块看板。
10. **第一个版本**：Releases → Draft a new release → 新建标签 `v3.0` → Generate release notes → Publish。

## 二、组员接上仓库

每人先安装 Git for Windows，接受组长发来的协作者邀请。然后解压同一个便携包，在 StudyDock 里执行：

```sh
git config --global user.name "你的名字"
git config --global user.email "你的 GitHub 邮箱"
git remote add origin https://github.com/<组长的用户名>/StudyDock.git
git pull origin main
git branch -u origin/main
```

便携包里的提交历史和组长推送的完全相同，所以可以直接接上，四个 `.cmd` 入口也照常能用。也可以 `git clone` 仓库，但克隆下来没有便携 Node.js（它不进仓库），需要自己安装 Node.js 22.12+ 或 24+ 后在 web-project 运行 `npm ci`，或者从便携包复制 `portable/node.exe` 和 `portable/web-deps.tar.gz` 过去。

## 三、每个人的日常

1. **找任务**：Issues 里筛选 `is:open assignee:@me`，或者点自己模块的标签。开工时把看板上的卡片拖到 In Progress，或在 issue 里评论“开始做”。
2. **建分支**：在 issue 右侧 Development → Create a branch，名称写 `feat/<模块文件夹>-<姓名拼音>`，例如 `feat/courseware-lisi`；也可以在本地 `git switch -c feat/courseware-lisi`。
3. **让 AI 动手**：用任务书第 10 节的开场提示，一次只给一个编号。小步提交，提交信息写成 `类型(范围): 中文说明`。
4. **自查**：在 web-project 运行 `npm run check`（便携包双击 `4-提交前检查.cmd`），全部通过再推送。
5. **发 PR**：
   - 标题写成 `类型(范围): 中文说明`，例如 `refactor(reader): 拆出阅读工具栏组件`，合并后它就是 main 上的提交信息；
   - “关联任务”写 `Closes #编号`，合并时 issue 自动关闭；
   - “AI 使用”写清工具、AI 生成的部分、你人工修改的部分；
   - 界面改动附截图，鸿蒙改动附 DevEco 构建结果和模拟器截图。

   “PR 规范”检查不通过时，按 Actions 里的提示改标题或描述即可，不用重新提交代码；它还会按改动的文件夹自动打上模块标签。
6. **审核与合并**：CODEOWNERS 会自动请对应负责人审核。审核人在 Files changed 里逐行评论，没问题点 Approve。CI 全部通过后点 Squash and merge。
7. **同步**：每天开工前 `git switch main && git pull`，再从新的 main 建分支。

## 四、周报和周会

“开发周报”工作流每周一早上生成一个 issue：按模块列出上周合并的 PR（含使用的 AI 工具）、关闭的任务、还没完成的 P0 任务，以及每个里程碑的完成数。上一期周报会自动关闭。

周会时逐个模块过一遍周报，每人在下面评论三件事：上周完成了什么、遇到的问题、本周计划。需要临时生成可以在 Actions → 开发周报 → Run workflow。

## 五、阶段版本

每个里程碑结束时，组长在 Releases 发布一个版本：第 1 周结束 `v3.1`，主要任务结束 `v3.2`，联调结束 `v3.3`，最终提交 `v4.0`。点 Generate release notes 会自动列出这期间合并的所有 PR。`v3.0` 和最终的 `v4.0` 可以把便携包 ZIP 作为附件上传，方便组员和老师下载。

## 六、约束 AI 的规则文件

五个人用不同的 AI，靠同一份规则保持风格和代码一致。规则只在 `AGENTS.md` 里改，其他文件由脚本生成或引用它。

| 文件 | 作用 |
| --- | --- |
| `AGENTS.md` | 唯一的规则来源：项目范围、开工前要读什么、硬性规则、提交前检查、提交与 PR 格式 |
| `CLAUDE.md`、`GEMINI.md`、`.github/copilot-instructions.md`、`.trae/rules/project_rules.md`、`.lingma/rules/studydock.md` | 各个 AI 工具自动读取的入口或副本，由 `npm run sync:ai-rules` 从 AGENTS.md 生成。GitHub 上的 Copilot 代码审查也会读取 copilot-instructions.md |
| `docs/规范/设计规范.md` | 颜色、字体、间距、组件、文案的细则 |
| `docs/规范/代码规范.md` | 目录结构、命名、组件写法、状态与存储、测试的细则 |
| `CONTRIBUTING.md` | 各工具读规则的位置、一次改动的流程 |
| `.github/PULL_REQUEST_TEMPLATE.md`、`.github/ISSUE_TEMPLATE/` | PR 和 issue 的填写格式 |

能自动拦下的部分：

- **StudyDock Web**（每次推送和 PR）：格式、ESLint、类型、单元测试、项目规范（颜色只用令牌、文件首行注释、组件行数、存储与网络请求的位置、密钥和本机路径）、AI 规则副本是否同步、双端逻辑对照、构建。
- **PR 规范**（每个 PR）：标题格式、关联任务、AI 使用；跨模块改动和分支名给出提醒。

修改规则：改 `AGENTS.md` → 在 web-project 运行 `npm run sync:ai-rules` → 把生成的副本一起提交 → PR 请组长审核。

## 七、写报告和答辩时怎么用

- **个人贡献**：PR 列表搜索 `is:pr is:merged author:用户名`，issue 搜索 `is:issue is:closed assignee:用户名`；Insights → Contributors 有提交数量曲线。
- **AI 使用说明**：把各期周报里的 AI 汇总整理进 `AI-USAGE.md` 的“成员补充记录”。
- **过程截图**：Milestones 的完成进度、项目看板、Actions 的检查记录、某个 PR 的审核对话。
- **版本对比**：在 Releases 里打开两个版本之间的 Compare，可以看到这段时间的全部改动。

## 附：这些自动化放在哪里

| 文件 | 内容 |
| --- | --- |
| `.github/workflows/web-ci.yml` | 检查、构建、浏览器流程测试、发布 GitHub Pages |
| `.github/workflows/pr-check.yml`、`.github/scripts/pr-check.cjs` | PR 规范检查与模块标签 |
| `.github/workflows/project-setup.yml`、`.github/scripts/setup-project.cjs`、`.github/project/tasks.json` | 初始化标签、里程碑和任务；tasks.json 由分工任务书生成，只在初始化时用一次，之后以 Issues 为准 |
| `.github/workflows/weekly-report.yml`、`.github/scripts/weekly-report.cjs` | 每周开发周报 |
| `web-project/scripts/github-workflows.test.mjs` | 用假的 GitHub 接口测试上面三个脚本，随 `npm test` 运行 |
