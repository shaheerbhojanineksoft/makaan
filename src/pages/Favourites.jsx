import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Building2, Heart, Home, UserRound } from 'lucide-react'

import PropertyCard from '../components/PropertyCard'
import PlotCard from '../components/PlotCard'
import FavoriteButton from '../components/FavoriteButton'
import SectionHeading from '../components/ui/SectionHeading'
import {
  FAVORITE_KINDS,
  fetchFavoritesByType,
  syncFavoritesFromApi,
} from '../utils/favorites'
import { getAccessToken, useSession } from '../utils/session'

const TABS = [
  { id: 'listings', label: 'Saved Listings', icon: Home },
  { id: 'agencies', label: 'Saved Agencies', icon: UserRound },
]

const AVATAR_FALLBACK =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect fill="#e8f0ec" width="128" height="128"/><circle cx="64" cy="48" r="24" fill="#1f6b4a"/><path fill="#1f6b4a" d="M20 112c8-28 28-40 44-40s36 12 44 40"/></svg>`,
  )

function AgencyFavoriteCard({ agent }) {
  return (
    <article className="group relative flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5 text-center shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition duration-300 hover:-translate-y-1.5 hover:border-brand/30 hover:shadow-xl hover:shadow-brand/10">
      <Link
        to={`/agents/${agent.id}`}
        aria-label={`View profile for ${agent.name}`}
        className="absolute inset-0 z-10 rounded-2xl"
      />
      <FavoriteButton
        kind={FAVORITE_KINDS.agent}
        id={agent.id}
        size="sm"
        className="absolute top-3 right-3"
      />
      <img
        src={agent.avatar || AVATAR_FALLBACK}
        alt={`${agent.name}, ${agent.agency}`}
        loading="lazy"
        className="mx-auto h-20 w-20 rounded-full bg-brand-soft object-cover ring-4 ring-brand-soft"
      />
      <h3 className="mt-4 font-display text-base font-bold text-slate-900 transition group-hover:text-brand">
        {agent.agency}
      </h3>
      <p className="mt-0.5 text-xs font-medium text-slate-500">{agent.name}</p>
      <p className="mt-1.5 text-[11px] font-medium text-slate-400">
        {agent.city || 'City not set'}
      </p>
      <span className="mt-4 inline-flex items-center justify-center rounded-xl bg-brand-soft px-4 py-2.5 text-xs font-bold text-brand ring-1 ring-brand/15 transition group-hover:bg-brand group-hover:text-white">
        View Agency
      </span>
    </article>
  )
}

function EmptyState({ title, description, actionLabel, actionTo }) {
  return (
    <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand">
        <Heart className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="mt-4 font-display text-lg font-bold text-slate-900">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{description}</p>
      <Link
        to={actionTo}
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-dark"
      >
        <Building2 className="h-4 w-4" aria-hidden="true" />
        {actionLabel}
      </Link>
    </div>
  )
}

function SignInPrompt() {
  return (
    <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand-soft text-brand">
        <Heart className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="mt-4 font-display text-lg font-bold text-slate-900">
        Sign in to see favourites
      </p>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
        Your saved listings and agencies sync to your Makaan account after login.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white transition hover:bg-brand-dark"
      >
        Back to home
      </Link>
    </div>
  )
}

export default function Favourites() {
  const session = useSession()
  const isSignedInUser = session.role === 'user' && Boolean(getAccessToken())
  const [tab, setTab] = useState('listings')
  const [listings, setListings] = useState([])
  const [agencies, setAgencies] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      if (!isSignedInUser) {
        setListings([])
        setAgencies([])
        setLoading(false)
        setError('')
        return
      }

      setLoading(true)
      setError('')
      try {
        await syncFavoritesFromApi()
        const [listingData, agencyData] = await Promise.all([
          fetchFavoritesByType('listings'),
          fetchFavoritesByType('agencies'),
        ])
        if (cancelled) return

        const listingItems = Array.isArray(listingData?.items) ? listingData.items : []
        const agencyItems = Array.isArray(agencyData?.items) ? agencyData.items : []

        setListings(
          listingItems
            .map((item) => ({
              id: item.id || item.targetId,
              kind: item.kind,
              property: item.property || (item.kind === 'property' ? item.listing : null),
              plot: item.plot || (item.kind === 'plot' ? item.listing : null),
            }))
            .filter((item) => item.property || item.plot),
        )
        setAgencies(
          agencyItems
            .map((item) => ({
              id: item.id || item.targetId,
              agent: item.agent || item.agency || null,
            }))
            .filter((item) => item.agent?.id),
        )
      } catch (err) {
        if (cancelled) return
        setListings([])
        setAgencies([])
        setError(err?.message || 'Could not load favourites.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [isSignedInUser, session.accessToken])

  return (
    <section className="bg-offwhite py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Your saves"
          title="Favourites"
          description="Listings and agencies you hearted — open any card to continue, or tap the heart again to remove."
        />

        {!isSignedInUser ? (
          <SignInPrompt />
        ) : (
          <>
            <div
              role="tablist"
              aria-label="Favourite type"
              className="mt-8 flex w-full gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200/80 sm:w-fit"
            >
              {TABS.map(({ id, label, icon: Icon }) => {
                const isActive = tab === id
                const count = id === 'listings' ? listings.length : agencies.length
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setTab(id)}
                    className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-bold transition sm:flex-none sm:gap-2 sm:px-4 sm:text-sm ${
                      isActive
                        ? 'bg-brand text-white shadow-md'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-brand'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="truncate">{label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
                        isActive ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                )
              })}
            </div>

            {loading ? (
              <p className="mt-10 text-sm font-semibold text-slate-500">Loading favourites…</p>
            ) : error ? (
              <div className="mt-10 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 text-center">
                <p className="text-sm font-semibold text-rose-700">{error}</p>
              </div>
            ) : tab === 'listings' ? (
              listings.length > 0 ? (
                <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {listings.map((item) => {
                    if (item.property) {
                      return (
                        <PropertyCard key={`property-${item.id}`} property={item.property} />
                      )
                    }
                    return <PlotCard key={`plot-${item.id}`} plot={item.plot} />
                  })}
                </div>
              ) : (
                <EmptyState
                  title="No saved listings yet"
                  description="Tap the heart on any property or plot to keep it here."
                  actionLabel="Browse properties"
                  actionTo="/properties"
                />
              )
            ) : agencies.length > 0 ? (
              <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {agencies.map((item) => (
                  <AgencyFavoriteCard key={item.id} agent={item.agent} />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No saved agencies yet"
                description="Heart an agency on their card or profile to shortlist trusted experts."
                actionLabel="Browse agencies"
                actionTo="/agents"
              />
            )}
          </>
        )}
      </div>
    </section>
  )
}
