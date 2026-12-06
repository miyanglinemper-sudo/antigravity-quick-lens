# Antigravity Quick Lens

> **划词极速解释 · 程序员技术词典悬浮翻译（多 API 可插拔）· 侧栏展开阅读位置锚定**
>
> A lightweight, zero-reflow reading & learning enhancement plugin for **Antigravity**.

---

## 核心特性

### 1. 划词浮条并排「✦ 极速解释 ▾」（无需右键）
- 框选任意技术概念或段落后，直接在原生划词胶囊 `Side Question / 侧边提问` 右侧并排出现 **`✦ 极速解释 ▾`**（同时兼容右键菜单）。
- **零额外 API Key**：直接复用 Antigravity 原生侧边提问链路，完整共享当前对话上下文，支持解释后继续追问。
- **三档轻量风格（不拖慢生成速度）**：点击右侧 `▾` 一键切换并自动持久化：
  - **极简速览（默认·最快）**：限定 ≤100 字，直给白话定义与当前作用
  - **通俗类比**：约 150 字，附贴切类比或微示例
  - **核心原理**：约 200 字，要点化拆解本质机制与易混点

### 2. 极速翻译悬浮窗「译」（懂代码变量 · 拒绝生硬机翻 · 多 API 可插拔）
- **智能显隐**：仅在选中文本含英文字母（≤120 字符）时，在划词胶囊右侧自动亮出 **`译`** 按钮；划纯中文时自动隐藏。
- **零重排独立悬浮窗**：挂载于顶层 `position: fixed`，不触碰对话输出框 DOM，**0 Layout Reflow、0 React 冲突、0 滚动跳动**。
- **专治程序员标识符与语境多义词**：
  - 本地 0ms 自动拆解 `snake_case`、`camelCase`、`PascalCase`、`kebab-case`（如 `prev_aux_open_state` → `prev · aux · open · state`）；
  - 提取选词前后语境文本，精准意译如 `hydration`（客户端注水）等技术词；
  - 支持右上角 **`📌 钉住并拖动`**、**`复制`**、**`↻ 结合语境重译`**、以及 **`✦ 转侧栏解释`**（自动恢复选区无缝转入侧边栏深入讲解）。
- **1500 条本地 LRU 词库缓存**：重复查词 **`0 ms`、0 Token**。

### 3. 侧栏展开/收起阅读位置像素级锚定（Scroll-Anchor Stabilizer）
- 彻底解决打开右侧侧边栏导致中间对话区变窄折行、当前阅读/刚框选的句子向下跑偏的痛点：
  - **P0 选区锁定**：划词并触发侧边提问/极速解释时，锁定选区 `Range` 相对视口顶部的精确 Y 坐标；
  - **P1 阅读基线锁定**：平时开关右侧栏或拖拽分屏时，按 30% 阅读线语义块（含长段落内部比例）逐帧补偿 `scrollTop`；
  - **贴底保护与手动让权**：原本贴底看流式输出时保持贴底；用户滚轮介入瞬间立刻让权，绝不抢滚动条。

---

## Token 消耗实测（以 `deepseek-chat` 为例）

| 场景（全新词，未命中本地缓存） | 输入 Tokens | 输出 Tokens | 单次合计 | 每 100 次合计 |
| :--- | :---: | :---: | :---: | :---: |
| **英文单词 / 技术术语**（带语境） | ~155 | ~30 | **~185** | **约 1.85 万 tokens** |
| **复合代码变量**（带拆词 + 语境） | ~176 | ~51 | **~227** | **约 2.27 万 tokens** |

配合 1500 条本地词库缓存（`~/.gemini/config/quick_lens_cache.json`），日常高频词二次查询均为 **0 Token**。

---

## 快速安装

### 前置要求
- Python 3.10+
- 已安装 Antigravity 桌面客户端（已解包 `resources/app/dist/` 目录）

### 安装命令
```bash
git clone https://github.com/miyanglinemper-sudo/antigravity-quick-lens.git
cd antigravity-quick-lens
python install.py install
```

如需手动指定 Antigravity 目录：
```bash
python install.py install --app-dir "/path/to/Antigravity/resources/app"
```

安装完成后，**完全退出并重新启动 Antigravity** 即可生效。

