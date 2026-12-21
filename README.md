# 冬夜星信 · NOËL LETTER

用原生 HTML / CSS / JavaScript 写成的粒子圣诞树与可定制冬日贺卡。没有框架、外部字体、图片素材或音频文件：纸雕信封、贺卡、WebGL2 星树、原创八音盒、编辑器、照片挂饰和离线导出都在本仓库内，由纯代码实现。

## 文件与入口

```text
博客圣诞树/                      ← 上传到个人网站的部署文件夹
  index.html                     内联样式、模板与启动壳；外链一个哈希 JS
  assets/app.<hash>.js           全部运行时（单文件，defer，内容哈希）
  assets/tree-worker.<hash>.js   粒子几何 Worker（同源、按需加载、内容哈希）
  assets/favicon.svg
index.html                       根目录离线单文件版（数据、运行时、Worker 全内联）
src/                             可维护源文件（不参与部署）
scripts/build.mjs                一次构建双目标（Node 22+）
package.json                     仅保留 npm run build
```

日常体验直接用浏览器打开根目录的 [index.html](index.html)；要部署到个人网站，只需上传 **`博客圣诞树/` 整个文件夹的内容**。

## 功能

- **完整故事**：火漆信封 → 翻开四套纯 SVG/CSS 纸雕贺卡之一 → 读信 → 贺卡化成光粒 → 点亮粒子星树；随时可跳过、回看、重播或清屏。
- **粒子星树**：28,000 枚枝簇星尘，加上灯带、灯球、树顶星/心、飘雪、地面回光与约 4 万枚总粒子；GLSL 完成夜空调色、雾、极光与泛光。三套原创配色：霜蓝极夜、松绿香槟、莓紫极光。
- **原创八音盒（默认开启）**：两首完全原创、纯 Web Audio 实时合成的曲目，均可循环、静音和调音量：
  - **初雪 / First Snow**：D 大调六拍摇篮曲，默认曲目。
  - **星河 / Starlight**：G 大调三拍子小夜曲。
  - 新访客默认启用「初雪」；浏览器不允许无交互自动出声，所以首次真实点击或按键后即开始播放（进入星树时自动衔接，无需另点音乐按钮）。编辑器「场景 → 原创八音盒」可选曲目与音量，右上角音乐按钮一键静音/恢复；暂停、离开、隐藏页面自动停奏。全部乐曲都在代码内，没有音频素材。
- **实时定制**：收件人、标题、正文、落款、日期、封面；树大小、亮度、灯数、柔光、灯带、灯色、树顶、自动旋转；天空、天气、浓度、风向、速度、薄雾；最多 6 张本地照片（自动压缩成 720 × 720 JPEG，可配小字、排序、移除，点击放大）。照片只留在浏览器里。
- **画质档**：自动 / 流畅 / 精致。自动档先降内部粒子与背景分辨率、再降粒子密度，带迟滞避免来回抖动。
- **交互与无障碍**：拖拽、单指滑动、滚轮/双指缩放、方向键、`Home`/双击复位；`Esc` 退出清屏、关闭弹窗与编辑器；`prefers-reduced-motion` 下减少自动动画；焦点环、`aria-pressed`、状态播报、对话框与抽屉焦点管理完整。
- **四种离线导出**：赠送版 HTML（收件人从信封开始，可离线打开）、可编辑版 HTML（打开即进入星树和编辑器）、1800 × 2400 星树海报 PNG（完整树形离屏合成正文、落款与照片）、配置 JSON（可重新导入）。草稿保存在主入口当前浏览器中。
- **兼容与降级**：WebGL2 不可用或上下文丢失无法恢复时自动切到 Canvas 2D 星树；不支持的浏览器仍可编辑、导出；旧版只含 `audio.enabled` 的配置自动迁移为「初雪」、音量 55。

## 性能设计

“100 倍”是按 **主线程阻塞/切换耗时** 计的实测目标，不是说画面帧率能到 6000 fps（60/120 Hz 屏幕与合成器本身有上限）。本机同一套无头 Edge（SwiftShader 软件 WebGL）基线对比：

| 指标 | 优化前 | 优化后 |
| --- | --- | --- |
| 切换树配色：主线程 `applyPreset`（12 次中位数） | 27.8 ms | **0.10 ms（约 278×）** |
| 仅切换配色的渲染路径 `renderer.setConfig`（中位数） | 25.6 ms | 0.00 ms（计时分辨率内） |
| 粒子几何 `generateGeometry`（Node 微基准，一套配色） | 129–131 ms | 主线程 0 ms，移入 Worker 预生成三套配色并缓存 |
| 暂停 1 秒内的渲染帧回调 | 12 次 | **0 次** |
| `DOMContentLoaded`（同机 file:// 基准） | 526 ms | 169 ms（约 3.1×） |
| 回访 HTML（gzip） | 每次 71.8 KB | 27.4 KB，其余哈希资源走长缓存 |

实现要点：

