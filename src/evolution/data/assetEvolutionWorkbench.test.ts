import { describe, expect, it } from 'vitest'
import { createInitialEvolutionData } from '../data'
import type { AssetVersion, EvolutionRecord, EvolutionState, TraceEvaluationPackage } from '../domain'
import { resolveAssetOwnerUserId, selectAssetEvolutionWorkbench } from './assetEvolutionWorkbench'

const at = '2026-10-01T00:00:00Z'
const stamp = { createdAt: at, updatedAt: '2026-10-14T00:00:00Z' }
const seed = createInitialEvolutionData()

function fixture(personal = false) {
  // Each edited relationship collection below is replaced with isolated entities.
  const state: EvolutionState = { ...seed }
  const trace = { ...structuredClone(state.traces[0]), ...stamp, id: 'source', caseId: 'case', sessionId: 'session', queryAt: '2026-09-10T00:00:00Z', skillVersion: '2.5.0', skillCategory: personal ? 'PERSONAL_SKILL' as const : 'PRODUCTION_SKILL' as const }
  const caseItem = { ...structuredClone(state.cases[0]), ...stamp, id: 'case', sessionId: 'session', skillIds: ['skill'], traceIds: ['source', 'sibling', 'validation'], query: '生成季度汇报', verticalScenario: 'PPT' as const }
  state.traces = [trace, { ...trace, id: 'sibling' }, { ...trace, id: 'validation' }]
  state.cases = [caseItem]
  state.sessions = [{ ...structuredClone(state.sessions[0]), ...stamp, id: 'session', userId: 'owner-a', caseIds: ['case'], traceIds: caseItem.traceIds }]
  state.identityAliases = []
  const score = { ...structuredClone(state.tracePackages.flatMap(item => item.moduleScores).find(item => item.moduleCode === 'SKILL')!), ...stamp, id: 'score', packageId: 'package', traceId: 'source', caseId: 'case', automaticRevisionId: 'automatic-source', score: 1.6, scoreScale: '0-2' as const }
  const outcome = { ...score, id: 'outcome-score', moduleCode: 'OUTCOME' as const, score: 0.6 }
  const pkg: TraceEvaluationPackage = { ...structuredClone(state.tracePackages[0]), ...stamp, id: 'package', traceId: 'source', caseId: 'case', sessionId: 'session', query: caseItem.query, skillIds: ['skill'], skillVersion: '2.5.0', status: 'EVALUATED', skillCategory: trace.skillCategory, moduleScores: [score, outcome], rating: { scale: '0-2', rubric: 'source', outcomeFinal: 0.6, processDimensions: [], outcomeDimensions: [] } }
  state.tracePackages = [pkg]
  state.skills = [{ ...structuredClone(state.skills[0]), ...stamp, id: 'skill', category: trace.skillCategory, type: personal ? 'PERSONAL' : 'OFFICIAL', ownerUserId: personal ? 'owner-a' : undefined, version: '2.6.0' }]
  state.assetCatalog = [{ id: 'asset', ...stamp, name: 'Test Skill', kind: trace.skillCategory, description: 'test', status: 'ACTIVE', ownerScope: personal ? 'USER' : 'TEAM', ownerUserId: personal ? 'owner-a' : undefined, skillId: 'skill', currentVersionId: 'v26', visibility: 'PRIVATE' }]
  const version = (id: string, version: string): AssetVersion => ({ id, ...stamp, assetId: 'asset', version, status: 'CANDIDATE', description: 'test', sourceEvolutionRecordIds: [], deployment: { status: 'NOT_DEPLOYED', source: 'LOCAL', updatedAt: at } })
  state.assetVersions = [version('v25', '2.5.0'), version('v26', '2.6.0')]
  state.evaluationFindings = [{ ...structuredClone(state.evaluationFindings[0]), ...stamp, id: 'finding', packageId: 'package', traceId: 'source', caseId: 'case', sessionId: 'session', moduleCode: 'SKILL', dimensionCode: 'skill-sop', dimensionLabel: 'skill sop错误', status: 'CONFIRMED', skillCategory: trace.skillCategory, routingDeliveryIds: [], routingDecisionIds: [] }]
  state.attributions = [{ ...structuredClone(state.attributions[0]), ...stamp, id: 'attribution', traceId: 'source', caseId: 'case', module: 'Skill', dimension: 'skill sop错误', dimensionCode: 'skill-sop', confirmed: true, status: 'CONFIRMED', optimizationMode: 'DIRECT_FIX', revisions: [] }]
  state.issues = [{ ...structuredClone(state.issues[0]), ...stamp, id: 'issue', caseId: 'case', attributionId: 'attribution', module: 'Skill', dimension: 'skill sop错误', status: 'CONFIRMED', optimizationMode: 'DIRECT_FIX', clusterIds: [], variantIds: ['variant'] }]
  state.issueClusters = []
  state.variants = [{ ...structuredClone(state.variants[0]), ...stamp, id: 'variant', targetModule: 'Skill', targets: [{ skillId: 'skill', skillVersion: '2.5.0', attributionId: 'skill-sop', evolutionItemId: 'skill-sop' }], currentVersion: '2.5.0', candidateVersion: '2.6.0', sourceCaseIds: ['case'], sourceIssueIds: ['issue'], sourceClusterIds: [], status: 'READY', experimentIds: [] }]
  const record: EvolutionRecord = { id: 'record', ...stamp, name: 'SOP进化', target: { kind: 'SKILL', governanceObject: 'Skill', skillId: 'skill', skillVersion: '2.5.0', attributionId: 'skill-sop' }, origin: 'LOCAL', sourceFindingIds: ['finding'], sourceAttributionIds: ['attribution'], sourceIssueIds: ['issue'], sourceClusterIds: [], optimizationMode: 'DIRECT_FIX', routingDeliveryIds: [], datasetIds: [], variantIds: ['variant'], singleExperimentIds: [], windowExperimentIds: [], decisionIds: [], releaseIds: [] }
  state.evolutionRecords = [record]
  state.moduleEvolutionBindings = [{ id: 'binding', traceId: 'source', packageId: 'package', moduleScoreId: 'score', automaticRevisionId: 'automatic-source', findingId: 'finding', attributionRecordId: 'attribution', evolutionRecordIds: ['record'], createdAt: at, origin: 'LOCAL' }]
  state.assetEvolutionContributions = [{ id: 'contribution', ...stamp, assetId: 'asset', assetVersionId: 'v25', sourceAssetVersionId: 'v25', resultAssetVersionId: 'v26', evolutionRecordId: 'record', attributionId: 'skill-sop', attributionLabel: 'skill sop错误', traceIds: ['source', 'sibling', 'validation', 'source'], datasetIds: [], status: 'HISTORICAL' }]
  state.assetPerformanceRecords = [{ id: 'performance', ...stamp, assetId: 'asset', assetVersionId: 'v26', traceId: 'validation', caseId: 'case', score: 1.95, scoreScale: '0-2', scoredAt: at, datasetIds: [], evolutionRecordIds: ['record'] }]
  state.experiments = []; state.gateDecisions = []; state.releases = []; state.routingDecisions = []; state.routingDeliveries = []; state.governanceEvents = []
  return { state, record, pkg, score }
}

