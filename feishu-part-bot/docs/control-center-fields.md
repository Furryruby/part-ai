# 控制中心表字段建议（Tasks 等）

给飞书侧建表与工作流映射用。名称可按租户微调，但建议与 `bot/lib/task-control.ts` 的 `TASK_FIELD` 对齐。

## Tasks（推荐）

| 字段名（建议） | 类型建议 | 说明 |
| --- | --- | --- |
| （系统）记录 ID | — | 作为 `task_id` 传给 Webhook / `run_task` |
| `status` | 单选 | `queued` / `running` / `done` / `error` |
| `chat_id` | 文本 | 群聊 ID，用于回复 |
| `message_id` | 文本 | 触发消息 ID，用于引用回复 |
| `sender` | 文本 | 发送人（可选） |
| `user_text` | 多行文本 | 用户原话 / 需求 |
| `bitable_url` | 文本/URL | 总课表或业务表链接 |
| `intent` | 单选（可选） | `adjust` / `distribute_teacher` / `distribute_student` / `stats` / `conflict_only` / `other` |
| `draft_bitable_url` | 文本（可选） | 本次草稿结果表 |
| `result_summary` | 多行文本 | 短摘要（勿写密钥） |
| `conflict_count` | 数字（可选） | 冲突条数 |
| `error_detail` | 多行文本（可选） | 失败原因（仅名称级，无 secret） |

TODO：若飞书工作流字段名不同，在 Automation Secrets 旁备注映射，并改 `TASK_FIELD`。

## 不建议进表的内容

- Webhook URL、Bearer、App Secret、Encrypt Key  
- 真实学生证件号/手机等敏感 PII（业务表另议权限；控制中心尽量只留任务元数据）

## 与工作流

见 Project store：`docs/feishu_workflow_setup.md`。HTTP body 至少带 `task_id`、`user_text`；可选 `chat_id`、`message_id`、`bitable_url`。
