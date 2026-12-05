# shell · 外壳与公共部分

整个应用的骨架和所有模块共用的东西。别的模块只“使用”这里导出的内容，改动这里会影响所有页面。

| 文件夹             | 内容                                                                                                                                                                                                                                                 |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| App.vue            | 侧栏、顶栏、手机标签栏、AI 抽屉与全局搜索的挂载点                                                                                                                                                                                                    |
| router/            | 所有页面路由（页面文件在各模块的 views/ 里）                                                                                                                                                                                                         |
| styles/            | tokens.css 设计令牌（含栏目色）、base.css 通用类、effects.css 方格桌面、极光、贴片与光效、shell.css 外壳布局                                                                                                                                         |
| composables/       | useSpotlight 跟随光标的台灯柔光                                                                                                                                                                                                                      |
| components/base/   | 全站基础组件：BaseModal、PopMenu、TagInput、ListPager、StudyIcon、UserAvatar、ToastHost、ConfirmHost                                                                                                                                                 |
| components/        | CommandPalette 全局搜索、DataManager 备份与恢复                                                                                                                                                                                                      |
| components/user/   | UserPicker 选择用户与输入密码、UserCreateForm 新建用户、UserSettings 设置页里的用户一节                                                                                                                                                              |
| views/             | UserGate 选择用户页（独立挂载，选好后整页重新载入）、设置页、404 页                                                                                                                                                                                  |
| plugins/           | persist 持久化、snapshot 快照校验、migrate 快照迁移                                                                                                                                                                                                  |
| services/          | users 本机用户与存储键、userLock 用户密码摘要、updates 新版本自动刷新、legacyNames 产品改名前旧数据的搬迁、legacyDemo 最早演示版的演示记录 id（升级时移除）、toast 提示与撤销、confirm 确认框、theme 主题、backup 备份、download 下载、seed 初始数据 |
| stores/settings.ts | 设置（主题、AI 连接参数、新手引导）                                                                                                                                                                                                                  |
| core/query.ts      | 列表通用的搜索、筛选、排序、分页                                                                                                                                                                                                                     |
| types/models.ts    | 全部数据类型，鸿蒙 Models.ets 必须与它一致                                                                                                                                                                                                           |
| tests/             | 持久化与迁移、备份、列表查询、本机用户、改名前旧数据搬迁的单元测试                                                                                                                                                                                   |

每个用户的数据存在自己名下：其他模块要在 localStorage 里存东西时，用 `userStorageKey(名称)` 取键（或者放进 store 交给 persist 保存），课件数据库名用 `userFilesDbName()`。不要直接写 `mindgap:` 开头的固定键，否则会在用户之间串数据。

## 公共列表组件

`ListPane` 提供 `actions`、`search`、`filters` 和默认内容插槽。`count` 是未筛选条数，`pagination` 接收 `queryList` 的 `page`、`pageCount` 和 `total`，`page-change` 发出目标页。调用方提供空状态和列表项，以保留各页面自己的筛选与选择行为。

```vue
<ListPane
  title="笔记"
  label="笔记列表"
  :count="notes.length"
  :pagination="rows"
  unit="篇"
  @page-change="page = $event"
>
  <template #search>
    <SearchBox v-model="keyword" label="搜索笔记" placeholder="搜索标题、正文、标签" />
  </template>
  <!-- 在默认插槽放列表或空状态。 -->
</ListPane>

<AiMenuButton label="AI 整理" :items="[{ id: 'outlineNote', label: '生成提纲' }]" @select="ask" />
```

只运行本模块的测试可在 `web-project/` 执行 `npx vitest run src/shell`。
