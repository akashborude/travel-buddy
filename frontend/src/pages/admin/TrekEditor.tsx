import { ArrowDown, ArrowUp, ImagePlus, Images, Plus, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { CoverImage } from '@/components/journal/Journal'
import { Button } from '@/components/ui/Button'
import { SelectInput, TextArea, TextInput, inputClass } from '@/components/ui/Field'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { clearApiCache } from '@/hooks/useApi'
import { api, errorMessage } from '@/lib/api'
import { CATEGORIES, CATEGORY_META, DIFFICULTY_LABEL } from '@/lib/constants'
import { img, slugify } from '@/lib/format'
import type { Category, Difficulty, ItineraryStop, TrekDetail, TrekInput, TrekSummary } from '@/lib/types'
import { ACCEPTED_UPLOADS, uploadMedia } from '@/lib/upload'
import { AdminTitle } from './AdminLayout'
import { MediaPicker } from './MediaLibrary'
import { LocationPicker } from './LocationPicker'

const EMPTY: TrekInput = {
  title: '', slug: '', tagline: '', category: 'forest', difficulty: 'moderate', duration_label: '1 Day', region: 'Pune',
  start_point: 'Pune', base_price: 1299, max_altitude_m: null, description: '', highlights: [], inclusions: [], exclusions: [],
  things_to_carry: [], itinerary: [], lat: null, lng: null, cover_url: '', is_featured: false,
}

const lines = (v: string) => v.split('\n').map((s) => s.trim()).filter(Boolean)
const numOrNull = (v: string) => (v.trim() === '' || Number.isNaN(Number(v)) ? null : Number(v))

export default function TrekEditor() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const navigate = useNavigate()
  const [form, setForm] = useState<TrekInput>(EMPTY)
  const [slugTouched, setSlugTouched] = useState(!isNew)
  const [loading, setLoading] = useState(!isNew)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const [uploadPct, setUploadPct] = useState<number | null>(null)
  const [picking, setPicking] = useState(false)

  useEffect(() => {
    if (isNew) return
    api
      .get<TrekDetail>(`/admin/treks/${id}`)
      .then((t) => {
        setForm({
          title: t.title, slug: t.slug, tagline: t.tagline, category: t.category, difficulty: t.difficulty, duration_label: t.duration_label,
          region: t.region, start_point: t.start_point, base_price: t.base_price, max_altitude_m: t.max_altitude_m, description: t.description,
          highlights: t.highlights, inclusions: t.inclusions, exclusions: t.exclusions, things_to_carry: t.things_to_carry,
          itinerary: t.itinerary.map((s) => ({ label: s.label, time: s.time ?? '', altitude_m: s.altitude_m ?? 0, note: s.note ?? '' })),
          lat: t.lat, lng: t.lng, cover_url: t.cover_url, is_featured: t.is_featured,
        })
        setLoading(false)
      })
      .catch((err: unknown) => {
        setLoadError(errorMessage(err))
        setLoading(false)
      })
  }, [id, isNew])

  const set = <K extends keyof TrekInput>(key: K, value: TrekInput[K]) => setForm((f) => ({ ...f, [key]: value }))
  const setStop = (i: number, patch: Partial<ItineraryStop>) => set('itinerary', form.itinerary.map((s, idx) => (idx === i ? { ...s, ...patch } : s)))
  const moveStop = (i: number, d: number) => {
    const next = [...form.itinerary]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    set('itinerary', next)
  }

  const uploadCover = async (file: File) => {
    setUploadPct(0)
    try {
      const [asset] = await uploadMedia([file], { trekId: isNew ? null : Number(id) }, setUploadPct)
      set('cover_url', asset.url)
      clearApiCache()
      toast.success('Cover uploaded and saved to your Photos library')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setUploadPct(null)
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      const payload = { ...form, itinerary: form.itinerary.filter((s) => s.label.trim()) }
      const saved = isNew ? await api.post<TrekSummary>('/admin/treks', payload) : await api.patch<TrekSummary>(`/admin/treks/${id}`, payload)
      clearApiCache()
      toast.success(isNew ? 'Trek created - now add batches' : 'Trek saved')
      navigate(isNew ? `/admin/batches?trek=${saved.id}` : '/admin/treks')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <PageLoader />
  if (loadError) return <ErrorState message={loadError} />

  return (
    <form onSubmit={submit} className="max-w-4xl space-y-8">
      <AdminTitle title={isNew ? 'New trek' : `Edit: ${form.title}`}>
        <Button type="button" variant="outline" onClick={() => navigate('/admin/treks')}>
          Cancel
        </Button>
        <Button type="submit" variant="cta" loading={saving}>
          Save trek
        </Button>
      </AdminTitle>

      <section className="grid gap-4 rounded-lg border border-border bg-surface p-4 md:grid-cols-2">
        <TextInput
          label="Title"
          required
          minLength={2}
          value={form.title}
          onChange={(e) => {
            const title = e.target.value
            setForm((f) => ({ ...f, title, slug: slugTouched ? f.slug : slugify(title) }))
          }}
        />
        <TextInput
          label="URL slug"
          required
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          hint={`/treks/${form.slug || 'your-trek'}`}
          value={form.slug}
          onChange={(e) => {
            setSlugTouched(true)
            set('slug', e.target.value.toLowerCase())
          }}
        />
        <TextInput label="Tagline" wrapperClassName="md:col-span-2" maxLength={255} value={form.tagline} onChange={(e) => set('tagline', e.target.value)} placeholder="Misty forests, stream crossings and hidden waterfalls" />
        <SelectInput label="Type" value={form.category} onChange={(e) => set('category', e.target.value as Category)}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_META[c].label}
            </option>
          ))}
        </SelectInput>
        <SelectInput label="Difficulty" value={form.difficulty} onChange={(e) => set('difficulty', e.target.value as Difficulty)}>
          {(Object.keys(DIFFICULTY_LABEL) as Difficulty[]).map((d) => (
            <option key={d} value={d}>
              {DIFFICULTY_LABEL[d]}
            </option>
          ))}
        </SelectInput>
        <TextInput label="Duration" value={form.duration_label} onChange={(e) => set('duration_label', e.target.value)} placeholder="1 Day / 2 Days 1 Night" />
        <TextInput label="Base price (₹ per person)" type="number" min={0} required value={form.base_price} onChange={(e) => set('base_price', Number(e.target.value) || 0)} />
        <TextInput label="Region" value={form.region} onChange={(e) => set('region', e.target.value)} placeholder="Junnar, Pune" />
        <TextInput label="Start point" value={form.start_point} onChange={(e) => set('start_point', e.target.value)} />
        <TextInput label="Max altitude (m)" type="number" min={0} value={form.max_altitude_m ?? ''} onChange={(e) => set('max_altitude_m', numOrNull(e.target.value))} />
        <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold">
          <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={form.is_featured} onChange={(e) => set('is_featured', e.target.checked)} /> Feature on home page
        </label>
        <LocationPicker lat={form.lat} lng={form.lng} onChange={(location) => setForm((previous) => ({ ...previous, ...location }))} />
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <h2 className="font-display text-lg font-bold">Cover photo</h2>
        <p className="text-xs text-muted-foreground">Shown on trek cards, the hero image and the map preview.</p>
        <div className="flex flex-wrap items-center gap-4">
          <div className="h-28 w-40 overflow-hidden rounded-md border border-border">
            <CoverImage url={img(form.cover_url, 320)} alt="Cover" seed={form.title.length + 1} />
          </div>
          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-semibold hover:bg-surface-sunken">
                <ImagePlus className="size-4" aria-hidden /> {uploadPct === null ? 'Upload image' : `Uploading ${uploadPct}%`}
                <input type="file" accept={ACCEPTED_UPLOADS} className="sr-only" disabled={uploadPct !== null} onChange={(e) => e.target.files?.[0] && void uploadCover(e.target.files[0])} />
              </label>
              <Button type="button" variant="outline" onClick={() => setPicking(true)}>
                <Images className="size-4" aria-hidden /> Choose from Photos
              </Button>
            </div>
            <input className={`${inputClass} h-9 text-sm`} placeholder="...or paste an image URL" value={form.cover_url} onChange={(e) => set('cover_url', e.target.value)} />
          </div>
        </div>
      </section>

      {picking && (
        <MediaPicker
          onClose={() => setPicking(false)}
          onPick={(m) => {
            set('cover_url', m.url)
            setPicking(false)
            toast.success('Cover selected - remember to save')
          }}
        />
      )}

      <section className="space-y-4 rounded-lg border border-border bg-surface p-4">
        <TextArea label="Description" rows={5} value={form.description} onChange={(e) => set('description', e.target.value)} />
        <div className="grid gap-4 md:grid-cols-2">
          <LinesArea label="Highlights (one per line)" value={form.highlights} onChange={(v) => set('highlights', v)} />
          <LinesArea label="Things to carry (one per line)" value={form.things_to_carry} onChange={(v) => set('things_to_carry', v)} />
          <LinesArea label="Included (one per line)" value={form.inclusions} onChange={(v) => set('inclusions', v)} />
          <LinesArea label="Not included (one per line)" value={form.exclusions} onChange={(v) => set('exclusions', v)} />
        </div>
      </section>

      <section className="space-y-3 rounded-lg border border-border bg-surface p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold">Itinerary / elevation stops</h2>
          <Button size="sm" variant="outline" onClick={() => set('itinerary', [...form.itinerary, { label: '', time: '', altitude_m: 0, note: '' }])}>
            <Plus className="size-4" aria-hidden /> Add stop
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Shown as the elevation profile on the trek page. Add at least 2 stops in order.</p>
        {form.itinerary.map((s, i) => (
          <div key={i} className="grid items-end gap-2 rounded-md border border-dashed border-border p-3 md:grid-cols-[1fr_90px_110px_1fr_auto]">
            <TextInput label={`Stop ${i + 1}`} value={s.label} onChange={(e) => setStop(i, { label: e.target.value })} placeholder="Base village" />
            <TextInput label="Time" value={s.time} onChange={(e) => setStop(i, { time: e.target.value })} placeholder="07:30" />
            <TextInput label="Altitude (m)" type="number" min={0} value={s.altitude_m} onChange={(e) => setStop(i, { altitude_m: Number(e.target.value) || 0 })} />
            <TextInput label="Note" value={s.note} onChange={(e) => setStop(i, { note: e.target.value })} />
            <div className="flex gap-1 pb-1">
              <button type="button" className="grid size-9 place-items-center rounded-md border border-border" onClick={() => moveStop(i, -1)} aria-label="Move up">
                <ArrowUp className="size-4" aria-hidden />
              </button>
              <button type="button" className="grid size-9 place-items-center rounded-md border border-border" onClick={() => moveStop(i, 1)} aria-label="Move down">
                <ArrowDown className="size-4" aria-hidden />
              </button>
              <button type="button" className="grid size-9 place-items-center rounded-md border border-border text-danger" onClick={() => set('itinerary', form.itinerary.filter((_, idx) => idx !== i))} aria-label="Remove stop">
                <Trash2 className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        ))}
      </section>

      <div className="flex justify-end gap-2">
        <Button type="submit" variant="cta" size="lg" loading={saving}>
          Save trek
        </Button>
      </div>
    </form>
  )
}

/** Textarea for "one item per line" lists. Keeps raw text locally so Enter/blank lines work while typing. */
function LinesArea({ label, value, onChange }: { label: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(() => value.join('\n'))
  return (
    <TextArea
      label={label}
      value={text}
      onChange={(e) => {
        setText(e.target.value)
        onChange(lines(e.target.value))
      }}
    />
  )
}
