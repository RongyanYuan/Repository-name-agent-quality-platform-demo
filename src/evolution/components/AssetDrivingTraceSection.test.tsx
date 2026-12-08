import { useState } from 'react'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AssetDrivingTraceRow } from '../data/assetEvolutionWorkbench'
import { AssetDrivingTraceSection } from './AssetDrivingTraceSection'

const traceRow = (index: number, overrides: Partial<AssetDrivingTraceRow> = {}): AssetDrivingTraceRow => ({
  traceId: `trace-${index}`,
  caseId: `case-${index}`,
  query: `制作第 ${index} 份销售报表`,
  verticalScenario: 'Excel',
  sourceVersion: 'v2.5',
  resultVersions: ['v2.6', 'v2.7'],
  attributionLabels: ['个人 Skill 选择', '输出规范'],
  evolutionRecordIds: [index % 2 ? 'evolution-a' : 'evolution-b'],
  packageId: `package-${index}`,
  score: 1.5,
  queryAt: '2026-10-15T02:30:00Z',
  ...overrides
})
const traceHref = (row: AssetDrivingTraceRow) => `/evolution/cases/${row.caseId}?traceId=${row.traceId}&packageId=${row.packageId}&returnTo=%2Fevolution%2Fassets%3FassetTracePage%3D2`

function ControlledSection({ rows, initialExpanded = false, initialPage = 1, initialRecordId }: {
  rows: AssetDrivingTraceRow[]
  initialExpanded?: boolean
  initialPage?: number
  initialRecordId?: string
}) {
  const [expanded, setExpanded] = useState(initialExpanded)
  const [page, setPage] = useState(initialPage)
  const [selectedRecordId, setSelectedRecordId] = useState(initialRecordId)
  return <AssetDrivingTraceSection rows={rows} expanded={expanded} page={page} selectedRecordId={selectedRecordId} onExpandedChange={setExpanded} onPageChange={setPage} onClearRecord={() => setSelectedRecordId(undefined)} traceHref={traceHref} />
}

