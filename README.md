# 知台 StudyDock

面向大学生的本地学习书桌。课后打开一份课件，在同一页开始专注、提问和写笔记。期末从笔记回到原页，也能跟随引用找到当时的代码。

![知台桌面首页](web-project/screenshots/home-1280.png)

**当前交付**　Web 学习流程可运行，静态部署文件由 Vite 生成。鸿蒙侧已准备共享阅读器、原生阅读页和可移植业务逻辑，**未经实际编译**。小组已创建的 Stage 原工程和 FocusCard 需要合入后，由组员用 DevEco 和模拟器验收。远程仓库、正式线上地址和阶段验收结论待组员填写。

## 本地运行

环境为 Node.js 22.12+（22 系列）或 24+、npm 和现代浏览器。开发机实测 Node 24.18.0、npm 11.21.2。Windows PowerShell 遇到 npm 脚本执行策略限制时可用 npm.cmd。

```sh
cd web-project
npm install
npm run dev
```

打开终端打印的地址。首次访问自动载入演示数据；AI 默认为本机 Mock。原始课件与自建笔记只保存在当前浏览器。真实 AI 模式会向选定服务发送问题及勾选的材料。

## 页面与功能

| 页面或入口 | 可执行的学习任务 |
| --- | --- |
| 今日书桌 | 查看今天的课和下一节课，继续读上次打开的页，直接开始或暂停专注 |
| 专注空间 | 修改时长、暂停和恢复，查看课程关联、专注记录和图表 |
| 课程表 | 编辑学期及节次、单双周和多时段课程，检查冲突，预览文本导入，导出 ICS、CSV、周视图或手机壁纸 |
| 课件库和阅读页 | 导入、查询 PDF/PPTX；翻页、缩放、搜索、查看缩略图，在当前页写笔记或开启 AI |
| 笔记区 | 编辑 Markdown、按课程筛选、搜索、排序和分页，插入代码引用，返回课件原页 |
| 代码库 | 管理代码片段、按语言筛选、收藏和复制，向 AI 请求讲解、注释或审查 |
| AI 助手与设置 | 查看对话和材料，取消生成，编辑并确认笔记、代码或课程草稿；切换 Mock、真实服务和偏好 |
| 鸿蒙桌面卡片 | 计划呈现下一节课和今日专注，点击进入应用。原工程、卡片注册和桌面实测待小组接入 |

## 技术栈与数据来源

Web 使用 Vue 3、Vue Router、Pinia、TypeScript、Vite、ESLint flat config 和 Prettier。业务规则放在 core，读写放在 store 或 service。IndexedDB 保存导入文件，带版本的 localStorage 保存小数据。PDF 和 PPTX 的阅读器内核由 TypeScript 编写；Web 组件直接调用，ArkWeb 加载同源 IIFE。鸿蒙使用 ArkTS、ArkUI Stage 和状态管理 V1。

固定样本包含 6 门课、30 天内 34 条番茄记录、12 条笔记、15 个片段和两份原创课件。样本截至 2026-11-23；首页按实际上海日期显示，学期外可手动选择演示周次。详见[数据契约](shared/data-contract.md)和[源数据](shared/mock/seed.json)。项目没有账号、云同步或自建后端。

## 构建与部署

在 `web-project/` 执行：

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
```

预览地址由终端打印。部署时将整个 `dist/` 放到静态站点。相对资源路径与 hash 路由支持子目录。首次联网访问，等待 Service Worker 完成资源缓存后，断网也能刷新并阅读样例。GitHub Actions 在 push / PR 检查代码；推送 main 时按工作流发布到启用了 Actions 的 GitHub Pages。线上地址【】，GitHub【】，Gitee 镜像【】。

独立阅读器使用 `npm run build:reader` 和 `npm run sync:harmony`，同步目标是原生工程允许的 rawfile 目录。实际集成、签名、模拟器验证按[鸿蒙接入说明](harmony-project/README.md)执行。

## 代码入口与验收资料

- [运行与构建手册](docs/RUN.md)和 [Web 子项目](web-project/README.md)
- [需求、原型与竞品](docs/01-需求与原型.md)、[计划与决策记录](docs/plan.md)
- [初学者代码导读](docs/CODE_GUIDE.md)、[交互与答辩练习](docs/guide/书桌交互.md)、[阅读器与桥接](docs/guide/阅读器.md)
- [课程要求逐项映射](docs/课程验收清单.md)、[小组现场验收记录](docs/阶段验收.md)、[开发日志](docs/devlog.md)
- [分工与报告填写](docs/贡献与报告.md)、[AI 工具使用说明](AI-USAGE.md)、[第三方来源和许可](docs/参考与许可.md)
- [手机首页截图](web-project/screenshots/home-375.png)、[平板首页截图](web-project/screenshots/home-768.png)、[课件页与笔记截图](web-project/screenshots/reader-note.png)

## 已知问题与人工验收

- 扫描 PDF 的图片文字需要 OCR；当前阅读器提取课件已有文字。PPTX 的复杂图表、动画和媒体使用类型占位，基础文字、图片、形状与表格按解析结果绘制。
- 静态部署仅支持与模型服务直连或离线 Mock。开发代理需自行填写 AI_PROXY_TARGET；线上真实调用需组员使用自己的模型和 Key 验证。
- 原生页面、文件拦截、PDF worker、卡片、签名与 x86 模拟器仍需 DevEco 实测；浏览器和 Node 对照结果不能作为鸿蒙通过记录。
- 清除站点存储会移除用户资料。换浏览器、端口和设备会进入不同的本地空间。
- 全新电脑冷启动、真实日历实际导入、仓库推送、小组现场反馈、演示视频和署名报告 PDF 由组员在相应阶段完成。

## 小组分工与许可

组号【】，组长【】，阶段验收日【】，最终截止 2027-01-04。成员姓名 / 学号 / 认领模块【】。每人的实际改动、验证、工作占比和证据由本人及组长核对。报告第八、九章由成员亲笔填写。AI 辅助范围见使用说明。项目原创代码、图标与课件使用 [MIT 许可证](LICENSE)，上游组件保留各自许可。
