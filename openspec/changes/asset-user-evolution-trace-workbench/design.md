## Context

See proposal.md. The asset page derives performance by execution version, while historical contributions currently point at source versions and have placeholder statuses. Owner scope does not identify a personal Skill user. Existing local data, reviews, experiments and frozen reports belong to the user.

## Goals / Non-Goals

Goals: explicit personal ownership; precise evolution-version provenance; a bounded Trace table; consistent downloadable HTML. Non-goals: implement the deferred Case / Trace redesign, real identity/authentication, real generation or publishing, or delete dataset records.

## Decisions

- Optional `ownerUserId` on personal Skill/catalog and optional explicit source/result version IDs on asset contribution records. Missing owners remain unbound; never infer ownership from whoever executed a Trace. Two authored users and multiple versions demonstrate scope isolation.
- Personal filtering is an ordered cascade: asset type → required User ID → personal Skill → version. User ID is the second control, not an optional all-users filter. Without a valid owner, the Skill control has no choices and is disabled, personal aggregates/history are empty and report download is disabled. A direct Skill bookmark without an explicit user restores its authored owner; an explicit invalid user clears the asset/version/Trace state rather than falling back. Changing or clearing the user clears downstream selections. After a user is selected, an aggregate of that user's Skills is allowed.
- A new pure projection resolves source Findings/Attributions and exact evaluated Trace/package edges; no Case-wide sibling fallback. Prefer explicit result-version binding, otherwise prove candidate version from an exactly linked variant; unknown result versions remain explicit and do not masquerade as the currently selected version. Keep legacy source-version contributions intact.
- The selector exposes scoped history rows, unique driving Trace rows, source execution version, resulting evolution versions, source assessment score and exact reference. Performance curves continue to use the selected version's outputs, independently of driver scores. Personal owners must match asset identity and source Session owner.
- Split progress from deployment. Progress uses the current exact evolution paths: unconfirmed → collecting (cluster only) → ready → processing → awaiting validation → validating → passed. Explicit rejected attribution, gate rejection, runtime failure and pending rules remain separate branches. Each stage includes reason and recorded event time; no inference from low scores, generic HISTORICAL flags or changed timestamps. Result deployment uses explicit asset-version metadata and, for personal assets, labels owner-specific effect.
- Preserve time semantics: artifact performance uses Query time; evolution membership is scoped by the associated evolution event time and can point to earlier Query sources. Explain both in the page/report.
- Store `assetUserId`, `assetTraceRecordId`, `assetTracesOpen`, `assetTracePage` in URL for return/reload. Default collapsed, paginate 10 rows after filtering, preserve open/page across folding. History counts open exact record scope. Changing asset/version/user resets incompatible history selection/page. Latest/all version behavior remains explicit.
- Trace hyperlinks use absolute platform URLs with exact trace/case/package and returnTo to the full asset route. Export all filtered driving rows (not only the visible page) with the same projection; escape dynamic content and remove dataset columns/links.

## Risks / Trade-offs

- Unlinked legacy histories lack result versions → retain known records with explicit missing provenance, never assign to a random version.
- Local owner metadata is not authentication → mark fixtures Mock and avoid cross-user association in selectors.
- Existing global/category metrics use older contribution counts → project driving counts for this asset page/report without changing global overview or historical source records.

## Migration Plan

Add authored fixtures idempotently in seed/load, preserving local edits and snapshots. No schema reset. New optional fields remain compatible with old persisted data.
