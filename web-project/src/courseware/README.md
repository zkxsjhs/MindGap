# courseware · 课件库与阅读器

**负责人：成员 3**　任务书：`分工任务书/成员3-课件库与阅读器.pdf`

导入、管理和阅读 PDF / PPTX 课件。阅读内核 reader-core 同时打包给鸿蒙端使用。

| 文件夹          | 内容                                                                 |
| --------------- | -------------------------------------------------------------------- |
| views/          | LibraryView 课件库、ReaderView 阅读页                                |
| components/     | EngineViewer 阅读区域、ReaderThumbnails 缩略图栏、FileCover 课件封面 |
| reader-core/    | PDF 与 PPTX 阅读内核；standalone.ts 是给鸿蒙 ArkWeb 的独立入口       |
| stores/files.ts | 课件列表、阅读进度、示例课件                                         |
| services/       | fileStore 用 IndexedDB 保存课件文件，covers 生成封面缩略图           |
| tests/          | 阅读内核的单元测试和中文 PDF 样本                                    |

相关文件不在本文件夹：`web-project/vite.reader.config.ts`、`web-project/reader-assets/`、`web-project/scripts/reader-sync.mjs`（构建并同步鸿蒙用的独立阅读器）。

内核怎样工作、鸿蒙端怎样调用见 `docs/阅读器与鸿蒙接入.md`。

**别的模块会用到的**：`stores/files`（首页“继续阅读”、笔记里的课件页引用）、`services/fileStore`（备份）。改 reader-core 的对外接口前先告诉成员 5。

只运行本模块的测试：在 web-project 执行 `npx vitest run src/courseware`。
