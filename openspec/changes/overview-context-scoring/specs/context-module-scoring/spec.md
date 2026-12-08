## Purpose

为上下文提供独立的 0–2 过程质量评分，使治理总览的整体及各产物类型质量指标可反查原始 Trace、评分版本与 Evidence，并保留人工复核和缺失评测的真实状态。

## ADDED Requirements

### Requirement: Simplified asset overview
The overview SHALL remove the pending-evolution metric card and its confirmed-trigger/unpublished description, without deleting underlying evolution records or changing other metrics.

#### Scenario: Overview asset metrics
- **WHEN** a user opens the overview
- **THEN** the asset dashboard contains no pending-evolution card and retains evolved assets, evolution items, related Traces and post-release artifact average

### Requirement: Independent context quality
The system SHALL display Memory, Context, Skill, Reason and Act as independently scored modules on the 0–2 scale, with overall and PPT / Word / Excel / 生图 averages and effective sample counts. Context scores MUST come from exact context assessments rather than another module.

#### Scenario: Context scores include zero and exclude absence
- **WHEN** scoped Traces have context scores 0, 1, 2 and an unscored historical assessment
- **THEN** the context average is 1 over three scored samples and absence is not counted as zero

### Requirement: Context assessment and human review
Context assessments SHALL display exact automatic scores, Judge Reason, Evidence and versions in Trace details and support additive 0–2 human review with the same validation and history as other scored modules.

#### Scenario: Review context
- **WHEN** a user opens a scored context module, enters a valid human score and reason, and saves
- **THEN** a new review persists while the original automatic evidence and frozen reports remain unchanged

### Requirement: Safe Mock transition and unknown standards
The system SHALL add balanced authored context Mock examples for all four product types and return context scores in new local dataset executions. It MUST preserve unscored old records and immutable reports; unresolved attribution dimensions and gate rules remain pending.

#### Scenario: Existing snapshot upgrade
- **WHEN** a user reloads an older local snapshot
- **THEN** new context examples become available without modifying prior scores, manual reviews, run snapshots or gate decisions

#### Scenario: Standards are not inferred
- **WHEN** a context score is shown
- **THEN** the Mock standard and pending real rubric are explicit and no Reason attribution wording or automatic evolution eligibility is fabricated

### Requirement: Exact drilldown
Context average cells SHALL open only their counted Traces, retain source filters and enable context scoring evidence inspection.

#### Scenario: Product context average drilldown
- **WHEN** a user clicks a product's context score
- **THEN** the destination contains only matching assessed Traces and the user can inspect the context score and Evidence and return to the overview
