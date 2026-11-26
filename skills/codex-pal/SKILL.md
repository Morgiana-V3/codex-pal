---
name: codex-pal
description: 将编码实现、重构或独立代码审查任务结构化委派给本机 Codex CLI 执行，并在完成后由 Antigravity 进行范围核对与结果验收。当用户要求“交给 Codex 做”、“让 Codex 写代码/审查”、“喊帕鲁干活”、“该干活了Codex”、“Antigravity 和 Codex 协同”或输入 /codex-pal 时使用。
---

# Codex Pal 协同委派流程（Antigravity -> Codex）

本技能用于将明确、可验证的子任务跨平台委派给本机安装的 **Codex CLI**（`codex exec`），形成「Antigravity 规划与验收 + Codex 专注执行 + Codex Pal 实时监工」的协同闭环。

---

## 第零步：读取插件配置与环境预检（每次派发前必做）

### 1. 读取用户派发配置
按顺序读取存在的配置文件：
1. `~/.gemini/config/plugins/codex-pal/config.json`
2. 若不存在，检查 `~/.gemini/config/plugins/codex-collab/config.json`

配置字段说明：
- `codexPath`：非空时优先作为 `codex` 可执行文件路径使用；为空则自动查找。
- `model`：非空时传入 `-m <model>`；为空（`""`）则跟随本机 `~/.codex/config.toml` 默认模型。
- `reasoningEffort`：编码/实现任务的思考强度，非空时传入 `-c model_reasoning_effort="<value>"`（可选 `low` / `medium` / `high` / `xhigh` / `ultra`）。
- `reviewReasoningEffort`：只读审查任务的思考强度，非空时优先使用该值。
- `sandbox`：默认沙箱模式（编码任务常用 `workspace-write` 或 `danger-full-access`，只读审查固定强制 `read-only`）。
- `skipGitRepoCheck`：为 `true` 时追加 `--skip-git-repo-check`。
- 若用户在当前对话中**明确指定了**模型或思考强度，以用户当次口头指定优先覆盖配置。

### 2. 自动搜寻 Codex 与处理「未安装 / 未登录」
调用 `codex` 前（或在首次调用报错时）确认以下三点：

1. **找不到 `codex` 命令（未安装或未加入 PATH）**：
   - 先按常见路径搜寻：
     - **Windows**：`%LOCALAPPDATA%\Programs\OpenAI\Codex\bin\codex.exe`、`%APPDATA%\npm\codex.cmd`、`~/.npm-global/codex.cmd`
     - **macOS / Linux**：`/opt/homebrew/bin/codex`、`/usr/local/bin/codex`、`~/.npm-global/bin/codex`、`~/.local/bin/codex`
   - 若仍未找到，**停止派发**并清晰告知用户如何安装：
     - 通用（需 Node.js >= 18）：`npm install -g @openai/codex`
     - macOS Homebrew：`brew install --cask codex`
     - 如已安装在自定义位置，可在 **Codex Pal** 面板的「派发配置」中填入 `codexPath`。

2. **Codex 未登录（`codex login status` 返回未登录，或执行时报认证错误）**：
   - **绝不尝试绕过认证**，停止派发并引导用户在终端任选一种方式登录：
     - **ChatGPT 账号浏览器登录（推荐）**：`codex login`（无图形界面的远程/SSH 环境可用 `codex login --device-auth`）
     - **OpenAI API Key 登录**：
       - Windows PowerShell：`$env:OPENAI_API_KEY | codex login --with-api-key`
       - macOS / Linux：`printenv OPENAI_API_KEY | codex login --with-api-key`
   - 用户登录完成后，再继续执行派发。

---

## 第一步：整理任务清单（派发前必做 · 省额度原则）

> **省 Gemini 额度原则**：派单前 Antigravity 只做必要的目录结构、关键接口和文件清单定位，**不要把大量待改源码全文读进自己的上下文**——把具体读代码、实现和反复跑测的工作交给 Codex 自己完成。

先在临时目录或 scratch 目录写一份清晰的任务提示词文件（如 `codex_prompt.md`），通过 stdin 管道传给 `codex exec ... -`，避免多行文本引号转义出错。

任务提示词必须包含以下 4 个部分：

```markdown
# 任务目标
<用 1-3 句话说清楚要完成什么>

# STRICT SCOPE（严格作用域）
- ONLY create/edit files inside / matching:
  - <明确允许修改或新建的文件/目录路径>
- DO NOT modify any files outside the list above.

# 具体要求与约束
1. <接口、风格、依赖或边界条件>
2. <需要参考的现有文件路径>

# 完成标准（Done Criteria）
- <需要运行的测试/构建命令，或期望的输出格式>
- 最后用简洁中文总结：修改了哪些文件、运行了哪些验证命令及结果。
```

> 如果是**代码审查 / 架构评审**任务，将作用域改为「只读分析，不修改任何文件」，并明确要求输出：问题严重级别、涉及文件与行号、根因说明及修复建议。

---

## 第二步：跨平台调用 Codex CLI（静默重定向以极致节省 Gemini 额度）

