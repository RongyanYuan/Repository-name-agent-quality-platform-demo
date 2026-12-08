import { describe, expect, it } from 'vitest'
import { createInitialEvolutionData } from '../data'
import { createLocalEvolutionRepository } from '../repository'
import { enrichPersonalAssetFixtures } from './personalAssetFixtures'
import { validateEvolutionState } from './validation'

const prefix = 'personal-owner-fixture'
const ownerIds = ['mock-personal-user-10001', 'mock-personal-user-10002']

describe('personal asset authored ownership and evolution fixtures', () => {
  it('adds two isolated users with multiple Skills, three versions and more than ten exact drivers for the latest result', () => {
    const state = createInitialEvolutionData()
    for (const ownerUserId of ownerIds) {
      const skills = state.skills.filter(skill => skill.ownerUserId === ownerUserId)
      expect(skills).toHaveLength(2)
      for (const skill of skills) {
        expect(skill.category).toBe('PERSONAL_SKILL')
        expect(skill.versions).toHaveLength(3)
        expect(state.assetCatalog?.find(asset => asset.skillId === skill.id)).toMatchObject({ ownerUserId, ownerScope: 'USER', visibility: 'PRIVATE' })
      }
    }
    const catalog = state.assetCatalog!.find(asset => asset.skillId === 'skill-personal-10001-ppt')!
    const contributions = state.assetEvolutionContributions!.filter(item => item.assetId === catalog.id && item.resultAssetVersionId === `${catalog.id}@1.2.0`)
    expect(new Set(contributions.flatMap(item => item.traceIds)).size).toBe(12)
    expect(contributions).toHaveLength(1)
    const contribution = contributions[0]
    expect(contribution.sourceAssetVersionId).toBe(`${catalog.id}@1.1.0`)
    const record = state.evolutionRecords!.find(item => item.id === contribution.evolutionRecordId)!
    expect(record.sourceFindingIds).toHaveLength(12)
    const variant = state.variants.find(item => record.variantIds.includes(item.id))!
    expect(variant).toMatchObject({ currentVersion: '1.1.0', candidateVersion: '1.2.0' })
    for (const traceId of contribution.traceIds) {
      expect(traceId).toMatch(/^\d{20,24}$/)
      const trace = state.traces.find(item => item.id === traceId)!
      expect(trace.skillVersion).toBe('1.1.0')
      const sourceVersion = state.assetVersions!.find(item => item.id === contribution.sourceAssetVersionId)!
      expect(Date.parse(trace.queryAt!)).toBeGreaterThanOrEqual(Date.parse(sourceVersion.effectiveFrom!))
      expect(Date.parse(trace.queryAt!)).toBeLessThan(Date.parse(record.createdAt))
      expect(state.sessions.find(item => item.id === trace.sessionId)?.userId).toBe(ownerIds[0])
      expect(state.tracePackages.find(item => item.traceId === traceId && item.status === 'EVALUATED')?.moduleScores.find(score => score.moduleCode === 'SKILL')?.score).toBeDefined()
      expect(state.governanceEvents?.find(event => event.traceId === traceId && event.sourceRef?.id === variant.id)).toMatchObject({ statusCode: 'READY', occurredAt: record.createdAt })
    }
    expect(state.assetVersions!.find(item => item.id === catalog.currentVersionId)?.deployment).toMatchObject({ status: 'ACTIVE', environment: 'Production', source: 'MOCK' })
    const resultPerformance = state.assetPerformanceRecords!.filter(item => item.assetId === catalog.id && item.assetVersionId === `${catalog.id}@1.2.0`)
    expect(resultPerformance).toHaveLength(3)
    expect(new Set(resultPerformance.map(item => item.artifactId)).size).toBe(3)
    expect(validateEvolutionState(state)).toEqual([])
  })

  it('does not infer a legacy personal owner from Trace execution or ambiguous private asset ownership', () => {
    const state = createInitialEvolutionData()
    const skill = state.skills.find(item => item.id === 'skill-personal-planned')!
    const catalog = state.assetCatalog!.find(item => item.skillId === skill.id)!
    delete skill.ownerUserId; delete catalog.ownerUserId
    state.assets = state.assets.filter(asset => !skill.assetIds.includes(asset.id))
    expect(enrichPersonalAssetFixtures(state).skills.find(item => item.id === skill.id)?.ownerUserId).toBeUndefined()
    const original = createInitialEvolutionData()
    const ambiguous = original.skills.find(item => item.id === skill.id)!
    delete ambiguous.ownerUserId
    delete original.assetCatalog!.find(item => item.skillId === skill.id)!.ownerUserId
    ambiguous.assetIds.push('asset-conflicting-personal-owner')
    original.assets.push({ ...structuredClone(original.assets.find(asset => asset.id === 'asset-user-template')!), id: 'asset-conflicting-personal-owner', ownerId: 'another-explicit-owner' })
    expect(enrichPersonalAssetFixtures(original).skills.find(item => item.id === skill.id)?.ownerUserId).toBeUndefined()
  })

  it('is additive and idempotent, preserving source scores, owner edits, human reviews and frozen history', () => {
    const first = enrichPersonalAssetFixtures(createInitialEvolutionData())
    const skill = first.skills.find(item => item.id === 'skill-personal-10001-ppt')!
    skill.ownerUserId = 'user-explicit-edit'
    const catalog = first.assetCatalog!.find(item => item.skillId === skill.id)!
    catalog.ownerUserId = 'user-explicit-edit'
    const pkg = first.tracePackages.find(item => item.id.includes(prefix))!
    const score = pkg.moduleScores.find(item => item.moduleCode === 'SKILL')!
    score.humanScore = 1.25; score.humanStatus = 'PASS'; score.humanNote = '保留人工复核'
    const historical = structuredClone({ reports: first.gateDecisions, experiments: first.experiments, scores: pkg, reviews: first.moduleReviews })
    const twice = enrichPersonalAssetFixtures(first)
    expect(twice).toEqual(first)
    expect(twice.skills.find(item => item.id === skill.id)?.ownerUserId).toBe('user-explicit-edit')
    expect({ reports: twice.gateDecisions, experiments: twice.experiments, scores: twice.tracePackages.find(item => item.id === pkg.id), reviews: twice.moduleReviews }).toEqual(historical)
  })

  it('enriches same-seed old snapshots once, preserves edits and binds the legacy planned owner only through its linked private Asset', () => {
    const state = createInitialEvolutionData()
    const authoredCaseIds = new Set(state.cases.filter(item => item.id.includes(prefix)).map(item => item.id))
    const authoredSessionIds = new Set(state.sessions.filter(item => item.caseIds.some(id => authoredCaseIds.has(id))).map(item => item.id))
    for (const [key, values] of Object.entries(state)) if (Array.isArray(values)) {
      (state as unknown as Record<string, unknown>)[key] = values.filter(item => !String(item?.id ?? '').includes(prefix) && !String(item?.id ?? '').includes('skill-personal-1000') && !authoredCaseIds.has(item?.caseId) && !authoredSessionIds.has(item?.id))
    }
    const old = state.skills.find(item => item.id === 'skill-personal-planned')!
    delete old.ownerUserId
    delete state.assetCatalog!.find(item => item.skillId === old.id)!.ownerUserId
    const snapshot = structuredClone({ packages: state.tracePackages, reports: state.gateDecisions, reviews: state.moduleReviews })
    const values = new Map<string, string>()
    const storage: Storage = { get length() { return values.size }, getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value) }, clear: () => values.clear(), key: index => [...values.keys()][index] ?? null, removeItem: key => { values.delete(key) } }
    const repository = createLocalEvolutionRepository({ storage })
    repository.save(state)
    const loaded = repository.load()
    expect(loaded.skills.filter(item => ownerIds.includes(item.ownerUserId ?? ''))).toHaveLength(4)
    expect(loaded.skills.find(item => item.id === old.id)).toMatchObject({ generationStatus: 'PLANNED', ownerUserId: 'user-demo-c' })
    expect(loaded.assetCatalog!.find(item => item.skillId === old.id)).toMatchObject({ ownerUserId: 'user-demo-c', status: 'PLANNED' })
    expect(loaded.gateDecisions).toEqual(snapshot.reports)
    expect(loaded.moduleReviews!.filter(item => snapshot.reviews?.some(review => review.id === item.id))).toEqual(snapshot.reviews)
    for (const pkg of snapshot.packages) {
      const updated = loaded.tracePackages.find(item => item.id === pkg.id)!
      for (const score of pkg.moduleScores) {
        const next = updated.moduleScores.find(item => item.id === score.id)!
        expect({ score: next.score, scale: next.scoreScale, humanScore: next.humanScore, humanStatus: next.humanStatus, reason: next.judgeReason, evidence: next.evidence }).toEqual({ score: score.score, scale: score.scoreScale, humanScore: score.humanScore, humanStatus: score.humanStatus, reason: score.judgeReason, evidence: score.evidence })
      }
    }
    const reloaded = repository.load()
    expect(Object.keys(loaded).filter(key => JSON.stringify(loaded[key as keyof typeof loaded]) !== JSON.stringify(reloaded[key as keyof typeof reloaded]))).toEqual([])
    expect(validateEvolutionState(loaded)).toEqual([])
  })
})
