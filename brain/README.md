# 本地决策模型

游戏使用 Qwen2.5-1.5B-Instruct 的官方 GGUF 量化权重和 llama.cpp 的 Windows x64 CPU 版。推理只在本机进行，无需配置 API 密钥。模型仅生成受约束的文本，由游戏服务器校验并将其转换成游戏规则。移动、碰撞、受击和技能时序继续由游戏处理。

## 安装与验证

在 Windows x64 的项目根目录运行以下命令。本机用 Node.js 22.17.0、系统自带的 curl.exe 和 tar.exe 完成验证。

```powershell
node brain/install.mjs
node brain/smoke.mjs
```

首次安装从 GitHub 和 Hugging Face 下载约 1.14 GB 文件，建议预留 1.5 GB 空间。脚本不修改系统配置。已安装时会在本地校验运行库和权重，无需重新下载。若下载中断，可重复执行安装命令。未通过 SHA-256 校验时，先移走报错的文件再重试。

完整游戏启动时会自动尝试加载已安装的模型。若想单独运行推理服务，可用 `node brain/start.mjs`，按 Ctrl+C 退出。已有同名模型运行时会复用现有服务，退出复用方不会中断已有服务。模型进程仅绑定 `127.0.0.1:18765`，禁用 Web UI、工具和远程访问，不要将端口映射至公网。

服务提供 `GET /health`、`GET /v1/models` 和 `POST /v1/chat/completions`。模型别名为 `qwen2.5-1.5b`，上下文长度为 2048 tokens，单并发。可使用 JSON Schema 或 GBNF 约束输出，具体示例见 [smoke.mjs](./smoke.mjs) 和 [llama.cpp 接口说明](https://github.com/ggml-org/llama.cpp/blob/b12977/tools/server/README.md)。

## 验证范围

2026 年 12 月 12 日在 AMD Ryzen 7 H 255、16 GB 内存的 Windows 环境下，从启动程序到模型就绪约 2.16 秒。复用服务执行 `node brain/smoke.mjs`，冲刺、贴墙和静止的三条独立输入分别生成了 dash、wall 和 idle。该次输出均为 17 tokens，耗时依次约 2.99、3.12、2.54 秒。该检查只验证本地推理、格式约束和简单行为区分。实际游戏的提示词和机器负载会影响延迟及策略质量。

## 来源与许可

| 文件 | 来源及版本 | 许可 |
| --- | --- | --- |
| qwen2.5-1.5b-instruct-q4_k_m.gguf | [Qwen 官方模型库](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/tree/91cad51170dc346986eccefdc2dd33a9da36ead9)，1,117,320,736 字节 | [Apache 2.0](./LICENSE-Qwen.txt) |
| llama-b12977-bin-win-cpu-x64.zip | [ggml-org 官方发布包](https://github.com/ggml-org/llama.cpp/releases/tag/b12977)，25,598,865 字节 | [MIT](./LICENSE-llama.cpp.txt)，解压包内另有 LICENSE-LLVM-OpenMP |

安装脚本固定的两个 SHA-256 分别来自 Hugging Face LFS 元数据和 GitHub 发布资产摘要。本机下载后两者均匹配。安装器另对完整解压文件集复核摘要。

```text
6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e  qwen2.5-1.5b-instruct-q4_k_m.gguf
1c61e1b217253870cd32b1f8b066c8d9873776b30a3f26720f33468361dd78f8  llama-b12977-bin-win-cpu-x64.zip
```
