import { Backpack } from 'lucide-react'
import { useCart } from '@/store/cart'

export function BackpackButton() {
  const { count, setOpen } = useCart()
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="relative grid size-10 place-items-center rounded-full bg-cta text-cta-foreground"
      aria-label={`Open backpack, ${count} ${count === 1 ? 'person' : 'people'}`}
    >
      <Backpack key={count} className="size-5 animate-wobble" aria-hidden />
      {count > 0 && <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">{count}</span>}
    </button>
  )
}
