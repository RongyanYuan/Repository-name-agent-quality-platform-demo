## Context

See proposal.md for scope. CONTEXT exists in the module schema, but overview selectors and review validation currently suppress it. Old records intentionally use N/A with missing scores. The module review ledger, frozen reports and dataset run responses are immutable evidence.

## Goals / Non-Goals

Goals: remove the one metric card; enable independent context score aggregation, exact Trace inspection and human review; add transparent Mock examples while protecting old records.

Non-goals: define real context rubric dimensions, change Reason's “没有充分结合上文” attribution, grant evolution eligibility from scores, or recalculate process-final scores using a new weight.

## Decisions

- Reuse CONTEXT and normalize the displayed module label to 上下文; keep PRD attribution text and IDs unchanged. Missing automatic/context rubric remains 未评分 / 待配置, and zero is a valid score.
- Remove score/review-only special guards; keep context's unresolved evolution attribution separate. Evidence inspection and review are available, but no new context evolution dimensions or thresholds are added.
- Aggregate latest assessments per Trace using version-matched human reviews, as existing modules do. Add an overall column plus four product columns with counts; missing samples stay excluded.
- Add a distinct context-scored Mock batch and Cases for PPT / Word / Excel / 生图, with 0/1/2 plus a missing example, timestamped within configured demo windows. Never overwrite older N/A packages just to fill a chart.
- Add fixtures idempotently during seed creation and repository read so existing local snapshots receive new records while local reviews and frozen reports are unchanged.
- New local executions return their own context score, Evidence and evaluation record. Final process score remains an independent Mock response; its aggregation rule remains pending.
- The overview's pending metric is removed only at the display layer; underlying eligibility records stay accessible in existing detail flows.

## Risks / Trade-offs

- Old N/A records can remain unscored → show them explicitly, never substitute zero or a Reason value.
- Global fixtures affect denominator counts → new objects are identified as Mock and tests cover exact per-scenario scoring and non-destructive load.
- Score enablement could imply defined business attribution → retain pending attribution and rubric notices, do not create eligibility or gate decisions automatically.

## Migration Plan

Use additive fixture enrichment and optional existing fields, without schema reset. Validate the graph on repository load and preserve raw storage on errors. No installation or external service changes are required.
