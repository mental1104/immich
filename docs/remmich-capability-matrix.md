# Remmich 能力对照与待选目标

核查日期：2026-11-24。服务端最新功能提交aa9aa667f（独立高级smart分页及此前EXIF等本地修复，均未部署），比较起点dev57a1f1005；稳定main仍a4dc77587（官方v3.4.2及既有Fork历史），没有master。客户端dev/父gitlink固定a521360；高级smart PR6头9969913完整CI45358465406、合后Build45361549041与Tests45363349761均成功，合入树一致，实际下载收据核对tested_revision匹配a521360。其余筛选/状态机/双设备UI整合PR7头364a54f已就绪，独立CI45365856977运行中；未安装/发布新版本。

PR #4头eabc102已通过完整CI45346238915（编译、59项API测试、模拟器app测试、产物及源码检查），合入客户端dev5cd3acf，合并树与受测头相同。包含评分缺省/null/0–5及登记复用、旧式smart null/1–5、普通搜索/视频显式非回收站条件。日期测试夹具修复通过；合并后Build45348642591和Tests45349745161均成功，成功版本收据与产物head_sha均为5cd3acf，父gitlink已固定。其他扩展字段、0/高级smart分页与合成UI仍有缺口，搜索阶段尚未完成。

镜头PR #5头0186586完整CI45351609830成功（编译、60项API、模拟器app、产物及源码检查），已普通merge为dev293c3e8，tree均bf29ff77045918da992e3011ca51375efd592ec1。合并后Build45354685643/Tests45356209059亦成功，收据/结果产物head_sha均匹配293c3e8，父gitlink已固定。包括镜头字段、官方候选、分页和保存条件复用，以及镜头/评分组合回归。

服务端证据：在dc7c0d41a的独立冻结依赖环境（Node24.22.1/pnpm12.15.0）完成SDK、plugin-sdk、包含src/test的全量tsc及Nest构建，均成功；旧共享依赖49条诊断未再出现，无业务源码或锁文件修复。同环境原配置Vitest5.0.5十文件131项单元/契约、三文件23项HTTP/真实PG全部通过（组合筛选10＋Fork智能11＋保存条件2），涵盖实际查询、相簿和权限SQL。身份/ML为合成夹具，无私人照片或生产迁移；不等于真实ML、完整生产启动或真机验收。命令与边界见[隔离构建验证](remmich-server-build-validation.md)，历史临时映射和失败记录保留在change.log。

比较采用 main..dev 实际树差异、change.log、控制器及客户端入口。main 本身包含早期 Fork 历史，因此“main..dev 增量”不等于全部个人功能；下面同时列出仍需继承的历史能力。mobile/ 相对 main 没有差异，可作为当前稳定基线的官方移动端实现参考；不是宣称已核对 App Store 最新二进制。

剩余筛选补验：基线4b0dce170的原配置Vitest新增18项双入口HTTP/真实PG，通过六类媒体、全景、四分辨率、标签任一后代/未标记与型号in组合，两页2＋1完整集合且排除更近/更新反例；连同原23项共41项通过，全量tsc与定向严格lint通过。与131项单元/契约合计172项相关用例。只证明合成身份/向量和真实查询SQL，未部署或验真机，见[组合筛选验收](remmich-search-remaining-filter-validation.md)。

“已有”表示找到实现，不表示真实媒体/真机验收全部完成；“待核”表示本轮未证明完整支持。仅存在生成 SDK 路由不算原生功能。UI、导航、动效和业务代码继续以 Remmich 为主：Swift 6、SwiftUI/UIKit、AVKit，复用现有缓存、索引、账户隔离与显式写入通道，不移植官方 Flutter UI。

## 官方移动端基础能力对照

高级smart服务端独立鉴权分页入口已本地测试，未部署。Swift接入PR6头9969913完整CI45358465406成功并合入deva521360，含完整条件、三类令牌隔离、受限只读传输、缺扩展错误及合成测试；合入树同为b7e0a388。后续PR7整合标签、设备型号分组、参考图、媒体类别/全景/分辨率和5项iPhone/iPad合成UI，尚未编译/运行，草稿CI45362537658按门禁跳过。前一dev验证链结束后再就绪，不能将待测分支算作完成。契约见[高级智能搜索分页](remmich-fork-smart-pagination.md)。

