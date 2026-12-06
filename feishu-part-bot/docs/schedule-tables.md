# 课表多维表：推荐多数据表结构

交付面用**多维表格多个数据表**（教师课表、学生课表、按月），不用云文档 Docs / Sheets。  
列名未齐时用占位 + `TODO`；**禁止**把真实学生名单提交进仓库。

## 推荐拓扑（优先）

**同一 Base 下多张数据表**（员工侧最简单：一个链接进门）：

```text
Base「帕特课表」（示例名）
├── 总课表              ← 唯一事实源（正式）
├── 总课表_草稿         ← Automation 默认写入
├── 教师课表            ← 分发结果（可再按视图筛老师）
├── 学生课表            ← 分发结果
├── 月度统计            ← 按月聚合上课数
├── 冲突报告            ← 可选；也可只在群聊列冲突
└── （控制中心可同 Base 或独立 Base）Tasks
```

按月：**不要**每月新建一整套 Base。在行上留 `month`（如 `2026-03`），用视图「本月教师课表」筛选。若单表过大再拆「教师课表_2026Q1」等，属优化而非默认。

## 备选拓扑

| 方案 | 何时用 |
| --- | --- |
| **总课表 Base + 分发 Base** | 正式总课表权限更严；老师/学生只读分发 Base |
| 控制中心独立 Base | Tasks/工作流与业务表权限分离（见 `control-center-fields.md`） |

分发 Base 示例：

```text
Base「课表分发」
├── 教师课表
├── 学生课表
├── 月度统计
└── 冲突报告
```

总课表 Base 仅：`总课表` + `总课表_草稿`。

## 各表字段（占位）

### 总课表 / 总课表_草稿

见 `schedule-schema.md`：`start_time`、`end_time`、`teacher`、`student`、`course_name`、`status`、`month`、`location`、`notes`、`conflict_flag` …

### 教师课表

| 占位列名 | 说明 |
| --- | --- |
| `teacher` | 老师 |
| `start_time` / `end_time` | 时段 |
| `student` | 学生（占位） |
| `course_name` | 课程 |
| `month` | `YYYY-MM`，便于按月视图 |
| `status` | 含取消则统计排除 |
| `source_record` | 总课表行 ID / 业务课次 ID |
| `distributed_at` | 分发写入时间（可选） |

### 学生课表

与教师课表对称：主键视角为 `student`；保留 `teacher`、`source_record`、`month`。

### 月度统计

| 占位列名 | 说明 |
| --- | --- |
| `month` | `YYYY-MM` |
| `subject_type` | `teacher` / `student` |
| `subject_name` | 人名占位 |
| `lesson_count` | 有效上课节数 |
| `cancelled_count` | 可选 |
| `stat_口径` | 短文本，如「status≠cancelled」 |
| `source_range` | 可选：统计覆盖的总课表说明 |

### 冲突报告（可选表）

| 占位列名 | 说明 |
| --- | --- |
| `conflict_type` | `teacher` / `student` / `invalid_time` / `missing_field` |
| `subject_name` | 当事人 |
| `time_a` / `time_b` | 两段时间 |
| `lesson_a` / `lesson_b` | 课次标识 |
| `month` | 可选 |
| `detected_at` | 检测时间 |

## Automation 写入约定

1. 默认写 `总课表_草稿`；授权后才写 `总课表`。  
2. 分发：写入 `教师课表` / `学生课表`（可先写带 `_草稿` 后缀的表，若你们建了的话）。  
3. 统计：写入 `月度统计`（按请求的月份）；群聊只给摘要。  
4. 冲突：群聊**必须**逐条列出；可选同步 `冲突报告`。  
5. 同 Base 多 table：链接需带对应 `?table=`；缺表则回复表名 TODO，勿改写 Docs。

## 员工可见说明

短版在 Project：`docs/part-schedule-ops-brief.md`。建表时按本文件列名对齐，或改名后告诉管理员更新 Skills / `TASK_FIELD` / schema 文档。
