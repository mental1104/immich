# Remmich 真实搜索：执行契约与验收

2026-11-24；源码基线父 dev d7332d8de、客户端 dev 0af1897。阶段为进行中，不是搜索已经完成。用户最新授权允许 NAS 修改客户端并以 macOS CI 编译/测试；无 Mac、无真机不阻断可自动验证工作。保持 SwiftUI/UIKit/AVKit；iPhone15Pro与iPadPro2022，排除XS、清理手机空间、永久删除和覆盖原片。

## 当前入口与实现选择

AppShellView 的 Search 分支向 SearchView 传 PreviewFixtures.assets，SearchView 过滤 FixtureAsset；搜索结果不能沿用这条演示路径。替换为真实账户范围数据，并复用 TimelineAssetSummary、MediaLibraryController、AssetViewer 和现有原生时间线/缩略图边界。空白查询显示搜索说明/筛选，不显示示例照片。提交、筛选改变或应用登记条件均重置分页。

优先沿用 ImmichClient 与 ImmichTimelineRepository：现有 videoAssets 展示了 POST metadata 的结构化游标请求，Repository 已有身份/凭据/端点代际检查。ImmichAPI 的 OpenAPI operation filter 当前只生成 searchAssets，尚未生成 searchSmart/searchPerson/getSearchSuggestions；新增生成操作须同时核查 AuthenticationMiddleware 的只读 POST allowlist。不能把搜索 POST 当作任意写入放行，也不能手改生成产物。

按可独立验收的顺序推进：S1 metadata真结果、筛选与游标 → S2 smart/人物及地点相机选项 → S3 Fork原子条件与EXIF → S4 保存条件CRUD/复用。四项均完成才可将“真实搜索”阶段标为完成。

## 路由、鉴权与响应

所有 URL 相对用户验证过的 /api 根；登录 Bearer会话，不使用管理员凭据。延续现有无重定向、TLS校验、账号隔离和私有响应不缓存策略。

| 方法/路由 | 权限 | 请求和成功返回 |
|---|---|---|
| POST /api/search/metadata | asset.read；共享链接仅限经检查的相簿范围 | MetadataSearchDto → 200 SearchResponseDto |
| POST /api/search/smart | asset.read | SmartSearchDto → 200 SearchResponseDto；ML未启用可400 |
| GET /api/search/person?name=... | person.read | PersonResponseDto[]；默认不请求隐藏人物 |
| GET /api/search/suggestions?type=... | asset.read | 字符串数组；includeNull=true时实际上可有null，Schema的string[]说明存在已知不一致 |
| GET /api/fork/search-presets | userPreference.read；非公共分享入口 | 200 [{id,name,conditions}]，按名字排序 |
| POST /api/fork/search-presets | userPreference.update | 201 {id,name,conditions} |
| PATCH /api/fork/search-presets/:id | userPreference.update | 完整{name,conditions}替换，200 {id,name,conditions} |
| DELETE /api/fork/search-presets/:id | userPreference.update | 204，无响应体 |

类型/地点/相机筛选不需要公共 Photon；地点候选优先来自当前账号 search/suggestions。search/places 为地名地理库查询，不等于当前账号图库地点候选，不混用。

## 完整脱敏消息示例

metadata 首屏请求（Content-Type: application/json；Authorization由当前会话注入，不写入示例/日志）：

```json
{"size":60,"withExif":true,"filter":{"type":{"eq":"IMAGE"},"visibility":{"eq":"timeline"},"originalFileName":{"like":"synthetic"}},"orderBy":{"field":"fileCreatedAt","direction":"desc"}}
```

符合当前 SearchResponseDto 的完整空结果响应：

```json
{"albums":{"total":0,"count":0,"items":[],"facets":[]},"assets":{"total":0,"count":0,"items":[],"facets":[],"nextPage":null,"nextCursor":null}}
```

