import { useMemo } from 'react'
import { qualityData } from '../../data'
import type { EvolutionState } from '../domain'
import { CaseAnalysisWorkbench, type CaseAnalysisWorkbenchProps } from './CaseAnalysisWorkbench'
import { buildCaseAnalysisData, buildCaseAnalysisDataFromEvolution } from './model'

export type EvolutionCasesPageProps = Omit<CaseAnalysisWorkbenchProps, 'data'> & {
  data?: CaseAnalysisWorkbenchProps['data']
  evolutionState?: EvolutionState
  detailEvolutionState?: EvolutionState
  initialPackageId?: string
}

/**
 * Integration-safe page entry. Root routing can provide normalized evolution
 * data later; until then the legacy quality fixture is adapted without
 * coupling this feature folder to App or layout code.
 */
export function EvolutionCasesPage({ data, evolutionState, detailEvolutionState, initialPackageId, ...props }: EvolutionCasesPageProps) {
  const fallback = useMemo(() => buildCaseAnalysisData(qualityData), [])
  const normalized = useMemo(() => evolutionState ? buildCaseAnalysisDataFromEvolution(evolutionState, { packageId: initialPackageId }) : undefined, [evolutionState, initialPackageId])
  const detailData = useMemo(() => detailEvolutionState ? buildCaseAnalysisDataFromEvolution(detailEvolutionState, { packageId: initialPackageId }) : undefined, [detailEvolutionState, initialPackageId])
  return <CaseAnalysisWorkbench data={data ?? normalized ?? fallback} detailData={detailData} {...props} />
}

export default EvolutionCasesPage
