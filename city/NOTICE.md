# 权限争夺战 · ROOT OVERRIDE

《失控之城》使用单独生成的主视觉和城市背景，提示词随静态资源存放在 art/credits.md。新版本使用 Noto Sans SC 及 Barlow Condensed 的 OFL 字体子集。Web 版见 fonts/，Win64 版见 city/dist/fonts/。以下组件说明按对应发行包的实际内容适用。

本项目公开游戏源码、素材与可执行发行包，供下载游玩和查阅。项目作者未为自有代码、画面或音乐授予通用开源许可。涉及第三方资源的部分各自遵循随附许可。各版本所含组件不同。

- 游戏标题、场景与主视觉使用图像生成工具创作。动态角色、战场判定和效果由项目代码绘制，配乐与音效由 Web Audio 实时合成。美术设计记录见仓库内的 [docs/art-direction.md](https://github.com/xingchenyd/root-override/blob/main/docs/art-direction.md)。
- Ma Shan Zheng、Noto Serif SC、Barlow Condensed 的子集按 SIL Open Font License 1.1 分发。来源、变更及许可见字体目录的 README 和 OFL 文本。Web 版位于 `fonts/`，源码位于 `public/fonts/`。
- 两个 Windows 便携包都包含 Node.js，许可及依赖声明见 `runtime/LICENSE-Node.txt`。
- 完整 Windows 包包含 Qwen2.5-1.5B-Instruct GGUF 官方量化权重、llama.cpp 及其 CPU 运行库。来源及版本见 [brain/README.md](https://github.com/xingchenyd/root-override/blob/main/brain/README.md)，随包提供 `brain/LICENSE-Qwen.txt`、`brain/LICENSE-llama.cpp.txt` 与 `brain/runtime/LICENSE-*`。轻量版仅提供可选下载脚本。
- 构建与浏览器测试所用的 esbuild、playwright-core 作为开发依赖单独安装，版本由 package-lock.json 固定。