非空 items 按官方 AssetResponseDto 完整解码并映射既有媒体模型，不另外定义一个伪兼容“照片”结构；字段依据 open-api/immich-openapi-specs.json。响应可能包含下一页 token；不要把token解码为客户端offset。

smart 旧式分页首屏请求（不和结构化filter/orderBy/cursor混合）：

```json
{"query":"synthetic beach","type":"IMAGE","visibility":"timeline","size":60,"page":1,"withExif":true}
```

Fork EXIF 条件请求示例，metadata独立执行、不调用CLIP：

```json
{"size":60,"filter":{"iso":{"gte":400},"exposureTime":{"lte":0.008},"orientation":{"eq":"landscape"},"hasAlbums":{"eq":false},"type":{"eq":"IMAGE"}}}
```

创建登记请求：

```json
{"name":"Synthetic landscape","conditions":{"mediaType":"image","orientation":"landscape","albumStatus":"notIn","exifConditions":[{"field":"iso","operator":"gte","value":400}]}}
```

对应成功响应（合成ID）：

```json
{"id":"11111111-1111-4111-8111-111111111111","name":"Synthetic landscape","conditions":{"mediaType":"image","orientation":"landscape","albumStatus":"notIn","exifConditions":[{"field":"iso","operator":"gte","value":400}]}}
```

GET登记返回上述对象数组；PATCH请求仍须包含name和conditions。登记不是可执行任意查询树：拒绝userId、分页、任意SQL、空条件、重复EXIF字段/运算符槽位。名称trim后1–100字符；最多20项EXIF条件，字段为iso/fNumber/exposureTime/focalLength，运算符gt/gte/lt/lte/eq，快门单位为秒、焦距mm。null评分/标签与省略字段不同。

## 分页与过滤不变量

- metadata结构化请求使用不透明nextCursor；后续请求只增加原样cursor，保留原始条件和size，不发送page。当前Fork也支持filter+page，但不将这个兼容例外当成跨版本保证。
- smart旧式查询使用assets.nextPage返回的数字字符串；必须校验有效正整数，不凭返回数量递增。不要将nextPage作为cursor。
- **smart V3 当前明确没有分页**：searchSmartV3只取size，mapResponse两种token均null。不得反复发送page冒充下一页；UI不能把size上限说成全部匹配数量。S2/S3必须验证既有旧式路径能覆盖哪些条件；无法覆盖的smart+EXIF组合需要独立契约方案，不能悄悄改变官方smart行为。
- Fork smart会先抽取EXIF词、优先处理命中相簿目录的文本，再处理中文文本OR，最后才进入CLIP；响应token类型取决于实际路径。没有token就是终页，不能用items.count==size猜测。
- assets.total当前由mapResponse写为本页assets.length，不是全局命中数。界面展示“已加载N项”；若需要总数，独立核实statistics权限和语义。
- 人物/标签集合按既有any规则；不同筛选字段AND。元数据/描述/路径/OCR模式分别映射对应filter字段，不把所有文字都发CLIP。中文OR、目录命中语义在服务端，客户端不复制搜索引擎。
- 日期采用用户所选日历日的本地边界，按Web asLocalTimeISO语义核实序列化，不把本地日界线默默换成UTC零点。不得发送UI日期标签作为ISO时间。
- 新查询、清空、账号/凭据/端点改变递增代际并取消旧任务；请求取消后迟到响应仍必须验证代际，结果/候选/登记都不能写入新账号。分页最多一项在途，按资产ID去重并保留服务器顺序。
- 取消不显示失败提示；断网显示可重试并保留已加载页。失败页原token保留，成功后才前进。防止重复token无限加载；POST搜索是只读，但不自动无界重试。

## 错误、能力与写入边界

400显示条件/版本或smart不可用错误，不伪装空结果；401沿用会话过期；403保留权限拒绝；5xx/超时为可重试失败。不得把服务器原始错误体或查询里的私人路径记入日志。

登记重名409；不存在或其他账号ID更新/删除404。409保留草稿，404刷新列表。新增登记POST响应丢失不能自动重复创建；先重新读取确认。DELETE成功204才移除本地项。

