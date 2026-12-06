# feishu-part-bot

Agent SDK project (`@grok/agent-sdk`). This file is
for coding agents editing the project. The served agent's prompt is
`bot/instructions.md`. Automations「智能体指令」长期正文：
`docs/automation-prompt.md`（每次 Webhook 触发都会读；改课时业务规范时优先改此文件与 `skills/`）。

## Preferred runtime (2026-03)

**Default path:** Feishu bitable workflow → HTTP POST → Cursor Automations
Webhook → one-shot `npm run run-task` (see `scripts/run_task.ts`).

**Do not** deploy Deployed Agents, open paid Teams, enable On-demand without
explicit user approval, or add third-party LLM API keys.

Keep `bot/channels/feishu.ts` — older Deployed Agents HTTP channel from PR #1.
Do **not** delete it; do **not** deploy it unless the user lifts the constraint.

## 课表业务工作流（P4）

实现或改提示词时保持：

1. 读链接 / payload  
2. 计划（场景：总课表调整、分发老师、分发学生、统计、冲突校验）  
3. 确定性校验（`skills/conflict_check.md`）— 冲突必列  
4. 默认写草稿 bitable（`skills/bitable_operations.md`）  
5. 复验 → 群聊只回业务结果或错误（禁止 ack 占位；`run_task` 不得发 ack）  

交付表：同 Base 多 table（总课表、草稿、教师课表、学生课表、月度统计）见 `docs/schedule-tables.md`。  
能力边界：Bitable 已接；**Docs / Sheets 云文档 API 未实现** — 勿假装可新建/改云文档。

### 验收清单

- [ ] `docs/automation-prompt.md` 可粘贴正文含四场景 + 校验 + 载体边界  
- [ ] `skills/course_scheduling.md`、`bitable_operations.md`、`conflict_check.md` 存在  
- [ ] 默认草稿、禁止无校验写入写进提示词  
- [ ] 样例无真实学生 PII；缺列用占位 + TODO  
- [ ] Channel 文件仍在  

## Loop

```bash
agent-sdk validate --dir .
agent-sdk info --dir . --json
agent-sdk run --dir . --message "..."
agent-sdk eval --dir .
npm run check
npm run run-task -- --task-id <id> --dry-run
```

Run the CLI under Node, never Bun.

## Layout

- `bot/instructions.md` — Agent SDK turns（旧路径）；保持短。  
- `docs/automation-prompt.md` — 粘贴到 cursor.com/automations。  
- `skills/*.md` — 课表业务细则（Automations 按提示词阅读）。  
- `docs/control-center-fields.md` / `docs/schedule-schema.md` — 表字段建议与占位。  
- `bot/tools/<name>.ts` — 一文件一工具。  
- `bot/lib/` — 共享代码，不被 discovery。  
- `scripts/run_task.ts` — Automations 一次性入口。  
- `evals/` — filesystem evals（`evals/evals.config.ts`）。Not `bot/evals/`.

## Do not

- Grow host TypeScript for formatting, classification, or reply composition.
  That stays in instructions/skills. Host code owns auth, idempotency,
  evidence seeding, and side-effect gates.
- Add npm deps on a first cut. Stick to what `@grok/agent-sdk` already ships
  (tsx via `npx` for `run-task` is OK).
- Point `serve` at a parent folder during bring-up. It mounts every sibling.
- Commit secrets, webhook URLs with embedded credentials, or paste Bearer
  tokens into prompts / Feishu messages / logs.
- Implement Docs/Sheets as silent side paths without an explicit user task.

## Pointers

- Package loop: `node_modules/@grok/agent-sdk/AGENTS.md`
- Skills: `node_modules/@grok/agent-sdk/skills/`（create-agent 等）
- Docs: `npx @grok/agent-sdk docs`
- Project setup (user-facing): store `automation_setup.md`、`feishu_workflow_setup.md`、`part-schedule-ops-brief.md`
