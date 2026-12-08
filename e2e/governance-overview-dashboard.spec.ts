import { expect, test } from '@playwright/test'

test('治理总览仅展示三个大盘，产物结果使用 0 / 1 / 2 评分', async ({ page }) => {
  await page.goto('/overview?timeRange=30d&environment=Production')
  const main = page.locator('main')
  await expect(main.locator('h2')).toHaveText(['产物结果大盘', '资产大盘', '过程大盘'])
  await expect(page.getByRole('heading', { name: '治理总览', exact: true, level: 1 })).toHaveCount(1)

  for (const label of ['总 Case 数', '有产物结果的 Case', '0 分', '1 分', '2 分', '采纳率']) {
    await expect(main.getByText(label, { exact: true })).toBeVisible()
  }
  for (const label of ['已进化资产', '进化项', '关联 Trace', '进化后线上产物平均分']) {
    await expect(main.getByText(label, { exact: true })).toBeVisible()
  }
  await expect(main.getByText('待进化项', { exact: true })).toHaveCount(0)
  for (const oldTitle of ['进化漏斗', '批量评测覆盖与数据分流', '模块问题分布', '性能与安全原始信号', '用户满意度', '合格产物', '模块诊断与首错归因']) {
    await expect(main.getByRole('heading', { name: oldTitle, exact: true })).toHaveCount(0)
  }
  await expect(main.getByText(/GSB/)).toHaveCount(0)
  await expect(main.getByText('Mock 演示数据', { exact: true })).toBeVisible()
})

test('过程效率按四种产物区分，质量复用 PRD 记忆 / skill / Reason / Act 模块', async ({ page }) => {
  await page.goto('/overview?timeRange=30d&environment=Production')
  const efficiency = page.getByRole('table', { name: '按产物类型的过程效率', exact: true })
  const quality = page.getByRole('table', { name: '按产物类型的过程质量', exact: true })
  await expect(efficiency).toBeVisible()
  await expect(quality).toBeVisible()

  for (const type of ['PPT', 'Word', 'Excel', '生图']) {
    await expect(efficiency.getByRole('rowheader').filter({ hasText: new RegExp(`^${type}$`) })).toBeVisible()
    await expect(quality.getByRole('columnheader', { name: type, exact: true })).toBeVisible()
  }
  for (const module of ['记忆', '上下文', 'skill', 'Reason', 'Act']) {
    await expect(quality.getByRole('row', { name: new RegExp(`^${module}\\s`) })).toBeVisible()
  }
  await expect(quality.getByRole('columnheader', { name: '整体', exact: true })).toBeVisible()
  await expect(efficiency).not.toContainText('NaN')
  await expect(quality).not.toContainText('NaN')
  await expect(quality).not.toContainText('UNKNOWN')
})

test('QA 链接使用指定平台，资产入口保留总览筛选并清理规则配置上下文', async ({ page }) => {
  await page.goto('/overview?timeRange=30d&environment=Production&businessType=PPT&ruleType=CLUSTER&ruleAssetType=TASTE_SKILL&ruleAssetId=asset-catalog-skill-taste-executive&ruleAttribution=skill-capability')
  const qa = page.getByRole('link', { name: '前往 QA 平台', exact: true })
  await expect(qa).toHaveAttribute('href', 'https://autoeval.baidu-int.com/tasks')
  await expect(qa).toHaveAttribute('target', '_blank')

  await page.getByRole('link', { name: '查看资产管理', exact: true }).click()
  await expect(page).toHaveURL(url => url.pathname === '/assets-skills'
    && url.searchParams.get('timeRange') === '30d'
    && url.searchParams.get('environment') === 'Production'
    && url.searchParams.get('businessType') === 'PPT'
    && ['ruleType', 'ruleAssetType', 'ruleAssetId', 'ruleAttribution'].every(key => !url.searchParams.has(key)))
  await expect(page.getByRole('heading', { name: '资产管理', exact: true, level: 1 })).toBeVisible()
})

test('上下文均分精确回查、Evidence、人工复核及刷新后联动', async ({ page }) => {
  test.setTimeout(60000)
  await page.goto('/overview?timeRange=30d&environment=Production')
  const pptScore = page.getByRole('button', { name: '查看 PPT 上下文 评分明细', exact: true })
  await expect(pptScore).toContainText('1.00 / 2')
  await expect(pptScore).toContainText('3 条')
  for (const type of ['Word', 'Excel', '生图']) await expect(page.getByRole('button', { name: `查看 ${type} 上下文 评分明细`, exact: true })).toContainText('1.00 / 2')
  await expect(page.getByRole('button', { name: '查看整体 上下文 评分明细', exact: true })).toContainText('12 条')
  await pptScore.click()
  await expect(page).toHaveURL(url => url.pathname === '/cases' && url.searchParams.get('timeRange') === '30d' && url.searchParams.get('environment') === 'Production' && url.searchParams.get('moduleCode') === 'CONTEXT' && url.searchParams.get('traceSet')?.split(',').length === 3)
  const table = page.getByRole('table', { name: 'Case / Trace 列表', exact: true })
  await expect(table.locator('tbody tr')).toHaveCount(3)
  await table.getByRole('button', { name: '查看完整 Case case-context-score-fixture-0-0', exact: true }).click()
  const detail = page.getByRole('dialog', { name: /^Case 详情/ })
  const context = detail.locator('tr').filter({ has: page.getByText('上下文', { exact: true }) })
  await expect(context).toContainText('0.00 / 2')
  await context.getByRole('button', { name: '查看 上下文 Evidence', exact: true }).click()
  const evidence = page.getByRole('dialog', { name: '上下文 Evidence', exact: true })
  await expect(evidence).toContainText('摘要遗漏上一轮确认的受众')
  await expect(evidence).toContainText('真实评分标准、归因细项与进化门槛待配置')
  await page.keyboard.press('Escape')
  await expect(evidence).toHaveCount(0)
  await context.getByRole('button', { name: '人工复核 上下文', exact: true }).click()
  const review = page.getByRole('dialog', { name: '上下文 人工复核', exact: true })
  await review.getByLabel('人工分数（0–2）', { exact: true }).fill('2')
  await review.getByLabel('复核说明', { exact: true }).fill('验收：独立上下文复核已核对根证据')
  await review.getByRole('button', { name: '保存人工复核', exact: true }).click()
  await expect(review).toHaveCount(0)
  await expect(context).toContainText('2.00 / 2')
  await page.reload()
  const reloadedContext = page.getByRole('dialog', { name: /^Case 详情/ }).locator('tr').filter({ has: page.getByText('上下文', { exact: true }) })
  await expect(reloadedContext).toContainText('2.00 / 2')
  await reloadedContext.getByRole('button', { name: '查看 上下文 复核历史', exact: true }).click()
  await expect(page.getByRole('dialog', { name: '模块人工复核历史', exact: true })).toContainText('验收：独立上下文复核已核对根证据')
  await page.getByRole('button', { name: '关闭模块人工复核历史', exact: true }).click()
  await page.getByRole('button', { name: '关闭 Case 详情', exact: true }).click()
  await page.getByRole('button', { name: '返回来源页面', exact: true }).click()
  await expect(page).toHaveURL(url => url.pathname === '/overview' && url.searchParams.get('timeRange') === '30d' && url.searchParams.get('environment') === 'Production')
  await expect(page.getByRole('button', { name: '查看 PPT 上下文 评分明细', exact: true })).toContainText('1.67 / 2')
})
