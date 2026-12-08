import { useEffect, useState } from 'react'
import { Building2, Sparkles } from 'lucide-react'

import PropertyCard from './PropertyCard'
import PlotCard from './PlotCard'
import SectionHeading from './ui/SectionHeading'
import { webApi } from '../utils/api'
import { formatPKR } from '../utils/format'

function buildFilterSummary(filters) {
  const parts = []
  if (filters.purpose) parts.push(filters.purpose === 'rent' ? 'Rent' : 'Buy')
  if (filters.city) parts.push(filters.city)
  if (filters.area) parts.push(filters.area)
  if (filters.propertyType) parts.push(filters.propertyType)
  if (filters.beds) parts.push(`${filters.beds}+ Beds`)
  if (filters.baths) parts.push(`${filters.baths}+ Baths`)
  const budget = filters.budget ?? filters.maxPrice
  if (budget != null) parts.push(`Up to ${formatPKR(budget)}`)
  return parts.length > 0 ? parts.join(' · ') : 'Search results'
}

function InterpretedChips({ filters }) {
  if (filters.source !== 'ask') return null

  const chips = [
    { label: 'Purpose', value: filters.purpose === 'rent' ? 'Rent' : 'Buy' },
    filters.city && { label: 'City', value: filters.city },
    (filters.area || filters.keyword) && {
      label: 'Area',
      value: filters.area || filters.keyword,
    },
    filters.propertyType && { label: 'Type', value: filters.propertyType },
    filters.beds && { label: 'Beds', value: `${filters.beds}+` },
    filters.baths && { label: 'Baths', value: `${filters.baths}+` },
    (filters.budget ?? filters.maxPrice) != null && {
      label: 'Budget',
      value: formatPKR(filters.budget ?? filters.maxPrice),
    },
  ].filter(Boolean)

  return (
    <div className="mt-6 overflow-hidden rounded-3xl border border-brand/15 bg-gradient-to-br from-brand-soft/70 via-white to-white px-4 py-5 shadow-sm sm:px-6">
      <p className="flex items-center gap-2 text-xs font-bold tracking-wide text-brand uppercase">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        Ask Makan understood
      </p>
      {filters.query && (
        <p className="mt-2 text-sm font-medium text-slate-600">“{filters.query}”</p>
      )}
      {filters.message && (
        <p className="mt-1 text-sm font-semibold text-brand-dark">{filters.message}</p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {chips.map((chip) => (
          <span
            key={`${chip.label}-${chip.value}`}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200/80"
          >
            <span className="text-slate-400">{chip.label}</span>
            <span className="text-brand">{chip.value}</span>
          </span>
        ))}
      </div>
    </div>
  )
}

export default function HomeSearchResults({ filters, onClear }) {
  const isAsk = filters.source === 'ask'
  const hasPreloaded = isAsk && Array.isArray(filters.items)
  const [items, setItems] = useState(hasPreloaded ? filters.items : [])
  const [loading, setLoading] = useState(!hasPreloaded)
  const [error, setError] = useState('')
  const [kind, setKind] = useState(filters.kind || '')

  const purpose = filters.purpose === 'rent' ? 'rent' : 'buy'
  const city = String(filters.city || '').trim()
  const area = String(filters.area || filters.keyword || '').trim()
  const propertyType = String(filters.propertyType || '').trim()
  const budget = Number(filters.budget ?? filters.maxPrice) || 0
  const beds = Number(filters.beds)
  const baths = Number(filters.baths)
  const askedAt = filters.askedAt ?? ''
  const askQuery = String(filters.query || '').trim()

  useEffect(() => {
    let cancelled = false

    // Ask Makan already returned listings from POST /properties/ask
    if (isAsk && Array.isArray(filters.items)) {
      setLoading(false)
      setError('')
      setKind(filters.kind || '')
      setItems(filters.items)
      return undefined
    }

    ;(async () => {
      setLoading(true)
      setError('')
      setItems([])

      try {
        if (isAsk && askQuery) {
          const data = await webApi('/properties/ask', {
            method: 'POST',
            body: JSON.stringify({ query: askQuery }),
          })

          if (cancelled) return

          if (data?.needsClarification) {
            setItems([])
            setError(data.message || 'Please rephrase your Ask Makan request.')
            return
          }

          setKind(data?.kind || '')
          setItems(Array.isArray(data?.items) ? data.items : [])
          return
        }

        const payload = {
          purpose,
          city,
          area,
          propertyType,
          budget,
        }

        if (Number.isFinite(beds) && beds > 0) payload.beds = beds
        if (Number.isFinite(baths) && baths > 0) payload.baths = baths

        const data = await webApi('/properties/search', {
          method: 'POST',
          body: JSON.stringify(payload),
        })

        if (cancelled) return
        setKind(data?.kind || '')
        setItems(Array.isArray(data?.items) ? data.items : [])
      } catch (err) {
        if (cancelled) return
        setItems([])
        setError(err?.message || 'Search failed. Please try again.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    isAsk,
    askQuery,
    purpose,
    city,
    area,
    propertyType,
    budget,
    beds,
    baths,
    askedAt,
    filters.items,
    filters.kind,
  ])

  return (
    <section id="home-search-results" className="bg-white py-12 sm:py-16">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow={isAsk ? 'Ask Makan' : 'Search Results'}
          title={
            loading
              ? isAsk
                ? 'Finding homes that match your words…'
                : 'Searching listings…'
              : `${items.length} Matching Listing${items.length === 1 ? '' : 's'} Found`
          }
          description={buildFilterSummary(filters)}
          action={
            <button
              type="button"
              onClick={onClear}
              className="inline-flex items-center gap-2 rounded-xl border border-brand/20 bg-white px-5 py-2.5 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"
            >
              <Building2 className="h-4 w-4" aria-hidden="true" />
              Back to Home
            </button>
          }
        />

        <InterpretedChips filters={filters} />

        {loading ? (
          <div className="mt-10 flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-brand/20 bg-brand-soft/30 px-6 py-16 text-center">
            <Sparkles className="h-6 w-6 animate-pulse text-brand" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-600">
              {isAsk ? 'Reading your request and matching listings…' : 'Loading search results…'}
            </p>
          </div>
        ) : error ? (
          <div className="mt-10 rounded-3xl border border-rose-200 bg-rose-50 px-6 py-10 text-center">
            <p className="text-sm font-semibold text-rose-700">{error}</p>
          </div>
        ) : items.length > 0 ? (
          <div className="mt-10 grid auto-rows-fr grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) =>
              item.kind === 'plot' || kind === 'plot' ? (
                <PlotCard key={item.id || item._id} plot={item} />
              ) : (
                <PropertyCard key={item.id || item._id} property={item} />
              ),
            )}
          </div>
        ) : (
          <div className="mt-10 rounded-3xl border border-dashed border-slate-300 bg-slate-50 px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No matching listings yet for this request.
            </p>
            <p className="mt-2 text-sm font-medium text-slate-500">
              Try another city, area, property type, or a higher budget — or go back and Ask again.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
