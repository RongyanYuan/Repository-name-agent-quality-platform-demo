import type { AssetCatalogEntry, AssetCatalogKind, AssetEvolutionContribution, AssetVersion, EvolutionRecord, EvolutionState, Trace, TraceEvaluationPackage } from '../domain'
import { createIdentityResolver } from '../identity'
import { automaticModuleRevisionId, projectModuleReview } from '../reviews'
import { selectEvolutionRecord, type EvolutionRecordProjection, type ModuleEvolutionPath } from './moduleEvolution'
import { normalizeSkillVersion } from './skillWorkspace'

export interface AssetEvolutionWorkbenchFilters {
  assetId?: string; kind?: AssetCatalogKind; ownerUserId?: string; versionId?: string; from?: string; to?: string
}
export interface AssetEvolutionStatus {
  label: string; reason: string; at?: string; tone?: 'success' | 'warning' | 'danger' | 'neutral'
}
export interface AssetEvolutionHistoryRow {
  id: string; assetId: string; evolutionRecordId: string; attributionLabel: string
  sourceVersion: string; resultVersion: string; resultVersionId?: string; createdAt: string; traceIds: string[]
  stage: AssetEvolutionStatus; effect: AssetEvolutionStatus
}
export interface AssetDrivingTraceRow {
  traceId: string; caseId: string; query: string; verticalScenario: string; sourceVersion: string
  resultVersions: string[]; attributionLabels: string[]; evolutionRecordIds: string[]
  packageId: string; score?: number; queryAt: string
}

const unique = <T,>(items: T[]) => [...new Set(items)]
const knownTime = (value?: string) => value && Number.isFinite(Date.parse(value)) ? value : undefined
const normalize = (value?: string) => normalizeSkillVersion(value).trim().toLowerCase()
const status = (label: string, reason: string, at?: string, tone: AssetEvolutionStatus['tone'] = 'neutral'): AssetEvolutionStatus => ({ label, reason, at: knownTime(at), tone })
const latestTime = (values: Array<string | undefined>) => values.filter((value): value is string => Boolean(knownTime(value))).sort((a, b) => Date.parse(b) - Date.parse(a))[0]
const moduleMatches = (record: EvolutionRecord, code: string) => record.target.governanceObject === 'OTHER_BADCASE' || code === record.target.governanceObject.toUpperCase() || record.target.governanceObject === 'Act' && code === 'TOOL'

/** Ownership is authored metadata. A task executor can never supply a missing owner. */
export function resolveAssetOwnerUserId(state: EvolutionState, asset: AssetCatalogEntry): string | undefined {
  const skillOwner = state.skills.find(item => item.id === asset.skillId)?.ownerUserId
  if (asset.ownerUserId && skillOwner && asset.ownerUserId !== skillOwner) return undefined
  return asset.ownerUserId ?? skillOwner
}

function recordMatchesAsset(asset: AssetCatalogEntry, record: EvolutionRecord) {
  if (record.target.kind === 'SKILL') return asset.skillId === record.target.skillId
  if (asset.skillId) return false
  const kinds: Record<string, AssetCatalogKind[]> = { Memory: ['MEMORY'], Act: ['TOOL'], Reason: ['SYSTEM_PROMPT', 'OTHER_CAPABILITY'], Context: ['OTHER_CAPABILITY'], OTHER_BADCASE: ['OTHER_CAPABILITY'] }
  return kinds[record.target.governanceObject]?.includes(asset.kind) ?? false
}

interface ExactSource { trace: Trace; pkg: TraceEvaluationPackage; path: ModuleEvolutionPath; current: boolean }

