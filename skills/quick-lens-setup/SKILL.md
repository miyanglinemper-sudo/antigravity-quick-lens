---
name: quick-lens-setup
description: Install, configure, switch API providers (DeepSeek, Gemini, OpenAI, Anthropic, Ollama, custom adapters), or troubleshoot the Antigravity Quick Lens plugin.
---

# Antigravity Quick Lens Setup & Provider Guide

Use this skill when the user asks to configure, switch API providers, write a custom adapter, or troubleshoot **Antigravity Quick Lens**.

## Architecture Overview
- **Inline Selection Toolbar**: Adds `✦ 极速解释 ▾` and smart-visibility `译` buttons directly next to the native `Side Question` / `Ask /btw` selection bar.
- **Quick Explain**: Reuses Antigravity's native side-question thread with 3 concise styles (`concise`, `analogy`, `deep`) so answers remain fast and context-aware.
- **Quick Tech Translate**: Renders a 0-reflow fixed floating popover powered by pluggable API providers in `src/providers.cjs`, with automatic `snake_case`/`camelCase` identifier splitting and a 1500-entry local LRU glossary cache.
- **Scroll-Anchor Stabilizer**: Locks the selected range or 30% reading baseline during right-sidebar open/close reflows.

## Configuration File
Personal credentials and preferences live strictly outside the plugin source in:
- `~/.gemini/config/quick_lens.json`
- Local glossary cache: `~/.gemini/config/quick_lens_cache.json`

Never commit real API keys into any repository file.

## Supported Protocols (`translate.protocol`)
1. `openai-compatible` — DeepSeek, OpenAI, SiliconFlow, OpenRouter, Ollama, vLLM, LM Studio, or any OpenAI-compatible proxy.
2. `gemini` — Google Gemini REST API (`x-goog-api-key` header + JSON response mode).
3. `anthropic` — Anthropic Messages API (`x-api-key` + `anthropic-version`).
4. `custom-adapter` — Point `translate.customAdapterPath` to a local `.cjs` module exporting `async function translate({ text, tokens, context, config, systemPrompt, userPrompt })`.

## CLI Maintenance
Run from the plugin repository root:
```bash
python install.py status
python install.py install
python install.py uninstall
```
After `install` or `uninstall`, fully quit and relaunch Antigravity so Electron main/preload hooks take effect.
