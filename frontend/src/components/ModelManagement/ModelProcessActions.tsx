import { createPortal } from 'react-dom'
import { useEffect, useRef, useState } from 'react'
import type { ModelControlAction, ModelProcess } from '@/types/modelManagement'

interface Props {
  process: ModelProcess
  busy: boolean
  onControl: (action: ModelControlAction) => void
  onSettings: () => void
  onLogs: () => void
  onDelete: () => void
}

const MENU_WIDTH = 112
const MENU_HEIGHT = 260

export function ModelProcessActions({ process, busy, onControl, onSettings, onLogs, onDelete }: Props) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const popupRef = useRef<HTMLDivElement>(null)
  const commandPending = ['requested', 'processing', 'running'].includes(process.controlRequestStatus ?? '')
  const actionDisabled = busy || commandPending
  const run = (callback: () => void) => { setOpen(false); callback() }

  const toggleMenu = () => {
    if (open) {
      setOpen(false)
      return
    }
    const rect = buttonRef.current?.getBoundingClientRect()
    if (!rect) return
    const opensAbove = rect.bottom + MENU_HEIGHT + 8 > window.innerHeight
    setPosition({
      top: Math.max(8, opensAbove ? rect.top - MENU_HEIGHT - 4 : rect.bottom + 4),
      left: Math.min(Math.max(8, rect.right - MENU_WIDTH), window.innerWidth - MENU_WIDTH - 8),
    })
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target) && !popupRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnScroll = () => setOpen(false)
    document.addEventListener('pointerdown', closeOnOutsidePointer)
    window.addEventListener('scroll', closeOnScroll, true)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePointer)
      window.removeEventListener('scroll', closeOnScroll, true)
    }
  }, [open])

  const popup = open && position ? <div ref={popupRef} role="menu" style={{ top: position.top, left: position.left, width: MENU_WIDTH }} className="fixed z-[1000] rounded border border-slate-200 bg-white p-1 text-left opacity-100 shadow-2xl ring-1 ring-slate-900/10 dark:border-slate-600 dark:bg-slate-800 dark:ring-white/10">
    <button type="button" role="menuitem" disabled={actionDisabled || process.processStatus === 'running'} onClick={() => run(() => onControl('start'))} className="block w-full rounded px-3 py-1.5 text-xs hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-700">시작</button>
    <button type="button" role="menuitem" disabled={actionDisabled || process.processStatus === 'stopped'} onClick={() => run(() => onControl('stop'))} className="block w-full rounded px-3 py-1.5 text-xs hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-slate-700">중지</button>
    <button type="button" role="menuitem" disabled={actionDisabled || process.processStatus === 'stopped'} onClick={() => run(() => onControl('restart'))} className="block w-full rounded px-3 py-1.5 text-xs text-amber-700 hover:bg-amber-50 disabled:opacity-50 dark:text-amber-300 dark:hover:bg-amber-950/40">재시작</button>
    <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
    <button type="button" role="menuitem" onClick={() => run(onSettings)} className="block w-full rounded px-3 py-1.5 text-xs text-blue-700 hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-blue-950/40">설정</button>
    <button type="button" role="menuitem" onClick={() => run(onLogs)} className="block w-full rounded px-3 py-1.5 text-xs hover:bg-slate-100 dark:hover:bg-slate-700">로그</button>
    <button type="button" role="menuitem" disabled={actionDisabled || ['running', 'starting', 'stopping', 'restarting'].includes(process.processStatus)} onClick={() => run(onDelete)} className="block w-full rounded bg-rose-50 px-3 py-1.5 text-left text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-rose-950/50 dark:text-rose-200 dark:hover:bg-rose-950/80">삭제</button>
  </div> : null

  return <div ref={rootRef} className="relative flex justify-center">
    <button ref={buttonRef} type="button" aria-label={`${process.modelName} 작업 메뉴`} aria-expanded={open} title="작업 메뉴" onClick={toggleMenu} className="rounded p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"><svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 8.25a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5Zm8.25 3.75-1.65-.6a6.8 6.8 0 0 1-.55-1.33l.73-1.6-1.55-1.55-1.6.73a6.8 6.8 0 0 0-1.33-.55L13.7 5.4h-2.2l-.6 1.65c-.47.14-.92.33-1.33.55l-1.6-.73-1.55 1.55.73 1.6c-.22.41-.4.86-.55 1.33l-1.65.6v2.2l1.65.6c.14.47.33.92.55 1.33l-.73 1.6 1.55 1.55 1.6-.73c.41.22.86.33 1.33.55l.6 1.65h2.2l.6-1.65c.47-.14.92-.33 1.33-.55l1.6.73 1.55-1.55-.73-1.6c.22-.41.4-.86.55-1.33l1.65-.6v-2.2Z" /></svg></button>
    {typeof document !== 'undefined' && popup ? createPortal(popup, document.body) : null}
  </div>
}
