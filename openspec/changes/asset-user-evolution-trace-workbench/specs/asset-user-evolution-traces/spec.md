## Purpose

Provide an asset workbench that scopes personal Skills to their bound user and connects each evolved version to its exact evaluated source Traces, with clear progress, reversible navigation and a matching downloadable report.

## ADDED Requirements

### Requirement: Personal Skill ownership scope
The workbench SHALL order personal Skill filters as asset type, required User ID, personal Skill and version, and apply the same bound-user scope to asset choices, versions, performance, evolution history and reports. Other asset categories SHALL clear this filter.

#### Scenario: Personal category selected before a user
- **WHEN** the user selects the personal Skill asset type without a valid User ID
- **THEN** the second filter requests User ID, the third personal Skill filter and version filter remain disabled, no cross-user personal metrics or history appear, and report download remains disabled

#### Scenario: Personal owner changes
- **WHEN** a user selects a different User ID
- **THEN** only that user's personal Skill instances and corresponding data appear, incompatible asset/version/Trace selections clear and a direct Skill link without an explicit user supplies its recorded owner

#### Scenario: Invalid user in a direct URL
- **WHEN** a personal Skill URL explicitly supplies an unknown User ID
- **THEN** the invalid user and dependent asset/version/Trace state clear, without falling back to the linked asset's owner or all users

### Requirement: Exact driving Trace provenance
The system SHALL display only evaluated task Traces explicitly linked to a version's evolution and distinguish source execution version from resulting evolution version. Counts MUST deduplicate Trace identities and MUST NOT include sibling Traces or validation-only samples.

#### Scenario: Older source drives a new version
- **WHEN** v2.5 Trace evidence explicitly drives v2.6
- **THEN** selecting v2.6 displays the source Trace labelled v2.5 → v2.6 and its own assessment, separately from v2.6 output performance

### Requirement: Collapsible paginated Trace details
The asset page SHALL display a Trace artifact performance section collapsed by default, with driving Trace count, expandable records and pagination of ten rows. Folding MUST retain the scope and page. Selecting a history count SHALL open the exact record's Traces.

#### Scenario: Inspect a large Trace collection
- **WHEN** the user expands, changes page, folds and expands the section
- **THEN** the selected page and scope remain, and each Trace ID links to its exact Case / Trace detail with a return URL preserving asset filters

### Requirement: Explicit evolution progress and effect
Evolution history SHALL separate progress from the result version's deployment/effect status, show causes and known event times, and keep missing evidence pending. Personal effect MUST identify the bound user.

#### Scenario: Verification does not imply deployment
- **WHEN** an exact evolution record has passed verification but no actual deployment
- **THEN** verification is shown as passed while the result remains undeployed; missing rules or source provenance do not become completed

### Requirement: Dataset-free asset history and matching report
The asset page and exported HTML SHALL omit triggering datasets and instead include filtered user/version history and driving Trace records with valid platform links. Stored dataset and frozen history records MUST remain intact.

#### Scenario: Download a filtered personal report
- **WHEN** the user downloads a selected personal Skill report
- **THEN** the HTML contains that user's scope, all filtered driving Trace records and working absolute Trace links, with no triggering dataset column

### Requirement: Additive Mock compatibility
New owner/provenance Mock examples SHALL be idempotent and preserve existing user data, reviews and frozen reports.

#### Scenario: Reload an existing workspace
- **WHEN** an older local workspace loads twice
- **THEN** the examples are added once without overwriting its existing assessments, ownership edits or historical snapshots
