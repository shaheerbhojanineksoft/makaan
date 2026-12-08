import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Ban, CheckCircle2, Clapperboard, PlusCircle, Trash2 } from 'lucide-react'

import { webApi } from '../../utils/api'

function normalizeReel(item) {
  if (!item) return null
  const id = item._id || item.id
  if (!id) return null
  const status = item.status !== false && item.disabled !== true
  return {
    ...item,
    id,
    status,
    disabled: !status,
  }
}

export default function AgencyReels() {
  const [reels, setReels] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const data = await webApi('/reels', { auth: true })
        if (!cancelled) {
          setReels((Array.isArray(data) ? data : []).map(normalizeReel).filter(Boolean))
        }
      } catch (err) {
        if (!cancelled) {
          setReels([])
          setError(err?.message || 'Could not load reels.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  async function onToggleDisabled(reel) {
    if (!reel?.id || busyId) return
    const nextStatus = Boolean(reel.disabled)
    setBusyId(reel.id)
    setError('')
    try {
      const updated = await webApi(`/reels/${reel.id}/status`, {
        method: 'PATCH',
        auth: true,
        body: JSON.stringify({ status: nextStatus }),
      })
      const next = normalizeReel(updated)
      setReels((list) => list.map((row) => (row.id === reel.id ? next : row)))
    } catch (err) {
      setError(err?.message || 'Could not update reel status.')
    } finally {
      setBusyId('')
    }
  }

  async function onDelete(reel) {
    if (!reel?.id || busyId) return
    setBusyId(reel.id)
    setError('')
    try {
      await webApi(`/reels/${reel.id}`, {
        method: 'DELETE',
        auth: true,
      })
      setReels((list) => list.filter((row) => row.id !== reel.id))
    } catch (err) {
      setError(err?.message || 'Could not delete reel.')
    } finally {
      setBusyId('')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-extrabold tracking-[0.16em] text-brand uppercase">Content</p>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-slate-900 sm:text-3xl">
            My reels
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            Upload short property videos (10–60 seconds) for the Makaan Reels feed.
          </p>
        </div>
        <Link
          to="/agency/reels/new"
          className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-lg shadow-brand/20 transition hover:bg-brand-dark"
        >
          <PlusCircle className="h-4 w-4" />
          Create reel
        </Link>
      </div>

      {error ? <p className="text-sm font-semibold text-rose-600">{error}</p> : null}

      <div className="space-y-3 md:hidden">
        {loading ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm font-semibold text-slate-500">
            Loading reels…
          </div>
        ) : reels.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-10 text-center text-sm font-semibold text-slate-500">
            No reels yet. Create your first property reel.
          </div>
        ) : (
          reels.map((reel) => {
            const isDisabled = Boolean(reel.disabled)
            const busy = busyId === reel.id
            return (
              <article
                key={reel.id}
                className={`overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm ${
                  isDisabled ? 'opacity-80' : ''
                }`}
              >
                <div className="flex gap-3 p-3">
                  <div className="relative h-20 w-14 shrink-0 overflow-hidden rounded-xl bg-brand-soft">
                    {reel.thumbnail || reel.poster ? (
                      <img
                        src={reel.thumbnail || reel.poster}
                        alt=""
                        className={`h-full w-full object-cover ${isDisabled ? 'grayscale' : ''}`}
                      />
                    ) : (
                      <span className="grid h-full place-items-center text-brand">
                        <Clapperboard className="h-5 w-5" />
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h2 className="font-bold text-slate-900">{reel.title}</h2>
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                          isDisabled ? 'bg-slate-200 text-slate-600' : 'bg-brand-soft text-brand'
                        }`}
                      >
                        {isDisabled ? 'Disabled' : 'Active'}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-slate-500">{reel.purpose}</p>
                    <p className="mt-2 text-xs font-semibold text-slate-600">
                      {[reel.city, reel.area, reel.projectType].filter(Boolean).join(' · ')}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {reel.durationSec ? `${Math.round(reel.durationSec)}s` : '—'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-slate-100 p-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onToggleDisabled(reel)}
                    className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-bold disabled:opacity-60 ${
                      isDisabled
                        ? 'border-brand/20 text-brand hover:bg-brand-soft'
                        : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                    }`}
                  >
                    {isDisabled ? (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {busy ? '…' : 'Enable'}
                      </>
                    ) : (
                      <>
                        <Ban className="h-3.5 w-3.5" />
                        {busy ? '…' : 'Disable'}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onDelete(reel)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-200 px-2.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {busy ? '…' : 'Delete'}
                  </button>
                </div>
              </article>
            )
          })
        )}
      </div>

      <div className="hidden overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-brand-soft/60 text-sm font-extrabold tracking-wide text-brand uppercase">
              <tr>
                <th className="px-4 py-3.5">Reel</th>
                <th className="px-4 py-3.5">City</th>
                <th className="px-4 py-3.5">Area</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5">Duration</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    Loading reels…
                  </td>
                </tr>
              ) : (
                reels.map((reel) => {
                  const isDisabled = Boolean(reel.disabled)
                  const busy = busyId === reel.id
                  return (
                    <tr
                      key={reel.id}
                      className={`hover:bg-slate-50/80 ${isDisabled ? 'bg-slate-50/60 opacity-80' : ''}`}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative h-14 w-10 overflow-hidden rounded-lg bg-brand-soft">
                            {reel.thumbnail || reel.poster ? (
                              <img
                                src={reel.thumbnail || reel.poster}
                                alt=""
                                className={`h-full w-full object-cover ${isDisabled ? 'grayscale' : ''}`}
                              />
                            ) : (
                              <span className="grid h-full place-items-center text-brand">
                                <Clapperboard className="h-4 w-4" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-bold text-slate-900">{reel.title}</p>
                            <p className="truncate text-xs text-slate-500">{reel.purpose}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600">{reel.city}</td>
                      <td className="px-4 py-3 text-slate-600">{reel.area}</td>
                      <td className="px-4 py-3 text-slate-600">{reel.projectType}</td>
                      <td className="px-4 py-3 font-semibold text-slate-700">
                        {reel.durationSec ? `${Math.round(reel.durationSec)}s` : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                            isDisabled ? 'bg-slate-200 text-slate-600' : 'bg-brand-soft text-brand'
                          }`}
                        >
                          {isDisabled ? 'Disabled' : 'Active'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onToggleDisabled(reel)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-bold disabled:opacity-60 ${
                              isDisabled
                                ? 'border-brand/20 text-brand hover:bg-brand-soft'
                                : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                            }`}
                          >
                            {isDisabled ? (
                              <>
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {busy ? '…' : 'Enable'}
                              </>
                            ) : (
                              <>
                                <Ban className="h-3.5 w-3.5" />
                                {busy ? '…' : 'Disable'}
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onDelete(reel)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {busy ? '…' : 'Delete'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
              {!loading && reels.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                    No reels yet. Create your first property reel.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
