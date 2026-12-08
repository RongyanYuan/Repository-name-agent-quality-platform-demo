import type { EvolutionState, ModuleEvaluationScore, Skill, VerticalScenario } from '../domain'
import { TRACE_MODULE_LABELS } from '../domain'

const PREFIX = 'personal-owner-fixture'
const BATCH = `batch-${PREFIX}`
const RUBRIC = 'mock-personal-asset-0-2-v1'
const AGENT = 'Mock Eval Agent · 个人资产来源'
const owners = ['mock-personal-user-10001', 'mock-personal-user-10002'] as const
const labels = ['1.0.0', '1.1.0', '1.2.0'] as const
const atVersion = (index: number) => `2026-10-0${index * 2 + 5}T03:00:00.000Z`
const pushMissing = <T extends { id: string }>(items: T[], value: T) => { if (!items.some(item => item.id === value.id)) items.push(value) }

/** Ownership is a recorded Asset relation, never the identity of a Trace caller. */
function bindExplicitLegacyOwner(input: EvolutionState): EvolutionState {
  const bindings = new Map<string, string>()
  for (const skill of input.skills) {
    if (skill.category !== 'PERSONAL_SKILL' || skill.ownerUserId) continue
    const assets = input.assets.filter(asset => skill.assetIds.includes(asset.id) && asset.skillIds.includes(skill.id) && asset.visibility === 'PRIVATE' && asset.ownerId.trim())
    const ownerIds = [...new Set(assets.map(asset => asset.ownerId))]
    if (ownerIds.length === 1) bindings.set(skill.id, ownerIds[0])
  }
  const catalogs = (input.assetCatalog ?? []).filter(asset => asset.kind === 'PERSONAL_SKILL' && !asset.ownerUserId && asset.skillId && (bindings.has(asset.skillId) || input.skills.find(skill => skill.id === asset.skillId)?.ownerUserId))
  if (!bindings.size && !catalogs.length) return input
  return {
    ...input,
    skills: input.skills.map(skill => bindings.has(skill.id) ? { ...skill, ownerUserId: bindings.get(skill.id) } : skill),
    assetCatalog: input.assetCatalog?.map(asset => {
      if (!catalogs.includes(asset)) return asset
      const skill = input.skills.find(skill => skill.id === asset.skillId)
      const touched = input.auditTrail.some(event => event.entityId === asset.id && event.actor !== 'Demo Seeder')
      return { ...asset, ownerUserId: bindings.get(asset.skillId!) ?? skill?.ownerUserId, ...(skill?.generationStatus === 'PLANNED' && !touched ? { status: 'PLANNED' as const } : {}) }
    })
  }
}

/** Authored private examples are appended once; existing edits, reviews and
 * frozen reports are never replaced, even when their fixture IDs are reused. */
