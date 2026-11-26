# shell · 外壳与公共部分

**负责人：成员 1（组长）**　任务书：`分工任务书/成员1-组长-外壳与公共部分.pdf`

整个应用的骨架和所有模块共用的东西。别的模块只“使用”这里导出的内容，修改都要经过成员 1。

| 文件夹             | 内容                                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------- |
| App.vue            | 侧栏、顶栏、手机标签栏、AI 抽屉与全局搜索的挂载点                                        |
| router/            | 所有页面路由（页面文件在各模块的 views/ 里）                                             |
| styles/            | tokens.css 设计令牌、base.css 通用类、shell.css 外壳布局                                 |
| components/base/   | 全站基础组件：BaseModal、PopMenu、TagInput、ListPager、StudyIcon、ToastHost、ConfirmHost |
| components/        | CommandPalette 全局搜索、DataManager 备份与恢复                                          |
| views/             | 设置页、404 页                                                                           |
| plugins/           | persist 持久化、snapshot 快照校验、migrate 旧数据迁移                                    |
| services/          | toast 提示与撤销、confirm 确认框、theme 主题、backup 备份、download 下载、seed 初始数据  |
| stores/settings.ts | 设置（主题、AI 连接参数、新手引导）                                                      |
| core/query.ts      | 列表通用的搜索、筛选、排序、分页                                                         |
| types/models.ts    | 全部数据类型，鸿蒙 Models.ets 必须与它一致                                               |
| tests/             | 持久化与迁移、备份、列表查询的单元测试                                                   |

只运行本模块的测试：在 web-project 执行 `npx vitest run src/shell`。