仅对无副作用GET登记探测的404/405/501判为该扩展不可用；401/403/网络/JSON错误不得误判为“不支持”。登记存在不证明所有Fork过滤字段受支持；不认识的扩展不能悄悄丢弃。官方服务器保留标准搜索，Fork条件需可识别能力证据或明确的已验证服务端范围。当前不新增服务端API/迁移。

## 已执行的服务端验收（2026-11-24）

- 镜头跟进：先复现中文/EXIF分支镜头丢失（2失败/40通过），补既有平铺转换后搜索六文件109项、组合筛选HTTP/PG5项通过。九条合成资产增加错误镜头反例；普通中文未指定ISO时低ISO记录仍可返回，不能以额外过滤掩盖镜头正确性。日志`/tmp/remmich-lens-{before,unit,http}.log`。对应客户端草稿PR #5尚待独立CI和与PR #4的新基线合并，服务修复未部署。

- 回收站范围跟进：加入第八条合成已回收资产，先复现默认EXIF搜索混入回收站；修复后相关六文件107项及`native-search-filter.repository.spec.ts`四项HTTP/真实SQL通过，覆盖默认排除、显式包含、回收时间范围及锁定401。旧式转换遵循legacy的withDeleted/离线例外；官方结构化API仍由显式filter选择范围。日志`/tmp/remmich-exif-trash-{before,unit,http}.log`，均为隔离库，未部署生产。

- 新增`native-search-filter.repository.spec.ts`的2项HTTP/真实PG场景通过：七条合成资产记录，每个反例只改变归档、城市、所有者、ISO、收藏或评分之一；`POST /search/smart`仅返回匹配全部条件的本人ID，page终态正确，不调用ML。非提权锁定范围HTTP401。Controller/DTO/Service/Repository/SQL均为实际实现，身份及无关服务为夹具，没有媒体文件或生产数据。运行沿用上述临时依赖medium配置，原始输出`/tmp/remmich-native-search-http.log`。

- EXIF文本解析回归：先复现原实现丢失已选基础平铺字段（1失败/34通过），修复后服务37项、搜索相关六文件104项通过。仅在有效EXIF提取时合并既有地点/相机/人物/日期/收藏/归档/评分转换；普通文字和非法除零表达式仍走原页码路径，锁定内容二次认证与已有数值上下界保留。本次不覆盖所有旧平铺字段到结构化字段的完整等价，也未解决向量V3分页；未部署生产。

- 评分契约新增8项，`search.dto.spec.ts`总12项通过：metadata eq支持null/0/1/5；smart旧式支持null/1/5并保留page，拒绝0，省略rating不会补null。客户端本地0f3a005用文档支持的生成器类型替换保留null，尚待Swift/CI；未评分smart不需要新服务端API，0/其他高级条件组合仍需可靠分页方案。

- 临时依赖环境下，原搜索service/controller、搜索DTO、保存条件DTO、filter/cursor六个测试文件共91项通过。使用`/tmp/remmich-search-unit.config.mjs`保留原unit配置及上述两包映射，没有继承PG全局夹具；原始输出`/tmp/remmich-search-unit.log`。这是服务逻辑/HTTP控制器边界回归，不是完整应用或真机验收。

