import { Camera, Copy, ExternalLink, Image as ImageIcon, Info, Link2, Star, Trash2, Upload, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type DragEvent } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { SelectInput, TextInput, inputClass } from '@/components/ui/Field'
import { Badge, EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { clearApiCache, useApi } from '@/hooks/useApi'
import { api, errorMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { formatDateRange, img } from '@/lib/format'
import type { BatchAdmin, MediaItem, MediaPage, TrekSummary } from '@/lib/types'
import { ACCEPTED_UPLOADS, uploadMedia } from '@/lib/upload'
import { AdminTitle, useAdmin } from './AdminLayout'

const PAGE_SIZE = 60

/**
 * One place to see and manage every photo on the site:
 * upload, assign to a trek/batch, set a trek cover, copy the URL, delete.
 */
export default function MediaLibrary() {
  const treks = useApi<TrekSummary[]>('/admin/treks?include_archived=false')
  const batches = useApi<BatchAdmin[]>('/admin/batches?when=all', { cacheable: false })
  const { refreshCounts } = useAdmin()

  const [trekFilter, setTrekFilter] = useState('')
  const [batchFilter, setBatchFilter] = useState('')
  const [scope, setScope] = useState<'all' | 'unassigned'>('all')
  const [page, setPage] = useState(1)

  const qs = new URLSearchParams({ scope, page: String(page), page_size: String(PAGE_SIZE) })
  if (batchFilter) qs.set('batch_id', batchFilter)
  else if (trekFilter) qs.set('trek_id', trekFilter)
  const { data, error, loading, reload } = useApi<MediaPage>(`/admin/media?${qs.toString()}`, { cacheable: false })

  const [destBatch, setDestBatch] = useState('')
  const [progress, setProgress] = useState<{ done: number; total: number; pct: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setPage(1)
  }, [trekFilter, batchFilter, scope])

  const batchOptions = (batches.data ?? []).filter((b) => !trekFilter || String(b.trek_id) === trekFilter)
  const batchLabel = (b: BatchAdmin) => `${b.trek.title} · ${formatDateRange(b.start_date, b.end_date)}`

  const refreshAll = useCallback(() => {
    clearApiCache()
    reload()
    batches.reload()
    refreshCounts()
  }, [reload, batches, refreshCounts])

  const upload = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList)
      if (files.length === 0) return
      let done = 0
      let failed = 0
      for (const file of files) {
        setProgress({ done, total: files.length, pct: 0 })
        try {
          await uploadMedia([file], { batchId: destBatch ? Number(destBatch) : null }, (pct) => setProgress({ done, total: files.length, pct }))
          done++
        } catch (err) {
          failed++
          toast.error(`${file.name}: ${errorMessage(err)}`)
        }
      }
      setProgress(null)
      if (done) toast.success(`${done} photo(s) uploaded`)
      if (done || failed) refreshAll()
    },
    [destBatch, refreshAll],
  )

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    setDragging(false)
    if (e.dataTransfer.files.length) void upload(e.dataTransfer.files)
  }

  const patch = async (m: MediaItem, body: Record<string, unknown>) => {
    try {
      await api.patch<MediaItem>(`/admin/media/${m.id}`, body)
      toast.success('Photo updated')
      refreshAll()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const setCover = async (m: MediaItem) => {
    try {
      await api.post(`/admin/media/${m.id}/set-cover`, {})
      toast.success(`Cover updated for ${m.trek_title}`)
      refreshAll()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const remove = async (m: MediaItem) => {
    if (!window.confirm('Delete this photo permanently?')) return
    try {
      await api.del(`/admin/media/${m.id}`)
      toast.success('Photo deleted')
      refreshAll()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const copyUrl = (m: MediaItem) => {
    const absolute = m.url.startsWith('http') ? m.url : `${window.location.origin}${m.url}`
    void navigator.clipboard
      .writeText(absolute)
      .then(() => toast.success('Image URL copied'))
      .catch(() => toast.error('Could not copy'))
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <>
      <AdminTitle title="Photos">
        <Link to="/gallery" target="_blank" className="text-sm font-semibold text-heading underline">
          View public photo wall ↗
        </Link>
      </AdminTitle>

      {data?.storage_mode === 'local' && (
        <p className="mb-4 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-warning">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <b>Development storage.</b> {data.storage_warning} Photos still work everywhere on the site meanwhile.
          </span>
        </p>
      )}

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn('rounded-lg border-2 border-dashed bg-surface p-5 transition', dragging ? 'border-primary bg-primary/5' : 'border-border')}
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <SelectInput label="Add these photos to" value={destBatch} onChange={(e) => setDestBatch(e.target.value)} wrapperClassName="md:w-96">
            <option value="">Photo library only (assign later)</option>
            {(batches.data ?? []).map((b) => (
              <option key={b.id} value={b.id}>
                {batchLabel(b)}
              </option>
            ))}
          </SelectInput>
          <div className="flex flex-1 items-center gap-3">
            <Button variant="cta" onClick={() => inputRef.current?.click()} loading={progress !== null}>
              <Upload className="size-4" aria-hidden />
              {progress ? `Uploading ${progress.done + 1}/${progress.total} · ${progress.pct}%` : 'Choose photos'}
            </Button>
            <p className="text-sm text-muted-foreground">or drag &amp; drop here · JPG, PNG, WEBP, HEIC, MP4</p>
          </div>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPTED_UPLOADS}
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) void upload(e.target.files)
            e.target.value = ''
          }}
        />
        {progress && (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-sunken">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress.pct}%` }} />
          </div>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-end">
        <SelectInput
          label="Trek"
          value={trekFilter}
          onChange={(e) => {
            setTrekFilter(e.target.value)
            setBatchFilter('')
          }}
          wrapperClassName="md:w-64"
        >
          <option value="">All treks</option>
          {(treks.data ?? []).map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </SelectInput>
        <SelectInput label="Batch" value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)} wrapperClassName="md:w-72">
          <option value="">All batches</option>
          {batchOptions.map((b) => (
            <option key={b.id} value={b.id}>
              {formatDateRange(b.start_date, b.end_date)}
              {b.photo_count ? ` · ${b.photo_count} photos` : ''}
            </option>
          ))}
        </SelectInput>
        <div className="flex rounded-md border border-border bg-surface p-1">
          {(
            [
              ['all', 'All photos'],
              ['unassigned', 'Unassigned'],
            ] as const
          ).map(([value, label]) => (
            <button key={value} type="button" aria-pressed={scope === value} onClick={() => setScope(value)} className={cn('rounded px-3 py-1.5 text-sm font-semibold', scope === value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {loading && !data ? (
          <PageLoader label="Opening the album..." />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data || data.items.length === 0 ? (
          <EmptyState title="No photos here yet" icon={<Camera className="size-8 text-muted-foreground" aria-hidden />}>
            Upload your TravelBuddy pictures above - they appear on trek pages, the Stories wall and the public photo wall.
          </EmptyState>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted-foreground">
              {data.total} photo{data.total === 1 ? '' : 's'}
              {scope === 'unassigned' && ' not linked to any trek or batch'}
            </p>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {data.items.map((m) => (
                <figure key={m.id} className="overflow-hidden rounded-lg border border-border bg-surface">
                  <div className="relative aspect-square bg-surface-sunken">
                    {m.kind === 'video' ? (
                      <video src={m.url} className="size-full object-cover" muted playsInline />
                    ) : (
                      <img src={img(m.url, 400)} alt={m.caption || m.trek_title || 'Photo'} loading="lazy" className="size-full object-cover" />
                    )}
                    {m.is_cover && (
                      <span className="absolute left-2 top-2">
                        <Badge tone="warning">
                          <Star className="size-3" aria-hidden /> Cover
                        </Badge>
                      </span>
                    )}
                    {m.kind === 'video' && <span className="absolute right-2 top-2 rounded-sm bg-black/70 px-1.5 text-[11px] font-bold text-white">VIDEO</span>}
                  </div>
                  <figcaption className="space-y-2 p-2.5">
                    <div className="min-h-9">
                      <p className="truncate text-sm font-semibold">{m.trek_title || <span className="text-muted-foreground">Unassigned</span>}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {m.batch_label || (m.trek_id ? 'Trek photo' : 'In library')}
                        {m.width ? ` · ${m.width}×${m.height}` : ''}
                      </p>
                    </div>
                    <select aria-label="Assign this photo to a batch" className={cn(inputClass, 'h-8 px-2 text-xs')} value={m.batch_id ?? ''} onChange={(e) => void patch(m, { batch_id: e.target.value ? Number(e.target.value) : null })}>
                      <option value="">Not linked to a batch</option>
                      {(batches.data ?? []).map((b) => (
                        <option key={b.id} value={b.id}>
                          {batchLabel(b)}
                        </option>
                      ))}
                    </select>
                    <div className="flex flex-wrap gap-1">
                      <button
                        type="button"
                        onClick={() => void setCover(m)}
                        disabled={m.kind !== 'image' || (!m.trek_id && !m.batch_id) || m.is_cover}
                        title={m.trek_id || m.batch_id ? 'Use as the trek cover photo' : 'Assign to a batch first'}
                        className="grid size-8 place-items-center rounded-md border border-border disabled:opacity-35"
                        aria-label="Set as trek cover"
                      >
                        <Star className={cn('size-4', m.is_cover && 'fill-current text-warning')} aria-hidden />
                      </button>
                      <button type="button" onClick={() => copyUrl(m)} className="grid size-8 place-items-center rounded-md border border-border" aria-label="Copy image URL">
                        <Copy className="size-4" aria-hidden />
                      </button>
                      <a href={m.url} target="_blank" rel="noreferrer" className="grid size-8 place-items-center rounded-md border border-border" aria-label="Open full size">
                        <ExternalLink className="size-4" aria-hidden />
                      </a>
                      <button type="button" onClick={() => void remove(m)} className="ml-auto grid size-8 place-items-center rounded-md border border-border text-danger" aria-label="Delete photo">
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>

            {pages > 1 && (
              <div className="mt-6 flex items-center justify-center gap-3">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <span className="text-sm">
                  Page {page} of {pages}
                </span>
                <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      <AddByUrl onAdded={refreshAll} batches={batches.data ?? []} />
    </>
  )
}

/** Register a photo that is already hosted elsewhere. */
function AddByUrl({ onAdded, batches }: { onAdded: () => void; batches: BatchAdmin[] }) {
  const [open, setOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [batchId, setBatchId] = useState('')
  const [busy, setBusy] = useState(false)

  const add = async () => {
    setBusy(true)
    try {
      await api.post('/admin/media', { url: url.trim(), batch_id: batchId ? Number(batchId) : null })
      toast.success('Photo added')
      setUrl('')
      setOpen(false)
      onAdded()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!open)
    return (
      <Button variant="ghost" className="mt-8" onClick={() => setOpen(true)}>
        <Link2 className="size-4" aria-hidden /> Add a photo by URL instead
      </Button>
    )

  return (
    <div className="mt-8 grid gap-3 rounded-lg border border-border bg-surface p-4 md:grid-cols-[1fr_280px_auto]">
      <TextInput label="Image URL (https://...)" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://res.cloudinary.com/..." />
      <SelectInput label="Batch" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
        <option value="">Photo library only</option>
        {batches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.trek.title} · {formatDateRange(b.start_date, b.end_date)}
          </option>
        ))}
      </SelectInput>
      <div className="flex items-end gap-2">
        <Button onClick={() => void add()} loading={busy} disabled={!url.trim()}>
          Add
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </div>
  )
}

/** Compact picker used by the trek editor to choose a cover from photos already uploaded. */
export function MediaPicker({ onPick, onClose }: { onPick: (m: MediaItem) => void; onClose: () => void }) {
  const { data, error, loading } = useApi<MediaPage>('/admin/media?scope=all&page_size=120', { cacheable: false })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true" aria-label="Choose a photo">
      <div className="flex max-h-[85dvh] w-full max-w-4xl flex-col rounded-xl border border-border bg-surface shadow-paper">
        <header className="flex items-center justify-between border-b border-border px-5 py-3">
          <h2 className="font-display text-lg font-bold">Choose from your photos</h2>
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-full hover:bg-surface-sunken" aria-label="Close">
            <X className="size-5" aria-hidden />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5">
          {loading && !data ? (
            <PageLoader />
          ) : error ? (
            <ErrorState message={error} />
          ) : !data || data.items.length === 0 ? (
            <EmptyState title="No photos uploaded yet" icon={<ImageIcon className="size-8 text-muted-foreground" aria-hidden />}>
              Upload some in Admin → Photos first.
            </EmptyState>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
              {data.items
                .filter((m) => m.kind === 'image')
                .map((m) => (
                  <button key={m.id} type="button" onClick={() => onPick(m)} className="overflow-hidden rounded-md border border-border transition hover:border-primary focus-visible:border-primary" aria-label={`Use ${m.caption || m.trek_title || 'this photo'}`}>
                    <img src={img(m.url, 300)} alt="" loading="lazy" className="aspect-square size-full object-cover" />
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
