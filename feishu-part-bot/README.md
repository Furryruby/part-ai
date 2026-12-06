# feishu-part-bot

Feishu table assistant for Part AI.

**Preferred path (2026-03):** Feishu bitable workflow → HTTP POST → Cursor Automations Webhook → one-shot `npm run run-task`.  
**Not default:** Deployed Agents / long-lived `serve` (scaffold kept under `bot/channels/feishu.ts`, do not delete, do not deploy unless constraints change).

Feishu app id (non-secret): `cli_ab85c7e6a4b8dbc8`

## Layout

```text
bot/agent.ts
bot/instructions.md              # Agent SDK turn prompt
bot/channels/feishu.ts           # legacy Deployed Agents channel (kept)
bot/tools/read_bitable.ts
bot/tools/write_bitable.ts
bot/tools/parse_table_file.ts
bot/lib/                         # Feishu API + task-control helpers
scripts/run_task.ts              # Automations one-shot entry
docs/automation-prompt.md        # paste into cursor.com/automations
evals/smoke.eval.ts
```

## Automations secrets (names only)

Set values in Cursor Automation / Cloud Agent Secrets UI — never commit them, never paste Bearer tokens into git, docs, chat, or Feishu messages:

| Name | Required |
| --- | --- |
| `FEISHU_APP_ID` | yes |
| `FEISHU_APP_SECRET` | yes |
| `FEISHU_CONTROL_BITABLE_URL` | P1 (control-center Tasks table URL with `?table=`) |
| `FEISHU_VERIFICATION_TOKEN` | only for legacy channel |
| `FEISHU_ENCRYPT_KEY` | only for legacy channel |
| `FEISHU_BOT_OPEN_ID` | optional |

Do **not** set `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`.

Webhook URL / `Authorization: Bearer …` for Feishu → Cursor:

- Copy **only** from [cursor.com/automations](https://cursor.com/automations) after save.
- Confirmed shape: `https://api2.cursor.sh/automations/webhook/<uuid>` + header `Authorization: Bearer <from console>`.
- If a key was ever pasted into chat, **rotate it in the console** and update the Feishu HTTP node only.
- Docs and code use placeholders only — never real keys.

## One-shot runner

```bash
npm run run-task -- --task-id <control_record_id> --dry-run
# or
npx --yes tsx scripts/run_task.ts --task-id <id> --dry-run
```

## Local checks

```bash
npx --yes "@grok/agent-sdk@0.7.6" validate --dir .
npx --yes "@grok/agent-sdk@0.7.6" info --dir . --json
npx tsc --noEmit -p .
```

User-facing setup (Project store): `docs/automation_setup.md`, `docs/feishu_workflow_setup.md`.