function attachExperiment(state: EvolutionState) {
  state.datasets = [{ ...structuredClone(seed.datasets[0]), ...stamp, id: 'dataset', version: '1.0', caseIds: ['case'] }]
  const config = { ...structuredClone(seed.experiments[0].configSnapshot), datasetVersions: [{ datasetId: 'dataset', version: '1.0', versionId: 'dataset@1.0', sampleCount: 1 }], windowSnapshot: undefined }
  const experiment = { ...structuredClone(seed.experiments[0]), ...stamp, id: 'experiment', level: 'SINGLE_VARIANT' as const, windowId: undefined, variantIds: ['variant'], datasetIds: ['dataset'], baselineVersion: '2.5.0', candidateVersion: '2.6.0', configSnapshot: config, status: 'COMPLETED' as const, gateDecisionId: 'decision' }
  state.experiments = [experiment]
  state.evolutionRecords![0].singleExperimentIds = ['experiment']; state.evolutionRecords![0].datasetIds = ['dataset']; state.evolutionRecords![0].decisionIds = ['decision']
  state.gateDecisions = [{ id: 'decision', experimentId: 'experiment', conclusion: 'PASS', reason: '候选改善已确认', decidedAt: '2026-10-11T00:00:00Z', decidedBy: 'reviewer', riskNotes: [], decisionBasis: 'HUMAN_REVIEW', reportSnapshot: { experimentId: 'experiment', variantIds: ['variant'], datasetVersions: [{ datasetId: 'dataset', version: '1.0' }], metricResults: [], configSnapshot: structuredClone(config) } }]
  return experiment
}

