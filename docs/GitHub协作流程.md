# GitHub 协作流程

分工见 [v1 分工计划](https://github.com/zkxsjhs/MindGap/blob/v1/docs/分工计划.md)。开发从最新的 `main` 开始。

## 开工前

先在 [Issues](https://github.com/zkxsjhs/MindGap/issues) 看看有没有人正在改同一个地方。一个任务开一条 Issue，写清楚哪里有问题、谁来改、改完怎么检查。分支名用 `类型/模块-姓名拼音`，例如 `fix/shell-zhangsan`。

## 提交和审核

1. 在 `web-project/` 运行 `npm run check`。改了界面再跑 `node tests/desk.browser.mjs`，改了课件阅读还要构建并跑 `node tests/workspace.browser.mjs`。[运行说明](RUN.md)里有完整步骤。
2. 提交和 PR 标题都用 `类型(范围): 中文说明`，比如 `fix(shell): 修复中文选字时误打开搜索结果的问题`。按[模板](../.github/PULL_REQUEST_TEMPLATE.md)写清 `Closes #编号`、实际测过的步骤和 AI 使用情况。
3. 界面改动附 375 和 1280 像素下的浅色、深色截图，涉及侧栏再补 768 像素。搜索和清空确认框的截图可以从本次 PR 的 **MindGap Web → e2e** 运行摘要下载，文件名为 `shell-screenshots`，保留 14 天。其他页面请单独截图。
4. 找对应模块的同学复查。改到其他人的文件时，说明为什么要一起改。公共文件负责人见 [CODEOWNERS](../.github/CODEOWNERS)。检查通过、至少一位组员批准后再用 **Squash and merge** 合并。

## 组长复查

在 [Actions](https://github.com/zkxsjhs/MindGap/actions) 核对本次提交的检查和浏览器测试。每周运行 `npm run check:conventions`，把还没处理的文件和提醒类别记在对应 Issue 下。答辩材料引用实际的 Issue、PR 和测试记录，设备上还没跑过的步骤单独列出。
