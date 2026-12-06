# feishu-part-bot

Cursor Deployed Agent + Feishu custom channel. Colleagues clarify in chat; structured results go to Feishu bitables. No third-party LLM API keys.

Feishu app id (non-secret): `cli_ab85c7e6a4b8dbc8`

## Layout

```text
bot/agent.ts
bot/instructions.md
bot/channels/feishu.ts      # POST /v1/channels/feishu/events
bot/tools/read_bitable.ts
bot/tools/write_bitable.ts
bot/tools/parse_table_file.ts
bot/lib/                    # Feishu API + verify helpers
evals/smoke.eval.ts
```

## Deploy secrets (names only)

Set values in Cursor Deployed Agents / Secrets UI — never commit them:

| Name | Required |
| --- | --- |
| `FEISHU_APP_ID` | yes |
| `FEISHU_APP_SECRET` | yes |
| `FEISHU_VERIFICATION_TOKEN` | optional |
| `FEISHU_ENCRYPT_KEY` | optional (required if event encryption is on) |
| `FEISHU_BOT_OPEN_ID` | optional (sharper group @ detection) |

Do **not** set `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`.

## Channel URL shape

After deploy, Feishu **事件订阅 → 将事件发送至开发者服务器** request URL:

```text
https://<deployed-agent-alias-host>/<slug>/v1/channels/feishu/events
```

Exact host/alias comes from the Deployed Agents management UI after deploy.

## Local checks

```bash
npx --yes "@grok/agent-sdk@0.7.6" validate --dir .
npx --yes "@grok/agent-sdk@0.7.6" info --dir . --json
npx tsc --noEmit -p .
npx --yes "@grok/agent-sdk@0.7.6" tool call read_bitable --dir . --input '{"bitableUrl":"https://example.feishu.cn/base/NOREALAPPTOKEN123?table=tblNOREALTABLE456"}'
```

Step-by-step Feishu + deploy smoke: see Project doc `docs/feishu-part-bot-setup-steps.md`.