function configureCluster(state: EvolutionState, record: EvolutionRecord) {
  record.optimizationMode = 'CLUSTER_OPTIMIZATION'; record.triggerRuleId = 'cluster-rule'; record.target.attributionId = 'taste-shortage'; record.sourceClusterIds = ['cluster']
  state.evaluationFindings[0].dimensionCode = 'taste-shortage'; state.evaluationFindings[0].dimensionLabel = '品味库资产不足'
  state.attributions[0].dimensionCode = 'taste-shortage'; state.attributions[0].dimension = '品味库资产不足'; state.attributions[0].optimizationMode = 'CLUSTER_OPTIMIZATION'
  state.issues[0].dimension = '品味库资产不足'
  state.variants[0].targets![0].attributionId = 'taste-shortage'
  state.issueClusters = [{ ...structuredClone(seed.issueClusters[0]), ...stamp, id: 'cluster', dimension: '品味库资产不足', module: 'Skill', issueIds: ['issue'], caseIds: ['case'], triggerRuleId: 'cluster-rule', currentCount: 37, threshold: 100, countingRule: '已确认的唯一来源Case', status: 'COLLECTING', tastePopulation: undefined }]
  state.rules = [{ ...structuredClone(seed.rules[0]), id: 'cluster-rule', category: 'TRIGGER', status: 'CONFIGURED', value: 100 }]
}

function attachRollback(state: EvolutionState) {
  const single = attachExperiment(state)
  const window = { ...structuredClone(single), id: 'window-experiment', level: 'WINDOW_COMBINATION' as const, windowId: 'window', candidateVersion: 'agent-3.0.0', gateDecisionId: 'window-decision', configSnapshot: { ...structuredClone(single.configSnapshot), windowSnapshot: { windowId: 'window', candidateVariantIds: ['variant'] } } }
  state.experiments.push(window)
  state.windows = [{ ...structuredClone(seed.windows[0]), ...stamp, id: 'window', candidateVariantIds: ['variant'], singleExperimentIds: ['experiment'], combinationExperimentId: 'window-experiment' }]
  state.gateDecisions.push({ ...structuredClone(state.gateDecisions[0]), id: 'window-decision', experimentId: 'window-experiment', decidedAt: '2026-10-12T00:00:00Z', reportSnapshot: { ...structuredClone(state.gateDecisions[0].reportSnapshot), experimentId: 'window-experiment', configSnapshot: structuredClone(window.configSnapshot) } })
  state.releases = [{ ...structuredClone(seed.releases[0]), ...stamp, id: 'release', version: 'agent-3.0.0', windowId: 'window', variantIds: ['variant'], combinationExperimentId: 'window-experiment', gateDecisionId: 'window-decision', status: 'ROLLED_BACK', releasedAt: '2026-10-12T01:00:00Z', rollbackReason: '上线后回归' }]
  state.evolutionRecords![0].windowExperimentIds = ['window-experiment']; state.evolutionRecords![0].decisionIds.push('window-decision'); state.evolutionRecords![0].releaseIds = ['release']
  state.assetVersions![1].deployment = { status: 'OFFLINE', source: 'LOCAL', updatedAt: '2026-10-14T00:00:00Z' }
}

