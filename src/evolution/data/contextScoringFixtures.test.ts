import { describe, expect, it } from 'vitest'
import { createInitialEvolutionData } from '../data'
import { createLocalEvolutionRepository } from '../repository'
import { validateEvolutionState } from './validation'
import { selectOverviewDashboard } from './overviewDashboard'
import { selectBatchStatistics } from './selectors'

const isExample = (id: string) => id.startsWith('case-context-score-fixture-')
describe('additive authored context examples', () => {
  it('covers each product with independent 0 / 1 / 2 and missing scores in a valid graph', () => {
    const state = createInitialEvolutionData()
    const cases = state.cases.filter(item => isExample(item.id))
    expect(cases).toHaveLength(16)
    for (const type of ['PPT', 'Word', 'Excel', '生图']) {
      const ids = new Set(cases.filter(item => item.verticalScenario === type).map(item => item.id))
      const packages = state.tracePackages.filter(item => ids.has(item.caseId))
      expect(packages.map(item => item.moduleScores.find(score => score.moduleCode === 'CONTEXT')?.score)).toEqual([0, 1, 2, undefined])
      const scope = { ...state, cases: cases.filter(item => ids.has(item.id)), traces: state.traces.filter(item => ids.has(item.caseId)) }
      expect(selectOverviewDashboard(state, scope).process.quality.find(item => item.moduleCode === 'CONTEXT')).toMatchObject({ average: 1, sampleCount: 3 })
      for (const pkg of packages.slice(0, 3)) {
        const score = pkg.moduleScores.find(item => item.moduleCode === 'CONTEXT')!
        expect(score.evidence.rootEvidenceIds).toHaveLength(1)
        expect(state.observations.find(item => score.evidence.observationIds.includes(item.id))?.nodeType).toBe('Context')
        expect(score.evidence.rubricRule).toMatch(/Mock.*待配置/)
        expect(pkg.moduleScores.find(item => item.moduleCode === 'REASON')?.score).toBe(2)
      }
    }
    expect(state.evaluationBatches.find(item => item.id === 'batch-context-score-fixture')?.stats).toMatchObject({ inputTraceCount: 16, successCount: 12, partialCount: 4 })
    expect(selectBatchStatistics(state, 'batch-context-score-fixture')).toMatchObject({ inputTraceCount: 16, successCount: 12, partialCount: 4 })
    expect(validateEvolutionState(state)).toEqual([])
  })

  it('enriches same-seed saved data idempotently without replacing old scores, reviews or frozen reports', () => {
    const state = createInitialEvolutionData()
    const exampleCaseIds = new Set(state.cases.filter(item => isExample(item.id)).map(item => item.id))
    const exampleTraceIds = new Set(state.traces.filter(item => exampleCaseIds.has(item.caseId)).map(item => item.id))
    const exampleSessionIds = new Set(state.sessions.filter(item => item.caseIds.some(id => exampleCaseIds.has(id))).map(item => item.id))
    for (const [key, value] of Object.entries(state)) if (Array.isArray(value)) {
      (state as unknown as Record<string, unknown>)[key] = value.filter(item => !item || typeof item !== 'object' || !(exampleCaseIds.has(item.caseId ?? item.id) || exampleTraceIds.has(item.id) || exampleSessionIds.has(item.id) || String(item.id).includes('context-score-fixture')))
    }
    const snapshot = structuredClone({ packages: state.tracePackages, reviews: state.moduleReviews, reports: state.gateDecisions, runs: state.datasetExecutionRuns })
    const values = new Map<string, string>()
    const storage: Storage = { get length() { return values.size }, getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value) }, clear: () => values.clear(), key: i => [...values.keys()][i] ?? null, removeItem: key => { values.delete(key) } }
    const repo = createLocalEvolutionRepository({ storage })
    repo.save(state)
    const loaded = repo.load()
    expect(loaded.cases.filter(item => isExample(item.id))).toHaveLength(16)
    for (const pkg of snapshot.packages) {
      const next = loaded.tracePackages.find(item => item.id === pkg.id)!
      for (const score of pkg.moduleScores) {
        const updated = next.moduleScores.find(item => item.id === score.id)!
        expect({ score: updated.score, scale: updated.scoreScale, status: updated.automaticStatus, evidence: updated.evidence, reason: updated.judgeReason }).toEqual({ score: score.score, scale: score.scoreScale, status: score.automaticStatus, evidence: score.evidence, reason: score.judgeReason })
      }
    }
    expect(loaded.moduleReviews!.filter(item => snapshot.reviews?.some(review => review.id === item.id))).toEqual(snapshot.reviews)
    expect(loaded.gateDecisions).toEqual(snapshot.reports)
    expect(loaded.datasetExecutionRuns).toEqual(snapshot.runs ?? [])
    expect(repo.load()).toEqual(loaded)
    expect(validateEvolutionState(loaded)).toEqual([])
  })
})
