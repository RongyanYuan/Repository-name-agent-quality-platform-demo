import { describe, expect, it } from 'vitest'
import { createInitialEvolutionData } from './data'
import { createDatasetExecutionRun } from './data/datasetExecution'
import type { Dataset, DatasetExecutionRun, DatasetQueryRecord, EvolutionState } from './domain'
import { evolutionReducer, type EvolutionAction } from './store'
import { createLocalDatasetExecutionAdapter, executeDatasetRun, type DatasetExecutionServicePort } from './datasetExecutionServices'
import { createLocalEvolutionRepository } from './repository'
import { validateEvolutionState } from './data/validation'

const at = '2026-10-13T08:00:00.000Z'
const meta = { actor: '当前用户', reason: '执行验收', at }
function setup(count = 2, scenario: DatasetExecutionRun['configSnapshot']['mockScenario'] = 'SUCCESS') {
  const dataset: Dataset = { id: 'dataset-service-test', name: '运行服务验证集', type: 'REGRESSION', version: 'v1', caseIds: [], sampleCount: 0, source: '用户创建', scope: '人工 Query', frozen: false, datasetOrigin: 'USER_CUSTOM', ownerScope: 'USER', datasetCategory: 'PERSONAL', population: { totalSampleCount: 0, localCaseCount: 0, externalSampleCount: 0, sourceSystem: '本地 Mock', countingRule: '按输入去重' }, createdAt: at, updatedAt: at }
  let state = evolutionReducer(createInitialEvolutionData(), { type: 'CREATE_CUSTOM_DATASET', dataset, meta })
  for (let index = 0; index < count; index++) {
    const query: DatasetQueryRecord = { id: `service-query-${index}`, datasetId: dataset.id, datasetVersion: 'v1', query: `生成第 ${index + 1} 条管理层经营 PPT`, verticalScenario: 'PPT', createdBy: '当前用户', status: 'PENDING', createdAt: at, updatedAt: at }
    state = evolutionReducer(state, { type: 'ADD_DATASET_QUERY', query, meta })
  }
  const run = createDatasetExecutionRun(state, { id: `run-${scenario}-${count}`, datasetId: dataset.id, mode: 'GENERATE_AND_EVALUATE', scope: 'ALL', mockScenario: scenario, actor: '当前用户', at })
  state = evolutionReducer(state, { type: 'CREATE_DATASET_RUN', run, meta })
  const actions: EvolutionAction[] = []
  const getState = () => state
  const commit = async (action: EvolutionAction) => { actions.push(action); state = evolutionReducer(state, action) }
  return { dataset, run, getState, commit, actions }
}

describe('persistent dataset execution controller', () => {
  it('commits each phase and both results, without losing the first graph or changing frozen inputs', async () => {
    const input = setup()
    const before = structuredClone(input.getState())
    await executeDatasetRun({ ...input, adapter: createLocalDatasetExecutionAdapter(input.getState, { delayMs: 0 }) })
    const after = input.getState()
    const run = after.datasetExecutionRuns![0]
    expect(run.status).toBe('COMPLETED')
    expect(run.items.map(item => item.status)).toEqual(['COMPLETED', 'COMPLETED'])
    expect(after.traces.length).toBe(before.traces.length + 2)
    expect(after.datasets).toEqual(before.datasets)
    expect(after.gateDecisions).toEqual(before.gateDecisions)
    expect(after.moduleReviews).toEqual(before.moduleReviews)
    expect(input.actions.filter(action => action.type === 'SET_DATASET_RUN_ITEM_PHASE')).toHaveLength(4)
    expect(validateEvolutionState(after)).toEqual([])
  })

  it('retains successful records with separate partial and failed batch outcomes', async () => {
    const input = setup(2, 'PARTIAL_FAILURE')
    await executeDatasetRun({ ...input, adapter: createLocalDatasetExecutionAdapter(input.getState, { delayMs: 0 }) })
    const run = input.getState().datasetExecutionRuns![0]
    expect(run.status).toBe('PARTIAL')
    expect(run.items.map(item => item.status)).toEqual(['COMPLETED', 'FAILED'])
    expect(run.items[0].resultSnapshot).toBeDefined()
    expect(run.items[1].errorReason).toContain('Mock')
    expect(validateEvolutionState(input.getState())).toEqual([])
  })

  it('resumes a persisted interruption and skips already completed items', async () => {
    const input = setup()
    const adapter = createLocalDatasetExecutionAdapter(input.getState, { delayMs: 0 })
    await input.commit({ type: 'START_DATASET_RUN', runId: input.run.id, meta })
    const response = await adapter.executeItem(input.run, input.run.items[0], async () => {})
    await input.commit({ type: 'APPLY_DATASET_RUN_ITEM_RESULT', runId: input.run.id, itemId: input.run.items[0].id, result: response.data, meta })
    const first = JSON.stringify(input.getState().datasetExecutionRuns![0].items[0])
    const traceCount = input.getState().traces.length
    await executeDatasetRun({ ...input, adapter })
    expect(input.getState().datasetExecutionRuns![0].status).toBe('COMPLETED')
    expect(JSON.stringify(input.getState().datasetExecutionRuns![0].items[0])).toBe(first)
    expect(input.getState().traces.length).toBe(traceCount + 1)
  })

  it('records adapter failure reasons and continues other records', async () => {
    const input = setup()
    const local = createLocalDatasetExecutionAdapter(input.getState, { delayMs: 0 })
    const adapter: DatasetExecutionServicePort = { provider: 'EXTERNAL', async executeItem(run, item, onPhase) { if (item.id.endsWith('-2')) throw new Error('外部服务超时'); return local.executeItem(run, item, onPhase) } }
    await executeDatasetRun({ ...input, adapter })
    expect(input.getState().datasetExecutionRuns![0].status).toBe('PARTIAL')
    expect(input.getState().datasetExecutionRuns![0].items[1].errorReason).toBe('外部服务超时')
    expect(input.getState().evaluationBatches.find(batch => batch.id === input.run.evaluationBatchId)?.status).toBe('PARTIAL')
    expect(validateEvolutionState(input.getState())).toEqual([])
  })

  it('reloads Query, result and immutable snapshots from compressed local persistence', async () => {
    const input = setup(1)
    await executeDatasetRun({ ...input, adapter: createLocalDatasetExecutionAdapter(input.getState, { delayMs: 0 }) })
    const store = new Map<string, string>()
    const storage: Storage = { get length() { return store.size }, clear: () => store.clear(), key: index => [...store.keys()][index] ?? null, getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => { store.delete(key) } }
    const repository = createLocalEvolutionRepository({ storage })
    repository.save(input.getState())
    const loaded = repository.load()
    expect(loaded.datasetQueries).toEqual(input.getState().datasetQueries)
    expect(loaded.datasetExecutionRuns).toEqual(input.getState().datasetExecutionRuns)
    expect(validateEvolutionState(loaded)).toEqual([])
    expect(repository.load().datasetExecutionRuns).toEqual(loaded.datasetExecutionRuns)
  })
})