describe('asset evolution workbench exact provenance', () => {
  it('shares authored owner resolution with Skill fallback and rejects conflicting ownership', () => {
    const { state } = fixture(true)
    const asset = state.assetCatalog![0]
    expect(resolveAssetOwnerUserId(state, asset)).toBe('owner-a')
    delete asset.ownerUserId
    expect(resolveAssetOwnerUserId(state, asset)).toBe('owner-a')
    asset.ownerUserId = 'owner-b'
    expect(resolveAssetOwnerUserId(state, asset)).toBeUndefined()
    delete asset.ownerUserId; delete state.skills[0].ownerUserId
    expect(resolveAssetOwnerUserId(state, asset)).toBeUndefined()
  })
  it('shows an older exact source assessment under the resulting version, excluding sibling and validation Traces', () => {
    const { state } = fixture()
    const before = structuredClone(state)
    const selected = selectAssetEvolutionWorkbench(state, { assetId: 'asset', versionId: 'v26' })
    expect(selected.traceCount).toBe(1)
    expect(selected.traces).toEqual([expect.objectContaining({ traceId: 'source', packageId: 'package', sourceVersion: '2.5.0', resultVersions: ['2.6.0'], score: 0.6, queryAt: '2026-09-10T00:00:00Z' })])
    expect(selected.history[0]).toMatchObject({ sourceVersion: '2.5.0', resultVersion: '2.6.0', traceIds: ['source'] })
    expect(selectAssetEvolutionWorkbench(state, { assetId: 'asset', versionId: 'v25' }).traceCount).toBe(0)
    expect(state).toEqual(before)
  })

  it('keeps owner scope tied to the personal asset and source Session rather than the executing user inference', () => {
    const { state } = fixture(true)
    expect(selectAssetEvolutionWorkbench(state, { ownerUserId: 'owner-a' }).traceCount).toBe(1)
    expect(selectAssetEvolutionWorkbench(state, { ownerUserId: 'owner-b' })).toMatchObject({ history: [], traces: [] })
    state.sessions[0].userId = 'owner-b'
    expect(selectAssetEvolutionWorkbench(state, { ownerUserId: 'owner-a' }).traceCount).toBe(0)
    state.sessions[0].userId = 'owner-a'; delete state.assetCatalog![0].ownerUserId; delete state.skills[0].ownerUserId
    expect(selectAssetEvolutionWorkbench(state, { ownerUserId: 'owner-a' })).toMatchObject({ history: [], traces: [] })
    expect(selectAssetEvolutionWorkbench(state).traceCount).toBe(0)
  })

  it('rejects conflicting owner metadata and unrelated Skill execution in a shared category', () => {
    const { state, pkg } = fixture(true)
    state.skills[0].ownerUserId = 'owner-b'
    expect(selectAssetEvolutionWorkbench(state, { ownerUserId: 'owner-a' }).traceCount).toBe(0)
    state.skills[0].ownerUserId = 'owner-a'; pkg.skillIds = ['another-personal-skill']
    expect(selectAssetEvolutionWorkbench(state, { ownerUserId: 'owner-a' }).traceCount).toBe(0)
  })

  it('proves legacy result versions with exact candidate Skill/source links and leaves unknown results explicit', () => {
    const { state } = fixture()
    delete state.assetEvolutionContributions![0].sourceAssetVersionId; delete state.assetEvolutionContributions![0].resultAssetVersionId
    expect(selectAssetEvolutionWorkbench(state, { versionId: 'v26' }).traceCount).toBe(1)
    state.variants[0].targets![0].skillId = 'other-skill'
    expect(selectAssetEvolutionWorkbench(state).history[0]).toMatchObject({ sourceVersion: '2.5.0', resultVersion: '待确认', resultVersionId: undefined })
    expect(selectAssetEvolutionWorkbench(state, { versionId: 'v26' }).traceCount).toBe(0)
    expect(selectAssetEvolutionWorkbench(state, { versionId: 'v25' }).traceCount).toBe(0)
  })

  it('deduplicates Trace identities across contribution records while retaining each attribution', () => {
    const { state } = fixture()
    state.assetEvolutionContributions!.push({ ...state.assetEvolutionContributions![0], id: 'contribution-two', attributionLabel: '另一归因' })
    const result = selectAssetEvolutionWorkbench(state)
    expect(result.traceCount).toBe(1)
    expect(result.history).toHaveLength(2)
    expect(result.traces[0].attributionLabels).toEqual(['skill sop错误', '另一归因'])
  })

  it('scopes membership by evolution time even when the source Query was earlier', () => {
    const { state } = fixture()
    expect(selectAssetEvolutionWorkbench(state, { from: '2026-10-01T00:00:00Z', to: '2026-10-02T00:00:00Z' }).traceCount).toBe(1)
    expect(selectAssetEvolutionWorkbench(state, { from: '2026-09-01T00:00:00Z', to: '2026-09-30T23:59:59Z' }).traceCount).toBe(0)
  })

  it.each(['package', 'module', 'binding', 'trace', 'assessment'] as const)('rejects a mismatching exact source %s', kind => {
    const { state, pkg } = fixture()
    if (kind === 'package') state.evaluationFindings[0].packageId = 'other'
    if (kind === 'module') pkg.moduleScores[0].moduleCode = 'MEMORY'
    if (kind === 'binding') state.moduleEvolutionBindings![0].moduleScoreId = 'not-this-score'
    if (kind === 'trace') state.evaluationFindings[0].traceId = 'sibling'
    if (kind === 'assessment') { pkg.status = 'PENDING'; pkg.moduleScores = [] }
    expect(selectAssetEvolutionWorkbench(state).traceCount).toBe(0)
  })

  it('keeps histories with missing provenance pending instead of treating HISTORICAL as completed', () => {
    const { state } = fixture(); state.evaluationFindings = []
    const result = selectAssetEvolutionWorkbench(state)
    expect(result.history[0]).toMatchObject({ stage: { label: '待确认' }, traceIds: [] })
    expect(result.traceCount).toBe(0)
  })

  it('uses explicit deployment metadata separately from progress and names the personal owner', () => {
    const { state } = fixture(true)
    expect(selectAssetEvolutionWorkbench(state).history[0].effect).toMatchObject({ label: '未部署', reason: expect.stringContaining('owner-a') })
    state.assetVersions![1].deployment = { status: 'ACTIVE', environment: 'Production', source: 'LOCAL', updatedAt: '2026-10-12T01:00:00Z' }
    expect(selectAssetEvolutionWorkbench(state).history[0].effect).toMatchObject({ label: '已对用户生效', reason: expect.stringContaining('owner-a'), at: '2026-10-12T01:00:00Z' })
  })

  it('keeps missing cluster rules pending despite downstream candidates and historical flags', () => {
    const { state, record } = fixture()
    configureCluster(state, record); state.rules = []
    expect(selectAssetEvolutionWorkbench(state).history[0].stage.label).toBe('规则待配置')
    expect(selectAssetEvolutionWorkbench(state).history[0].stage.at).toBeUndefined()
  })

  it('distinguishes collecting, rejected attribution, readiness and exact processing without inventing update times', () => {
    const { state } = fixture()
    expect(selectAssetEvolutionWorkbench(state).history[0].stage).toMatchObject({ label: '待验证', at: undefined })
    state.variants = []
    expect(selectAssetEvolutionWorkbench(state).history[0].stage).toMatchObject({ label: '待进化', at: undefined })
    state.issues[0].status = 'FIXING'
    expect(selectAssetEvolutionWorkbench(state).history[0].stage).toMatchObject({ label: '进化中', at: undefined })
    state.attributions[0].status = 'REJECTED'
    expect(selectAssetEvolutionWorkbench(state).history[0].stage).toMatchObject({ label: '不进入进化', at: undefined })
  })

  it('shows collecting below the explicit cluster threshold and readiness only after it is met', () => {
    const { state, record } = fixture(); configureCluster(state, record)
    expect(selectAssetEvolutionWorkbench(state).history[0].stage).toMatchObject({ label: '积累中', at: undefined })
    state.issueClusters[0].currentCount = 100; state.variants = []
    expect(selectAssetEvolutionWorkbench(state).history[0].stage.label).toBe('待进化')
  })

  it('keeps exact verification pass separate from undeployed result versions', () => {
    const { state } = fixture(); attachExperiment(state)
    expect(selectAssetEvolutionWorkbench(state).history[0]).toMatchObject({ stage: { label: '验证通过', at: '2026-10-11T00:00:00Z' }, effect: { label: '未部署' } })
    state.gateDecisions[0].reportSnapshot.variantIds = ['different-variant']
    expect(selectAssetEvolutionWorkbench(state).history[0].stage.label).toBe('待验证')
  })

  it.each([['REJECT', '验证未通过'], ['MANUAL_REVIEW', '待人工复核']] as const)('projects exact %s gate conclusions', (conclusion, label) => {
    const { state } = fixture(); attachExperiment(state); state.gateDecisions[0].conclusion = conclusion
    expect(selectAssetEvolutionWorkbench(state).history[0].stage).toMatchObject({ label, at: '2026-10-11T00:00:00Z' })
  })

  it.each([['RUNNING', '验证中'], ['FAILED', '执行失败']] as const)('projects exact %s runtime states without borrowing changed timestamps', (runtime, label) => {
    const { state } = fixture(); attachExperiment(state); state.gateDecisions = []; state.experiments[0].status = runtime
    expect(selectAssetEvolutionWorkbench(state).history[0].stage).toMatchObject({ label, at: undefined })
  })

  it('keeps an earlier assessment linked as history without reviving current progress', () => {
    const { state, score } = fixture(); score.automaticRevisionId = 'new-automatic-revision'; attachExperiment(state)
    const selected = selectAssetEvolutionWorkbench(state)
    expect(selected.traceCount).toBe(1)
    expect(selected.history[0].stage).toMatchObject({ label: '待确认', at: undefined })
  })

  it('uses verification environment and canary effect labels independently of personal Production effect', () => {
    const { state } = fixture(true)
    state.assetVersions![1].deployment = { status: 'ACTIVE', environment: 'Staging', source: 'LOCAL', updatedAt: at }
    expect(selectAssetEvolutionWorkbench(state).history[0].effect.label).toBe('验证环境')
    state.assetVersions![1].deployment!.environment = 'Production'; state.assetVersions![1].deployment!.status = 'CANARY'
    expect(selectAssetEvolutionWorkbench(state).history[0].effect.label).toBe('灰度中')
  })

  it('preserves explicit unscored human review rather than restoring the automatic score', () => {
    const { state, pkg } = fixture()
    pkg.moduleScores[1].humanStatus = 'UNKNOWN'; pkg.moduleScores[1].humanScore = undefined
    expect(selectAssetEvolutionWorkbench(state).traces[0].score).toBeUndefined()
  })

  it('uses the latest exact source package assessment consistently regardless of finding order', () => {
    const { state, pkg, record } = fixture()
    const newer = { ...structuredClone(pkg), id: 'newer-package', createdAt: '2026-10-02T00:00:00Z' }
    newer.moduleScores.forEach(item => { item.id = `newer-${item.id}`; item.packageId = newer.id; item.score = 1.7 })
    const finding = { ...structuredClone(state.evaluationFindings[0]), id: 'newer-finding', packageId: newer.id }
    state.tracePackages.push(newer); state.evaluationFindings.push(finding); record.sourceFindingIds.push(finding.id)
    for (let order = 0; order < 2; order += 1) {
      expect(selectAssetEvolutionWorkbench(state).traces[0]).toMatchObject({ packageId: 'newer-package', score: 1.7 })
      state.evaluationFindings.reverse()
    }
  })

  it('never treats a legacy nonfinal outcome dimension as the final assessment', () => {
    const { state, pkg } = fixture()
    pkg.moduleScores = pkg.moduleScores.filter(item => item.moduleCode !== 'OUTCOME'); delete pkg.rating
    state.traces[0].artifactIds = ['draft-artifact']
    state.outcomeEvals = [{ ...structuredClone(seed.outcomeEvals[0]), id: 'nonfinal-outcome', traceId: 'source', caseId: 'case', artifactId: 'draft-artifact', dimension: 'intermediate draft', isFinal: undefined, score: 0.8 }]
    expect(selectAssetEvolutionWorkbench(state).traces[0].score).toBeUndefined()
  })

  it('returns no rows for malformed ranges instead of widening the filter', () => {
    const { state } = fixture()
    expect(selectAssetEvolutionWorkbench(state, { from: 'not-a-date' })).toEqual({ history: [], traces: [], traceCount: 0 })
    expect(selectAssetEvolutionWorkbench(state, { from: '2026-10-10T00:00:00Z', to: '2026-10-01T00:00:00Z' })).toEqual({ history: [], traces: [], traceCount: 0 })
    state.assetEvolutionContributions![0].createdAt = 'invalid-event-time'
    expect(selectAssetEvolutionWorkbench(state, { from: at })).toEqual({ history: [], traces: [], traceCount: 0 })
  })

  it('rejects an invalid explicit source-version binding without borrowing the record version', () => {
    const { state } = fixture(); state.assetEvolutionContributions![0].sourceAssetVersionId = 'foreign-source-version'
    expect(selectAssetEvolutionWorkbench(state).traceCount).toBe(0)
    expect(selectAssetEvolutionWorkbench(state).history[0].stage.label).toBe('待确认')
  })

  it('projects all twelve exact authored personal drivers separately from the result version own outputs', () => {
    const assetId = 'asset-catalog-skill-personal-10001-ppt'
    const selected = selectAssetEvolutionWorkbench(seed, { assetId, ownerUserId: 'mock-personal-user-10001', versionId: `${assetId}@1.2.0` })
    expect(selected.traceCount).toBe(12)
    expect(selected.history).toHaveLength(1)
    expect(selected.history[0]).toMatchObject({ sourceVersion: '1.1.0', resultVersion: '1.2.0', stage: { label: '待验证' }, effect: { label: '已对用户生效' } })
    expect(selected.traces.every(item => item.sourceVersion === '1.1.0' && item.resultVersions.join() === '1.2.0')).toBe(true)
    expect(selectAssetEvolutionWorkbench(seed, { assetId, ownerUserId: 'mock-personal-user-10002' }).traceCount).toBe(0)
    const outputs = seed.assetPerformanceRecords!.filter(item => item.assetId === assetId && item.assetVersionId === `${assetId}@1.2.0`)
    expect(new Set(outputs.map(item => item.traceId)).size).toBe(3)
    expect(outputs.every(item => !selected.traces.some(source => source.traceId === item.traceId))).toBe(true)
  })

  it('distinguishes an exact result rollback from ordinary offline deployment without inventing rollback time', () => {
    const { state } = fixture(); attachRollback(state)
    expect(selectAssetEvolutionWorkbench(state).history[0].effect).toMatchObject({ label: '已回滚', at: undefined })
    state.governanceEvents = [{ id: 'rollback-event', traceId: 'source', caseId: 'case', occurredAt: '2026-10-13T01:00:00Z', recordedAt: '2026-10-14T00:00:00Z', stage: 'RELEASE', statusCode: 'ROLLED_BACK', actor: 'reviewer', description: '已回滚', sourceRef: { kind: 'release', id: 'release' }, targetRefs: [], origin: 'LOCAL', relationType: 'TRACE_SOURCE' }]
    expect(selectAssetEvolutionWorkbench(state).history[0].effect).toMatchObject({ label: '已回滚', at: '2026-10-13T01:00:00Z' })
    state.assetVersions![1].version = '2.7.0'
    expect(selectAssetEvolutionWorkbench(state).history[0].effect.label).toBe('已下线')
  })

  it('uses the module asset source version without borrowing the unrelated Skill execution version', () => {
    const { state, record, pkg, score } = fixture()
    const asset = state.assetCatalog![0]; asset.kind = 'MEMORY'; delete asset.skillId
    state.assetVersions![0].version = 'memory-policy-v1'; state.assetVersions![1].version = 'memory-policy-v2'
    record.target = { kind: 'MODULE', governanceObject: 'Memory', targetId: 'memory-policy', targetVersion: 'memory-policy-v1', attributionId: 'memory-recall' }
    state.evaluationFindings[0].moduleCode = 'MEMORY'; state.evaluationFindings[0].dimensionCode = 'memory-recall'; state.evaluationFindings[0].dimensionLabel = '召回率低'
    state.attributions[0].module = 'Memory'; state.attributions[0].dimensionCode = 'memory-recall'; state.attributions[0].dimension = '召回率低'
    state.issues[0].module = 'Memory'; state.issues[0].dimension = '召回率低'; score.moduleCode = 'MEMORY'; pkg.moduleScores[0] = score
    const selected = selectAssetEvolutionWorkbench(state)
    expect(selected.history[0].sourceVersion).toBe('memory-policy-v1')
    expect(selected.traces[0].sourceVersion).toBe('memory-policy-v1')
  })
})
