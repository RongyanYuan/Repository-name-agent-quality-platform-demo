import type { AssetScorePoint } from './AssetPerformanceChart'
import type { AssetCategoryWorkbenchResult } from '../data/assetCategoryWorkbench'
import type { AssetDrivingTraceRow, AssetEvolutionHistoryRow } from '../data/assetEvolutionWorkbench'
import type { AssetCatalogEntry, AssetVersion } from '../domain'
import { renderToStaticMarkup } from 'react-dom/server'
import { AssetPerformanceChart } from './AssetPerformanceChart'
import { AssetPerformanceMetrics } from './AssetPerformanceMetrics'
import { AssetCategoryPerformanceTable } from './AssetCategoryPerformanceTable'
import { AssetVersionStatusBadge } from './AssetVersionStatusBadge'

export interface AssetReportProps {
  assetType: string; assetName: string; versionLabel: string; ownerUserId?: string
  from?: string; to?: string; generatedAt: string; sourceUrl: string; category: boolean
  summary?: AssetCategoryWorkbenchResult; points: AssetScorePoint[]
  versions: Array<{ version: AssetVersion; averageScore?: number; evaluatedCount: number; traceCount: number }>
  history: AssetEvolutionHistoryRow[]; traces: AssetDrivingTraceRow[]
  traceHref: (row: AssetDrivingTraceRow) => string; assetHref: (asset: AssetCatalogEntry) => string
}

const time = (value?: string) => value && Number.isFinite(Date.parse(value)) ? new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value)) : '未记录'
const score = (value?: number) => value !== undefined && Number.isFinite(value) ? `${value.toFixed(2)} / 2` : '未评分'
const css = `:root{color-scheme:light;--ink:#1f2937;--blue:#1d5fd1;--muted:#64748b;--line:#dbe3ee}*{box-sizing:border-box}body{margin:0;background:#f6f8fb;color:var(--ink);font:14px/1.6 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif}main{max-width:1440px;margin:auto;padding:32px 24px}header{display:flex;justify-content:space-between;align-items:center;gap:24px}h1{font-size:28px;margin:0}h2{font-size:18px;margin:0 0 14px}.section{margin-top:22px;background:white;border:1px solid var(--line);border-radius:12px;padding:20px;overflow-x:auto}p,small{color:var(--muted)}.meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:16px}.meta strong{display:block;color:var(--ink)}a{color:var(--blue);text-decoration:none}a:hover{text-decoration:underline}table{width:100%;border-collapse:collapse;font-size:12px}th,td{text-align:left;vertical-align:top;padding:10px;border-bottom:1px solid var(--line);overflow-wrap:anywhere}th{background:#f6f8fb}td:first-child{max-width:220px}.score-chart{display:block;width:100%;height:auto;min-height:260px}.chart-grid{stroke:#e5eaf1;stroke-width:1}.chart-axis-line{stroke:#94a3b8;stroke-width:1.2}.chart-line{fill:none;stroke:var(--blue);stroke-width:3;stroke-linejoin:round}.chart-dot{fill:#fff;stroke:var(--blue);stroke-width:3}.chart-value{fill:var(--ink);font-size:12px;font-weight:700}.chart-label,.chart-axis,.chart-title,.chart-version{fill:var(--muted);font-size:11px}caption{text-align:left;font-size:14px;font-weight:600;padding:10px 0}.state{font-weight:600}.note{font-size:12px}@media(max-width:700px){main{padding:18px 12px}h1{font-size:22px}.section{padding:14px}}`