高级smart准备证据：既有排名仓库测试增强后定向1项通过（其余25跳过），实际PG向量过滤/同分排序/两页完整性和终页重取均符合预期；只证明仓库基础。官方HTTP仍无排名分页，客户端高级组合未开放，不将该检查当成已完成能力。

| ID | 能力 | 官方 iOS 基线参考 | Remmich 当前状态 / 缺口 |
|---|---|---|---|
| B01 | 登录、会话、多地址 | 账号登录/OAuth等 | 已有账号、Keychain、主/备用端点与账号隔离；OAuth、passkey 全流程待核 |
| B02 | 照片/视频时间线、浏览定位 | 已有 | 已有独立时间线、缩放、日期跳转、浏览位置与快速预览 |
| B03 | 静态图/RAW 预览、EXIF | 已有 | 已有预览与详情；不等于 RAW 原始数据完整编辑 |
| B04 | 视频、Live Photo 播放 | 已有 | 已有原生播放、PiP、Now Playing；格式/弱网/大视频仍需真机验收 |
| B05 | 选相簿前台原片备份 | 已有 | 新接入照片、视频、Live Photo 配对、SHA1 判重和失败显示；真实上传待验收 |
| B06 | 自动/后台备份 | 已有，受 iOS 调度限制 | 未实现；需持久队列、恢复、重试、网络/电量规则及可观测状态 |
| B07 | 备份相簿排除与服务端相簿同步 | 官方提供选择/排除及单向相簿同步 | 当前只选相簿上传；排除与相簿镜像未接入 |
| B08 | iCloud 原片 | 官方备份处理 | 可选下载，默认关闭；实际权限、空间不足、取消待验收 |
| B09 | RAW+JPEG 完整组合备份 | RAW 支持不等于组合语义完整，需专项核实 | 当前明确拒绝按完整备份成功处理 |
| B10 | 下载、保存到系统照片、分享 | 已有 | 已有质量档位、暂停/恢复、保存历史；Live Photo 保存支持，分享目前只有静态图；仅单张分享 |
| B11 | 离线索引与缓存 | 已有离线支持 | 已有独立账号索引、缩略图缓存、暂停/恢复；不等于所有原片/视频离线可用 |
| B12 | 收藏、归档、描述 | 已有 | 单张已接入；批量及权限边界仍待完善 |
| B13 | 回收站、恢复、永久删除 | 官方有删除/恢复路径 | 单张回收站/恢复已接入；不提供永久删除或覆盖原片 |
| B14 | 日期、位置、评分、标签管理 | 日期/位置及标签相关源码存在，README标签声明有滞后，逐项待核 | EXIF 可读；对应写入 UI 尚未完整接入 |
| B15 | 静态照片无损编辑 | 官方编辑页：裁剪、旋转、镜像 | 已接入参数表单与恢复原图；缺实时裁剪预览、手势与直观前后比较 |
| B16 | 相簿基础管理 | 已有 | 创建/重命名/删除保留照片、单张加入/移出已接入 |
| B17 | 批量选择、相簿封面、排序 | 官方有操作入口 | Remmich 有浏览排序；批量写入/封面等尚未完整接入 |
| B18 | 共享相簿、角色与邀请 | 已有 | 可浏览共享内容；成员管理、邀请、角色写入和共享编辑权限 UI 待补 |
| B19 | 公共分享链接 | 已有 | 已有 Shared Links 浏览集合与系统分享；创建/修改/撤销公开链接待补，不与系统分享混淆 |
| B20 | 伙伴共享 | 已有 | 已有伙伴集合浏览；授权/撤销及时间线合并配置待核/补齐 |
| B21 | 人物、人脸 | 官方人物浏览/搜索与管理入口 | 已有人物集合浏览和搜索人物筛选；命名/合并等管理待补 |
| B22 | 地图、地点、回忆、文件夹 | 已有 | 已有地点热图、地图、回忆、文件夹等集合，保留 Remmich 交互 |
| B23 | 真实搜索：文字、人物、地点、日期、相机、类型、CLIP | 官方有真实分页搜索/筛选 | dev/父gitlinka521360包含真实metadata/旧smart/Fork高级分页及基础、评分和镜头筛选；PR6及合后CI均通过。PR7补其余条件/合成UI，待独立CI；真机未验 |
| B24 | 原生堆叠浏览与管理 | 官方有 stack actions/viewer | Remmich 完整成员浏览、设主图、合并/解散待核，不以 Fork 场景叠栈代替 |
| B25 | 锁定文件夹、生物识别 | 官方相关页面/动作存在 | Remmich 未证明接入，列为可选目标 |
| B26 | 清理手机空间/设备删除 | 官方移动端提供设备相关能力 | 用户明确排除，当前长期目标不实现，不删除设备原片 |

