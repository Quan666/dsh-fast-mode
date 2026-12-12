# DSH Fast Mode

[简体中文](README.md) · English

Toggle **OpenAI (Codex) and Claude Fast mode** in DeepSeek Harness without switching models or lowering reasoning effort.

<p align="center"><img src="docs/fast-mode.webp" width="320" alt="Purple lightning bolt next to GPT-6.3 Astra with reasoning effort still set to Medium"></p>

Click the lightning bolt next to the model name. A gray outline means off; a solid purple bolt means on. The change applies to the next request. Fast starts off and is remembered separately for each conversation, provider, and model.

## Install

1. [Download the latest stable ZIP](https://github.com/Quan666/dsh-fast-mode/releases/latest/download/dsh-fast-mode.zip) and extract it to a permanent location. No build step is needed. If no stable release is available yet, [download the main branch ZIP](https://github.com/Quan666/dsh-fast-mode/archive/refs/heads/main.zip).
2. In DeepSeek Harness, open **Plugins → Add plugin**. Select the local directory containing `package.json` and enable the plugin.
3. Choose a supported model and click the bolt or enter `/fast on`.

Installation was verified on DSH Desktop `0.3.0-alpha.1`. The plugin uses internal `pi-ai` adapter interfaces that may change between DSH versions.

## Supported routes

| Fast mode | Example model IDs | Protocol | Request field |
| --- | --- | --- | --- |
| [OpenAI / Codex](https://learn.chatgpt.com/docs/agent-configuration/speed) | `gpt-6.3-astra`, `gpt-6.2-sol` | Responses, Codex Responses, Chat Completions | `service_tier: "priority"` |
| [Anthropic / Claude](https://platform.claude.com/docs/en/build-with-claude/fast-mode) | `claude-opus-5-5`, `claude-opus-5`, `claude-fable-5-2` | Anthropic Messages | `speed: "fast"` |

The bolt appears only when both the model ID and protocol match [the supported routes](speed.js). With CLIProxyAPI or another gateway, check that the gateway forwards the field. Custom aliases may prevent detection. Claude over an OpenAI-compatible endpoint is not supported.

> [!IMPORTANT]
> Purple means Fast is selected, not that the provider granted it. Fast may cost more. Claude uses separate prompt caches at standard and fast speeds. Turning Fast off stops adding the field without overriding gateway defaults.

## Commands

Use `/fast` to toggle, `/fast on` or `/fast off` to set a preference, and `/fast status` to check it. `requested` means unconfirmed, `confirmed` means the provider reported fast service, `standard` means it reported standard speed, and `cooldown` means a temporary fallback. If the gateway or SDK omits speed metadata, check the provider’s usage records.

[Report an issue](https://github.com/Quan666/dsh-fast-mode/issues/new) with your DSH version, model ID, protocol, and `/fast status` output. Omit credentials and request headers.
