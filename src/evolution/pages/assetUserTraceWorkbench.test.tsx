import { fireEvent, render, screen, within, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../../App'
import { QualityProvider } from '../../store'
import { EvolutionProvider } from '../store'
import { createInitialEvolutionData } from '../data'
import { createLocalEvolutionRepository } from '../repository'

function Location() { const location = useLocation(); return <output data-testid="asset-location">{location.pathname + location.search}</output> }
const open = (url: string) => render(<MemoryRouter initialEntries={[url]}><QualityProvider><EvolutionProvider><App /><Location/></EvolutionProvider></QualityProvider></MemoryRouter>)
beforeEach(() => localStorage.clear())

describe('asset user and evolution Trace workbench', () => {
  it('requires the second User ID filter before enabling the third personal Skill selector or showing user data', () => {
    open('/assets-skills?assetType=PRODUCTION_SKILL&assetId=asset-catalog-skill-ppt-builder')
    fireEvent.change(screen.getByLabelText('资产类型'), { target: { value: 'PERSONAL_SKILL' } })
    const scope = screen.getByRole('heading', { name: '范围筛选' }).closest('section')!
    expect(within(scope).getAllByRole('combobox').slice(0, 3).map(item => item.getAttribute('aria-label'))).toEqual(['资产类型', 'User ID', '个人 Skill'])
    expect(screen.getByLabelText('User ID')).toHaveValue('')
    expect(screen.getByLabelText('个人 Skill')).toBeDisabled()
    expect(within(screen.getByLabelText('个人 Skill')).getAllByRole('option')).toHaveLength(1)
    expect(screen.getByLabelText('资产版本')).toBeDisabled()
    expect(screen.getByRole('button', { name: '下载报告' })).toBeDisabled()
    expect(screen.queryByRole('table', { name: '分类资产表现' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('User ID'), { target: { value: 'mock-personal-user-10001' } })
    expect(screen.getByLabelText('个人 Skill')).toBeEnabled()
    const ids = Array.from((screen.getByLabelText('个人 Skill') as HTMLSelectElement).options).map(item => item.value)
    expect(ids).toEqual(['', 'asset-catalog-skill-personal-10001-ppt', 'asset-catalog-skill-personal-10001-word'])
    expect(screen.getByRole('button', { name: '下载报告' })).toBeEnabled()
    fireEvent.change(screen.getByLabelText('User ID'), { target: { value: '' } })
    expect(screen.getByLabelText('个人 Skill')).toBeDisabled()
    expect(screen.queryByRole('table', { name: '分类资产表现' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '下载报告' })).toBeDisabled()
  })

  it('restores the bound user for the reported legacy planned Skill URL without mixing other users', async () => {
    open('/assets-skills?returnTo=%2Foverview&timeRange=all&governanceObject=Skill&assetType=PERSONAL_SKILL&assetId=asset-catalog-skill-personal-planned&assetVersion=personal-0.2.0')
    await waitFor(() => expect(screen.getByLabelText('User ID')).toHaveValue('user-demo-c'))
    expect(screen.getByLabelText('个人 Skill')).toHaveValue('asset-catalog-skill-personal-planned')
    expect(within(screen.getByLabelText('个人 Skill')).getAllByRole('option')).toHaveLength(2)
    expect(screen.getByTestId('asset-location')).toHaveTextContent('assetUserId=user-demo-c')
  })

  it('clears an invalid user and all dependent personal asset data rather than falling back to all users', async () => {
    open('/assets-skills?assetType=PERSONAL_SKILL&assetUserId=unknown-user&assetId=asset-catalog-skill-personal-10001-ppt&assetVersion=1.1.0&assetTracesOpen=1&assetTracePage=2')
    await waitFor(() => expect(screen.getByLabelText('User ID')).toHaveValue(''))
    expect(screen.getByLabelText('个人 Skill')).toBeDisabled()
    expect(screen.queryByRole('table', { name: '资产版本表现' })).not.toBeInTheDocument()
    expect(screen.queryByRole('table', { name: '分类资产表现' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '下载报告' })).toBeDisabled()
    await waitFor(() => expect(screen.getByTestId('asset-location')).not.toHaveTextContent('assetId='))
    const location = new URL(screen.getByTestId('asset-location').textContent!, 'http://local.demo')
    for (const key of ['assetUserId', 'assetId', 'assetVersion', 'assetTracesOpen', 'assetTracePage', 'assetTraceRecordId']) expect(location.searchParams.has(key)).toBe(false)
  })

  it('keeps an explicit valid user while clearing a conflicting personal Skill and its Trace selection', async () => {
    open('/assets-skills?assetType=PERSONAL_SKILL&assetUserId=mock-personal-user-10002&assetId=asset-catalog-skill-personal-10001-ppt&assetVersion=1.1.0&assetTracesOpen=1&assetTracePage=2')
    await waitFor(() => expect(screen.getByLabelText('User ID')).toHaveValue('mock-personal-user-10002'))
    expect(screen.getByLabelText('个人 Skill')).toHaveValue('')
    expect(screen.getByLabelText('个人 Skill')).toBeEnabled()
    expect(within(screen.getByLabelText('个人 Skill')).queryByRole('option', { name: /10001/ })).not.toBeInTheDocument()
    const table = screen.getByRole('table', { name: '分类资产表现' })
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(screen.queryByRole('table', { name: '资产版本表现' })).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('asset-location')).not.toHaveTextContent('assetId='))
    const location = new URL(screen.getByTestId('asset-location').textContent!, 'http://local.demo')
    expect(location.searchParams.get('assetUserId')).toBe('mock-personal-user-10002')
    for (const key of ['assetId', 'assetVersion', 'assetTracesOpen', 'assetTracePage']) expect(location.searchParams.has(key)).toBe(false)
  })
  it('offers an explicit User ID scope only for personal Skills', () => {
    open('/assets-skills?assetType=PERSONAL_SKILL')
    expect(screen.getByLabelText('User ID')).toBeEnabled()
    fireEvent.change(screen.getByLabelText('资产类型'), { target: { value: 'PRODUCTION_SKILL' } })
    expect(screen.queryByLabelText('User ID')).not.toBeInTheDocument()
  })

  it('shows a collapsed driving Trace section and removes triggering datasets from asset history', () => {
    open('/assets-skills?assetType=PRODUCTION_SKILL&assetId=asset-catalog-skill-ppt-builder&assetVersion=__ALL_ASSET_VERSIONS__')
    const history = screen.getByRole('table', { name: '资产进化历史' })
    expect(within(history).queryByRole('columnheader', { name: '触发数据集' })).not.toBeInTheDocument()
    expect(within(history).getByRole('columnheader', { name: '进化阶段' })).toBeVisible()
    expect(within(history).getByRole('columnheader', { name: '版本生效状态' })).toBeVisible()
    const toggle = screen.getByRole('button', { name: /展开 Trace 产物表现/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('table', { name: '驱动进化的关联 Trace 明细' })).not.toBeInTheDocument()
    fireEvent.click(toggle)
    expect(screen.getByRole('table', { name: '驱动进化的关联 Trace 明细' })).toBeVisible()
  })

  it('binds a direct personal Skill link to its user and clears incompatible selections on user change', async () => {
    open('/assets-skills?assetId=asset-catalog-skill-personal-10001-ppt')
    await waitFor(() => expect(screen.getByLabelText('User ID')).toHaveValue('mock-personal-user-10001'))
    expect(screen.getByLabelText('个人 Skill')).toHaveValue('asset-catalog-skill-personal-10001-ppt')
    const ids = Array.from((screen.getByLabelText('个人 Skill') as HTMLSelectElement).options).map(item => item.value)
    expect(ids).not.toContain('asset-catalog-skill-personal-10002-ppt')
    fireEvent.change(screen.getByLabelText('User ID'), { target: { value: 'mock-personal-user-10002' } })
    await waitFor(() => expect(screen.getByLabelText('个人 Skill')).toHaveValue(''))
    expect(screen.getByLabelText('资产版本')).toBeDisabled()
    expect(within(screen.getByLabelText('个人 Skill')).queryByRole('option', { name: /10001/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('table', { name: '资产进化历史' })).not.toBeInTheDocument()
    expect(screen.getByTestId('asset-location')).toHaveTextContent('assetUserId=mock-personal-user-10002')
  })

  it('opens exact historical drivers and preserves pagination and asset scope in Trace links', async () => {
    open('/assets-skills?assetType=PERSONAL_SKILL&assetId=asset-catalog-skill-personal-10001-ppt&assetVersion=__ALL_ASSET_VERSIONS__')
    const history = screen.getByRole('table', { name: '资产进化历史' })
    const count = within(history).getAllByRole('button', { name: /驱动 Trace/ }).find(button => button.textContent === '12 条')!
    expect(count).toBeTruthy()
    fireEvent.click(count)
    const rows = screen.getByRole('table', { name: '驱动进化的关联 Trace 明细' })
    expect(within(rows).getAllByRole('row')).toHaveLength(11)
    fireEvent.click(within(screen.getByRole('navigation', { name: '驱动 Trace 分页' })).getByRole('button', { name: '下一页' }))
    expect(within(rows).getAllByRole('row')).toHaveLength(3)
    fireEvent.click(screen.getByRole('button', { name: '收起 Trace 产物表现' }))
    expect(screen.queryByRole('table', { name: '驱动进化的关联 Trace 明细' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '展开 Trace 产物表现' }))
    const reopened = screen.getByRole('table', { name: '驱动进化的关联 Trace 明细' })
    expect(within(reopened).getAllByRole('row')).toHaveLength(3)
    const link = within(reopened).getAllByRole('link')[0]
    const href = new URL(link.getAttribute('href')!)
    expect(href.pathname).toBe('/cases')
    expect(href.searchParams.get('traceId')).toBe(link.textContent)
    expect(href.searchParams.get('packageId')).toBeTruthy()
    const back = new URL(href.searchParams.get('returnTo')!, 'http://local.demo')
    expect(back.searchParams.get('assetUserId')).toBe('mock-personal-user-10001')
    expect(back.searchParams.get('assetTracePage')).toBe('2')
    expect(back.searchParams.get('assetTracesOpen')).toBe('1')
    expect(back.searchParams.get('assetTraceRecordId')).toBeTruthy()
  })

  it('selects an evolution round before merging a shared Trace so other rounds cannot leak labels or versions', () => {
    const state = createInitialEvolutionData()
    const asset = state.assetCatalog!.find(item => item.id === 'asset-catalog-skill-personal-10001-ppt')!
    const contribution = state.assetEvolutionContributions!.find(item => item.assetId === asset.id && item.resultAssetVersionId?.endsWith('@1.2.0'))!
    const original = state.evolutionRecords!.find(item => item.id === contribution.evolutionRecordId)!
    const other = { ...structuredClone(original), id: original.id + '-another-round', supersedesRecordId: original.id }
    state.evolutionRecords!.push(other)
    state.moduleEvolutionBindings!.forEach(binding => { if (binding.evolutionRecordIds.includes(original.id)) binding.evolutionRecordIds.push(other.id) })
    const version = state.assetVersions!.find(item => item.assetId === asset.id && item.version === '1.2.0')!
    state.assetVersions!.push({ ...structuredClone(version), id: asset.id + '@1.3.0', version: '1.3.0' })
    state.assetEvolutionContributions!.push({ ...structuredClone(contribution), id: contribution.id + '-other', evolutionRecordId: other.id, attributionLabel: 'skill sop错误', resultAssetVersionId: asset.id + '@1.3.0' })
    createLocalEvolutionRepository().save(state)
    open(`/assets-skills?assetId=${asset.id}&assetVersion=__ALL_ASSET_VERSIONS__`)
    fireEvent.click(screen.getByRole('button', { name: `查看 ${original.id} 驱动 Trace` }))
    const table = screen.getByRole('table', { name: '驱动进化的关联 Trace 明细' })
    expect(within(table).queryByText('1.3.0')).not.toBeInTheDocument()
    expect(within(table).queryByText('skill sop错误')).not.toBeInTheDocument()
    expect(within(table).getAllByText('1.2.0')).toHaveLength(10)
  })
})
