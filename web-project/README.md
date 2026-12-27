# MindGap · Web

MindGap 面向需要整理课堂材料的大学生。阅读课件时可以开始专注、给当前页记笔记、用 AI 讲解选中的内容。代码片段按语言和课程管理，个人课表可以导出。

## 页面和技术

| 页面 | 可以做什么 |
| --- | --- |
| 首页 / 专注 | 查看课表和近况、启动或暂停专注、查看专注记录 |
| 课表 | 按周、日查看课程，校验时段和周次，导出日历、CSV、课表图片 |
| 课件库 / 阅读 | 打开 PDF 或 PPTX、翻页、检索文本、阅读页旁笔记 |
| 笔记 / 代码 | 创建、编辑、搜索、筛选、排序、分页，跟随有效引用跳转 |
| AI / 设置 | 填写自己的 API Key 连接服务，或打开体验模式；选择发送的材料、预览写入结果 |

页面用 Vue 3 和 TypeScript 编写，Vue Router 管理 hash 路由，Pinia 管理共享数据，Vite 打包。代码按功能分成 `src/shell/`（外壳与公共部分）、`src/timeline/`（课程表、今日、专注）、`src/courseware/`（课件库与阅读器）、`src/notes-code-ai/`（笔记、代码库与 AI）四个文件夹，每个文件夹的 README.md 列出内容；数据类型在 `src/shell/types/models.ts`。数据来自本机和 [shared/mock](../shared/mock/)，用户课件保存在 IndexedDB。产品没有账号或云端数据库。

## 环境、运行和构建

在完整仓库的 `web-project/` 目录运行。使用 Node 22.12+ 的 22.x 或 Node 24+，本机已测 Node 24.18.0。

```sh
npm install
npm run dev
```

```sh
npm run check     # 格式、ESLint、类型、单元测试，提交前必跑
npm run build
npm run preview
```

在终端显示的地址预览。静态站点发布目录为 `dist/`。`npm run build:reader` 生成独立的 Web 阅读器，供浏览器测试使用。

鸿蒙端自带离线书桌，可直接用 DevEco Studio 打开 [harmony-project](../harmony-project/)。修改[鸿蒙界面源码](../harmony-project/ui/src/)后，在 `harmony-project/ui/` 执行 `npm ci` 和 `npm run build`。两边依赖均已安装时，也可以在 `web-project/` 执行 `npm run sync:harmony`，重建鸿蒙界面并运行跨端检查。

## 已知问题

体验模式可直接演示，真实模型的授权及跨域需要用自己的 Key 验证。阅读器保留 PPTX 基本形状、文字、图片和简单表格，复杂对象显示其类型。

完整安装和部署流程见[运行手册](../docs/RUN.md)。