- `server/src/dtos/search-preset.dto.spec.ts`：12项通过，验证地点、日历日、null/缺省、EXIF上下界与非法条件拒绝。
- `server/test/medium/specs/repositories/search-preset.repository.spec.ts`：2个HTTP/真实PG场景通过。新增国家/省州/城市、null、EXIF上下界的POST→GET→独立Repository读取往返断言；覆盖跨账号GET不泄露、PATCH/DELETE404、自有更新200/删除204、创建与改名重名409、冲突后原项不变。
- 使用原medium globalSetup新建Testcontainers PG14/VectorChord0.4.3及随机测试数据库，迁移只运行在新测试容器；没有连接生产。身份通过现有AuthService夹具注入，实际Controller/Guard/DTO/Service/Repository和HTTP状态码参与测试，但不覆盖真实登录/会话数据库或完整生产应用启动。
- 共享node_modules仍是旧依赖：原入口先因react-email5无导出失败，随后发现缺少@simplewebauthn/server。本次在`/tmp/remmich-search-test-dependencies`安装源码要求的react-email6.0.0和@simplewebauthn/server14.0.3，临时Vite配置只重定向这两个导入，保留原globalSetup；未修改共享依赖。实际执行配置`/tmp/remmich-search-medium.config.mjs`，原始输出`/tmp/remmich-search-medium.log`。这不证明完整仓库依赖或生产构建已修复。
- 目标测试文件ESLint严格检查和Prettier基础选项检查通过；完整Prettier插件入口仍缺@ianvs/prettier-plugin-sort-imports。客户端ca271bb编译已通过，CI45336010250仍在运行API/app测试；本地国家/省州7e4714e待独立CI。

正常依赖完整时，在server目录使用仓库标准入口即可复跑（仅建立隔离测试库）：

```sh
# 启动原medium夹具；测试容器独立于生产，身份由合成夹具提供。
./node_modules/.bin/vitest run --config test/vitest.config.medium.mjs test/medium/specs/repositories/search-preset.repository.spec.ts
```

## CI验收场景

| 编号 | 合成场景 | 必须证明 |
|---|---|---|
| Q01 | 空白/首次进入 | 无FixtureAsset、无私人数据、说明与筛选入口 |
| Q02 | metadata首屏与空结果 | 准确POST/鉴权/请求体，真实媒体映射及空态 |
| Q03 | metadata续页与重复项 | cursor原样、顺序稳定、ID去重、只一个分页任务 |
| Q04 | smart旧式/V3/中文目录 | nextPage与nextCursor分别处理、无token不假分页 |
| Q05 | 快速搜索A→B且A迟到 | 只有B发布；取消不弹错 |
| Q06 | 账户/端点/凭据切换 | 旧结果、候选、登记全部失效 |
| Q07 | 人物/地点/相机/类型/日期 | UUID与字段映射、日界线、nil与空集合语义 |
| Q08 | 断网/401/403/400/500 | 错误区分、已加载页保留、失败token可重试 |
| Q09 | EXIF/媒体分类/方向/入簿 | 正确映射、单位、组合条件不丢失 |
| Q10 | 保存/修改/删除/复用 | POST201/PATCH200/DELETE204、字段完整、409草稿保留 |
| Q11 | 标准服务端缺Fork | 404等能力降级；403/网络失败不误判 |
| Q12 | iPhone/iPad截图与交互 | 原生布局、旋转、键盘遮挡与结果打开查看器 |

单元/URLProtocol测试可跑CI；Q12需合成数据UI测试设施，当前未建立。真实媒体上传、后台行为与真机性能不由这些测试替代。

## 本轮验证与未完成项

- 重新核实客户端0af1897远端dev一致，Build45317784262与Tests45318759645成功；这只证明旧版客户端，不能为新搜索背书。
- 当前NAS以本工作区源码和现有共享依赖运行search.dto/search-cursor/search-filter，27项通过。
- search.service与search.controller测试加载失败：react-email包入口无法解析，0项执行；未将其记为通过。当前工作区仅复用依赖目录软链，没有修改原工作区源码或依赖。
- 尚未写入Swift搜索、尚无新搜索CI、无真实HTTP隔离联调；所有S1–S4保持未完成。Mac端会话当前不可用，按用户新授权在NAS实现并交CI验证。

源码依据：server/src/controllers/search.controller.ts、search-preset.controller.ts；dtos/search.dto.ts、search-preset.dto.ts；services/search.service.ts、search-preset.service.ts；repositories/search-preset.repository.ts；web/src/lib/managers/search-manager.svelte.ts、utils/search-presets.ts；clients/remmich/AppShellView/SearchView/ImmichClient/ImmichTimelineRepository。
