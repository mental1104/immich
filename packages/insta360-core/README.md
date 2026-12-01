# Insta360 媒体核心：首轮迭代

首轮提供不依赖 Immich 的 C++20 投影核心，以及 Immich Web 的 MP4/INSV 全景入口。当前不是完整的 Insta360 格式 SDK。

## 显示与交互

MP4、INSV 右上角的「全景」按钮切换显示模式。明确标记 EQUIRECTANGULAR 的视频默认进入全景；缺少标记时，来源为 Arashi Vision 或 Insta360、型号以 Insta360 开头且尺寸为正的完整 2:1 MP4，也默认进入全景。这是受限的导出规格推断，不是内容识别；显式其他投影优先，普通来源的 2:1 视频不自动进入全景。实际播放 ID 不同的 Live Photo 不借用照片信息推断。

全景模式复用全景照片的 PhotoSphereViewerAdapter：鼠标或单指拖动观看方向、滚轮缩放；画面是正常平面透视视口，fisheye=false，不显示外部球体或小行星效果。输入须为已经拼接的完整等距柱状全景，双鱼眼不能直接作为此类输入。模式切换会重新创建播放器，当前不保留播放进度。

INSV 的 MIME 为 video/mp4，已有资产复用同一播放接口，优先读取转码文件，否则读取原片。MIME 相同不表示已拼接：INSV 只有显式等距柱状投影时自动进入全景，也支持手动切换；不能只凭扩展名或 2:1 尺寸推断。当前服务端仍暂停 INSV 外部库导入和元数据提取，本轮未解除这些限制；实际播放还取决于视频编码与浏览器能力。

## C++ 核心

`include/insta360/projection.hpp` 将平面视口坐标映射到等距柱状全景 UV。输入为弧度制 yaw、pitch、水平 FOV 和视口宽高比；输出可用于 CPU 重采样或 GPU 纹理采样。该核心不读取文件、不解码、不修改原片。目前 Web 仍使用上游 JavaScript 播放器，没有调用 C++ 核心。

选择 C++ 是为了后续对接原生媒体库，并通过 C ABI 接到 Swift、Kotlin/JNI 或服务端。C ABI、平台绑定和移动端构建尚未实现。当前 CMake 接口库可独立编译，测试需要 GoogleTest。

Insta360 Studio 的[关键帧说明](https://onlinemanual.insta360.com/studio/en-us/operation-guide/edit-function/keyframe)将 2:1 标为 360° Panorama；本轮结合设备来源将其用作缺失投影标记时的默认规则。

## 后续范围

1. 用合成全景视频完成浏览器拖拽和播放验收，并补上切换时进度保持。
2. 从完整等距柱状图像实现平面图片导出，再接入视频解码、重采样和编码，保留音轨与时间戳。
3. 独立实现 INSP/INSV 的容器、校准和陀螺仪数据读取，明确支持的机型和文件版本；双鱼眼拼接与防抖分别验证。不能以改扩展名替代解析。
4. 建立移动端 C ABI 绑定和服务端调用，再验证相同视角参数下的导出一致性。

官方已有 [Media SDK 文档](https://insta360develop.github.io/Insta360-Developer_Docs/en/x/desktop/media/)与[平台说明](https://onlinemanual.insta360.com/developer/en-us/resource/sdk)。是否接入官方二进制，须进一步核实授权、分发和硬件要求；本轮没有引入官方 SDK。

## 已执行验证与限制

- 隔离容器 GCC 13.3、CMake、GoogleTest 1.14：3 项投影测试通过，覆盖中心与转向、接缝、FOV、无效参数。
- 相同 TypeScript 源码副本在独立 Vitest 配置下：7 项模式选择测试通过，覆盖投影标记、Insta360 2:1 导出默认入口、普通与重构图视频排除、手动双向切换、跨资源隔离和 INSV 的默认与手动入口。
- Web 生产构建、标准 Prettier、定向 ESLint 通过。两项生产构建浏览器验收通过：合成 MP4 默认全景、拖拽改变渲染画面、切回普通播放，以及显式全景 INSV 的进入和退出。INSV 场景使用合成 MP4 字节模拟已有可解码播放响应，不代表原始 INSV 拼接验收。
- 初次检查受共享依赖和生成类型路径影响；发布前改用已验证的独立构建依赖。通过仓库外的配置将 rootDirs 与类型入口指向本 worktree 的生成类型，完整 TypeScript 检查通过，未改产品 tsconfig。ESLint 的 Tailwind 入口也在仓库外指定到已有完整主题。
- 手机真机、原始 INSP/INSV 解析、拼接与导出未验证。未修改 API、数据库迁移、官方移动端或 CI。