export function renderAssetReport(props: AssetReportProps): string {
  const { category, summary } = props
  const status = (value: AssetEvolutionHistoryRow['stage']) => <><strong className="state">{value.label}</strong><p>{value.reason}</p><small>{time(value.at)}</small></>
  return '<!doctype html>' + renderToStaticMarkup(<html lang="zh-CN"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>{'资产表现报告 · ' + props.assetName}</title><style>{css}</style></head><body><main>
    <header><div><small>OFFICE AGENT · ASSET MANAGEMENT</small><h1>资产表现报告</h1><p className="note">本地 Mock 报告 · 筛选快照与平台一致</p></div><a href={props.sourceUrl}>返回资产管理</a></header>
    <section className="section"><h2>筛选快照</h2><div className="meta"><div>资产类型<strong>{props.assetType}</strong></div><div>资产<strong>{props.assetName}</strong></div><div>版本<strong>{props.versionLabel}</strong></div>{props.ownerUserId && <div>User ID<strong>{props.ownerUserId}</strong></div>}<div>开始时间<strong>{props.from ? time(props.from) : '全部时间'}</strong></div><div>结束时间<strong>{props.to ? time(props.to) : '全部时间'}</strong></div><div>报告生成时间<strong>{time(props.generatedAt)}</strong></div></div></section>
    <section className="section"><h2>{category ? '类别产物平均分历史' : '历史版本产物平均分'}</h2><p className="note">X 轴为时间，Y 轴为评分（0–2）；每个版本保留对应得分。产物表现与驱动进化的来源 Trace 分别统计，缺失评分不补零。</p><AssetPerformanceChart points={props.points} label={category ? '类别产物平均分历史' : '历史版本产物平均分'}/><AssetPerformanceMetrics summary={summary} category={category}/></section>
    <section className="section"><h2>{category ? '分类资产表现' : '版本表现'}</h2>{category ? <AssetCategoryPerformanceTable rows={summary?.rows ?? []} assetHref={props.assetHref}/> : <table aria-label="资产版本表现"><thead><tr><th>资产版本</th><th>当前状态</th><th>平均产物分（0–2）</th><th>评测产物</th><th>驱动进化的关联 Trace</th></tr></thead><tbody>{props.versions.map(row => <tr key={row.version.id}><td>{row.version.version}</td><td><AssetVersionStatusBadge version={row.version}/></td><td>{score(row.averageScore)}</td><td>{row.evaluatedCount}</td><td>{row.traceCount}</td></tr>)}</tbody></table>}</section>
    {!category && <section className="section"><h2>进化历史</h2><p className="note">按进化事件时间筛选，驱动来源的 Query 可以早于所选窗口。进化阶段与版本生效状态分别记录。</p><table aria-label="资产进化历史"><thead><tr><th>归因 / 进化项</th><th>源版本 → 进化版本</th><th>进化时间</th><th>驱动进化的关联 Trace</th><th>进化阶段</th><th>版本生效状态</th></tr></thead><tbody>{props.history.map(row => <tr key={row.id}><td>{row.attributionLabel}</td><td>{row.sourceVersion} → {row.resultVersion}</td><td>{time(row.createdAt)}</td><td>{new Set(row.traceIds).size}</td><td>{status(row.stage)}</td><td>{status(row.effect)}</td></tr>)}{!props.history.length && <tr><td colSpan={6}>暂无进化记录</td></tr>}</tbody></table></section>}
    <section className="section"><h2>Trace 产物表现</h2><p className="note">驱动进化的关联 Trace：{new Set(props.traces.map(row => row.traceId)).size} 条。导出全部筛选记录；分数对应来源任务的评测结果。</p><table aria-label="驱动进化的关联 Trace 明细"><thead><tr><th>Trace ID</th><th>Query</th><th>产物类型</th><th>Trace 执行版本</th><th>对应进化版本</th><th>驱动归因</th><th>产物评分（0–2）</th><th>Query 时间</th></tr></thead><tbody>{props.traces.map(row => <tr key={row.traceId}><td><a href={props.traceHref(row)}>{row.traceId}</a></td><td>{row.query}</td><td>{row.verticalScenario}</td><td>{row.sourceVersion}</td><td>{row.resultVersions.join('、')}</td><td>{row.attributionLabels.join('、')}</td><td>{score(row.score)}</td><td>{time(row.queryAt)}</td></tr>)}{!props.traces.length && <tr><td colSpan={8}>暂无驱动 Trace</td></tr>}</tbody></table></section>
    <p className="note">评分、部署及用户绑定均为本地 Mock 示例；真实生成、发布和用户身份服务尚未接入。未确认的来源及规则保持待确认或待配置。</p>
  </main></body></html>)
}
