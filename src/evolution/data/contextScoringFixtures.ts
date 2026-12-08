import type { EvolutionState, ModuleEvaluationScore, TraceChannel, VerticalScenario } from '../domain'

const BATCH = 'batch-context-score-fixture'
const RUBRIC = 'mock-context-independent-0-2-v1'
const AGENT = 'Mock Eval Agent · 上下文独立评分'
const scenarios: readonly VerticalScenario[] = ['PPT', 'Word', 'Excel', '生图']
const channels: readonly TraceChannel[] = ['小程序', 'genflow pc 端', 'genflow 垂类入口']
const reasons = [
  'Mock：当前任务摘要遗漏上一轮确认的受众与格式限制。',
  'Mock：摘要保留了任务目标，但缺少一个已确认的约束。',
  'Mock：当前任务摘要完整保留了上一轮确认的目标、约束与进展。',
  '历史记录缺少上下文评测，保留未评分，不借用 Reason 分数。'
]

/** A distinct authored batch. Never backfills scores into existing packages. */
export function enrichContextScoringFixtures(input: EvolutionState): EvolutionState {
  if (scenarios.every((_, index) => [0, 1, 2, 3].every(value => input.cases.some(item => item.id === `case-context-score-fixture-${index}-${value}`)))) return input
  const state = { ...input, cases: [...input.cases], traces: [...input.traces], sessions: [...input.sessions], observations: [...input.observations], evidence: [...input.evidence], artifacts: [...input.artifacts], processEvals: [...input.processEvals], outcomeEvals: [...input.outcomeEvals], tracePackages: [...input.tracePackages], evaluationBatches: [...input.evaluationBatches] }
  for (const [index, scenario] of scenarios.entries()) for (const value of [0, 1, 2, 3]) {
    const key = `context-score-fixture-${index}-${value}`
    const caseId = `case-${key}`
    if (state.cases.some(item => item.id === caseId)) continue
    // Fixed opaque numeric strings remain exact beyond MAX_SAFE_INTEGER.
    const traceId = `20970000000000000000${index}${value}`
    const sessionId = `10970000000000000000${index}${value}`
    const packageId = `package-${key}`
    const artifactId = `artifact-${key}`
    const at = `2026-10-09T0${index + 1}:${value}0:00.000Z`
    const stamp = { createdAt: at, updatedAt: at }
    const skillId = ['skill-ppt-builder', 'skill-word-builder', 'skill-excel-builder', 'skill-canvas-builder'][index]
    const skill = state.skills.find(item => item.id === skillId)
    const query = `沿用上一轮确认的受众与格式，生成${scenario}项目汇报，并保留当前任务进展。`
    const moduleScores: ModuleEvaluationScore[] = []
    const observationIds: string[] = []
    const processEvalIds: string[] = []
    for (const code of ['CONTEXT', 'REASON', 'MEMORY', 'SKILL', 'ACT'] as const) {
      const label = { CONTEXT: '上下文', REASON: 'Reason', MEMORY: '记忆', SKILL: 'skill', ACT: 'Act' }[code]
      const observationId = `obs-${key}-${code}`
      const evidenceId = `evidence-${key}-${code}`
      const processId = `process-${key}-${code}`
      const score = code === 'CONTEXT' ? value === 3 ? undefined : value : 2
      const reason = code === 'CONTEXT' ? reasons[value] : `Mock：${label}的独立执行证据完整；不替代上下文评分。`
      const dimension = code === 'CONTEXT' ? '上下文模块评分（Mock，真实标准待配置）' : { REASON: '没有充分响应用户query的客观诉求', MEMORY: '准确率低', SKILL: 'skill sop错误', ACT: '工具未执行成功' }[code]
      const rubricRule = `${RUBRIC}#${code} · Mock 独立 0–2 分；真实评分标准、归因细项及进化门槛待配置。`
      state.observations.push({ id: observationId, caseId, traceId, sequence: observationIds.length + 1, nodeType: { CONTEXT: 'Context', REASON: 'Reason', MEMORY: 'Memory', SKILL: 'Skill', ACT: 'Act' }[code] as 'Context' | 'Reason' | 'Memory' | 'Skill' | 'Act', name: `${label}执行记录（Mock）`, input: query, output: reason, status: 'SUCCEEDED', latencyMs: 1000, retryCount: 0, logId: `log-${key}-${code}`, evidenceIds: [evidenceId], ...stamp })
      state.evidence.push({ id: evidenceId, caseId, traceId, observationId, kind: 'LOG', title: `${label}独立评分证据（Mock）`, content: reason, source: AGENT, ...stamp })
      state.processEvals.push({ id: processId, type: 'PROCESS', caseId, traceId, observationId, dimension, score, verdict: 'UNKNOWN', evalVersion: RUBRIC, evidenceIds: [evidenceId], revisions: [{ id: `automatic-${processId}`, source: 'AUTOMATIC', score, scoreScale: '0-2', verdict: 'UNKNOWN', reason, evaluator: AGENT, evaluatedAt: at, evidenceIds: [evidenceId], evalVersion: RUBRIC, rubricRule }], ...stamp })
      moduleScores.push({ id: `module-score-${key}-${code}`, packageId, caseId, traceId, moduleCode: code, moduleLabel: label, automaticRevisionId: `automatic-${processId}`, automaticStatus: 'UNKNOWN', score, scoreScale: '0-2', judgeReason: reason, evalAgentVersion: AGENT, rubricVersion: RUBRIC, evidence: { rootEvidenceIds: [evidenceId], observationIds: [observationId], logIds: [`log-${key}-${code}`], artifactIds: [artifactId], inputSummary: query, outputSummary: reason, rubricRule, firstFailure: false, derivedFailure: false, completeness: value === 3 && code === 'CONTEXT' ? 'PARTIAL' : 'COMPLETE' }, ...stamp })
      observationIds.push(observationId); processEvalIds.push(processId)
    }
    const outcomeId = `outcome-${key}`
    const outcomeEvidenceId = `evidence-${key}-artifact`
    state.artifacts.push({ id: artifactId, caseId, traceId, kind: scenario === '生图' ? 'Other' : scenario, verticalScenario: scenario, name: `${scenario}上下文样例（Mock）.html`, uri: `data:text/html;charset=utf-8,${encodeURIComponent(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Mock 上下文示例</title><h1>${scenario}上下文样例</h1><p>Mock 演示，非真实生成产物。</p><p>${query}</p></html>`)}`, status: 'AVAILABLE', version: 'mock-v1', evidenceIds: [outcomeEvidenceId], ...stamp })
    state.evidence.push({ id: outcomeEvidenceId, caseId, traceId, artifactId, kind: 'ARTIFACT', title: '独立产物评测（Mock）', content: 'Mock 最终产物评分独立返回 2；未从上下文或其他模块分数聚合。', source: AGENT, ...stamp })
    state.outcomeEvals.push({ id: outcomeId, type: 'OUTCOME', caseId, traceId, artifactId, dimension: '产物最终评分', isFinal: true, score: 2, scoreScale: '0-2', verdict: 'UNKNOWN', evalVersion: RUBRIC, evidenceIds: [outcomeEvidenceId], revisions: [], ...stamp })
    state.cases.push({ id: caseId, sessionId, title: `${scenario}上下文${value === 3 ? '未评分' : value + '分'}（Mock）`, query, scenario, verticalScenario: scenario, channel: channels[index % channels.length], environment: 'Production', agentVersion: 'agent-2.5.0', skillIds: skill ? [skillId] : [], traceIds: [traceId], artifactIds: [artifactId], processEvalIds, outcomeEvalIds: [outcomeId], attributionIds: [], issueIds: [], status: 'EVALUATED', resultStatus: 'UNKNOWN', processStatus: 'UNKNOWN', labels: ['上下文独立评分 Mock'], multiScenario: false, sourceType: 'MOCK_SET', owner: 'Mock 质量运营', acceptanceStatus: 'UNKNOWN', ...stamp })
    state.traces.push({ id: traceId, caseId, sessionId, sequence: 1, startedAt: at, queryAt: at, endedAt: at, status: 'SUCCEEDED', observationIds, artifactIds: [artifactId], totalLatencyMs: 5000, inputTokens: 200, outputTokens: 100, agentVersion: 'agent-2.5.0', skillVersion: skill?.version, skillCategory: 'PRODUCTION_SKILL', channel: channels[index % channels.length], verticalScenario: scenario, telemetry: { totalLatencyMs: 5000, ttftMs: 200, inputTokens: 200, outputTokens: 100, cacheHitCount: 0, cacheRequestCount: 0, modelCallCount: 1, toolCallCount: 1, toolExecutionCount: 1, toolOneShotSuccessCount: 1, loopCount: 1, retryCount: 0, modelLatencyMs: 1000, riskInterception: { blocked: false, reason: 'Mock 未触发拦截' }, commercialInterception: { blocked: false, reason: 'Mock 未触发拦截' } }, ...stamp })
    state.sessions.push({ id: sessionId, title: `${scenario}上下文示例`, userId: `mock-user-${key}`, caseIds: [caseId], traceIds: [traceId], turns: [{ id: `turn-${key}`, sequence: 1, role: 'USER', content: query, caseId, traceId, createdAt: at }], ...stamp })
    state.tracePackages.push({ id: packageId, batchId: BATCH, caseId, sessionId, traceId, query, agentVersion: 'agent-2.5.0', skillVersion: skill?.version, skillIds: skill ? [skillId] : [], skillCategory: 'PRODUCTION_SKILL', processCoverage: value === 3 ? 'PARTIAL' : 'COMPLETE', outcomeCoverage: 'COMPLETE', status: 'EVALUATED', moduleScores, findingIds: [], routingDecisionIds: [], routingDeliveryIds: [], badcaseIds: [], revaluationJobIds: [], rating: { scale: '0-2', rubric: RUBRIC, processDimensions: moduleScores.filter(item => item.score !== undefined).map(item => ({ module: item.moduleCode, dimension: item.moduleCode === 'CONTEXT' ? '上下文模块评分（Mock，真实标准待配置）' : item.moduleLabel, score: item.score, scoreId: item.id })), outcomeFinal: 2, outcomeDimensions: [] }, ...stamp })
  }
  if (!state.evaluationBatches.some(item => item.id === BATCH)) {
    const packages = state.tracePackages.filter(item => item.batchId === BATCH)
    const partialCount = packages.filter(item => item.processCoverage !== 'COMPLETE' || item.outcomeCoverage !== 'COMPLETE').length
    state.evaluationBatches.push({ id: BATCH, name: '上下文独立 0/1/2 与缺失评分（Mock）', status: 'COMPLETED', traceIds: packages.map(item => item.traceId), packageIds: packages.map(item => item.id), jobIds: [], evalAgentVersion: AGENT, rubricVersion: RUBRIC, runEnvironment: 'local-authored-mock', createdBy: 'Mock Seeder', stats: { inputTraceCount: packages.length, successCount: packages.length - partialCount, partialCount, failedCount: 0, pendingCount: 0 }, createdAt: '2026-10-09T01:00:00.000Z', updatedAt: '2026-10-09T04:30:00.000Z' })
  }
  return state
}
