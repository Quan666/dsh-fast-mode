<p align="center"><img src="icon.svg" width="64" alt=""></p>

<h1 align="center">DSH Fast Mode</h1>

<p align="center">在 DeepSeek Harness 里，一键切换 <strong>OpenAI（Codex）和 Claude 的 Fast 模式</strong>。</p>

<p align="center">
  <a href="https://github.com/Quan666/dsh-fast-mode/releases"><img alt="GitHub Releases" src="https://img.shields.io/badge/GitHub-Releases-8954ed"></a>
  <a href="https://github.com/deepseek-ai/deepseek-harness"><img alt="DSH 0.3.0-alpha.1" src="https://img.shields.io/badge/DSH-0.3.0--alpha.1-4169e1"></a>
</p>

<p align="center">简体中文 · <a href="README.en.md">English</a> · <a href="#安装">安装</a> · <a href="#支持范围">支持范围</a></p>

<p align="center"><img src="docs/fast-mode.webp" width="320" alt="输入框底部的紫色闪电表示 Fast 已开启，右侧推理强度仍为 Medium"></p>

点击模型名称左侧的闪电，**灰色空心表示关闭，紫色实心表示开启**。下次请求就会使用新设置，无需切换模型或调整推理强度。比如图中的 `Medium`，打开 Fast 后仍然是 `Medium`。

开关默认关闭，按**会话、服务商和模型**分别记忆。在同一对话里为 GPT 开启 Fast，切到 Claude 时不会跟着开启；切回原来的 GPT，之前的选择仍然保留。

## 安装

1. [下载最新稳定版 ZIP](https://github.com/Quan666/dsh-fast-mode/releases/latest/download/dsh-fast-mode.zip)，解压到准备长期保留的位置，无需编译。若尚未发布稳定版，可[下载主分支源码 ZIP](https://github.com/Quan666/dsh-fast-mode/archive/refs/heads/main.zip)。
2. 在 DeepSeek Harness 中打开 **插件 → 添加插件**，选择本地目录，指向包含 `package.json` 的文件夹并启用插件。
3. 在对话里选择下表支持的模型，点击闪电，或输入 `/fast on`。

已在 DSH 桌面版 `0.3.0-alpha.1` 上安装验证。插件依赖 DSH 的 `pi-ai` 适配器内部接口，升级 DSH 后可能需要同步更新插件。

## 支持范围

插件同时检查模型 ID 和请求协议。下表列出可识别的示例，实际可用性取决于上游账号。

| Fast 模式 | 模型 ID 示例 | DSH 请求协议 | 开启时添加的参数 |
| --- | --- | --- | --- |
| [OpenAI / Codex](https://learn.chatgpt.com/docs/agent-configuration/speed) | `gpt-6.3-astra`、`gpt-6.2-sol` | Responses、Codex Responses、Chat Completions | `service_tier: "priority"` |
| [Anthropic / Claude](https://platform.claude.com/docs/en/build-with-claude/fast-mode) | `claude-opus-5-5`、`claude-opus-5`、`claude-fable-5-2` | Anthropic Messages | `speed: "fast"` |

**使用 CLIProxyAPI 等代理时**，请确认代理会转发对应参数。Claude 需要使用 Anthropic Messages；如果把 Claude 接到 OpenAI 兼容接口，插件会隐藏闪电。自定义模型别名也可能影响识别。完整匹配规则见 [speed.js](speed.js)。

> [!IMPORTANT]
> 紫色闪电表示你选择了 Fast，不保证上游实际加速。Fast 可能额外计费，且 Claude 的标准与快速模式不共享提示缓存。关闭后，插件停止添加加速参数，但不会覆盖代理自己的默认设置。

## 斜杠命令

| 命令 | 作用 |
| --- | --- |
| `/fast` | 切换当前模型的 Fast 开关 |
| `/fast on` | 开启 |
| `/fast off` | 关闭 |
| `/fast status` | 查看开关和最近一次可用的上游反馈 |

`requested` 表示已选择 Fast 但尚未确认，`confirmed` 表示上游确认加速，`standard` 表示上游使用了标准速度，`cooldown` 表示暂时回退到标准速度。部分代理或 SDK 不返回速度信息，此时请以服务商的用量记录为准。

遇到问题？[提交 Issue](https://github.com/Quan666/dsh-fast-mode/issues/new) 时请附上 DSH 版本、模型 ID、协议和 `/fast status` 的结果。请勿粘贴 API Key 或完整请求头。
