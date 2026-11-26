# Codex Pal（Antigravity × Codex）协同规范

当用户要求与 Codex 协同、把任务委派给 Codex 执行，或使用 Codex 做独立代码审查时，遵循以下原则：

1. **按需触发**：只有当用户明确提出使用 Codex 协同 / 委派 / 审查时，才调用本地 `codex` CLI；普通任务由 Antigravity 直接完成。
2. **分工明确**：
   - Antigravity 负责理解需求、调研代码库、拆分任务、划定严格的 `STRICT SCOPE`（允许创建/修改的文件清单），以及执行后的结果验收。
   - Codex 负责按清单执行具体编码、重构或只读代码审查。
3. **遵循配置与环境预检**：实际调用 `codex exec` 前，先读取本插件的 `config.json`（位于 `~/.gemini/config/plugins/codex-pal/config.json`，如不存在则回退检查同目录或 `~/.gemini/config/plugins/codex-collab/config.json`）并遵循 `codex-delegation` 技能流程（自动搜寻 `codex`、处理未安装或未登录状态、使用 UTF-8 文件管道传参以及执行后验收）。
4. **中文汇报**：向用户汇报委派清单、Codex 执行摘要、实际改动文件与验收结论时，默认使用简洁清晰的中文。
