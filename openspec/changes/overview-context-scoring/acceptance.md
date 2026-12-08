# 治理总览与上下文评分验收

日期：2026-10-13。范围：`overview-context-scoring`，沿用既有五个主页面，不执行真实发布或清空本地数据。

## 逐项结果

| 项目 | 验收结果 | 证据 |
| --- | --- | --- |
| 删除待进化项整卡与说明 | 通过；保留四个资产指标与底层进化记录 | governanceOverviewQuality、overviewDashboard 测试 |
| 五模块独立 0–2 均分 | 通过；记忆 / 上下文 / skill / Reason / Act，整体及四类产物均分与样本数 | overviewDashboard、governanceOverviewQuality |
| 0 分、缺失及复核版本 | 通过；0 有效、缺失不计分，不使用 Reason 替代；仅当前自动版本的人工复核生效 | overviewDashboard、reviews |
| 均衡上下文 Mock | 通过；四类产物分别 0 / 1 / 2 / 未评分，共 16 个独立 Case | contextScoringFixtures |
| 增量加载与历史保护 | 通过；同 seed 加载补齐示例，幂等；旧评分、既有复核、冻结报告保留 | contextScoringFixtures、datasetExecution |
| 新运行上下文评分与 Evidence | 通过；独立 Context 执行节点、过程记录和证据；旧执行无 Context 时仍未评分 | datasetExecution |
| 完整/部分覆盖口径 | 通过；Mock 批次 12 完整 / 4 部分覆盖；旧结果重评缺上下文时为部分覆盖，存储与选择器一致 | contextScoringFixtures、datasetExecution、v2Selectors |
| Trace 详情 / Evidence / 复核 | 通过；自动和人工评分分开，原始证据与历史不覆盖；当前展示统一“上下文” | moduleReview.integration、traceDetailProjection、reviews |
| 不推断上下文进化规则 | 通过；归因原文保留，未开放未定义进化入口 | moduleEvolution、moduleEvolutionMatrix、governanceTaxonomy |
| 总览 → Trace → Evidence → 复核 → 刷新 → 总览 | 通过；保留时间/环境/来源，PPT 3 个样本均分由 1.00 更新到 1.67 | governance-overview-dashboard 浏览器 4/4 |

## 最新验证

- 代码稳定后的相关单元及页面回归：14 文件，125/125 通过。
- `pnpm build` 通过；仅既有大包体积建议，无构建错误。
- 4174 服务返回 HTTP 200，保留现有开发服务。
- 最终批量执行与总览浏览器复测结果补记于下方。

## 扩展回归的已知边界

此前全量测试在修改进行中缓存了旧源文件，不能作为最终全绿证据；本轮相关失败已用稳定后的 125 项回归确认修复。另有与本轮总览无关的旧资产书签 `assetId=asset-executive-template` 被当前资产筛选清理的问题，独立复核确认是 `legacyAssetId` 尚未参与资产目录匹配；本轮不修改资产页面或删除该测试。

批量执行浏览器测试曾出现不同步骤超时（页面初始化、Query 保存、批次选择）；单独复测通过，最终联合复测单独运行以降低资源争用。不把失败运行描述为全量通过。

## Mock 与待配置

新增上下文评分、日志和交付物均为本地 Mock，不代表真实线上指标。真实上下文 Rubric、归因细项、进化门槛、人工模块评分的过程最终分聚合规则仍待配置。不因低分自动触发进化、不修改准出结论、不重新加权最终分。历史未评分保留未评分。
