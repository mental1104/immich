# Remmich 跨阶段并行维护

2026-11-24，用户明确要求阶段2备份、3 iPad/可视编辑、4照片/相簿管理、5浏览/组织并行。这覆盖此前“搜索验收结束后才开始后续开发”的顺序限制；搜索继续验收，后续开发不等待它结束。总目标、原片安全和生产边界不变。

| 方向 | 执行者 / 独立客户端分支 | 当前交付切片 | 文件边界 |
| --- | --- | --- | --- |
| 备份可靠性 | root / codex/feature-backup-reliability | 持久队列、取消、重试与账号隔离；先检查已有Live Photo/原片语义 | PhotoBackupView、新Backup目录；共享LibraryMutationClient和总集成由root负责 |
| iPad与可视编辑 | ipad_visual_editing / codex/feature-ipad-visual-editing | 实图预览、拖拽裁剪、旋转/镜像、前后对照和iPad布局 | 独占AssetManagementView、新Editing目录；MediaLibraryController仅增加专用未编辑预览请求 |
| 照片与相簿管理 | photo_album_management / codex/feature-photo-album-management | 真实相簿成员批量操作、部分结果和封面 | AlbumManagementView、新Batch/Domain Management目录；不改编辑页或共享客户端 |
| 浏览与组织 | browsing_organization / codex/feature-browsing-organization | 随机照片、本人待整理相簿入口及真实读取 | Library集合导航/页面、新Organization目录；SDK/Repository只改明确随机和fresh管理读取 |

四个worktree均位于 `/volume2/code/worktrees/immich-nas-dev/remmich-parallel-{backup,editor,management,organization}`，起点为已推送搜索PR7头364a54f。各路只提交自身分支，不自行推送、开CI、合dev或部署。root统一处理共享入口、契约和串行macOS CI；父gitlink只指向已推送、验证的客户端dev。

共享契约已在客户端root分支提交4a01d68：ManagedAsset可选projectionType/updatedAt/checksum与EXIF orientation，官方PATCH相簿改名/封面，精确写状态和成员ID/恢复计数确认。已写离线契约，格式/diff通过，Swift执行未验证。编辑/管理分支按同一提交引入，不能各自重写共享通道。

接口集成约定：root在AssetViewerView给编辑入口传media/previewRevision，在AlbumsView给管理入口传source/media；管理定义ManagementTimelineProviding窄协议，organization在原Repository实现绑定原代际的前台fresh timeline reader，root最终声明conformance。fresh读取不能复用已完成GET缓存，每次发请求前后都检查原账号/端点代际。随机每批最多60、刷新重抽，无服务端游标时不伪造全库续页；待整理严格复用本人customGroupName.trim等于“待整理”的相簿规则。

搜索PR7首轮CI45365856977编译测试包失败，定位到新增HTTP fixture Task的Swift6 sending捕获；App编译已过，API/app/UI未执行。root以b26fa53显式Sendable快照捕获修复并推送，当前活动CI45367778128，不能提前记通过。父gitlink仍为完整受测a521360；本轮四个方向的代码不能使用此前搜索成功替代各自验证。

禁止生产部署/迁移、私人媒体测试、永久删除/覆盖原片或清理手机空间；不适配XS。各方向完整目标保持，当前切片交付后继续本方向下一项，不将已写代码或局部格式检查当阶段完成。
