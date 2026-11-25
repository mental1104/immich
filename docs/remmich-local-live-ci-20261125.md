# 本地Live Photo候选编译与API证据（2026-11-25）

本记录绑定客户端PR8源码 `51e5d1099a60f90f3111e1d69d975b33fdecb24a`，不是子dev或父gitlink已升级。CI45437064970第3次、job138907981130已实际编译应用和联合测试包，并通过API包测试。应用运行与UI在记录时尚未完成；编译不代表PhotoKit重建、原生播放、真机或整条CI通过。

| 项目 | 实际证据 |
| --- | --- |
| 当前源码 | 51e5d1099a60f90f3111e1d69d975b33fdecb24a |
| GitHub合并测试提交 | 49fb8be3481f625fcbf5e341eb6c93ec75ab3045；父提交恰为a521360和51e5d10 |
| 内容树 | 合并测试树与本地51e5树均为c4dc99d161ed1de5bd557de951ac568bc3328392 |
| 编译产物 | 14982133988，remmich-pr-compiled-products-unverified，209572195字节 |
| 编译收据 | 外部与归档内均为compiled-only、source=51e5d10、checkout=49fb8be、run=45437064970 |
| 归档形状 | 实际包含RemmichSearchUI的arm64模拟器xctestrun、Debug-iphonesimulator/Remmich.app/Info.plist及执行文件；不是签名iPhone安装包 |
| API证据 | 14983021652，remmich-pr-api-test-evidence；原日志第1084行记录93项/23suite通过，1.093秒 |
| 本机证据位置 | /volume2/codex-home/mental1104/tmp/remmich-pr8-51e5d10-attempt3-compiled/ 与同前缀attempt3-api/；只含构建/合成测试证据 |

该源码包含严格配对/本机motion摘要/源绑定/最终双fresh与实际Viewer native及音频桥接。真实JPEG/MOV→PhotoKit对象工厂和非nil路由正反例已编译，尚待应用测试证明它们运行成功。settings文案修复9087462仍独立本地，备份排除/精确400/评分/官方堆叠后续切片也不在本轮受测头。

前两次job138597646576和138612513833均无步骤结束，check注释均明确托管runner分配失败。第3次没有更改runner、workflow、草稿门禁或测试选择。无服务端/API/SDK/数据库/生产变更；父gitlink与子dev仍a521360，官方客户端共存及真实Photos/iCloud、签名安装未验证。

用户最新要求恢复子agent并行开发、root串行集成，并每轮以表格/百分比报告实际进展。长期七阶段约35%仅为工程粗估，不能作为验收通过率；本记录不因一次编译成功就提升整阶段至完成。