### 常用维护命令
```bash
python install.py status     # 检查安装与钩子健康状态
python install.py uninstall  # 一键干净卸载（保留个人配置文件）
```

---

## 多 API 供应商接入指南

本插件**不包含任何硬编码密钥**。所有 API 密钥仅保存在用户本机私有文件 `~/.gemini/config/quick_lens.json` 中。

### 方式一：内置可视化设置面板（最简单）
1. 任意划选一个英文单词，点击胶囊右侧的 **`译`**；
2. 点击翻译悬浮窗右上角的 **`⚙`** 图标；
3. 选择供应商预设（自动带出 Endpoint 与默认模型）、填入 API Key，点击 **`⚡ 测试连接`** 验证通过后保存即可生效。

### 支持的内置协议与预设

| 预设 ID | 协议 (`protocol`) | 默认 Endpoint | 推荐默认模型 |
| :--- | :--- | :--- | :--- |
| `deepseek` | `openai-compatible` | `https://api.deepseek.com/chat/completions` | `deepseek-chat` |
| `gemini` | `gemini` | `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` | `gemini-2.0-flash-lite` |
| `openai` | `openai-compatible` | `https://api.openai.com/v1/chat/completions` | `gpt-4o-mini` |
| `anthropic` | `anthropic` | `https://api.anthropic.com/v1/messages` | `claude-3-5-haiku-latest` |
| `siliconflow` | `openai-compatible` | `https://api.siliconflow.cn/v1/chat/completions` | `Qwen/Qwen2.5-7B-Instruct` |
| `openrouter` | `openai-compatible` | `https://openrouter.ai/api/v1/chat/completions` | `google/gemini-2.0-flash-001` |
| `ollama` | `openai-compatible` | `http://127.0.0.1:11434/v1/chat/completions` | `qwen2.5:7b`（免 Key） |
| `custom` | `openai-compatible` / `gemini` / `anthropic` / `custom-adapter` | 任意私有中转或自定义本地适配器 | 自定义 |

### 方式二：手动编辑配置 / 环境变量
参考 [`examples/config.example.json`](examples/config.example.json) 编辑 `~/.gemini/config/quick_lens.json`。

若配置文件中 `apiKey` 留空，将自动回退读取环境变量：
`QUICK_LENS_API_KEY` → `DEEPSEEK_API_KEY` / `GEMINI_API_KEY` / `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `SILICONFLOW_API_KEY` / `OPENROUTER_API_KEY`。

### 方式三：接入自定义非标 API 适配器（`custom-adapter`）
对于企业内部翻译网关、非标准协议或本地脚本服务，可将 `translate.protocol` 设为 `"custom-adapter"` 并指向自己的 `.cjs` 模块（完整模板见 [`examples/custom-provider.example.cjs`](examples/custom-provider.example.cjs)）：

```js
// my-provider.cjs
async function translate({ text, tokens, context, config, systemPrompt, userPrompt }) {
  // 调用任意私有接口并返回标准结构：
  return {
    term_zh: '中文技术意译',
    kind: tokens.length >= 2 ? '代码变量' : '技术术语',
    parts: '可选拆词说明',
    context_note: '结合语境的一句话白话说明',
  };
}
module.exports = { translate };
```

---

## 目录结构

```text
antigravity-quick-lens/
├── plugin.json                        # Antigravity 插件清单
├── assets/logo.svg                    # 插件图标
├── skills/quick-lens-setup/SKILL.md   # Agent 安装与 API 配置指导技能
├── src/
│   ├── providers.cjs                  # 多 API 协议引擎 + 标识符拆分 + Keep-Alive + LRU 缓存
│   ├── main_ipc.cjs                   # Electron 主进程 IPC 与右键菜单挂钩
│   ├── preload_bridge.cjs             # Preload 安全桥接与渲染脚本注入
│   └── renderer.js                    # 划词浮条、翻译悬浮窗、API 设置面板与滚动锚定引擎
├── examples/
│   ├── config.example.json            # 配置示例
│   └── custom-provider.example.cjs    # 自定义非标 API 适配器模板
├── tests/test_providers.cjs           # 单元测试
├── install.py                         # 跨平台安装 / 卸载 / 体检工具
└── LICENSE                            # MIT License
```

## 运行测试

```bash
node tests/test_providers.cjs
```

## License

[MIT](LICENSE)
