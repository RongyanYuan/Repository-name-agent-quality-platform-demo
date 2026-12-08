import { describe, expect, it } from 'vitest'
import { renderAssetReport, type AssetReportProps } from './AssetReportDocument'

describe('filtered asset HTML report', () => {
  it('exports all scoped driver rows, user and exact platform return links with no dataset column', () => {
    const traces = Array.from({ length: 12 }, (_, i) => ({ traceId: `20000000000000000000${String(i).padStart(2, '0')}`, caseId: `case-${i}`, query: `<任务 ${i}>`, verticalScenario: 'PPT', sourceVersion: '1.1.0', resultVersions: ['1.2.0'], attributionLabels: ['skill sop错误'], evolutionRecordIds: ['round-1'], packageId: `pkg-${i}`, score: i === 0 ? 0 : undefined, queryAt: '2026-10-08T01:00:00Z' }))
    const props: AssetReportProps = { assetType: '个人 Skill', assetName: '<我的 Skill>', ownerUserId: 'user-123', versionLabel: '1.2.0', generatedAt: '2026-10-15T08:00:00Z', sourceUrl: 'https://demo.test/assets-skills?assetUserId=user-123', category: false, points: [], versions: [], history: [], traces, traceHref: row => `https://demo.test/cases?traceId=${row.traceId}&packageId=${row.packageId}&returnTo=%2Fassets-skills`, assetHref: () => 'https://demo.test/assets-skills' }
    const html = renderAssetReport(props)
    const doc = new DOMParser().parseFromString(html, 'text/html')
    expect(doc.body.textContent).toContain('user-123')
    expect(doc.body.textContent).toContain('<我的 Skill>')
    expect(doc.querySelectorAll('table[aria-label="驱动进化的关联 Trace 明细"] tbody tr')).toHaveLength(12)
    expect(doc.querySelector('a[href*="traceId=2000000000000000000000"]')?.getAttribute('href')).toBe('https://demo.test/cases?traceId=2000000000000000000000&packageId=pkg-0&returnTo=%2Fassets-skills')
    expect(doc.querySelector('script')).toBeNull()
    expect(doc.body.textContent).toContain('0.00 / 2')
    expect(doc.body.textContent).toContain('未评分')
    expect(doc.body.textContent).not.toContain('触发数据集')
    expect(doc.body.textContent).toContain('1.1.0')
    expect(doc.body.textContent).toContain('1.2.0')
  })
})
