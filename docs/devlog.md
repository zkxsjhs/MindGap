# 开发日志

## 阶段 0 完成报告 · 2026-11-23

1. **完成内容**　从空工作区建立本地 main 仓库、许可、忽略规则和协作约定，保存组员发来的需求正文。G-01 项目基线就绪。
2. **变更文件**　`PROMPT.md`、`LICENSE`、`.gitignore`、`.gitattributes`、`CONTRIBUTING.md`、`docs/plan.md`、本日志。
3. **验证**　在仓库根运行 `git rev-parse --show-toplevel`，应指向 studydock。运行 `git check-ignore web-project/.env.local demo.p12 harmony-project/local.properties`，应得到三条匹配。当前命令行实测 Node 24.18.0、npm 11.21.2、Git 2.54.0。尚无小组机器的 DevEco、SDK 或真机实测数据。
4. **导读**　`.gitignore` 指定个人密钥和构建产物的排除规则。这样能降低误提交风险。它作用于两端和后续 CI。 `PROMPT.md` 保存原始任务。这样能核对任一功能的来源。执行中的取舍在 plan.md 查阅。 `CONTRIBUTING.md` 定义分支和提交习惯。这样可追溯组员的实际改动。最终分工表需引用这些证据。
5. **答辩自测**　为什么忽略 .env.local？它可能包含个人环境设置。为什么保留锁文件？保证 CI 和小组成员安装同一依赖树。谁能确认贡献占比？实际成员在审阅提交、演示和自述后确认。
6. **已知问题与默认值**　工作区最初为空，已有 Stage/FocusCard 工程尚未交付；【】按约留给组员补充。阶段编号缺项的处理见 plan.md。
7. **提交与后续**　`chore(repo): 建立知台项目基线与协作约定`。接着进行需求与原型阶段。
