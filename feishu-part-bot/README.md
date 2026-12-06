# feishu-part-bot

Feishu table / 课表助手 for Part AI.

**Preferred path (2026-03):** Feishu bitable workflow → HTTP POST → Cursor Automations Webhook → one-shot `npm run run-task`.  
**Not default:** Deployed Agents / long-lived `serve`（`bot/channels/feishu.ts` 保留不删，勿部署除非约束变更）。

Feishu app id（非密）：`cli_ab85c7e6a4b8dbc8`

## Automations「智能体指令」

每次触发都会读。请用仓库正文**整段替换**控制台里的旧提示：

- 文件：[`docs/automation-prompt.md`](docs/automation-prompt.md)（内含粘贴步骤 + 可粘贴正文）
- Skills：[`skills/`](skills/) — `course_scheduling.md`、`bitable_operations.md`、`conflict_check.md`

### 课表工作流（验收清单）

1. 读链接 / webhook → 判定场景 A–D + 校验 E  
2. 输出计划要点  
3. **确定性冲突校验**（有冲突必逐条列出）  
4. **默认写草稿 / 教师课表 / 学生课表 / 月度统计**（见 `docs/schedule-tables.md`）；仅明确授权才写正式总课表  
5. 复验后群聊只回**业务结果或错误**（**禁止** `ack: received task…`；`run_task` 已抑制 ack）  

禁止无校验写入。能力边界：已接 **Bitable 多数据表**；**Docs / Sheets 云文档 API 未封装**（详见提示词）。

## Layout

```text
bot/agent.ts
bot/instructions.md              # Agent SDK turn prompt（旧 Channel 路径）
bot/channels/feishu.ts           # legacy Deployed Agents channel (kept)
bot/tools/read_bitable.ts
bot/tools/write_bitable.ts
bot/tools/parse_table_file.ts
bot/lib/                         # Feishu API + task-control
scripts/run_task.ts              # Automations one-shot entry
docs/automation-prompt.md        # 粘贴到 Automations 智能体指令
docs/control-center-fields.md    # Tasks 字段建议
docs/schedule-schema.md          # 课表列占位 + TODO
docs/schedule-tables.md          # 教师/学生/按月多数据表结构
skills/                          # 课表业务 Skills
evals/smoke.eval.ts
```

## Automations secrets（仅名称）

在 Cursor Automation Secrets UI 配置 — **永不**提交、不进群聊、不进本 README 示例值：

| Name | Required |
| --- | --- |
| `FEISHU_APP_ID` | yes |
| `FEISHU_APP_SECRET` | yes |
| `FEISHU_CONTROL_BITABLE_URL` | 推荐（控制中心 Tasks，含 `?table=`） |
| `FEISHU_VERIFICATION_TOKEN` | 仅旧 Channel |
| `FEISHU_ENCRYPT_KEY` | 仅旧 Channel |
| `FEISHU_BOT_OPEN_ID` | optional |

不要设置 `OPENAI_API_KEY` / `ANTHROPIC_API_KEY`。

Webhook URL / `Authorization: Bearer …`：只从 [cursor.com/automations](https://cursor.com/automations) 复制到飞书 HTTP 节点或密码管理器。

## One-shot runner

```bash
npm run run-task -- --task-id <control_record_id> --dry-run
npx --yes tsx scripts/run_task.ts --task-id <id> --dry-run
```

## Local checks

```bash
npx --yes "@grok/agent-sdk@0.7.6" validate --dir .
npx --yes "@grok/agent-sdk@0.7.6" info --dir . --json
npx tsc --noEmit -p .
```

用户侧配置（Project store）：`docs/automation_setup.md`、`docs/feishu_workflow_setup.md`、`docs/part-schedule-ops-brief.md`。
