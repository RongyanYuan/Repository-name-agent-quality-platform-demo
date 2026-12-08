## Why

资产管理需要以用户绑定的个人 Skill、固定进化版本与实际驱动 Trace 为基础回查进化，当前触发数据集、泛化的关联数及占位历史状态容易混淆。

## What Changes

- 个人 Skill 按「资产类型 → User ID → 个人 Skill → 版本」必选级联；未选用户时不开放个人 Skill、跨用户统计或报告，分数、历史与报告保持相同用户范围。
- 资产管理与 HTML 报告移除触发数据集展示，保留底层历史数据。
- 统一“驱动进化的关联 Trace”口径，仅使用已评测且有明确来源关系的任务 Trace，区分执行源版本与形成的候选版本。
- 增加默认收起、每页 10 条的 Trace 产物表现；点击历史计数自动展开并筛选；Trace ID 可回查 Case / Trace，并保留返回上下文。
- 历史进化阶段与版本生效状态分列；依据明确事件、验证与发布记录计算，未知保持待确认/待配置。
- 报告同步用户、版本、驱动 Trace 与有效链接。

## Capabilities

### New Capabilities
- `asset-user-evolution-traces`: 用户绑定资产、版本进化来源、可折叠 Trace 明细及报告。

### Modified Capabilities

无；此前 Case / Trace 改版方案保持待实施状态。

## Impact

资产目录的可选 ownerUserId 与进化版本来源字段、增量 Mock、资产选择器、资产页面、报告和对应测试。无外部 API 调用、发布或新页面。