> **极致省额度执行规范**：
> - 将 `codex exec` 的全量过程输出重定向到临时日志文件（`> "<log_file>" 2>&1`），避免把冗长的 diff 和过程日志灌回 Gemini 上下文；仅在结束后打印 1 行 `session id` 与退出码。
> - **右侧 Codex Pal 实时监工面板直接读取 `~/.codex/sessions/*.jsonl`，重定向 stdout 完全不影响面板实时直播！**
> - 若退出码非 0，再读取 `<log_file>` 末尾 40 行排查原因；正常结束只需读取精简的 `<last_msg_file>`。
> - 长任务设置合理的 `NotificationTimeoutSeconds`（如 180-300 秒）等待回调，不要用 `sleep` 轮询。以下 `<codex>` 默认为 `codex`（若配置或搜寻到了绝对路径则替换为该路径）。

### 1. 编码实现 / 修改代码
- **Windows PowerShell**：
```powershell
$OutputEncoding = [System.Text.UTF8Encoding]::new($false); Get-Content -Raw -Encoding UTF8 "<prompt_file>" | <codex> exec -C "<workspace_dir>" -s <sandbox> [-m <model>] [-c model_reasoning_effort="<effort>"] [--skip-git-repo-check] -o "<last_msg_file>" - > "<log_file>" 2>&1; $code = $LASTEXITCODE; Select-String -Path "<log_file>" -Pattern "^session id:" | Select-Object -First 1 -ExpandProperty Line; exit $code
```
- **macOS / Linux (bash / zsh)**：
```bash
<codex> exec -C "<workspace_dir>" -s <sandbox> [-m <model>] [-c model_reasoning_effort="<effort>"] [--skip-git-repo-check] -o "<last_msg_file>" - < "<prompt_file>" > "<log_file>" 2>&1; code=$?; grep -m1 "^session id:" "<log_file>" || true; exit $code
```

### 2. 只读代码审查 / 方案评审
- 强制使用 `-s read-only`，并优先使用 `reviewReasoningEffort`：
  - **Windows PowerShell**：
    ```powershell
    $OutputEncoding = [System.Text.UTF8Encoding]::new($false); Get-Content -Raw -Encoding UTF8 "<prompt_file>" | <codex> exec -C "<workspace_dir>" -s read-only [-m <model>] [-c model_reasoning_effort="<review_effort>"] [--skip-git-repo-check] -o "<last_msg_file>" - > "<log_file>" 2>&1; $code = $LASTEXITCODE; Select-String -Path "<log_file>" -Pattern "^session id:" | Select-Object -First 1 -ExpandProperty Line; exit $code
    ```
  - **macOS / Linux**：
    ```bash
    <codex> exec -C "<workspace_dir>" -s read-only [-m <model>] [-c model_reasoning_effort="<review_effort>"] [--skip-git-repo-check] -o "<last_msg_file>" - < "<prompt_file>" > "<log_file>" 2>&1; code=$?; grep -m1 "^session id:" "<log_file>" || true; exit $code
    ```
  - 或针对 Git 仓库直接运行：`<codex> exec review -C "<workspace_dir>"`

### 3. 继续上一轮 Codex 会话（多轮协同 / 补改）
> **重要**：`codex exec resume` 务必显式带上 `-c sandbox_mode="<sandbox>"`，否则部分版本可能回退为只读沙箱！

- **Windows PowerShell**：
```powershell
Set-Location "<workspace_dir>"; $OutputEncoding = [System.Text.UTF8Encoding]::new($false); Get-Content -Raw -Encoding UTF8 "<followup_prompt_file>" | <codex> exec resume [-m <model>] [-c model_reasoning_effort="<effort>"] -c sandbox_mode="<sandbox>" [--skip-git-repo-check] -o "<last_msg_file>" <session_id_or_--last> - > "<log_file>" 2>&1; $code = $LASTEXITCODE; Select-String -Path "<log_file>" -Pattern "^session id:" | Select-Object -First 1 -ExpandProperty Line; exit $code
```
- **macOS / Linux**：
```bash
cd "<workspace_dir>" && <codex> exec resume [-m <model>] [-c model_reasoning_effort="<effort>"] -c sandbox_mode="<sandbox>" [--skip-git-repo-check] -o "<last_msg_file>" <session_id_or_--last> - < "<followup_prompt_file>" > "<log_file>" 2>&1; code=$?; grep -m1 "^session id:" "<log_file>" || true; exit $code
```

---

## 第三步：验收与汇报（执行后必做）

Codex 执行结束后，Antigravity **不要直接照单全收**，必须完成以下验收：

1. **读取结果**：读取 `<last_msg_file>`（或命令输出），确认 Codex 声称完成了哪些工作。
2. **核对作用域**：
   - 检查目录文件清单或运行 `git status --short` / `git diff --stat`，确认 Codex 没有越界修改 `STRICT SCOPE` 之外的文件。
   - 若出现越界修改或明显缺陷，明确指出问题并用 `codex exec resume` 让其修正，或由 Antigravity 直接修复。
3. **验证可用性**：独立复跑关键测试 / 类型检查 / 构建命令确认通过。
4. **中文汇报给用户**：简明列出委派任务与生效配置、实际改动文件清单、独立复测结果以及下一步建议。
