# courseware · 课件库与阅读器

导入、管理和阅读 PDF / PPTX 课件。Web 端和[鸿蒙端](../../../harmony-project/ui/src/courseware/)各自构建阅读器，共用阅读行为测试。

| 文件夹          | 内容                                                                 |
| --------------- | -------------------------------------------------------------------- |
| views/          | LibraryView 课件库、ReaderView 阅读页                                |
| components/     | EngineViewer 阅读区域、ReaderThumbnails 缩略图栏、FileCover 课件封面 |
| reader-core/    | PDF 与 PPTX 阅读内核，standalone.ts 用于独立的 Web 阅读器测试        |
| stores/files.ts | 课件列表、阅读进度                                                   |
| services/       | fileStore 用 IndexedDB 保存课件文件，covers 生成封面缩略图           |
| tests/          | 阅读内核的单元测试和中文 PDF 样本                                    |

独立阅读器构建配置在 `web-project/vite.reader.config.ts`，配套页面和资源插件在 `web-project/reader-assets/`。鸿蒙端从 `harmony-project/ui/` 构建整个离线书桌，步骤见[阅读器与鸿蒙接入](../../../docs/阅读器与鸿蒙接入.md)。

首页的「继续阅读」和笔记里的课件页引用依赖 `stores/files`，备份依赖 `services/fileStore`。调整阅读内核时，检查两端对应实现。

在 `web-project/` 执行 `npx vitest run src/courseware` 可单独测试本模块，`node scripts/harmony-core-check.mjs` 检查鸿蒙实现和离线资源。
