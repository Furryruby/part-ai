# feishu-part-bot

Agent SDK project (`@grok/agent-sdk`). This file is
for coding agents editing the project. The served agent's prompt is
`bot/instructions.md`. Automations long-term prompt:
`docs/automation-prompt.md`.

## Preferred runtime (2026-03)

**Default path:** Feishu bitable workflow → HTTP POST → Cursor Automations
Webhook → one-shot `npm run run-task` (see `scripts/run_task.ts`).

**Do not** deploy Deployed Agents, open paid Teams, enable On-demand without
explicit user approval, or add third-party LLM API keys.

Keep `bot/channels/feishu.ts` — it is the older Deployed Agents HTTP channel
scaffold from PR #1. Do **not** delete it; do **not** deploy it unless the user
explicitly lifts the constraint.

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

- `bot/instructions.md` is the always-on prompt for Agent SDK turns. Keep it short.
- `docs/automation-prompt.md` is what the human pastes into cursor.com/automations.
- `bot/tools/<name>.ts` is one tool per file. The filename is the tool name.
- `bot/lib/` is shared code (Feishu API, bitable URL, task-control). Never discovered.
- `scripts/run_task.ts` is the Automations one-shot entry (no long-lived serve).
- `evals/` is filesystem evals (`evals/evals.config.ts` required).
  Not `bot/evals/`. That path is ignored.

## Do not

- Grow host TypeScript for formatting, classification, or reply composition.
  That stays in instructions/skills. Host code owns auth, idempotency,
  evidence seeding, and side-effect gates.
- Add npm deps on a first cut. Stick to what `@grok/agent-sdk` already ships
  (tsx via `npx` for `run-task` is OK).
- Point `serve` at a parent folder during bring-up. It mounts every sibling.
- Commit secrets, webhook URLs with embedded credentials, or paste Bearer
  tokens into prompts / Feishu messages / logs.

## Pointers

- Package loop: `node_modules/@grok/agent-sdk/AGENTS.md`
- Skills: `node_modules/@grok/agent-sdk/skills/` (`create-agent`, `deploy`, `evals`, `hillclimb`, `debug`)
- Docs: `npx @grok/agent-sdk docs`
- LLM docs index: `node_modules/@grok/agent-sdk/dist/docs/llms.txt`
- Project setup (user-facing): store docs `automation_setup.md`, `feishu_workflow_setup.md`