function exactSources(state: EvolutionState, asset: AssetCatalogEntry, record: EvolutionRecord, projection: EvolutionRecordProjection | undefined, canonical: (id: string) => string, sourceVersion?: AssetVersion): ExactSource[] {
  const owner = asset.kind === 'PERSONAL_SKILL' ? resolveAssetOwnerUserId(state, asset) : undefined
  const targetVersion = record.target.kind === 'SKILL' ? record.target.skillVersion : record.target.targetVersion
  if (sourceVersion && targetVersion && normalize(sourceVersion.version) !== normalize(targetVersion)) return []
  return (projection?.paths ?? []).flatMap(path => {
    const finding = path.finding
    const trace = state.traces.find(item => canonical(item.id) === canonical(finding.traceId) && item.caseId === finding.caseId)
    const pkg = state.tracePackages.find(item => item.id === finding.packageId && canonical(item.traceId) === canonical(finding.traceId) && item.caseId === finding.caseId)
    if (!trace || !pkg || !['EVALUATED', 'PARTIAL'].includes(pkg.status) || pkg.sessionId !== trace.sessionId || finding.sessionId !== trace.sessionId) return []
    if (asset.skillId && (!pkg.skillIds.includes(asset.skillId) || !targetVersion || normalize(pkg.skillVersion ?? trace.skillVersion) !== normalize(targetVersion))) return []
    if (pkg.skillVersion && trace.skillVersion && normalize(pkg.skillVersion) !== normalize(trace.skillVersion)) return []
    if (asset.kind === 'PERSONAL_SKILL' && (!owner || !state.sessions.some(item => item.id === trace.sessionId && item.userId === owner))) return []
    const scores = pkg.moduleScores.filter(item => item.packageId === pkg.id && canonical(item.traceId) === canonical(trace.id) && item.caseId === trace.caseId && item.moduleCode === finding.moduleCode && moduleMatches(record, item.moduleCode))
    const binding = path.binding
    const score = binding ? scores.find(item => item.id === binding.moduleScoreId) : scores.length === 1 ? scores[0] : undefined
    if (!score || binding && (!binding.automaticRevisionId.trim() || binding.processEvaluationId && !state.processEvals.some(item => item.id === binding.processEvaluationId && canonical(item.traceId) === canonical(trace.id) && item.caseId === trace.caseId))) return []
    return [{ trace, pkg, path, current: !binding || binding.automaticRevisionId === automaticModuleRevisionId(score) }]
  })
}

/** An explicit binding wins; inference needs the same source issue, Skill and version. */
function resultVersionFor(state: EvolutionState, asset: AssetCatalogEntry, contribution: AssetEvolutionContribution, record: EvolutionRecord | undefined, projected: EvolutionRecordProjection | undefined) {
  const versions = (state.assetVersions ?? []).filter(item => item.assetId === asset.id)
  if (contribution.resultAssetVersionId) return versions.find(item => item.id === contribution.resultAssetVersionId)
  if (!record) return undefined
  const provenVariantIds = new Set(projected?.paths.flatMap(path => path.history.filter(item => item.stage === 'VARIANT').flatMap(item => item.refs.filter(ref => ref.kind === 'variant').map(ref => ref.id))) ?? [])
  const candidates = unique(state.variants.filter(variant => {
    if (!record.variantIds.includes(variant.id) || !provenVariantIds.has(variant.id)) return false
    if (record.target.kind === 'SKILL') {
      const target = record.target
      return variant.targets?.some(item => item.skillId === target.skillId && normalize(item.skillVersion ?? item.skillVersionId) === normalize(target.skillVersion) && (item.attributionId ?? item.evolutionItemId) === target.attributionId) && normalize(variant.currentVersion) === normalize(target.skillVersion)
    }
    return variant.targetModule === record.target.governanceObject && Boolean(record.target.targetVersion) && normalize(variant.currentVersion) === normalize(record.target.targetVersion)
  }).map(item => normalize(item.candidateVersion)))
  const matching = versions.filter(version => candidates.includes(normalize(version.version)))
  return matching.length === 1 ? matching[0] : undefined
}

