import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Film, ImagePlus, X } from 'lucide-react'

import { CITIES } from '../../data/filters'
import { webApi } from '../../utils/api'
import {
  REEL_MAX_SECONDS,
  REEL_MIN_SECONDS,
  REEL_PROJECT_TYPES,
} from '../../utils/agencyReelsStore'

const FIELD =
  'mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 outline-none focus:border-brand/40 focus:ring-2 focus:ring-brand/15'

function Field({ label, children, hint }) {
  return (
    <label className="block">
      <span className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">{label}</span>
      {children}
      {hint ? <p className="mt-1.5 text-[11px] text-slate-400">{hint}</p> : null}
    </label>
  )
}

function readImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('image/')) {
      reject(new Error('Please upload an image for the thumbnail.'))
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      reject(new Error('Thumbnail must be under 4MB.'))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result)
      else reject(new Error('Could not read thumbnail image.'))
    }
    reader.onerror = () => reject(new Error('Could not read thumbnail image.'))
    reader.readAsDataURL(file)
  })
}

function readVideoFile(file) {
  return new Promise((resolve, reject) => {
    if (!file?.type?.startsWith('video/')) {
      reject(new Error('Please upload a video file.'))
      return
    }

    const objectUrl = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.muted = true
    video.playsInline = true

    video.onloadedmetadata = () => {
      const durationSec = Number(video.duration) || 0
      if (durationSec < REEL_MIN_SECONDS) {
        URL.revokeObjectURL(objectUrl)
        reject(new Error(`Video must be at least ${REEL_MIN_SECONDS} seconds.`))
        return
      }
      if (durationSec > REEL_MAX_SECONDS) {
        URL.revokeObjectURL(objectUrl)
        reject(new Error(`Video cannot be longer than ${REEL_MAX_SECONDS} seconds (1 minute).`))
        return
      }

      video.currentTime = Math.min(1, durationSec / 2)
    }

    video.onseeked = () => {
      try {
        const canvas = document.createElement('canvas')
        canvas.width = video.videoWidth || 720
        canvas.height = video.videoHeight || 1280
        const ctx = canvas.getContext('2d')
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
        const autoThumbnail = canvas.toDataURL('image/jpeg', 0.82)
        const reader = new FileReader()
        reader.onload = () => {
          resolve({
            video: typeof reader.result === 'string' ? reader.result : objectUrl,
            autoThumbnail,
            durationSec: Number(video.duration) || 0,
            objectUrl,
          })
        }
        reader.onerror = () => reject(new Error('Could not read video file.'))
        reader.readAsDataURL(file)
      } catch {
        URL.revokeObjectURL(objectUrl)
        reject(new Error('Could not process this video.'))
      }
    }

    video.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('Could not load video metadata.'))
    }

    video.src = objectUrl
  })
}

