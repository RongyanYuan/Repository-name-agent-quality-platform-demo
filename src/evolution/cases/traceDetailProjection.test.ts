import { describe, expect, it } from 'vitest'
import { createInitialEvolutionData } from '../data'
import { buildCaseAnalysisDataFromEvolution, filterCaseAnalysisRecords } from './model'
import { resolveIdentity } from '../identity'

describe('complete Trace-specific reading model', () => {
  it('keeps scored Context in process and review status without changing the independently returned final score', () => {
    const state = createInitialEvolutionData()
    const pkg = state.tracePackages.find(item => item.caseId === 'case-context-score-fixture-0-0')!
    pkg.rating!.processFinal = 1.25
    for (const score of pkg.moduleScores) {
      score.automaticStatus = score.moduleCode === 'CONTEXT' ? 'FAIL' : 'PASS'
      if (score.moduleCode !== 'CONTEXT') { score.humanStatus = 'PASS'; score.humanScore = 2 }
    }
    const row = buildCaseAnalysisDataFromEvolution(state).traceRecords!.find(item => item.trace?.id === pkg.traceId)!
    expect(row.processSummary).toBe('FAIL')
    expect(row.moduleReviewStatus).toBe('UNREVIEWED')
    expect(row.processFinalScore).toBe(1.25)
    expect(row.trace?.observations.find(item => item.id.includes('-CONTEXT'))?.nodeType).toBe('Context Assembly')
  })

  it('normalizes historical Context display labels without overwriting the stored assessment', () => {
    const state = createInitialEvolutionData()
    const pkg = state.tracePackages.find(item => item.caseId === 'case-context-score-fixture-0-3')!
    const context = pkg.moduleScores.find(item => item.moduleCode === 'CONTEXT')!
    context.moduleLabel = '上文'
    const row = buildCaseAnalysisDataFromEvolution(state).traceRecords!.find(item => item.trace?.id === pkg.traceId)!
    expect(row.moduleEvaluations!.find(item => item.moduleCode === 'CONTEXT')?.moduleLabel).toBe('上下文')
    expect(row.moduleEvaluations!.find(item => item.moduleCode === 'CONTEXT')?.score).toBeUndefined()
    expect(context.moduleLabel).toBe('上文')
  })
  it('does not inherit a sibling verdict or search match when the active Trace was never evaluated',()=>{
    const state=createInitialEvolutionData(), data=buildCaseAnalysisDataFromEvolution(state)
    const id=resolveIdentity(state,'trace','trace-governance-demo-ppt-context')
    const sibling=data.traceRecords!.find(item=>item.trace?.id===id)!
    expect(sibling.processSummary).toBe('UNKNOWN');expect(sibling.outcomeSummary).toBe('UNKNOWN')
    expect(sibling.artifacts).toHaveLength(0)
    expect(filterCaseAnalysisRecords(data.traceRecords!,{traceId:'trace-governance-demo-ppt-context',timeRange:'all'},data.referenceTime).map(item=>item.trace?.id)).toEqual([id])
  })
  it('isolates scores, latency, artifacts, evaluations and root failure for two Traces in one Case', () => {
    const state = createInitialEvolutionData()
    const source = state.cases.find(item => item.id === 'case-ppt-management')!
    const [first, last] = state.traces.filter(item => item.caseId === source.id).sort((a,b) => a.sequence-b.sequence)
    state.observations.find(item => item.traceId === first.id)!.status = 'FAILED'
    first.totalLatencyMs = 1111; last.totalLatencyMs = 9999
    const firstPkg = state.tracePackages.find(item => item.traceId === first.id)!
    firstPkg.rating = { scale: '0-2', rubric: 'independent', processFinal: 0.1, outcomeFinal: 0.2, processDimensions: [], outcomeDimensions: [] }
    state.tracePackages.find(item => item.traceId === last.id)!.rating = { ...firstPkg.rating, processFinal: 1.8, outcomeFinal: 1.9 }
    const data = buildCaseAnalysisDataFromEvolution(state)
    const a = data.traceRecords?.find(item => item.trace?.id === first.id)!
    const b = data.traceRecords?.find(item => item.trace?.id === last.id)!
    expect(a).toBeDefined(); expect(b).toBeDefined()
    expect(a.task.latency).toBe(1111); expect(b.task.latency).toBe(9999)
    expect(a.processFinalScore).toBe(0.1); expect(b.processFinalScore).toBe(1.8)
    expect(a.outcomeFinalScore).toBe(0.2); expect(b.outcomeFinalScore).toBe(1.9)
    expect(a.artifacts).toHaveLength(0)
    expect(b.artifacts.map(item=>item.id)).toContain('artifact-ppt-management')
    expect(a.processEvals.map(item=>item.id)).not.toContain('process-eval-ppt-recall')
    expect(b.processEvals.map(item=>item.id)).toContain('process-eval-ppt-recall')
    expect(a.failureObservation?.traceId).toBe(first.id)
    expect(b.failureObservation?.traceId).toBe(last.id)
    expect(a.session.turns).toHaveLength(4)
  })
  it('keeps an explicitly selected historical assessment package instead of substituting newer scores', () => {
    const state = createInitialEvolutionData()
    const original = state.tracePackages.find(pkg => pkg.caseId === 'case-ppt-management' && pkg.rating)!
    original.rating = { ...original.rating!, processFinal: 0.4, outcomeFinal: 0.6 }
    state.tracePackages.push({ ...structuredClone(original), id: 'package-newer-rerating', createdAt: '2026-10-13T08:00:00.000Z', updatedAt: '2026-10-13T08:00:00.000Z', rating: { ...original.rating, processFinal: 1.8, outcomeFinal: 2 } })
    const focused = buildCaseAnalysisDataFromEvolution(state, { packageId: original.id })
    const row = focused.traceRecords!.find(row => row.trace?.id === original.traceId)!
    expect(row.packageId).toBe(original.id)
    expect(row.processFinalScore).toBe(0.4)
    const latest = buildCaseAnalysisDataFromEvolution(state).traceRecords!.find(row => row.trace?.id === original.traceId)!
    expect(latest.packageId).toBe('package-newer-rerating')
    expect(latest.processFinalScore).toBe(1.8)
  })
})