- **几何只算一次**：Worker 为当前种子预生成三套配色缓冲并转移给主线程；切换配色只切换 VAO 指针（0 重建、0 重传），只有改变随机种子才重新请求 Worker。无 Worker 环境自动退化为分片空闲生成。
- **启动解耦**：首帧后才启动 Worker 与渲染器；内联启动壳先显示信封画面，主脚本 `defer` 并行加载；Web 版首屏只有 HTML + 一个哈希 JS + 按需加载的 Worker，避免 HTTP/1.1 下多模块往返。
- **WebGL 预算**：合成画布维持设备清晰度；粒子 FBO 使用独立像素预算（DPR 2 的 1440 × 900 屏幕下约为 1789 × 1118，而不是 2880 × 1800）；夜空/星点/极光/薄雾改到半分辨率背景 FBO，约 30 Hz 更新并复用（全屏噪声像素约为旧版的 1/8）；Bloom 在低分辨率纹理上计算。
- **按需停帧**：暂停或减少动态效果的空闲状态、以及星树离开视口/页面隐藏时停止 `requestAnimationFrame`；输入、尺寸或配置变化只按需重绘。音频调度与上下文共用活动状态，暂停即挂起。
- **2D 降级**：Worker 几何；背景渐变、地平线、月光与雾缓存到离屏 Canvas，每帧只叠星星与变化层；同样支持空闲停帧、快照与导出。
- 优化后的 Web 构建约：HTML 27.4 KB + JS 51.0 KB + Worker 8.1 KB（gzip），合计约 86.6 KB；相比旧单文件含更多功能，首访体积略增，但首帧更早显示、后续切换与暂停不再阻塞或耗电，回访只重新验证 27.4 KB 的 HTML，其余哈希资源缓存命中。最终部署应开启 Caddy 压缩与长缓存头（见下）。

以上是同一开发机/软件渲染基准的实测中位数，不是所有硬件或真实 GPU 的帧率保证；真机帧率仍取决于设备，画质自动档会按帧耗时降载。

## 部署到个人网站

`博客圣诞树/` 可以放在任意静态空间或子路径，例如 `https://你的域名/christmas-tree/`，**不要覆盖服务器上已有的 DeepSeek Harness 根路径**。

1. 运行 `npm run build`（Node.js 22+，无第三方依赖），生成根 `index.html` 和更新后的 `博客圣诞树/`。
2. 把 `博客圣诞树/` 内的 `index.html` 与 `assets/` 上传到静态子目录（文件名自动带内容哈希，旧文件可整目录替换）。
3. 国内服务器建议使用已备案域名和有效 TLS 证书。当前以 IP + 非标准端口访问时是自签证书与 HTTP/1.1；启用域名后可由 Caddy 提供 HTTP/2 或 HTTP/3。Web 版使用相对路径，并允许同源读取自身脚本用于生成离线赠礼 HTML（CSP 为 `script-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self'`，没有第三方连接）。
4. 网站版与根单文件版的全部导出都在浏览器本地完成，不上传照片或文字；若把 Web 版目录直接拷到 `file://` 双击，导出会提示改用根目录单文件版（根单文件版无此限制）。

只读探测发现当前服务器是 Caddy，HTML 已启用 gzip，现有带哈希资源仅返回 `no-cache` + ETag；部署时可在 Caddy 中为独立子路径增加长缓存。以下只是示例，**未改动服务器配置**，请按实际域名和目录调整：

```caddyfile
example.com {
    encode zstd gzip

    handle_path /christmas-tree/* {
        root * /var/www/christmas-tree
        file_server

        @hashed path /assets/*
        header @hashed Cache-Control "public, max-age=31536000, immutable"

        @entry path / /index.html
        header @entry Cache-Control "no-cache"
    }
}
```

说明：`handle_path` 会剥掉 `/christmas-tree/` 前缀，所以 `root` 指向包含 `index.html` 与 `assets/` 的目录。仓库不包含任何服务器凭据；若管理密码曾在聊天中明文出现，建议部署前更换。

## 重新构建与兼容

```powershell
npm run build
```

- 源文件位于 `src/`：`styles/base.css · story.css · workspace.css`；`js/` 按 `core → tree-common → geometry-provider → tree-gl / tree-2d → audio → story → editor → exporter → main` 组织，Worker 由 `tree-common.js + geometry-worker.js` 生成。
- 根目录 `index.html` 保留为离线单文件版，内容与网站版同步；网站版 `博客圣诞树/assets/` 里的哈希文件名会在内容变化时更新。
- 支持近年的桌面与手机 Chrome / Edge / Safari / Firefox；完整视觉需要 WebGL2，音频需要 Web Audio；WebGL2 不可用或上下文丢失无法恢复时自动回退到 2D 星树。
- 导出的 HTML 同样内联运行时、样式与 Worker，带 `worker-src blob:` CSP，无网络请求；离线单文件版与网站版均可导出。

## 原创说明

本项目的代码、文案、封面插画、纸雕样式、海报排版、八音盒旋律与所有视觉资产均为独立实现，**未复用参考作品的源码、图片、字体、音频或照片**。交互方向与「可定制纸雕贺卡 + 粒子圣诞树」的体验参考了 GateTiou 的视频及在线作品：

- 视频：<https://www.bilibili.com/video/BV11JkyzxE23/>
- 在线作品：<https://www.bilibili.com/toy/ODVlZ13grtV5rQkb/index.html> · 代码仓库：<https://github.com/SteinaGate/dear-you>

若用于公开活动或商业场景，请自行确认文案、照片、音乐和视觉用途的授权与合规性。
