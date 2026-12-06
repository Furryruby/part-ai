# 课表多维表字段占位（草案）

样例字段未齐前使用下列**占位列名**。落地真实表后替换本文件，并同步 Skills。  
**禁止**把真实学生名单、联系方式提交进仓库；示例用 `学生A` / `TBD_STUDENT_1`。

多数据表拓扑（教师课表 / 学生课表 / 月度统计 / 同 Base 或双 Base）见 **`schedule-tables.md`**。

## 总课表（逻辑列）

| 占位列名 | 含义 | 备注 |
| --- | --- | --- |
| `lesson_id` | 课次业务 ID | 可选；也可用记录 ID |
| `start_time` | 开始时间 | TODO：对齐真实列/时区 |
| `end_time` | 结束时间 | 缺则尝试从时段文本解析 |
| `teacher` | 老师 | TODO |
| `student` | 学生 | TODO；多人时约定分隔或关联 |
| `course_name` | 课程名 | 可选 |
| `month` | `YYYY-MM` | 按月视图；勿每月新建 Base |
| `status` | 状态 | 如 `scheduled` / `cancelled` |
| `location` | 地点 | 可选 |
| `notes` | 备注 | 可选 |
| `conflict_flag` | 冲突标记 | 草稿表可用 |
| `source_record` | 溯源 | 分发表指向总课表行 |

## 教师课表 / 学生课表 / 月度统计

字段表见 `schedule-tables.md`。派生表必留 `source_record`、`month`、`start_time`、`end_time`。

## Sheets / Docs

课表主数据面是 **Bitable 多数据表**。Sheets/Docs 能力边界见 `automation-prompt.md`：当前仓库不实现云文档/电子表格 API。