function pathProgress(state: EvolutionState, path: ModuleEvolutionPath, canonical: (id: string) => string): AssetEvolutionStatus {
  const eligibility = path.eligibility
  if (eligibility.code === 'REJECTED') return status('不进入进化', eligibility.reason, eligibility.at, 'danger')
  if (eligibility.code !== 'CONFIRMED') return status(eligibility.label, eligibility.reason, eligibility.at, 'warning')
  const gate = path.gate
  if (gate.code === 'REJECTED') return status('验证未通过', gate.reason, gate.at, 'danger')
  if (gate.code === 'FAILED') return status('执行失败', gate.reason, gate.at, 'danger')
  if (gate.code === 'MANUAL_REVIEW') return status('待人工复核', gate.reason, gate.at, 'warning')
  if (gate.code === 'PASS') return status('验证通过', gate.reason, gate.at, 'success')
  if (gate.code === 'RUNNING') return status('验证中', gate.reason, gate.at, 'warning')
  if (path.experiments.length) return status('待验证', gate.reason, gate.at, 'warning')
  if (path.routing.code === 'REJECTED') return status('分流被拒绝', path.routing.reason, path.routing.at, 'danger')
  const eventTime = (kind: 'variant' | 'issue', ids: string[], codes: string[]) => latestTime((state.governanceEvents ?? []).filter(item => item.relationType === 'TRACE_SOURCE' && canonical(item.traceId) === canonical(path.finding.traceId) && item.sourceRef?.kind === kind && ids.includes(item.sourceRef.id) && codes.includes(item.statusCode)).map(item => item.occurredAt))
  const variants = path.history.filter(item => item.stage === 'VARIANT')
  if (variants.length) {
    const variantIds = variants.flatMap(item => item.refs.filter(ref => ref.kind === 'variant').map(ref => ref.id))
    const draftOnly = state.variants.filter(item => variantIds.includes(item.id)).every(item => item.status === 'DRAFT')
    return status(draftOnly ? '进化中' : '待验证', draftOnly ? '本轮候选变体已建立，正在处理。' : '本轮候选已建立，尚未关联通过的验证结论。', draftOnly ? latestTime(variants.map(item => item.at)) : eventTime('variant', variantIds, ['READY']), 'warning')
  }
  if (['ACKNOWLEDGED', 'DELIVERED', 'RESOLVED'].includes(path.routing.code)) return status('进化中', path.routing.reason, path.routing.at, 'warning')
  const issueIds = path.history.flatMap(item => item.stage === 'ISSUE' ? item.refs.filter(ref => ref.kind === 'issue').map(ref => ref.id) : [])
  if (state.issues.some(item => issueIds.includes(item.id) && item.status === 'FIXING')) return status('进化中', '本轮精确关联的问题正在修复，尚未建立可验证的候选。', eventTime('issue', issueIds, ['FIXING', 'IN_PROGRESS']), 'warning')
  return status('待进化', eligibility.reason, eligibility.at)
}

function progressFor(state: EvolutionState, sources: ExactSource[], canonical: (id: string) => string): AssetEvolutionStatus {
  const current = sources.filter(item => item.current)
  if (!current.length) return status('待确认', sources.length ? '来源评测已被修订，当前进化状态需重新确认。' : '缺少精确的已评测来源 Finding / Trace / 评测包，不能推断进化完成。', undefined, 'warning')
  const stages = current.map(item => pathProgress(state, item.path, canonical))
  const order = ['不进入进化', '分流被拒绝', '规则待配置', '优化方式待确认', '待确认', '积累中', '执行失败', '验证未通过', '待人工复核', '待进化', '进化中', '待验证', '验证中', '验证通过']
  stages.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label))
  const selected = stages[0]
  return { ...selected, at: latestTime(stages.filter(item => item.label === selected.label).map(item => item.at)) }
}