## 个人服务端能力对照

| ID | 服务端/Fork 能力 | 当前 Remmich | 适配方向 |
|---|---|---|---|
| F01 | 相簿大组、分组与目录筛选 | 已读接入 | 保留原生布局；能力不存在时回退标准相簿 |
| F02 | 大组创建/改名/删除、分组归属 | 未接入写入 | 复用 fork/album-categories 权限与现有 API |
| F03 | 相簿名称与目录名 OR 搜索 | 目录名称搜索已接入 | 与后续真实媒体搜索区分；大库分页/排序待验证 |
| F04 | 原子搜索条件、扩展 EXIF/方向/入簿状态等筛选 | dev已接EXIF/方向/入簿/评分/镜头与高级smart，PR6完整CI通过 | PR7已实现媒体分类/全景/分辨率、设备分组、标签与参考图完整分页，待独立CI；服务端未部署，不改官方契约 |
| F05 | 按账号保存、修改、删除、复用搜索条件 | dev已接原生CRUD与完整复用面板 | PR7补其余已知条件完整恢复和跨功能组合往返，待CI；未知字段仍整组拒绝，并发无CAS，合成UI/真机待验收 |
| F06 | 照片、独立视频、随机浏览、待整理入口 | 照片/视频已有；随机和 Fork 待整理规则未完整对齐 | 原生导航适配；Web 侧栏样式不原样照搬 |
| F07 | 相似场景外层叠放、封面锚点连续展开 | 未接入 | fork/scene-stacks/query，保留可开关、账号隔离和无扩展降级 |
| F08 | Steam 游戏截图专用场景规则 | 未接入展示 | 复用后端分组结果；模型/GPU 调度留服务端 |
| F09 | Web 单张右键菜单与批量语义隔离 | 原生单张管理已有一部分 | 映射为原生菜单；iPad 指针/长按分别设计，不复制 Web 事件 |
| F10 | Photo Copilot 单照片对话、历史、流式状态与停止 | 未接入 | fork/photo-copilot 原生会话/SSE，明确图像与元数据发送边界 |
| F11 | AI 后期建议、标注图/成品示意、报告与进度 | 未接入 | fork/photo-edit-advice；保留中文操作说明、原生图片对照 |
| F12 | 后期版本上传、父版本、评估重试、提交原生叠放 | 未接入 | 单独权限与确认；不能等同于自动覆盖原片 |
| F13 | Media AI 评审快照 | 未接入 | dev 有受限会话快照入口；原媒体 AI 工作区未提交扩展不计入可用 API |
| F14 | 原片下载/Range、HLS 与播放兼容补丁 | 部分经现有播放受益 | 用真实响应与合成大视频验收，不仅检查播放器能打开 |
| F15 | X5/全景展示及特殊媒体 | 无专用球形渲染器 | 作为单独媒体能力评估；官方手机也不能据 Web 支持推断具备 |
| F16 | NAS 外部图库递归监听、扫描恢复、元数据与下游任务修复 | 服务端直接受益 | 不需要把扫描器或任务队列搬到手机 |
| F17 | 管理员流水线图、暂停/期限/恢复、iPhone 入库后台 | 未接入管理 UI | admin/fork/pipeline、admin/fork/iphone-backup；低频管理可继续 Web |
| F18 | iPhone 备份内容指纹、逻辑版本引用、原片精确恢复与判重 | 服务端能力可间接受益，但 Remmich 全链路未验收 | 区分官方同步确认与当前上传通道；不能推断 Remmich 已满足服务端清理门槛 |

