# Skill：多维表读写约定

本 Skill 约定飞书多维表（bitable）的读、写、草稿默认与安全边界。课表业务同时遵循 `course_scheduling.md`、`conflict_check.md`。

## 工具与代码

| 能力 | 路径 |
| --- | --- |
| 读表 | `bot/tools/read_bitable.ts` → `listBitableRecords` |
| 写表（追加） | `bot/tools/write_bitable.ts` → `createBitableRecords` |
| URL 解析 | `bot/lib/bitable-url.ts`（需 `app_token` + `?table=`） |
| 文件兜底 | `bot/tools/parse_table_file.ts`（解析后仍应写回 bitable） |
| 控制中心 | `bot/lib/task-control.ts`（Tasks；部分 update 仍为 stub/TODO） |

Automations 一次性入口：`scripts/run_task.ts`（`npm run run-task`）。不要在本路径启动 `agent-sdk serve`。

## 载体边界（Bitable / Sheets / Docs）

| 载体 | 本仓库状态 | 课表用法 |
| --- | --- | --- |
| 多维表格 Bitable | 已接读 + 追加写 | **主路径**：总课表、草稿、分发、控制中心 |
| 电子表格 Sheets | 无 API 封装 | 不要当 bitable 用；缺能力时如实说明 |
| 云文档 Docs | 无 API 封装 | **不能**新建/修改云文档正文；勿假装已完成 |
| Wiki / Drive 文件 | 无通用 CRUD | 同上，报缺口 + TODO |

用户问「能否驱动飞书机器人新建/修改云文档」：答 **当前不能**；继续引导用多维表。

## 读

1. 优先完整 bitable URL；无效则短回复并停止写。  
2. 分页读全量（业务校验需要全表时）；单页不够要继续 `pageToken`。  
3. 字段值可能是飞书富文本数组 `[{text,type}]`——取值时取 `text`。  
4. 不把整表粘贴进群聊；摘要即可。

## 写（默认草稿 + 多数据表）

推荐表结构见 `docs/schedule-tables.md`（同 Base 多 table，或总课表 Base + 分发 Base）。

1. **总课表改动默认目标**：`总课表_草稿`。  
2. **分发**：`教师课表`、`学生课表`（带 `source_record`、`month`）。  
3. **统计**：`月度统计`（按月字段/视图，勿每月新建 Base）。  
4. **正式总课表**：仅当 `user_text` 明确授权（如「写入正式总课表」）且校验策略允许时写入。  
5. **字段键**必须与目标表列名一致；未知列 → 跳过并列出 `TODO`，禁止猜同义列名硬写。  
6. `write_bitable` 当前为**追加**；原地更新若仍 TODO：写草稿新行并说明，勿假装已覆盖。  
7. 单次批量注意 API 上限（常见 ≤100 行/批）；更大变更分批并复验。  
8. 群聊**禁止** ack 占位；只在业务完成或失败后由 Automation 回结果/错误。

## 草稿 vs 正式

| 场景 | 行为 |
| --- | --- |
| 未说明写入目标 | 写草稿 |
| 「先预览不要写入」 | 不写业务表 |
| 「写入正式总课表」且校验通过 | 可写正式表 |
| 校验有冲突 | 默认不写正式表；可写带冲突标记的草稿（若有 `conflict_flag` 列） |

## 控制中心 Tasks

字段建议见 `docs/control-center-fields.md`。  
跑完后尽量更新 `status`、`result_summary`；若仍为 stub，日志标明 `stub`，群聊勿声称「已写入控制中心」除非确认成功。

## 密钥与权限

- Secrets 只从环境读取；报错只提变量名。  
- 权限错误：用白话说明「给应用开文档/多维表权限，并把表分享给应用」，不输出 token。  
- 禁止把 Webhook Bearer、App Secret 写入任何单元格。

## 样例与隐私

- 文档/评测/仓库内样例字段未齐 → 占位 + `TODO`。  
- 禁止把真实学生名单、联系方式提交进 git。

## 验收清单（本 Skill）

- [ ] URL/表 ID 已校验  
- [ ] 写入目标为草稿或已获正式授权  
- [ ] 字段名与表结构对齐；未知列已 TODO  
- [ ] 写后复读或说明未复读原因  
- [ ] 无密钥进表/进聊  