export function enrichPersonalAssetFixtures(input: EvolutionState): EvolutionState {
  input = bindExplicitLegacyOwner(input)
  if (input.evaluationBatches.some(item => item.id === BATCH) && owners.every((_, userIndex) => ['ppt', 'word'].every(kind => input.skills.some(skill => skill.id === `skill-personal-${10001 + userIndex}-${kind}`)))) return input
  const state: EvolutionState = {
    ...input, skills: [...input.skills], assets: [...input.assets], sessions: [...input.sessions], cases: [...input.cases], traces: [...input.traces],
    observations: [...input.observations], evidence: [...input.evidence], artifacts: [...input.artifacts], processEvals: [...input.processEvals], outcomeEvals: [...input.outcomeEvals],
    tracePackages: [...input.tracePackages], evaluationBatches: [...input.evaluationBatches], evaluationFindings: [...input.evaluationFindings], attributions: [...input.attributions],
    issues: [...input.issues], variants: [...input.variants], evolutionRecords: [...(input.evolutionRecords ?? [])], moduleEvolutionBindings: [...(input.moduleEvolutionBindings ?? [])],
    governanceEvents: [...(input.governanceEvents ?? [])],
    assetCatalog: [...(input.assetCatalog ?? [])], assetVersions: [...(input.assetVersions ?? [])], assetPerformanceRecords: [...(input.assetPerformanceRecords ?? [])], assetEvolutionContributions: [...(input.assetEvolutionContributions ?? [])]
  }

  for (const [userIndex, ownerUserId] of owners.entries()) for (const [kindIndex, kind] of (['ppt', 'word'] as const).entries()) {
    const skillIndex = userIndex * 2 + kindIndex
    const skillId = `skill-personal-${10001 + userIndex}-${kind}`
    const catalogId = `asset-catalog-${skillId}`
    const legacyAssetId = `asset-${PREFIX}-${skillId}`
    const scenario: VerticalScenario = kind === 'ppt' ? 'PPT' : 'Word'
    const name = kind === 'ppt' ? '个人经营汇报 Skill（Mock）' : '个人复盘文档 Skill（Mock）'
    const recordId = (round: number) => `evolution-${PREFIX}-${skillId}-${round}`
    const variantId = (round: number) => `variant-${PREFIX}-${skillId}-${round}`
    const rounds = [{ attributionId: 'skill-sop', label: 'skill sop错误', count: skillIndex === 0 ? 3 : 2 }, { attributionId: 'skill-description', label: 'skill name/description错误', count: skillIndex === 0 ? 12 : 3 }]
    const skill: Skill = { id: skillId, name, type: 'PERSONAL', category: 'PERSONAL_SKILL', version: '1.2.0', ownerUserId, visibility: 'PRIVATE', generationStatus: 'AVAILABLE', description: `用户 ${ownerUserId} 的独立个人 Skill 实例；历史为人工编写的 Mock，不调用个人 Skill 生成服务。`, assetIds: [legacyAssetId], evolutionRecordIds: [variantId(0), variantId(1)], versions: labels.map((version, index) => ({ id: `${skillId}@${version}`, version, status: index === 2 ? 'RELEASED' : 'DEPRECATED', description: `${name} ${version} · Mock 历史`, createdAt: atVersion(index), updatedAt: atVersion(index) })), evolutionHistory: [], createdAt: atVersion(0), updatedAt: atVersion(2) }
    pushMissing(state.skills, skill)
    pushMissing(state.assets, { id: legacyAssetId, name: `${name}私有来源`, kind: 'TEMPLATE', ownerId: ownerUserId, visibility: 'PRIVATE', skillIds: [skillId], sanitizationStatus: 'NOT_REQUIRED', reviewStatus: 'PENDING', publishStatus: 'NOT_PUBLISHED', createdAt: atVersion(0), updatedAt: atVersion(0) })
    pushMissing(state.assetCatalog!, { id: catalogId, name, kind: 'PERSONAL_SKILL', ownerScope: 'USER', ownerUserId, visibility: 'PRIVATE', status: 'ACTIVE', skillId, legacyAssetId, currentVersionId: `${catalogId}@1.2.0`, description: `归属 ${ownerUserId} · 私有 Mock 资产实例，同名 Skill 不合并。`, createdAt: atVersion(0), updatedAt: atVersion(2) })
    for (const [index, version] of labels.entries()) pushMissing(state.assetVersions!, { id: `${catalogId}@${version}`, assetId: catalogId, version, status: index === 2 ? 'ACTIVE' : 'DEPRECATED', description: `${name} ${version} · Mock 部署记录独立于实验准出，未补造准出报告。`, sourceEvolutionRecordIds: index ? [recordId(index - 1)] : [], effectiveFrom: atVersion(index), effectiveTo: index < 2 ? atVersion(index + 1) : undefined, deployment: { source: 'MOCK', status: index < 2 ? 'OFFLINE' : skillIndex === 0 ? 'ACTIVE' : skillIndex === 1 ? 'CANARY' : 'NOT_DEPLOYED', environment: index === 2 && skillIndex < 2 ? 'Production' : undefined, updatedAt: atVersion(index) }, createdAt: atVersion(index), updatedAt: atVersion(index) })

    const createTask = (round: number, sample: number, driving: boolean) => {
      const key = `${PREFIX}-${skillIndex}-${round}-${sample}`
      const caseId = `case-${key}`
      const traceId = `2088000000000000${String(skillIndex).padStart(2, '0')}${round}${String(sample).padStart(3, '0')}`
      const sessionId = `1088000000000000${String(skillIndex).padStart(2, '0')}${round}${String(sample).padStart(3, '0')}`
      const packageId = `package-${key}`
      const artifactId = `artifact-${key}`
      const sourceVersion = labels[round]
      const taskAt = `2026-10-0${[6, 8, 9][round]}T${skillIndex + 12}:${String(sample * 2).padStart(2, '0')}:00.000Z`
      const stamp = { createdAt: taskAt, updatedAt: taskAt }
      const query = `为${ownerUserId}生成第 ${sample + 1} 份${scenario}个人经营复盘，遵循已确认的标题、受众和版式约束。`
      const attrId = `attribution-${key}`
      const issueId = `issue-${key}`
      const findingId = `finding-${key}`
      if (state.cases.some(item => item.id === caseId)) return { caseId, traceId, findingId, attrId, issueId, evidenceId: `evidence-${key}-SKILL` }
      const moduleScores: ModuleEvaluationScore[] = []
      const observationIds: string[] = []
      const processEvalIds: string[] = []
      for (const moduleCode of ['REASON', 'MEMORY', 'CONTEXT', 'SKILL', 'ACT'] as const) {
        const label = TRACE_MODULE_LABELS[moduleCode]
        const observationId = `obs-${key}-${moduleCode}`
        const evidenceId = `evidence-${key}-${moduleCode}`
        const processId = `process-${key}-${moduleCode}`
        const moduleScoreId = `module-score-${key}-${moduleCode}`
        const score = moduleCode === 'SKILL' && driving ? sample % 3 : 2
        const dimension = moduleCode === 'SKILL' && driving ? rounds[round].label : `${label}模块评分（Mock）`
        const reason = moduleCode === 'SKILL' && driving ? `Mock 已确认：${rounds[round].label}，来源版本 ${sourceVersion}；此证据关联 ${labels[round + 1]} 候选修复。` : `Mock：${label}评分独立返回 ${score}/2，未推导其他模块或准出结论。`
        const rubricRule = `${RUBRIC}#${moduleCode} · 独立 Mock 0–2 分，真实标准和进化门槛待配置。`
        pushMissing(state.observations, { id: observationId, caseId, traceId, sequence: observationIds.length + 1, nodeType: ({ REASON: 'Reason', MEMORY: 'Memory', CONTEXT: 'Context', SKILL: 'Skill', ACT: 'Act' } as const)[moduleCode], name: `${label}执行证据（Mock）`, input: query, output: reason, status: 'SUCCEEDED', skillId: moduleCode === 'SKILL' ? skillId : undefined, latencyMs: 800, retryCount: 0, logId: `log-${key}-${moduleCode}`, evidenceIds: [evidenceId], ...stamp })
        pushMissing(state.evidence, { id: evidenceId, caseId, traceId, observationId, kind: 'LOG', title: `${label}评测依据（Mock）`, content: reason, source: AGENT, ...stamp })
        pushMissing(state.processEvals, { id: processId, type: 'PROCESS', caseId, traceId, observationId, dimension, score, verdict: 'UNKNOWN', evalVersion: RUBRIC, evidenceIds: [evidenceId], revisions: [{ id: `automatic-${processId}`, source: 'AUTOMATIC', score, scoreScale: '0-2', verdict: 'UNKNOWN', reason, evaluator: AGENT, evaluatedAt: taskAt, evidenceIds: [evidenceId], evalVersion: RUBRIC, evalAgentVersion: AGENT, rubricRule }], ...stamp })
        moduleScores.push({ id: moduleScoreId, packageId, caseId, traceId, moduleCode, moduleLabel: label, automaticRevisionId: `automatic-${processId}`, automaticStatus: 'UNKNOWN', score, scoreScale: '0-2', judgeReason: reason, evalAgentVersion: AGENT, rubricVersion: RUBRIC, evidence: { rootEvidenceIds: [evidenceId], observationIds: [observationId], logIds: [`log-${key}-${moduleCode}`], artifactIds: [artifactId], rubricRule, inputSummary: query, outputSummary: reason, firstFailure: false, derivedFailure: false, completeness: 'COMPLETE' }, ...stamp })
        observationIds.push(observationId); processEvalIds.push(processId)
      }
      const outcomeId = `outcome-${key}`
      const outcomeEvidenceId = `evidence-${key}-artifact`
      const outcomeScore = driving ? sample % 3 : 2
      pushMissing(state.artifacts, { id: artifactId, caseId, traceId, kind: scenario, verticalScenario: scenario, name: `${scenario}个人产物（Mock）.html`, uri: `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>个人资产 Mock 产物</title><h1>${scenario}个人复盘</h1><p>本地 Mock，非线上真实产物。用户 ${ownerUserId}，版本 ${sourceVersion}。</p></html>`)}`, status: 'AVAILABLE', version: sourceVersion, evidenceIds: [outcomeEvidenceId], ...stamp })
      pushMissing(state.evidence, { id: outcomeEvidenceId, caseId, traceId, artifactId, kind: 'ARTIFACT', title: '个人产物独立评测（Mock）', content: `Mock 产物最终分 ${outcomeScore}/2，与过程分和后续进化版本分开记录。`, source: AGENT, ...stamp })
      pushMissing(state.outcomeEvals, { id: outcomeId, type: 'OUTCOME', caseId, traceId, artifactId, dimension: '产物最终评分', isFinal: true, score: outcomeScore, scoreScale: '0-2', verdict: 'UNKNOWN', evalVersion: RUBRIC, evidenceIds: [outcomeEvidenceId], revisions: [], ...stamp })
      pushMissing(state.cases, { id: caseId, sessionId, title: `${scenario}个人资产${driving ? '进化来源' : '版本产物'}（Mock）`, query, scenario, verticalScenario: scenario, channel: 'genflow pc 端', environment: 'Production', agentVersion: 'agent-2.5.0', skillIds: [skillId], traceIds: [traceId], artifactIds: [artifactId], processEvalIds, outcomeEvalIds: [outcomeId], attributionIds: driving ? [attrId] : [], issueIds: driving ? [issueId] : [], status: driving ? 'CONFIRMED' : 'EVALUATED', resultStatus: 'UNKNOWN', processStatus: 'UNKNOWN', acceptanceStatus: 'UNKNOWN', labels: ['个人资产 Mock', '显式用户归属', driving ? '进化来源' : '产物表现'], multiScenario: false, sourceType: 'MOCK_SET', owner: ownerUserId, ...stamp })
      pushMissing(state.traces, { id: traceId, caseId, sessionId, sequence: 1, startedAt: taskAt, endedAt: taskAt, queryAt: taskAt, status: 'SUCCEEDED', observationIds, artifactIds: [artifactId], totalLatencyMs: 4000, inputTokens: 240, outputTokens: 120, agentVersion: 'agent-2.5.0', skillVersion: sourceVersion, skillCategory: 'PERSONAL_SKILL', channel: 'genflow pc 端', verticalScenario: scenario, telemetry: { totalLatencyMs: 4000, ttftMs: 180, inputTokens: 240, outputTokens: 120, cacheHitCount: 0, cacheRequestCount: 0, modelCallCount: 1, toolCallCount: 1, toolExecutionCount: 1, toolOneShotSuccessCount: 1, loopCount: 0, retryCount: 0, riskInterception: { blocked: false, reason: '本地 Mock' }, commercialInterception: { blocked: false, reason: '本地 Mock' } }, ...stamp })
      pushMissing(state.sessions, { id: sessionId, userId: ownerUserId, title: `${scenario}个人资产演示`, caseIds: [caseId], traceIds: [traceId], turns: [{ id: `turn-${key}`, sequence: 1, role: 'USER', content: query, caseId, traceId, createdAt: taskAt }], ...stamp })
      pushMissing(state.tracePackages, { id: packageId, batchId: BATCH, caseId, sessionId, traceId, query, agentVersion: 'agent-2.5.0', skillVersion: sourceVersion, skillIds: [skillId], skillCategory: 'PERSONAL_SKILL', processCoverage: 'COMPLETE', outcomeCoverage: 'COMPLETE', status: 'EVALUATED', moduleScores, findingIds: driving ? [findingId] : [], routingDecisionIds: [], routingDeliveryIds: [], badcaseIds: [], revaluationJobIds: [], owner: ownerUserId, rating: { scale: '0-2', rubric: RUBRIC, processFinal: 1, outcomeFinal: outcomeScore, processDimensions: moduleScores.map(score => ({ module: score.moduleCode, dimension: score.moduleLabel, score: score.score, scoreId: score.id })), outcomeDimensions: [{ dimension: '产物最终评分', score: outcomeScore, evaluationId: outcomeId }] }, ...stamp })
      // Use the existing projection identity so its compatibility repair does
      // not append a second performance row for the same assessed artifact.
      pushMissing(state.assetPerformanceRecords!, { id: `asset-performance-${catalogId}-${traceId}`, assetId: catalogId, assetVersionId: `${catalogId}@${sourceVersion}`, traceId, caseId, artifactId, outcomeEvalId: outcomeId, score: outcomeScore, scoreScale: '0-2', queryAt: taskAt, scoredAt: taskAt, datasetIds: [], evolutionRecordIds: driving ? [recordId(round)] : [], ...stamp })
      if (driving) {
        const skillScore = moduleScores.find(score => score.moduleCode === 'SKILL')!
        const { attributionId, label: attributionLabel } = rounds[round]
        const eventAt = atVersion(round + 1)
        pushMissing(state.attributions, { id: attrId, caseId, traceId, observationId: skillScore.evidence.observationIds[0], module: 'Skill', moduleCode: 'SKILL', dimension: attributionLabel, dimensionCode: attributionId, dimensionLabel: attributionLabel, labelSnapshot: attributionLabel, taxonomyVersion: 'v2.0.0', evidenceIds: [...skillScore.evidence.rootEvidenceIds], source: 'HUMAN', confirmed: true, confidence: 1, routingLabels: ['Agent 迭代'], optimizationMode: 'DIRECT_FIX', status: 'CONFIRMED', revisions: [], createdAt: taskAt, updatedAt: eventAt })
        pushMissing(state.evaluationFindings, { id: findingId, packageId, batchId: BATCH, caseId, sessionId, traceId, moduleCode: 'SKILL', moduleLabel: 'skill', dimensionCode: attributionId, dimensionLabel: attributionLabel, labelSnapshot: attributionLabel, taxonomyVersion: 'v2.0.0', description: `已人工确认的 Mock 来源：${attributionLabel}。`, skillCategory: 'PERSONAL_SKILL', selectedOptimizationCondition: '直接优化', score: skillScore.score, status: 'CONFIRMED', firstFailure: false, derivedFailure: false, evidenceBundle: { ...skillScore.evidence }, routingDecisionIds: [], routingDeliveryIds: [], createdAt: taskAt, updatedAt: eventAt })
        pushMissing(state.issues, { id: issueId, caseId, attributionId: attrId, title: `${name} · ${attributionLabel}（Mock）`, description: '显式来源与候选修复关联，真实实验未运行，不推导准出。', module: 'Skill', dimension: attributionLabel, evidenceIds: [...skillScore.evidence.rootEvidenceIds], routingLabels: ['Agent 迭代'], optimizationMode: 'DIRECT_FIX', responsibilityStatus: 'ASSIGNED', owner: ownerUserId, status: 'FIXING', clusterIds: [], variantIds: [variantId(round)], createdAt: taskAt, updatedAt: eventAt })
        pushMissing(state.moduleEvolutionBindings!, { id: `binding-${key}`, traceId, packageId, moduleScoreId: skillScore.id, automaticRevisionId: skillScore.automaticRevisionId!, findingId, attributionRecordId: attrId, processEvaluationId: processEvalIds[3], evolutionRecordIds: [recordId(round)], origin: 'MOCK', createdAt: eventAt })
        pushMissing(state.governanceEvents!, { id: `event-${key}-candidate-ready`, traceId, caseId, branchId: `finding:${findingId}`, stage: 'VARIANT', statusCode: 'READY', occurredAt: eventAt, recordedAt: eventAt, actor: 'Mock Seeder', description: 'Mock 候选修复已就绪；未运行验证，不能据此推导准出。', sourceRef: { kind: 'variant', id: variantId(round) }, targetRefs: [{ kind: 'variant', id: variantId(round) }], origin: 'MOCK', relationType: 'TRACE_SOURCE' })
      }
      return { caseId, traceId, findingId, attrId, issueId, evidenceId: `evidence-${key}-SKILL` }
    }
    for (const [round, definition] of rounds.entries()) {
      const tasks = Array.from({ length: definition.count }, (_, sample) => createTask(round, sample, true))
      const eventAt = atVersion(round + 1)
      pushMissing(state.variants, { id: variantId(round), name: `${name} · ${labels[round + 1]} 候选（Mock）`, targetModule: 'Skill', changeType: round === 0 ? 'SKILL_CONTENT' : 'SKILL_METADATA', changeSummary: `修复${definition.label}；来源 ${labels[round]} → ${labels[round + 1]}`, changeContent: 'Mock 候选修复内容；尚未配置真实生成、实验与准出服务。', currentVersion: labels[round], candidateVersion: labels[round + 1], sourceCaseIds: tasks.map(task => task.caseId), sourceIssueIds: tasks.map(task => task.issueId), sourceClusterIds: [], evidenceIds: tasks.map(task => task.evidenceId), status: 'READY', experimentIds: [], targets: [{ skillId, skillVersion: labels[round], skillVersionId: `${skillId}@${labels[round]}`, attributionId: definition.attributionId, evolutionItemId: definition.attributionId }], createdAt: eventAt, updatedAt: eventAt })
      pushMissing(state.evolutionRecords!, { id: recordId(round), name: `${name} · ${definition.label} · 第 ${round + 1} 轮（Mock）`, target: { kind: 'SKILL', governanceObject: 'Skill', skillId, skillVersion: labels[round], attributionId: definition.attributionId }, origin: 'MOCK', sourceFindingIds: tasks.map(task => task.findingId), sourceAttributionIds: tasks.map(task => task.attrId), sourceIssueIds: tasks.map(task => task.issueId), sourceClusterIds: [], optimizationMode: 'DIRECT_FIX', routingDeliveryIds: [], datasetIds: [], variantIds: [variantId(round)], singleExperimentIds: [], windowExperimentIds: [], decisionIds: [], releaseIds: [], createdAt: eventAt, updatedAt: eventAt })
      pushMissing(state.assetEvolutionContributions!, { id: `contribution-${PREFIX}-${skillId}-${round}`, assetId: catalogId, assetVersionId: `${catalogId}@${labels[round]}`, sourceAssetVersionId: `${catalogId}@${labels[round]}`, resultAssetVersionId: `${catalogId}@${labels[round + 1]}`, evolutionRecordId: recordId(round), attributionId: definition.attributionId, attributionLabel: definition.label, traceIds: tasks.map(task => task.traceId), datasetIds: [], status: 'IN_PROGRESS', createdAt: eventAt, updatedAt: eventAt })
    }
    for (let sample = 0; sample < 3; sample++) createTask(2, sample, false)
  }
  const packages = state.tracePackages.filter(item => item.batchId === BATCH)
  pushMissing(state.evaluationBatches, { id: BATCH, name: '多用户个人 Skill 版本与进化来源（Mock）', status: 'COMPLETED', traceIds: packages.map(item => item.traceId), packageIds: packages.map(item => item.id), jobIds: [], evalAgentVersion: AGENT, rubricVersion: RUBRIC, runEnvironment: 'local-authored-mock', createdBy: 'Mock Seeder', stats: { inputTraceCount: packages.length, successCount: packages.length, partialCount: 0, failedCount: 0, pendingCount: 0 }, createdAt: '2026-10-06T01:00:00.000Z', updatedAt: atVersion(2) })
  return state
}
