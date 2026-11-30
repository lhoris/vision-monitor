import { useCallback, useEffect, useState } from 'react'
import type { MouseEvent } from 'react'

export interface DataGridCellPosition<RowId, Field extends string> {
  rowId: RowId
  field: Field
}

export function useDataGridCellSelection<RowId, Field extends string>(rowIds: RowId[], fields: Field[]) {
  const [range, setRange] = useState<{ start: DataGridCellPosition<RowId, Field>; end: DataGridCellPosition<RowId, Field> } | null>(null)
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (!dragging) return undefined
    const stopDragging = () => setDragging(false)
    window.addEventListener('mouseup', stopDragging)
    return () => window.removeEventListener('mouseup', stopDragging)
  }, [dragging])

  const start = useCallback((event: MouseEvent<HTMLElement>, rowId: RowId, field: Field) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.currentTarget.focus()
    if (event.shiftKey && range) {
      setRange((current) => current ? { ...current, end: { rowId, field } } : { start: { rowId, field }, end: { rowId, field } })
      setDragging(false)
      return
    }
    setRange({ start: { rowId, field }, end: { rowId, field } })
    setDragging(true)
  }, [range])

  const extend = useCallback((rowId: RowId, field: Field) => {
    if (!dragging) return
    setRange((current) => current ? { ...current, end: { rowId, field } } : current)
  }, [dragging])

  const cellProps = useCallback((rowId: RowId, field: Field) => ({
    onMouseDown: (event: MouseEvent<HTMLElement>) => start(event, rowId, field),
    onMouseEnter: () => extend(rowId, field),
  }), [extend, start])

  const isSelected = useCallback((rowId: RowId, field: Field) => {
    if (!range) return false
    const row = rowIds.indexOf(rowId)
    const startRow = rowIds.indexOf(range.start.rowId)
    const endRow = rowIds.indexOf(range.end.rowId)
    const column = fields.indexOf(field)
    const startColumn = fields.indexOf(range.start.field)
    const endColumn = fields.indexOf(range.end.field)
    if ([row, startRow, endRow, column, startColumn, endColumn].some((index) => index < 0)) return false
    return row >= Math.min(startRow, endRow) && row <= Math.max(startRow, endRow)
      && column >= Math.min(startColumn, endColumn) && column <= Math.max(startColumn, endColumn)
  }, [fields, range, rowIds])

  const getBounds = useCallback(() => {
    if (!range) return null
    const startRow = rowIds.indexOf(range.start.rowId)
    const endRow = rowIds.indexOf(range.end.rowId)
    const startColumn = fields.indexOf(range.start.field)
    const endColumn = fields.indexOf(range.end.field)
    if ([startRow, endRow, startColumn, endColumn].some((index) => index < 0)) return null
    return {
      minRow: Math.min(startRow, endRow), maxRow: Math.max(startRow, endRow),
      minColumn: Math.min(startColumn, endColumn), maxColumn: Math.max(startColumn, endColumn),
    }
  }, [fields, range, rowIds])

  return { range, cellProps, isSelected, getBounds, clear: () => setRange(null) }
}