## 设备与 CI 设计（搜索UI接线待CI）

用户已明确排除 iPhone XS，不降级 iOS 18、不维护旧系统分支。目标设备为 iPhone 15 Pro 与 iPad Pro 2022 11 英寸（第4代/M2）。它们可支持现代系统；实际已安装 OS 尚未读取，不在本轮升级设备。

当前 app target 为 26.6，项目级默认与测试基线为 27.0，ImmichAPI package 为 iOS 26。保留 SwiftUI/UIKit/AVKit 与 Liquid Glass；如果要承诺 26.6 支持，必须在独立环境验证最低系统，不能用 iOS 27 测试替代。

| 层次 | iPhone 15 Pro | iPad Pro 11英寸 2022 |
|---|---|---|
| 普通 PR | 现有标准 runner 上可用 iPhone 的逻辑回归 | 选一个可用11英寸 iPad，验证布局/旋转/导航；建议串行控制资源 |
| 定向 UI/截图 | 相机照片权限、备份页、搜索、裁剪、小屏遮挡 | 横竖屏、多窗口/尺寸变化、侧栏、弹窗、键盘/指针与大图编辑 |
| 最低系统 | 若要承诺26.6，准备匹配 Xcode/runtime 验证 | 同左；不因 runner 无旧 runtime 就伪报通过 |
| 真机 | Photos/iCloud、Live Photo、HEIC/视频、切后台与弱网、内存/发热 | 同步/播放/编辑、横屏/多任务、大库性能、系统照片权限 |

模拟器 CI 不模拟实际 A16/M2 的性能、真实 iCloud 或后台调度。不要求 runner 拥有同型号硬件；目标 runtime/屏幕/权限场景比型号名称更关键。现有 CI 只有 iPhone 逻辑回归，没有新增 iPad matrix 或截图流水线。

## 当前 CI 证据与候选目标顺序

- 客户端 PR #1 已合并，dev 0af1897。标准 xcode-27 runner；未使用收费 larger runner，未发布 IPA。
- [Build 45317784262](https://github.com/mental1104/Remmich/actions/runs/45317784262) 成功。
- [Tests 45318759645](https://github.com/mental1104/Remmich/actions/runs/45318759645) 成功。API package 的 Swift Testing 37项通过；app XCTest 1项通过及 RemmichTests 多组 Swift Testing 成功，包括 AssetLocationTests 和公共坐标同意相关断言。未从逐条日志臆造 app 总数。
- 真机上传、编辑效果、官方手机共存仍未新增验收。CI 成功不是这些项目的替代证据。

用户已授权的执行顺序：真实搜索与保存条件 → 备份可靠性 → iPad与可视编辑 → 照片/相簿管理 → 浏览组织/叠栈 → AI → 其余登录/锁定/特殊媒体。当前仍在真实搜索阶段，完成对应自动验证后再进入下一项；真机暂不可用的部分单独保留。

## 证据入口

- 服务端：根 change.log、README.md 的 Mobile 功能表、mobile/lib/presentation/pages 与 actions、server/src/controllers 的 album-category/search-preset/scene-stack/photo-copilot/photo-edit-advice/iphone-backup/pipeline、docs/fork-*.md。
- 客户端：clients/remmich/README.md、docs/fork-compatibility.md、Remmich/Features/Search/SearchView.swift、Features/Management、Remmich.xcodeproj/project.pbxproj、Packages/ImmichAPI/Package.swift。
- 官方说明：[移动备份](https://docs.immich.app/features/mobile-backup/)、[伙伴共享](https://docs.immich.app/features/partner-sharing/)。
- 设备系统范围：[Apple iPhone兼容列表](https://support.apple.com/guide/iphone/iphone-models-compatible-with-ios-27-iphe3fa5df43/ios)、[Apple iPad兼容列表](https://support.apple.com/en-by/guide/ipad/ipad213a25b2/ipados)。
