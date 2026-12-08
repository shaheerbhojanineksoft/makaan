import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeCheck, MapPin, Star } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import FavoriteButton from './FavoriteButton'
import { webApi } from '../utils/api'
import { FAVORITE_KINDS } from '../utils/favorites'

const AVATAR_FALLBACK =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect fill="#e8f0ec" width="128" height="128"/><circle cx="64" cy="48" r="24" fill="#1f6b4a"/><path fill="#1f6b4a" d="M20 112c8-28 28-40 44-40s36 12 44 40"/></svg>`,
  )

/**
 * Expert card for the home page "Meet Our Trusted Property Experts" section.
 * Sized to match PropertyCard / PlotCard so the home grids feel consistent.
 */
function AgentCard({ agent }) {
  const avatar = agent.avatar || agent.profilePicture || AVATAR_FALLBACK
  const cover = agent.coverImage || ''

  return (
    <article className="group relative flex h-full min-h-[22rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition duration-300 hover:-translate-y-1.5 hover:border-brand/30 hover:shadow-xl hover:shadow-brand/10">
      <Link
        to={`/agents/${agent.id}`}
        aria-label={`View profile for ${agent.name}`}
        className="absolute inset-0 z-10 rounded-2xl"
      />

      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-t-2xl bg-brand-soft">
        {cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <div
            className="absolute inset-0 bg-gradient-to-br from-brand/25 via-brand-soft to-white"
            aria-hidden="true"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-brand/50 via-transparent to-transparent"
          aria-hidden="true"
        />

        <FavoriteButton
          kind={FAVORITE_KINDS.agent}
          id={agent.id}
          size="sm"
          className="absolute top-3 left-3"
        />

        {(agent.starPartner || agent.isFeatured) ? (
          <span
            className="absolute top-3 right-3 z-20 grid h-8 w-8 place-items-center rounded-full bg-amber-50 text-amber-500 ring-1 ring-amber-200/80"
            title="Featured partner"
          >
            <Star className="h-4 w-4 fill-current" aria-hidden="true" />
            <span className="sr-only">Featured partner</span>
          </span>
        ) : (
          <span className="absolute top-3 right-3 rounded-full bg-brand/90 px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-white uppercase backdrop-blur">
            Agency
          </span>
        )}

        <div className="absolute bottom-3 left-1/2 -translate-x-1/2">
          <div className="relative">
            <img
              src={avatar}
              alt={`${agent.name}, ${agent.agency}`}
              loading="lazy"
              className="h-16 w-16 rounded-full object-cover ring-4 ring-white shadow-md"
            />
            {agent.verified ? (
              <span className="absolute -right-1 -bottom-1 grid h-6 w-6 place-items-center rounded-full bg-white shadow-sm">
                <BadgeCheck className="h-4 w-4 text-brand" aria-hidden="true" />
                <span className="sr-only">Verified agent</span>
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col p-4 text-center">
        <div className="flex min-h-[3.25rem] min-w-0 flex-col items-center justify-center">
          <h3 className="w-full font-display text-lg leading-snug font-bold text-slate-900 transition line-clamp-2 group-hover:text-brand">
            {agent.agency || 'Agency'}
          </h3>
          <p className="mt-1 text-[11px] font-semibold text-slate-400">
            {agent.activeListings ?? 0} listings
          </p>
        </div>

        <p className="mt-1.5 min-h-[1.25rem] truncate text-sm font-medium text-slate-500">
          {agent.name || 'Agent'}
        </p>

        <div className="mt-3.5 flex min-h-[2.75rem] items-center justify-center border-y border-dashed border-slate-200 py-3 text-[11px] font-semibold text-slate-600">
          {agent.city ? (
            <span className="inline-flex max-w-full items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
              <span className="truncate">{agent.city}</span>
            </span>
          ) : (
            <span className="text-slate-400">City not set</span>
          )}
        </div>

        <div className="mt-auto flex min-h-[3.75rem] items-end justify-center pt-4">
          <span className="inline-flex w-full items-center justify-center rounded-xl bg-brand-soft px-4 py-2.5 text-xs font-bold text-brand ring-1 ring-brand/15 transition group-hover:bg-brand group-hover:text-white">
            View Agent Detail
          </span>
        </div>
      </div>
    </article>
  )
}

export default function FeaturedAgents() {
  const [agents, setAgents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const rows = await webApi('/agencies/featured?limit=8')
        if (cancelled) return
        setAgents(Array.isArray(rows) ? rows : [])
      } catch (err) {
        if (cancelled) return
        setAgents([])
        setError(err?.message || 'Could not load featured agencies.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section id="featured-agents" className="bg-offwhite py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          title="Meet Our Trusted Property Experts"
          description="Every expert below is licence-verified and rated by real buyers across Pakistan."
          action={
            <Link
              to="/agents"
              className="inline-flex items-center rounded-xl border border-brand/20 bg-white px-5 py-2.5 text-sm font-bold text-brand transition hover:bg-brand-soft"
            >
              Browse all agents
            </Link>
          }
        />

        {loading ? (
          <p className="mt-12 text-sm font-semibold text-slate-500">Loading featured agencies…</p>
        ) : error ? (
          <div className="mt-12 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 text-center">
            <p className="text-sm font-semibold text-rose-700">{error}</p>
          </div>
        ) : agents.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-500">
              No featured agencies yet.
            </p>
          </div>
        ) : (
          <div className="mt-12 grid auto-rows-fr grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {agents.map((agent) => (
              <AgentCard key={agent.id || agent._id} agent={agent} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
