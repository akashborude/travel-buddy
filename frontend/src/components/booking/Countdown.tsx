import { Timer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/cn'

export function useCountdown(target: string) {
  const [left, setLeft] = useState(() => Math.max(0, new Date(target).getTime() - Date.now()))
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, new Date(target).getTime() - Date.now()))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [target])
  return left
}

export function Countdown({ target, onExpire }: { target: string; onExpire?: () => void }) {
  const left = useCountdown(target)
  const notifiedTarget = useRef<string | null>(null)
  useEffect(() => {
    if (left === 0 && new Date(target).getTime() <= Date.now() && notifiedTarget.current !== target) {
      notifiedTarget.current = target
      onExpire?.()
    }
  }, [left, onExpire, target])
  const mins = Math.floor(left / 60000)
  const secs = Math.floor((left % 60000) / 1000)
  const urgent = left < 5 * 60 * 1000
  return (
    <div className={cn('flex items-center justify-center gap-2 rounded-md px-3 py-2 text-sm font-semibold', urgent ? 'bg-danger/10 text-danger' : 'bg-warning/10 text-warning')} role="timer">
      <Timer className="size-4" aria-hidden />
      <span className="font-mono text-lg tabular">
        {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
      </span>
      <span>left to pay & hold your seats</span>
    </div>
  )
}

