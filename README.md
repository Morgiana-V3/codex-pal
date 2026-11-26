<p align="center">
  <img src="assets/logo.svg" width="96" height="96" alt="Codex Pal Logo" />
</p>

<h1 align="center">Codex Pal</h1>

<p align="center">
  <strong>该干活了Codex！</strong><br/>
  Google Antigravity (Gemini) 规划派单 × OpenAI Codex CLI 专注执行 · 双核协同与实时监工插件
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-blue?style=flat-square" alt="Platform" />
  <img src="https://img.shields.io/badge/Runtime-Node.js%20%3E%3D%2018-339933?style=flat-square" alt="Node.js" />
  <img src="https://img.shields.io/badge/Antigravity-Official%20Plugin%20%26%20Sidecar-6366f1?style=flat-square" alt="Antigravity Plugin" />
  <img src="https://img.shields.io/badge/License-MIT-gray?style=flat-square" alt="License" />
</p>

---

## 简介

**Codex Pal** 是一个完全基于 **Antigravity 官方插件与 Sidecar UI 扩展机制** 开发的零依赖本地插件（不修改任何客户端本体文件）：

- **分工明确的协同工作流（`/codex-delegation`）**：由 Antigravity 负责理解需求、调研代码、划定严格文件作用域（`STRICT SCOPE`）、派发任务及独立复测验收；本机 Codex CLI 负责埋头写代码、重构或只读交叉 Review。
- **实时监工侧边栏（Codex Pal Sidecar UI）**：
  - 按项目目录自动归类本机 `~/.codex/sessions` 会话，实时增量同步与自动跟随；
  - 完整离线 Markdown 渲染（标题、表格、列表、带一键复制的代码块）、命令输出平滑折叠展开；
  - 内置 **5 套精选主题**（极简石墨 / 暗夜曜石 / 燕麦纸感 / 薄雾冰蓝 / 东京暗夜），支持侧栏拖拽调宽与窄屏抽屉；
  - 内置**可视化派发配置面板**（目标模型、编码/审查思考强度、执行沙箱、自定义 `codex` 路径），一键保存，下次派单自动生效；
  - **跨平台环境自检与引导**：自动搜寻 Windows / macOS / Linux 上的 `codex` 可执行文件并检测登录状态，未安装或未登录时直接在面板给出清晰指引和一键复制命令。

---

## 一句话让 Antigravity Agent 自动帮你装好（推荐）

打开 **Antigravity 2.0**，直接把下面这句话发给 Agent 即可自动克隆安装、检查本机 Codex 环境并引导启用：

> 请帮我安装并配置开源插件 `https://github.com/Morgiana-V3/codex-pal.git`：将其克隆到 `~/.gemini/config/plugins/codex-pal`，检查我本机是否已安装并登录 OpenAI Codex CLI（如果未安装或未登录请一步步引导我处理），确认无误后给我打开 **Codex Pal** 插件管理页和侧边栏监控面板的快捷链接。

---

## 手动安装（Windows / macOS / Linux）

### 前置条件
- 已安装 **Google Antigravity 2.0** 桌面客户端；
- 本机已安装 **Node.js >= 18**（Antigravity Sidecar 运行时依赖）。

### 1. 克隆到 Antigravity 全局插件目录

**Windows (PowerShell)：**
```powershell
git clone https://github.com/Morgiana-V3/codex-pal.git "$env:USERPROFILE\.gemini\config\plugins\codex-pal"
```

**macOS / Linux：**
```bash
git clone https://github.com/Morgiana-V3/codex-pal.git ~/.gemini/config/plugins/codex-pal
```

### 2. 启用插件
1. 在 Antigravity 左侧边栏打开 **Skills & Customizations（技能与自定义） → Plugins（插件）**；
2. 找到 **Codex Pal** 并确认已开启（若刚克隆时客户端正在运行，可开关一次或重启客户端以拉起右侧 Sidecar 面板）；
3. 点击左侧扩展栏中的 **Codex Pal** 即可在右侧辅助面板打开实时监工台。

---

## Codex CLI 安装与登录指南

插件启动后会自动扫描系统 `PATH` 及常见安装位置（支持 Windows / macOS / Linux），并检测登录状态。如面板提示缺失或未登录，按以下任一步操作即可：

### 情况 A：本机未安装 Codex CLI
```bash
# 通用安装（推荐，需 Node.js >= 18）
npm install -g @openai/codex

# macOS 也可以通过 Homebrew 安装
brew install --cask codex
```
> 如果你的 `codex` 安装在非标准目录，点击面板右上角 **⚙ 派发配置**，在「自定义 Codex 可执行文件路径」中填入完整路径并保存即可。

### 情况 B：已安装 Codex CLI，但尚未登录
在任意终端执行以下任一种登录方式：

1. **ChatGPT 账号浏览器登录（推荐）**：
   ```bash
   codex login
   ```
   *(无图形界面的远程/SSH 环境请使用 `codex login --device-auth`)*

2. **OpenAI API Key 登录**：
   - Windows PowerShell：
     ```powershell
     $env:OPENAI_API_KEY | codex login --with-api-key
     ```
   - macOS / Linux：
     ```bash
     printenv OPENAI_API_KEY | codex login --with-api-key
     ```

3. 验证登录状态：
   ```bash
   codex login status
   ```
   登录完成后，点击 **Codex Pal** 面板中的「重新检测」即可立即开始协同。

---

## 日常使用方式

- **派发编码任务**：直接在 Antigravity 对话中说“把这个功能拆好交给 Codex 实现，只改 `src/foo.ts`”，或输入 `/codex-delegation`；
- **交叉代码审查**：说“让 Codex 以只读模式 review 一下我当前的改动”；
- **多轮迭代**：说“继续上一轮 Codex 会话，按评审意见补齐单元测试”；
- **调整模型与思考强度**：点击 **Codex Pal** 侧栏底部的「派发默认配置」或右上角滑块按钮，即可自由切换目标模型、`low / medium / high / xhigh / ultra` 思考档位以及沙箱模式。

---

## 目录结构

```text
codex-pal/
├── plugin.json                     # Antigravity 插件清单
├── config.json                     # 默认派发配置（模型 / 思考强度 / 沙箱 / 自定义路径）
├── assets/
│   └── logo.svg                    # Codex Pal 矢量图标
├── rules/
│   └── AGENTS.md                   # 双核协同规则
├── skills/
│   └── codex-delegation/
│       └── SKILL.md                # 跨平台派单、环境预检与验收技能
└── sidecars/
    └── codex_monitor/
        ├── sidecar.json            # Sidecar 辅助面板声明
        ├── package.json
        ├── main.mjs                # 零依赖 Node.js 后端（环境检测 / 日志解析 / 配置 API）
        ├── index.html
        ├── styles.css              # 5 套主题 + 无气泡双边对齐排版
        └── app.js                  # 离线 Markdown 渲染 + 实时增量同步
```

## 许可协议

[MIT License](LICENSE)
