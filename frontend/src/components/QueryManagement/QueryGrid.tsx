import { useTranslation } from 'react-i18next'
import { DataGridTable, DataGridText } from '@/components/Common'
import { useDataGridCellSelection } from '@/hooks/useDataGridCellSelection'
import type { MetadataQueryAdmin } from '@/types/metadataManagement'

interface Props {
  queries: MetadataQueryAdmin[]
  selectedIds: Set<number>
  allSelected: boolean
  onToggleAll: () => void
  onToggle: (id: number) => void
  onEdit: (query: MetadataQueryAdmin) => void
}

const head = 'h-8 border-b border-r border-[#9dcced] bg-[#dff2ff] px-2 text-center text-xs font-semibold text-[#266b9f] dark:border-slate-700 dark:bg-slate-900 dark:text-sky-100'
const cell = 'h-9 border-b border-r border-[#b7d8ee] align-middle dark:border-slate-700'
const value = 'grid-cell-value box-border flex h-9 w-full items-center border border-transparent bg-transparent text-left text-sm text-slate-900 outline-none hover:border-[#9dcced] hover:bg-[#eef8ff] dark:text-slate-100 dark:hover:border-sky-700 dark:hover:bg-slate-700'
const selectedCell = 'border-[#4aa3df] bg-[#cfeaff] shadow-[inset_0_0_0_1px_#4aa3df] dark:border-sky-500 dark:bg-sky-950/60'
const fields = ['queryCode', 'queryName', 'description', 'status', 'reference', 'updatedAt'] as const

export function QueryGrid({ queries, selectedIds, allSelected, onToggleAll, onToggle, onEdit }: Props) {
  const { t } = useTranslation()
  const rowIds = queries.map((query) => query.id)
  const cellSelection = useDataGridCellSelection(rowIds, [...fields])
  const copySelectedCells = async () => {
    const bounds = cellSelection.getBounds()
    if (!bounds) return
    const values = queries.slice(bounds.minRow, bounds.maxRow + 1).map((query) => fields.slice(bounds.minColumn, bounds.maxColumn + 1).map((field) => {
      if (field === 'queryCode') return query.queryCode || '-'
      if (field === 'queryName') return query.queryName || '-'
      if (field === 'description') return query.queryDescription || '-'
      if (field === 'status') return query.deleted ? t('queryManagement.deleted') : query.enabled ? t('queryManagement.active') : t('queryManagement.inactive')
      if (field === 'reference') return query.referenceCount > 0 ? `${query.referenceCount}` : '-'
      return query.updatedAt ? new Date(query.updatedAt).toLocaleString() : '-'
    }).join('\t')).join('\n')
    await navigator.clipboard?.writeText(values)
  }
  return (
    <div className="min-h-0 flex-1 overflow-auto border border-[#9dcced] dark:border-slate-700">
      <DataGridTable className="w-full min-w-[980px] border-separate border-spacing-0 border-l border-t border-[#9dcced] text-left text-sm dark:border-slate-700">
        <thead className="sticky top-0 z-10"><tr>
          <th className={`w-10 ${head}`}><input aria-label={t('queryManagement.selectAll')} type="checkbox" checked={allSelected} onChange={onToggleAll} /></th>
          <th className={`w-44 ${head}`}>{t('queryManagement.queryCode')}</th><th className={`w-44 ${head}`}>{t('queryManagement.queryName')}</th><th className={`w-64 ${head}`}>{t('queryManagement.description')}</th><th className={`w-24 ${head}`}>{t('queryManagement.status')}</th><th className={`w-20 ${head}`}>{t('queryManagement.reference')}</th><th className={`w-44 ${head}`}>수정일시</th>
        </tr></thead>
        <tbody>{queries.map((query) => <tr key={query.id} className={`${selectedIds.has(query.id) ? 'bg-[#d6edff] dark:bg-sky-950/40' : 'bg-white dark:bg-slate-900'} h-9 text-slate-800 dark:text-slate-100`}>
          <td className={`${cell} text-center`}><input aria-label={`${query.queryCode || '신규 쿼리'} 선택`} type="checkbox" checked={selectedIds.has(query.id)} onChange={() => onToggle(query.id)} /></td>
          <td {...cellSelection.cellProps(query.id, 'queryCode')} className={`${cell} ${cellSelection.isSelected(query.id, 'queryCode') ? selectedCell : ''}`}><button type="button" onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') { event.preventDefault(); void copySelectedCells() } }} onDoubleClick={() => onEdit(query)} className={`${value} font-mono font-semibold`} title={query.queryCode}>{query.queryCode || '-'}</button></td>
          <td {...cellSelection.cellProps(query.id, 'queryName')} className={`${cell} ${cellSelection.isSelected(query.id, 'queryName') ? selectedCell : ''}`}><button type="button" onDoubleClick={() => onEdit(query)} className={value} title={query.queryName}>{query.queryName || '-'}</button></td>
          <td {...cellSelection.cellProps(query.id, 'description')} className={`${cell} ${cellSelection.isSelected(query.id, 'description') ? selectedCell : ''}`}><DataGridText className={value} title={query.queryDescription ?? undefined}>{query.queryDescription || '-'}</DataGridText></td>
          <td {...cellSelection.cellProps(query.id, 'status')} className={`${cell} ${cellSelection.isSelected(query.id, 'status') ? selectedCell : ''}`}><span className={`${value} justify-center text-sm ${query.deleted ? 'text-slate-500' : query.enabled ? 'text-emerald-600' : 'text-amber-600'}`}>{query.deleted ? t('queryManagement.deleted') : query.enabled ? t('queryManagement.active') : t('queryManagement.inactive')}</span></td>
          <td {...cellSelection.cellProps(query.id, 'reference')} className={`${cell} text-center ${cellSelection.isSelected(query.id, 'reference') ? selectedCell : ''}`}><DataGridText className={`${value} justify-center`}>{query.referenceCount > 0 ? `${query.referenceCount}` : '-'}</DataGridText></td>
          <td {...cellSelection.cellProps(query.id, 'updatedAt')} className={`${cell} ${cellSelection.isSelected(query.id, 'updatedAt') ? selectedCell : ''}`}><DataGridText className={value}>{query.updatedAt ? new Date(query.updatedAt).toLocaleString() : '-'}</DataGridText></td>
        </tr>)}{queries.length === 0 ? <tr><td colSpan={7} className="p-10 text-center text-sm text-slate-500">{t('queryManagement.empty')}</td></tr> : null}</tbody>
      </DataGridTable>
    </div>
  )
}
