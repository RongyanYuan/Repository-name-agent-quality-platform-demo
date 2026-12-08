import { useId } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Button, DataTable, type Column } from '../../ui'
import type { AssetDrivingTraceRow } from '../data/assetEvolutionWorkbench'
import { dateText } from '../pages/shared'

interface Props {
  rows: AssetDrivingTraceRow[]
  expanded: boolean
  page: number
  selectedRecordId?: string
  selectedRecordLabel?: string
  onExpandedChange: (expanded: boolean) => void
  onPageChange: (page: number) => void
  onClearRecord: () => void
  traceHref: (row: AssetDrivingTraceRow) => string
}

function Tags({ values, empty }: { values: string[]; empty: string }) {
  const labels = [...new Set(values.filter(value => value.trim()))]
  return labels.length ? <div className="flex min-w-[110px] flex-wrap gap-1.5">{labels.map(label => <span key={label} className="rounded border border-line bg-slate-50 px-2 py-1 text-[11px]">{label}</span>)}</div> : <span className="text-muted">{empty}</span>
}

export function AssetDrivingTraceSection({ rows, expanded, page, selectedRecordId, selectedRecordLabel, onExpandedChange, onPageChange, onClearRecord, traceHref }: Props) {
  const id = useId()
  const scopedRows = selectedRecordId ? rows.filter(row => row.evolutionRecordIds.includes(selectedRecordId)) : rows
  const traceCount = new Set(scopedRows.map(row => row.traceId)).size
  const pageCount = Math.max(1, Math.ceil(scopedRows.length / 10))
  const currentPage = Math.min(pageCount, Math.max(1, Number.isFinite(page) ? Math.floor(page) : 1))
  const visibleRows = scopedRows.slice((currentPage - 1) * 10, currentPage * 10)
  const columns: Column<AssetDrivingTraceRow>[] = [
    { key: 'traceId', header: 'Trace ID', accessor: row => <a className="inline-block whitespace-nowrap font-mono text-[11px] text-accent hover:underline" href={traceHref(row)}>{row.traceId}</a> },
    { key: 'query', header: 'Query', accessor: row => <span className="block min-w-[180px] whitespace-normal break-words leading-5">{row.query.trim() ? row.query : 'Query 未记录'}</span> },
    { key: 'verticalScenario', header: '产物类型', accessor: row => row.verticalScenario.trim() ? row.verticalScenario : <span className="text-muted">产物类型未记录</span> },
    { key: 'sourceVersion', header: 'Trace 执行版本', accessor: row => <span className="font-mono text-[11px]">{row.sourceVersion.trim() ? row.sourceVersion : '执行版本未记录'}</span> },
    { key: 'resultVersions', header: '对应进化版本', accessor: row => <Tags values={row.resultVersions} empty="进化版本待确认" /> },
    { key: 'attributionLabels', header: '驱动归因', accessor: row => <Tags values={row.attributionLabels} empty="驱动归因待确认" /> },
    { key: 'score', header: '产物评分（0–2）', accessor: row => typeof row.score === 'number' && Number.isFinite(row.score) ? <span className="whitespace-nowrap font-mono">{row.score.toFixed(2)} / 2</span> : <span className="whitespace-nowrap text-muted">未评分</span> },
    { key: 'queryAt', header: 'Query 时间', accessor: row => row.queryAt.trim() ? <time className="whitespace-nowrap text-[11px] text-muted" dateTime={row.queryAt} title={row.queryAt}>{dateText(row.queryAt)}</time> : <span className="whitespace-nowrap text-muted">Query 时间未记录</span> }
  ]

  return <section aria-labelledby={`${id}-title`} className="min-w-0 rounded-lg border border-line bg-panel p-4 shadow-panel">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={`${id}-title`} className="text-base font-semibold text-ink">Trace 产物表现</h2>
        <p className="mt-1 text-xs text-muted">驱动进化的关联 Trace</p>
        <p className="mt-2 text-xs text-muted">驱动 Trace：{traceCount}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {selectedRecordId && <Button type="button" onClick={onClearRecord}>恢复全部记录</Button>}
        <Button type="button" icon={expanded ? ChevronUp : ChevronDown} aria-label={`${expanded ? '收起' : '展开'} Trace 产物表现`} aria-expanded={expanded} aria-controls={`${id}-details`} onClick={() => onExpandedChange(!expanded)}>{expanded ? '收起明细' : '展开明细'}</Button>
      </div>
    </div>
    {selectedRecordId && <p className="mt-3 text-xs text-accent">当前范围：{selectedRecordLabel ?? '所选进化轮次'}</p>}
    {expanded && <div id={`${id}-details`} className="mt-4 space-y-3">
      <DataTable className="[&_table]:min-w-[1180px]" role="region" aria-label="驱动进化的关联 Trace 明细" caption="驱动进化的关联 Trace 明细" rows={visibleRows} rowKey={(row, index) => `${row.traceId}:${index}`} columns={columns} empty={<p className="text-center text-xs text-muted">暂无关联的驱动 Trace</p>} />
      <nav aria-label="驱动 Trace 分页" className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
        <span>每页 10 条 · 共 {traceCount} 条 Trace</span>
        <div className="flex items-center gap-3">
          <Button type="button" disabled={currentPage <= 1} onClick={() => onPageChange(currentPage - 1)}>上一页</Button>
          <span aria-live="polite">第 {currentPage} / {pageCount} 页</span>
          <Button type="button" disabled={currentPage >= pageCount} onClick={() => onPageChange(currentPage + 1)}>下一页</Button>
        </div>
      </nav>
    </div>}
  </section>
}