describe('AssetDrivingTraceSection', () => {
  it('keeps the table unmounted while collapsed and counts unique driving Traces', () => {
    render(<ControlledSection rows={[traceRow(1), traceRow(1), traceRow(2)]} />)

    expect(screen.getByRole('heading', { name: 'Trace 产物表现' })).toBeInTheDocument()
    expect(screen.getByText('驱动进化的关联 Trace')).toBeInTheDocument()
    expect(screen.getByText('驱动 Trace：2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '展开 Trace 产物表现' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })

  it('paginates ten rows at a time and retains the selected page through folding', () => {
    render(<ControlledSection rows={Array.from({ length: 21 }, (_, index) => traceRow(index + 1))} initialPage={2} />)

    fireEvent.click(screen.getByRole('button', { name: '展开 Trace 产物表现' }))
    expect(screen.getByRole('button', { name: '收起 Trace 产物表现' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText('第 2 / 3 页')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getAllByRole('link')).toHaveLength(10)
    expect(screen.getByRole('link', { name: 'trace-11' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'trace-1' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '收起 Trace 产物表现' }))
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '展开 Trace 产物表现' }))
    expect(screen.getByText('第 2 / 3 页')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'trace-11' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '下一页' }))
    expect(screen.getByText('第 3 / 3 页')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getAllByRole('link')).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'trace-21' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '下一页' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: '上一页' }))
    fireEvent.click(screen.getByRole('button', { name: '上一页' }))
    expect(screen.getByRole('link', { name: 'trace-1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '上一页' })).toBeDisabled()
  })

  it('filters exact evolution membership before pagination and restores all records on request', () => {
    const rows = Array.from({ length: 24 }, (_, index) => traceRow(index + 1))
    rows[23] = traceRow(24, { evolutionRecordIds: ['evolution-b', 'evolution-a'] })
    render(<ControlledSection rows={rows} initialExpanded initialPage={2} initialRecordId="evolution-a" />)

    expect(screen.getByText('驱动 Trace：13')).toBeInTheDocument()
    expect(within(screen.getByRole('table')).getAllByRole('link')).toHaveLength(3)
    expect(screen.getByRole('link', { name: 'trace-21' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'trace-24' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'trace-22' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '恢复全部记录' }))
    expect(screen.getByText('驱动 Trace：24')).toBeInTheDocument()
    expect(screen.getByText('第 2 / 3 页')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'trace-12' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '恢复全部记录' })).not.toBeInTheDocument()
  })

  it('clamps only the displayed page when a record scope shrinks', () => {
    const onPageChange = vi.fn()
    const rows = Array.from({ length: 21 }, (_, index) => traceRow(index + 1))
    const props = { rows, expanded: true, page: 3, onExpandedChange: vi.fn(), onPageChange, onClearRecord: vi.fn(), traceHref }
    const { rerender } = render(<AssetDrivingTraceSection {...props} selectedRecordId="evolution-b" />)

    expect(screen.getByText('第 1 / 1 页')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'trace-2' })).toBeInTheDocument()
    expect(onPageChange).not.toHaveBeenCalled()

    rerender(<AssetDrivingTraceSection {...props} />)
    expect(screen.getByText('第 3 / 3 页')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'trace-21' })).toBeInTheDocument()
    expect(onPageChange).not.toHaveBeenCalled()
  })

  it('links the exact Trace and preserves source versions, result versions, attribution and zero scores', () => {
    render(<ControlledSection rows={[traceRow(1, { score: 0 })]} initialExpanded />)

    expect(screen.getByRole('link', { name: 'trace-1' })).toHaveAttribute('href', '/evolution/cases/case-1?traceId=trace-1&packageId=package-1&returnTo=%2Fevolution%2Fassets%3FassetTracePage%3D2')
    const table = screen.getByRole('table', { name: '驱动进化的关联 Trace 明细' })
    expect(screen.getByRole('region', { name: '驱动进化的关联 Trace 明细' })).toContainElement(table)
    expect(within(table).getByRole('columnheader', { name: 'Trace 执行版本' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: 'Query 时间' })).toBeInTheDocument()
    expect(within(table).getByRole('columnheader', { name: '对应进化版本' })).toBeInTheDocument()
    expect(within(table).getByText('v2.5')).toBeInTheDocument()
    expect(within(table).getByText('v2.6')).toBeInTheDocument()
    expect(within(table).getByText('v2.7')).toBeInTheDocument()
    expect(within(table).getByText('个人 Skill 选择')).toBeInTheDocument()
    expect(within(table).getByText('输出规范')).toBeInTheDocument()
    expect(within(table).getByText('0.00 / 2')).toBeInTheDocument()
    expect(table.querySelector('time')).toHaveAttribute('dateTime', '2026-10-15T02:30:00Z')
  })

  it('keeps missing provenance and scores explicit and supports empty record scopes', () => {
    const rows = [traceRow(1, { query: '', verticalScenario: '', sourceVersion: '', resultVersions: [], attributionLabels: [], score: undefined, queryAt: '' })]
    const { rerender } = render(<ControlledSection rows={rows} initialExpanded />)
    const table = screen.getByRole('table')
    expect(within(table).getByText('Query 未记录')).toBeInTheDocument()
    expect(within(table).getByText('产物类型未记录')).toBeInTheDocument()
    expect(within(table).getByText('执行版本未记录')).toBeInTheDocument()
    expect(within(table).getByText('进化版本待确认')).toBeInTheDocument()
    expect(within(table).getByText('驱动归因待确认')).toBeInTheDocument()
    expect(within(table).getByText('未评分')).toBeInTheDocument()
    expect(within(table).getByText('Query 时间未记录')).toBeInTheDocument()
    expect(within(table).queryByText('0.00 / 2')).not.toBeInTheDocument()

    rerender(<AssetDrivingTraceSection rows={rows} expanded page={9} selectedRecordId="unknown-record" onExpandedChange={vi.fn()} onPageChange={vi.fn()} onClearRecord={vi.fn()} traceHref={traceHref} />)
    expect(screen.getByText('驱动 Trace：0')).toBeInTheDocument()
    expect(screen.getByText('暂无关联的驱动 Trace')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '上一页' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '下一页' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '恢复全部记录' })).toBeInTheDocument()
  })
})
