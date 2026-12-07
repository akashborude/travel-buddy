import { useEffect, useRef, useState } from 'react'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { firstName, visitorCleared } from '@/store/visitorSlice'

/** "Hi Rohan 👋" in the navbar with a "Not you?" menu. Renders nothing until we know the name. */
export function VisitorGreeting({ onChangeDetails }: { onChangeDetails: () => void }) {
  const name = useAppSelector((s) => s.visitor.name)
  const dispatch = useAppDispatch()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!name) return null
  const first = firstName(name)
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex h-10 max-w-[9rem] items-center gap-1 truncate rounded-full border border-border bg-surface-raised px-3 text-sm font-semibold"
      >
        <span className="hidden sm:inline">Hi&nbsp;</span>
        <span className="truncate">{first}</span>
        <span aria-hidden>👋</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-12 z-50 w-56 rounded-lg border border-border bg-surface p-2 shadow-paper">
          <p className="px-2 py-1 text-xs text-muted-foreground">Signed in as {name}</p>
          <button
            type="button"
            role="menuitem"
            className="w-full rounded-md px-2 py-2 text-left text-sm font-semibold hover:bg-surface-sunken"
            onClick={() => {
              setOpen(false)
              dispatch(visitorCleared())
              onChangeDetails()
            }}
          >
            Not you? Change details
          </button>
        </div>
      )}
    </div>
  )
}
