# Remmich 前五项开发收口记录

2026-11-25 15:12（Asia/Shanghai）快照。用户要求今天17:00前前五项开发达到100%，所有项目最后统一验收。以下百分比是开发工程估算；有代码、已整合、格式检查、Swift运行、真机验收分别记账，不把它们互相替代。

| 阶段 | 开发进度 | 当前证据与剩余 |
| --- | --- | --- |
| 1 真实搜索 | 100% | 29d5bf7含真实查询/筛选/分页/保存条件全部源码；已有CI的两项手机面板失败列入统一验收修复 |
| 2 备份可靠性 | 85% | 原持久队列/排除/恢复/双原图、f13手动映射、981创建、921编辑者目标、9c真实摘要回执、f875系统后台均已整合；RAW既有交集、自动组织前台/同后台租约、网络恢复仍在开发 |
| 3 iPad与可视编辑 | 100% | 原图预览/正交变换/像素裁剪/实时结果/前后对照已接；132→8958修稳定Canvas、跨viewport手势和键盘焦点；b349→89fc→bd30布局/原生scope/快捷键/容器回归源已合 |
| 4 照片与相簿管理 | 100% | 批量/封面/目录/日期位置评分/标签含颜色/共享/公链/伙伴已接；3de补全co-owner/editor三个入口与写前fresh核权，editor不能删除，个人category viewer映射保留 |
| 5 浏览与组织 | 100% | 人物、随机/原始Viewer顺序、待整理全owner、原生stack、Scene主Photos/Library、Steam专页完整分组已接；不猜游戏名/不伪造筛选交集小组 |
| 6 AI | 0% | 未开始，原全部目标保留 |
| 7 其余 | 0% | 未开始，登录/锁定/特殊媒体等范围保留 |

前五项暂均分97%；七阶段暂等权69.3%（约69%）。完整目标仍未完成。

## 当前真实整合头

客户端codex/integrate-remmich-management：e6d521a11f0ad11cf0f08488975e972201699c39。

从29d搜索正常合入f13备份，再接756管理/伙伴及075公链，8958编辑/布局bd30、tags36/db35、51待整理/随机、7dff原生stack/Scene/Steam，以及ead系统后台/创建/编辑者/摘要，最后3de角色修复。原分支/提交完整保留；tags两片以-x可追踪摘取，未引入其旧metadata祖先。

最后合并对客户端管理文件保留63个较新原方法并加入fresh管理GET；新的完整成员权限投影与备份编辑者投影同时保留，没有退回旧仅首owner策略。源码审计与全workflow范围SwiftFormat0.64.5实际0/454需改、1既有skip，diff通过。角色片6函数32声明场景、后台7函数9声明场景及其他新增Swift均未执行。

代码工作区：/volume2/code/worktrees/immich-nas-dev/remmich-parallel-management-integration。父gitlink及物理子dev仍a521360，远端子devc902；新总候选尚未push/合dev，不提前推广父pin。各子文档的“未合入”是各自旧提交快照，以本整合头和后续正常提交为准。

## 已结束的搜索CI与待统一验收项

源29d5bf7、run45556521240于06:43:07 UTC终态failure。实际步骤：Build app/test bundles、API package、App logic、iPad UI均success；iPhone UI failure。手机原5项全过；新保存面板3项中1过2失败，总8项6过2失败。

失败分别为SavedSearchPanelAcceptanceUITests的testConflictKeepsDraftAndRequiresReloadBeforeRetry（325行，saved-search-error等待exists超10秒）和testReplaceAndDeleteRequireConfirmation（339行，saved-search-confirm-replace等待消失超10秒）。目前只有原失败日志与步骤证据，尚未依据xcresult/AX判定根因，不能称纯测试抖动或已知产品根因。完整原始产物/设备验收后置，不追加单独搜索CI、不重跑掩盖失败。

核心bda的前轮45551432185全成功仍保留其版本边界，不能覆盖29d新增面板失败或本次454文件总候选。当前CI与报告都不是签名iPhone安装包/真机体验证明。

## 接下来的三条开发线

RAW/JPEG双完整本机SHA1与双fresh服务器身份、自动相簿组织（包括同processing租约headless入口）、真实route重新验证后的有界网络恢复分别独立推进。整合后必须保留新辅助账本版本/默认关闭同意、同账号/端点/权限/完整源证明及实际Task退役；不得盲重发未知POST或靠同名猜测相簿。

官方mobile、服务端现有API/鉴权/数据库/生产环境均未改；没有真实照片或设备原片删除。回退客户端不撤销已存在远端资产、成员关系、公开链接或恢复资料。