function effectFor(state: EvolutionState, asset: AssetCatalogEntry, result: AssetVersion | undefined, sources: ExactSource[], owner?: string): AssetEvolutionStatus {
  const suffix = asset.kind === 'PERSONAL_SKILL' ? `；绑定用户 ${owner ?? '未绑定'}` : ''
  if (!result) return status('待确认', `未记录可证明的进化结果版本${suffix}。`, undefined, 'warning')
  const rollbacks = sources.flatMap(source => {
    const { path } = source
    if (path.release.code !== 'ROLLED_BACK') return []
    const releaseIds = path.release.refs.filter(ref => ref.kind === 'release').map(ref => ref.id)
    const candidateIds = new Set(path.history.flatMap(item => item.stage === 'VARIANT' ? item.refs.filter(ref => ref.kind === 'variant').map(ref => ref.id) : []))
    return path.releases.filter(release => release.status === 'ROLLED_BACK' && releaseIds.includes(release.id) && release.variantIds.some(id => candidateIds.has(id) && state.variants.some(variant => variant.id === id && normalize(variant.candidateVersion) === normalize(result.version)))).map(release => ({ release, at: path.release.at }))
  }).sort((a, b) => (Date.parse(b.at ?? '') || 0) - (Date.parse(a.at ?? '') || 0) || a.release.id.localeCompare(b.release.id))
  if (rollbacks.length) return status('已回滚', `结果版本 ${result.version} 的精确关联发布已回滚${suffix}${rollbacks[0].release.rollbackReason ? `；${rollbacks[0].release.rollbackReason}` : ''}。`, rollbacks[0].at, 'danger')
  const deployment = result.deployment
  if (!deployment) return status('待确认', `结果版本 ${result.version} 的实际部署信息未记录${suffix}。`, undefined, 'warning')
  if (deployment.status === 'NOT_DEPLOYED') return status('未部署', `结果版本 ${result.version} 尚未部署${suffix}。`, deployment.updatedAt)
  if (deployment.status === 'OFFLINE') return status('已下线', `结果版本 ${result.version} 已下线${suffix}。`, deployment.updatedAt)
  if (!deployment.environment) return status('待确认', `结果版本 ${result.version} 已记录部署状态，生效环境未确认${suffix}。`, deployment.updatedAt, 'warning')
  const label = deployment.environment === 'Staging' ? '验证环境' : deployment.status === 'CANARY' ? '灰度中' : asset.kind === 'PERSONAL_SKILL' ? '已对用户生效' : '已上线'
  return status(label, `结果版本 ${result.version} · ${deployment.environment}${suffix} · ${deployment.source === 'MOCK' ? 'Mock 部署记录' : '实际部署记录'}。`, deployment.updatedAt, deployment.status === 'CANARY' ? 'warning' : 'success')
}

function sourceScore(state: EvolutionState, source: ExactSource): number | undefined {
  const code = source.pkg.moduleScores.find(item => item.moduleCode === 'OUTCOME' && item.packageId === source.pkg.id && item.traceId === source.pkg.traceId && item.caseId === source.pkg.caseId)
  if (code) {
    const reviewed = projectModuleReview(code, state.moduleReviews)
    const hasHumanAssessment = reviewed.reviewState === 'REVIEWED' || reviewed.humanStatus !== undefined || reviewed.humanScore !== undefined
    const score = hasHumanAssessment ? reviewed.humanScore : reviewed.score === undefined ? undefined : reviewed.score * (reviewed.scoreScale === '0-2' ? 1 : 2)
    return score !== undefined && Number.isFinite(score) ? Math.min(2, Math.max(0, score)) : undefined
  }
  const rating = source.pkg.rating?.outcomeFinal
  if (rating !== undefined && Number.isFinite(rating)) return Math.min(2, Math.max(0, rating))
  const linkedIds = source.pkg.rating?.outcomeDimensions.flatMap(item => item.evaluationId ? [item.evaluationId] : []) ?? []
  const onePackage = state.tracePackages.filter(item => item.traceId === source.pkg.traceId).length === 1
  const outcome = state.outcomeEvals.filter(item => item.traceId === source.trace.id && item.caseId === source.trace.caseId && (item.isFinal === true || item.isFinal === undefined && /^(最终产物|最终产物评分|产物总分|最终结果|final|overall)$/i.test(item.dimension.trim())) && (linkedIds.includes(item.id) || onePackage && source.trace.artifactIds.includes(item.artifactId))).sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))[0]
  return outcome?.score !== undefined && Number.isFinite(outcome.score) ? Math.min(2, Math.max(0, outcome.score * (outcome.scoreScale === '0-2' ? 1 : 2))) : undefined
}