export default function AgencyReelForm() {
  const navigate = useNavigate()
  const videoInputRef = useRef(null)
  const thumbInputRef = useRef(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [thumbnailManual, setThumbnailManual] = useState(false)
  const [form, setForm] = useState({
    title: '',
    city: '',
    area: '',
    projectType: '',
    purpose: 'Sale',
    caption: '',
    video: '',
    thumbnail: '',
    durationSec: 0,
  })

  function set(key, value) {
    setForm((prev) => ({ ...prev, [key]: value }))
    setError('')
  }

  async function onPickVideo(fileList) {
    const file = fileList?.[0]
    if (!file) return
    setError('')
    try {
      const result = await readVideoFile(file)
      setForm((prev) => ({
        ...prev,
        video: result.video,
        durationSec: result.durationSec,
        thumbnail: thumbnailManual && prev.thumbnail ? prev.thumbnail : result.autoThumbnail,
      }))
      if (!thumbnailManual) setThumbnailManual(false)
    } catch (err) {
      setError(err.message || 'Invalid video.')
      setForm((prev) => ({
        ...prev,
        video: '',
        durationSec: 0,
        thumbnail: thumbnailManual ? prev.thumbnail : '',
      }))
    }
  }

  async function onPickThumbnail(fileList) {
    const file = fileList?.[0]
    if (!file) return
    setError('')
    try {
      const dataUrl = await readImageFile(file)
      setThumbnailManual(true)
      set('thumbnail', dataUrl)
    } catch (err) {
      setError(err.message || 'Invalid thumbnail.')
    }
  }

  function clearVideo() {
    setForm((prev) => ({
      ...prev,
      video: '',
      durationSec: 0,
      thumbnail: thumbnailManual ? prev.thumbnail : '',
    }))
    if (videoInputRef.current) videoInputRef.current.value = ''
  }

  function clearThumbnail() {
    setThumbnailManual(false)
    set('thumbnail', '')
    if (thumbInputRef.current) thumbInputRef.current.value = ''
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (!form.video) {
      setError('Please upload a reel video.')
      return
    }
    if (!form.thumbnail) {
      setError('Please upload a thumbnail image.')
      return
    }
    if (form.durationSec < REEL_MIN_SECONDS || form.durationSec > REEL_MAX_SECONDS) {
      setError(`Video must be between ${REEL_MIN_SECONDS} and ${REEL_MAX_SECONDS} seconds.`)
      return
    }
    if (form.video.length > 12_000_000) {
      setError('Video is too large. Use a shorter or more compressed clip (under ~10MB).')
      return
    }

    setSaving(true)
    setError('')
    try {
      await webApi('/reels', {
        method: 'POST',
        auth: true,
        body: JSON.stringify({
          title: form.title.trim(),
          city: form.city,
          area: form.area.trim(),
          projectType: form.projectType,
          purpose: form.purpose,
          caption: form.caption.trim().slice(0, 100),
          video: form.video,
          thumbnail: form.thumbnail,
          durationSec: Math.round(form.durationSec),
        }),
      })
      navigate('/agency/reels', { replace: true })
    } catch (err) {
      setError(err?.message || 'Could not publish reel.')
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-brand uppercase">Content</p>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-slate-900">Create reel</h1>
          <p className="mt-2 text-sm text-slate-500">
            Add a short property video with city, area and project details.
          </p>
        </div>
        <Link
          to="/agency/reels"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to reels
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6"
      >
        <div>
          <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Video</p>
          {form.video ? (
            <div className="relative mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-black">
              <video
                src={form.video}
                poster={form.thumbnail}
                controls
                muted
                playsInline
                className="mx-auto max-h-80 w-full object-contain"
              />
              <button
                type="button"
                onClick={clearVideo}
                className="absolute top-3 right-3 grid h-9 w-9 place-items-center rounded-xl bg-white/95 text-rose-600 shadow"
                aria-label="Remove video"
              >
                <X className="h-4 w-4" />
              </button>
              <p className="bg-slate-900/80 px-4 py-2 text-xs font-semibold text-white">
                Duration: {Math.round(form.durationSec)}s (allowed {REEL_MIN_SECONDS}–{REEL_MAX_SECONDS}s)
              </p>
            </div>
          ) : (
            <label className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-brand/30 bg-brand-soft/40 px-4 py-10 text-brand transition hover:bg-brand-soft">
              <Film className="h-7 w-7" />
              <span className="text-sm font-bold">Upload reel video</span>
              <span className="text-xs font-semibold text-brand/70">
                MP4 / MOV · {REEL_MIN_SECONDS}s minimum · {REEL_MAX_SECONDS}s max
              </span>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => {
                  onPickVideo(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
          )}
        </div>

        <div>
          <p className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Thumbnail</p>
          <p className="mt-1 text-[11px] text-slate-400">
            Shown on My reels listing. Upload an image, or leave the auto frame from the video.
          </p>
          {form.thumbnail ? (
            <div className="relative mt-2 inline-block overflow-hidden rounded-2xl border border-slate-200 bg-brand-soft">
              <img
                src={form.thumbnail}
                alt="Reel thumbnail"
                className="h-48 w-36 object-cover sm:h-56 sm:w-40"
              />
              <button
                type="button"
                onClick={clearThumbnail}
                className="absolute top-2 right-2 grid h-8 w-8 place-items-center rounded-lg bg-white/95 text-rose-600 shadow"
                aria-label="Remove thumbnail"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <label className="absolute inset-x-0 bottom-0 cursor-pointer bg-slate-900/75 px-3 py-2 text-center text-[11px] font-bold text-white hover:bg-slate-900/90">
                Change image
                <input
                  ref={thumbInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    onPickThumbnail(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
            </div>
          ) : (
            <label className="mt-2 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-brand/30 bg-brand-soft/40 px-4 py-10 text-brand transition hover:bg-brand-soft">
              <ImagePlus className="h-7 w-7" />
              <span className="text-sm font-bold">Upload thumbnail</span>
              <span className="text-xs font-semibold text-brand/70">JPG / PNG · max 4MB</span>
              <input
                ref={thumbInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  onPickThumbnail(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title">
            <input
              className={FIELD}
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="e.g. DHA Phase 6 Villa Walkthrough"
              required
            />
          </Field>
          <Field label="Purpose">
            <select
              className={FIELD}
              value={form.purpose}
              onChange={(e) => set('purpose', e.target.value)}
              required
            >
              <option value="Sale">Sale</option>
              <option value="Rent">Rent</option>
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="City">
            <select
              className={FIELD}
              value={form.city}
              onChange={(e) => set('city', e.target.value)}
              required
            >
              <option value="" disabled>
                Select city
              </option>
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Area">
            <input
              className={FIELD}
              value={form.area}
              onChange={(e) => set('area', e.target.value)}
              placeholder="e.g. DHA Phase 6, Gulberg, F-7"
              required
            />
          </Field>
        </div>

        <Field label="Project type">
          <select
            className={FIELD}
            value={form.projectType}
            onChange={(e) => set('projectType', e.target.value)}
            required
          >
            <option value="" disabled>
              Select project type
            </option>
            {REEL_PROJECT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </Field>

        <Field
          label="Caption"
          hint={`${form.caption.length}/100 characters · keep it short for the reel.`}
        >
          <textarea
            className={`${FIELD} min-h-[100px] resize-y`}
            value={form.caption}
            onChange={(e) => set('caption', e.target.value.slice(0, 100))}
            placeholder="Tell buyers what makes this property worth watching…"
            maxLength={100}
            required
          />
        </Field>

        {error ? <p className="text-sm font-bold text-rose-600">{error}</p> : null}

        <div className="flex justify-end gap-3 pt-1">
          <Link
            to="/agency/reels"
            className="inline-flex items-center justify-center rounded-xl border border-slate-200 px-5 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand/20 transition hover:bg-brand-dark disabled:opacity-60"
          >
            {saving ? 'Publishing…' : 'Publish reel'}
          </button>
        </div>
      </form>
    </div>
  )
}
