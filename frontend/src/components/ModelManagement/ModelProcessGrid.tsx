import type { ModelControlAction, ModelProcess } from '@/types/modelManagement'
import { formatStatusTime } from './modelManagementUi'
import { ModelProcessActions } from './ModelProcessActions'
import { ModelStatusBadge } from './ModelStatusBadge'
import { DataGridTable, DataGridText } from '@/components/Common'
import { useDataGridCellSelection } from '@/hooks/useDataGridCellSelection'

interface ModelProcessGridProps {
  processes: ModelProcess[]
  busyIds: Set<string>
  onControl: (id: string, action: ModelControlAction) => void
  onSettings: (process: ModelProcess) => void
  onLogs: (process: ModelProcess) => void
  onDelete: (process: ModelProcess) => void
}

const fields = ['processName', 'automationName', 'modelName', 'processStatus', 'monitoringStatus', 'controlStatus', 'serverIp', 'pythonProjectPath', 'lastStatusAt'] as const
const cell = 'border-b border-r border-[#b7d8ee] px-2 py-2 align-middle hover:bg-[#eef8ff] dark:border-slate-700 dark:hover:bg-slate-700'
const selectedCell = 'bg-[#cfeaff] shadow-[inset_0_0_0_1px_#4aa3df] dark:bg-sky-950/60'

export function ModelProcessGrid({ processes, busyIds, onControl, onSettings, onLogs, onDelete }: ModelProcessGridProps) {
  const selection = useDataGridCellSelection(processes.map((process) => process.id), [...fields])

  const displayValue = (process: ModelProcess, field: typeof fields[number]) => {
    if (field === 'lastStatusAt') return formatStatusTime(process.lastStatusAt)
    return String(process[field] ?? '-')
  }

  const copySelectedCells = async () => {
    const bounds = selection.getBounds()
    if (!bounds) return
    const text = processes.slice(bounds.minRow, bounds.maxRow + 1)
      .map((process) => fields.slice(bounds.minColumn, bounds.maxColumn + 1).map((field) => displayValue(process, field)).join('\t'))
      .join('\n')
    await navigator.clipboard?.writeText(text)
  }

  const cellProps = (process: ModelProcess, field: typeof fields[number]) => ({
    ...selection.cellProps(process.id, field),
    className: `${cell} ${selection.isSelected(process.id, field) ? selectedCell : ''}`,
  })

  return <section className="min-h-0 flex-1 overflow-auto border border-[#9dcced] bg-white dark:border-slate-700 dark:bg-slate-800">
    <DataGridTable className="model-process-grid-table w-full min-w-[1600px] border-separate border-spacing-0 text-left text-sm">
      <colgroup><col className="w-[90px]" /><col className="w-[220px]" /><col className="w-[200px]" /><col className="w-[130px]" /><col className="w-[120px]" /><col className="w-[120px]" /><col className="w-[130px]" /><col className="w-[280px]" /><col className="w-[140px]" /><col className="w-[90px]" /></colgroup>
      <thead className="sticky top-0 z-50"><tr>{['공정', '조업 자동화 기술명', '모델명', '프로세스 상태', '모니터링 현황', '제어 동작', '서버 IP', 'Python 프로젝트 경로', '최근 갱신', '작업'].map((title) => <th key={title} className="sticky top-0 z-50 h-10 border-b border-r border-[#9dcced] bg-[#dff2ff] px-2 text-center text-xs font-semibold text-[#266b9f] dark:border-slate-700 dark:bg-slate-900 dark:text-sky-100">{title}</th>)}</tr></thead>
      <tbody>{processes.map((process) => <tr key={process.id} className="text-slate-800 dark:text-slate-100">
        <td {...cellProps(process, 'processName')}><DataGridText onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'c') { event.preventDefault(); void copySelectedCells() } }}>{process.processName}</DataGridText></td>
        <td {...cellProps(process, 'automationName')}><DataGridText>{process.automationName}</DataGridText></td>
        <td {...cellProps(process, 'modelName')} className={`${cellProps(process, 'modelName').className} font-medium`}><DataGridText>{process.modelName}</DataGridText></td>
        <td {...cellProps(process, 'processStatus')} className={`${cellProps(process, 'processStatus').className} text-center`}><ModelStatusBadge status={process.processStatus} kind="process" /></td>
        <td {...cellProps(process, 'monitoringStatus')} className={`${cellProps(process, 'monitoringStatus').className} text-center`}><ModelStatusBadge status={process.monitoringStatus} kind="link" /></td>
        <td {...cellProps(process, 'controlStatus')} className={`${cellProps(process, 'controlStatus').className} text-center`}><ModelStatusBadge status={process.controlStatus} kind="link" /></td>
        <td {...cellProps(process, 'serverIp')} className={`${cellProps(process, 'serverIp').className} font-mono text-xs`}><DataGridText>{process.serverIp}</DataGridText></td>
        <td {...cellProps(process, 'pythonProjectPath')} className={`${cellProps(process, 'pythonProjectPath').className} font-mono text-xs`}><DataGridText>{process.pythonProjectPath}</DataGridText></td>
        <td {...cellProps(process, 'lastStatusAt')} className={`${cellProps(process, 'lastStatusAt').className} text-center text-xs text-slate-500 dark:text-slate-300`}><DataGridText>{formatStatusTime(process.lastStatusAt)}</DataGridText></td>
        <td className="data-grid-action-cell border-b border-r border-[#b7d8ee] px-2 py-2 align-middle dark:border-slate-700"><ModelProcessActions process={process} busy={busyIds.has(process.id)} onControl={(action) => onControl(process.id, action)} onSettings={() => onSettings(process)} onLogs={() => onLogs(process)} onDelete={() => onDelete(process)} /></td>
      </tr>)}{!processes.length && <tr><td colSpan={10} className="p-12 text-center text-sm text-slate-500">조건에 맞는 모델 프로세스가 없습니다.</td></tr>}</tbody>
    </DataGridTable>
  </section>
}