export function selectAssetEvolutionWorkbench(state: EvolutionState, filters: AssetEvolutionWorkbenchFilters = {}): {
  history: AssetEvolutionHistoryRow[]; traces: AssetDrivingTraceRow[]; traceCount: number
} {
  if (filters.from && !knownTime(filters.from) || filters.to && !knownTime(filters.to) || filters.from && filters.to && Date.parse(filters.from) > Date.parse(filters.to)) return { history: [], traces: [], traceCount: 0 }
  const assets = new Map((state.assetCatalog ?? []).filter(asset => {
    if (filters.assetId && asset.id !== filters.assetId || filters.kind && asset.kind !== filters.kind) return false
    if (asset.kind === 'PERSONAL_SKILL') {
      const owner = resolveAssetOwnerUserId(state, asset)
      return !filters.ownerUserId || owner === filters.ownerUserId
    }
    return !filters.ownerUserId
  }).map(asset => [asset.id, asset]))
  const history: AssetEvolutionHistoryRow[] = []
  const traces = new Map<string, AssetDrivingTraceRow>()
  const tracePackages = new Map<string, TraceEvaluationPackage>()
  const resolve = createIdentityResolver(state)
  const canonical = (id: string) => resolve('trace', id)
  const projections = new Map<string, EvolutionRecordProjection | undefined>()
  for (const contribution of state.assetEvolutionContributions ?? []) {
    const asset = assets.get(contribution.assetId)
    if (!asset || (filters.from || filters.to) && !knownTime(contribution.createdAt) || filters.from && Date.parse(contribution.createdAt) < Date.parse(filters.from) || filters.to && Date.parse(contribution.createdAt) > Date.parse(filters.to)) continue
    const record = state.evolutionRecords?.find(item => item.id === contribution.evolutionRecordId)
    if (record && !recordMatchesAsset(asset, record)) continue
    if (record && !projections.has(record.id)) projections.set(record.id, selectEvolutionRecord(state, record.id))
    const projection = record ? projections.get(record.id) : undefined
    const sourceVersion = state.assetVersions?.find(item => item.id === (contribution.sourceAssetVersionId ?? contribution.assetVersionId) && item.assetId === asset.id)
    const resultVersion = resultVersionFor(state, asset, contribution, record, projection)
    if (filters.versionId && filters.versionId !== 'ALL' && resultVersion?.id !== filters.versionId) continue
    const sources = record && (!contribution.sourceAssetVersionId || sourceVersion) ? exactSources(state, asset, record, projection, canonical, sourceVersion) : []
    const sourceLabel = sourceVersion?.version ?? (record?.target.kind === 'SKILL' ? record.target.skillVersion : record?.target.targetVersion) ?? '待确认'
    const resultLabel = resultVersion?.version ?? '待确认'
    const owner = resolveAssetOwnerUserId(state, asset)
    const traceIds = unique(sources.map(source => canonical(source.trace.id)))
    history.push({ id: contribution.id, assetId: asset.id, evolutionRecordId: contribution.evolutionRecordId, attributionLabel: contribution.attributionLabel, sourceVersion: sourceLabel, resultVersion: resultLabel, resultVersionId: resultVersion?.id, createdAt: contribution.createdAt, traceIds, stage: progressFor(state, sources, canonical), effect: effectFor(state, asset, resultVersion, sources, owner) })
    for (const source of sources) {
      const traceId = canonical(source.trace.id)
      const existing = traces.get(traceId)
      if (existing) {
        existing.resultVersions = unique([...existing.resultVersions, resultLabel])
        existing.attributionLabels = unique([...existing.attributionLabels, contribution.attributionLabel])
        existing.evolutionRecordIds = unique([...existing.evolutionRecordIds, contribution.evolutionRecordId])
        const previousPackage = tracePackages.get(traceId)!
        const sourceAt = Date.parse(source.pkg.createdAt) || 0
        const previousAt = Date.parse(previousPackage.createdAt) || 0
        if (sourceAt < previousAt || sourceAt === previousAt && source.pkg.id.localeCompare(previousPackage.id) <= 0) continue
      }
      const caseItem = state.cases.find(item => item.id === source.trace.caseId)
      traces.set(traceId, { traceId, caseId: source.trace.caseId, query: source.pkg.query, verticalScenario: source.trace.verticalScenario ?? caseItem?.verticalScenario ?? '未记录', sourceVersion: asset.skillId ? source.pkg.skillVersion ?? source.trace.skillVersion ?? sourceLabel : sourceLabel, resultVersions: existing?.resultVersions ?? [resultLabel], attributionLabels: existing?.attributionLabels ?? [contribution.attributionLabel], evolutionRecordIds: existing?.evolutionRecordIds ?? [contribution.evolutionRecordId], packageId: source.pkg.id, score: sourceScore(state, source), queryAt: source.trace.queryAt ?? source.trace.startedAt ?? source.trace.createdAt })
      tracePackages.set(traceId, source.pkg)
    }
  }
  history.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt) || a.id.localeCompare(b.id))
  const rows = [...traces.values()].sort((a, b) => Date.parse(b.queryAt) - Date.parse(a.queryAt) || a.traceId.localeCompare(b.traceId))
  return { history, traces: rows, traceCount: rows.length }
}
