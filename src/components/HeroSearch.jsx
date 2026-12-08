import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bath,
  BedDouble,
  Building2,
  KeyRound,
  LandPlot,
  MapPin,
  Search,
  SlidersHorizontal,
  Sparkles,
  Wand2,
} from 'lucide-react'
import { areasForCity, CITIES, PRICE, PROPERTY_TYPES } from '../data/filters'
import { HERO_STATS, SITE } from '../data/siteConfig'
import { webApi } from '../utils/api'
import { formatPKR } from '../utils/format'
import { ASK_MAKAN_EXAMPLES } from '../utils/parseSearchIntent'
import SearchableSelect from './ui/SearchableSelect'

const TABS = [
  { id: 'buy', label: 'Buy', icon: Building2, priceLabel: 'Max Budget' },
  { id: 'rent', label: 'Rent', icon: KeyRound, priceLabel: 'Max Monthly Rent' },
]

const SEARCH_MODES = [
  { id: 'filters', label: 'Filters', icon: SlidersHorizontal },
  { id: 'ask', label: 'Ask Makan', icon: Wand2 },
]

const BEDS_OPTIONS = [
  { value: '', label: 'Any' },
  { value: '1', label: '1+' },
  { value: '2', label: '2+' },
  { value: '3', label: '3+' },
  { value: '4', label: '4+' },
  { value: '5', label: '5+' },
]

const BATHS_OPTIONS = [
  { value: '', label: 'Any' },
  { value: '1', label: '1+' },
  { value: '2', label: '2+' },
  { value: '3', label: '3+' },
  { value: '4', label: '4+' },
]

function hidesRoomFilters(type) {
  const value = String(type || '').toLowerCase()
  return value.includes('plot') || value === 'building' || value === 'shop' || value === 'office'
}

function AnimatedStat({ stat }) {
  const [count, setCount] = useState(0)
  const statRef = useRef(null)

  useEffect(() => {
    const element = statRef.current
    if (!element) return undefined

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      setCount(stat.count)
      return undefined
    }

    let animationFrame
    let observer
    observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        observer.disconnect()
        const startedAt = performance.now()
        const duration = 4000

        function animate(now) {
          const progress = Math.min((now - startedAt) / duration, 1)
          const easedProgress = 1 - (1 - progress) ** 3
          setCount(Math.round(stat.count * easedProgress))
          if (progress < 1) animationFrame = requestAnimationFrame(animate)
        }

        animationFrame = requestAnimationFrame(animate)
      },
      { threshold: 0.25 },
    )
    observer.observe(element)

    return () => {
      observer.disconnect()
      cancelAnimationFrame(animationFrame)
    }
  }, [stat.count])

  return (
    <div ref={statRef} className="text-center">
      <dt className="sr-only">{stat.label}</dt>
      <dd className="font-display text-2xl font-extrabold text-white sm:text-3xl">
        {count.toLocaleString('en-US')}+
      </dd>
      <dd className="mt-1 text-[11px] font-semibold tracking-wide text-brand-soft/70 uppercase">
        {stat.label}
      </dd>
    </div>
  )
}

/**
 * Hero + multi-tab glassmorphism search bar.
 *
 * Supports two modes:
 * - Filters: classic city / type / budget controls
 * - Ask Makan: natural-language intent → same filter payload
 *
 * @param {(filters: object) => void} [onSearch]
 */
export default function HeroSearch({ onSearch, showTrustStrip = true }) {
  const [searchMode, setSearchMode] = useState('filters')
  const [activeTab, setActiveTab] = useState('buy')
  const [city, setCity] = useState('')
  const [area, setArea] = useState('')
  const [propertyType, setPropertyType] = useState('')
  const [beds, setBeds] = useState('')
  const [baths, setBaths] = useState('')
  const [maxPrice, setMaxPrice] = useState(PRICE.buy.defaultValue)
  const [askQuery, setAskQuery] = useState('')
  const [isUnderstanding, setIsUnderstanding] = useState(false)
  const [validationMessage, setValidationMessage] = useState('')

  const tab = TABS.find((item) => item.id === activeTab) ?? TABS[0]
  const bounds = PRICE[activeTab]
  const typeOptions = PROPERTY_TYPES
  const areaOptions = useMemo(() => areasForCity(city), [city])
  const showRoomFilters = Boolean(propertyType) && !hidesRoomFilters(propertyType)

  const sliderPercent = useMemo(() => {
    const { min, max } = bounds
    return Math.min(100, Math.max(0, ((maxPrice - min) / (max - min)) * 100))
  }, [bounds, maxPrice])

  function handleModeChange(nextMode) {
    if (nextMode === searchMode) return
    setSearchMode(nextMode)
    setValidationMessage('')
  }

  function handleTabChange(nextTab) {
    if (nextTab === activeTab) return
    setActiveTab(nextTab)
    setPropertyType('')
    setBeds('')
    setBaths('')
    setMaxPrice(PRICE[nextTab].defaultValue)
    setValidationMessage('')
  }

  function handlePropertyTypeChange(next) {
    setPropertyType(next)
    if (!next || hidesRoomFilters(next)) {
      setBeds('')
      setBaths('')
    }
    setValidationMessage('')
  }

  function handleFilterSubmit(event) {
    event.preventDefault()
    if (!city || !propertyType || maxPrice == null) {
      setValidationMessage('Please select city, property type and budget before searching.')
      return
    }

    const roomFilters = showRoomFilters
      ? {
          beds: beds ? Number(beds) : null,
          baths: baths ? Number(baths) : null,
        }
      : { beds: null, baths: null }

    setValidationMessage('')
    onSearch?.({
      purpose: activeTab === 'rent' ? 'rent' : 'buy',
      city,
      area: area || '',
      propertyType,
      budget: maxPrice,
      maxPrice,
      ...roomFilters,
      source: 'filters',
    })
  }

  async function runAskSearch(rawQuery) {
    const query = String(rawQuery || '').trim()
    if (query.length < 4) {
      setValidationMessage(
        'Tell Makaan what you need in a short sentence — city and home type help a lot.',
      )
      return
    }

    setValidationMessage('')
    setIsUnderstanding(true)

    try {
      const data = await webApi('/properties/ask', {
        method: 'POST',
        body: JSON.stringify({ query }),
      })

      if (data?.needsClarification) {
        setValidationMessage(
          data.message ||
            'Please include a city and property type so we can find the right homes.',
        )
        return
      }

      const understood = data?.understood || {}
      onSearch?.({
        source: 'ask',
        query,
        purpose: understood.purpose === 'rent' ? 'rent' : 'buy',
        city: understood.city || '',
        area: understood.area || '',
        propertyType: understood.propertyType || '',
        budget: Number(understood.budget) || 0,
        maxPrice: Number(understood.budget) || 0,
        beds: understood.beds ?? null,
        baths: understood.baths ?? null,
        keyword: understood.area || '',
        kind: data?.kind || '',
        count: data?.count ?? 0,
        items: Array.isArray(data?.items) ? data.items : [],
        message: data?.message || '',
        askedAt: Date.now(),
      })
    } catch (error) {
      setValidationMessage(
        error?.message ||
          'Something went wrong while reading your request. Please try again.',
      )
    } finally {
      setIsUnderstanding(false)
    }
  }

  function handleAskSubmit(event) {
    event.preventDefault()
    void runAskSearch(askQuery)
  }

  return (
    <section className="relative isolate overflow-x-clip">
      <div className="absolute inset-0 -z-20 bg-brand" aria-hidden="true">
        <img
          src={SITE.heroImage}
          alt=""
          className="h-full w-full object-cover object-center"
        />
      </div>
      {/* Light brand wash — marketplace art stays clear, white copy stays readable */}
      <div
        className="absolute inset-0 -z-10 bg-gradient-to-b from-brand/55 via-brand/25 to-brand/55"
        aria-hidden="true"
      />

      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-28">
        <div className="animate-fade-up text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-[11px] font-bold tracking-[0.14em] text-brand-soft uppercase ring-1 ring-white/20 backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" />
            Pakistan&apos;s #1 Verified Property Marketplace
          </span>

          <h1 className="mx-auto mt-6 max-w-4xl font-display text-4xl leading-[1.1] font-extrabold text-balance text-white sm:text-5xl lg:text-6xl">
            {SITE.tagline}
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-brand-soft/85 sm:text-base">
            Search verified plots, houses, apartments and upcoming projects across all of Pakistan
            — powered by licensed agents and transparent pricing in PKR.
          </p>
        </div>

        <div className="animate-fade-up relative z-30 mx-auto mt-10 max-w-5xl overflow-visible rounded-3xl border border-white/25 bg-white/10 p-3 shadow-glass backdrop-blur-xl sm:p-4">
          {/* Search mode: Filters vs Ask Makan */}
          <div
            role="tablist"
            aria-label="Search mode"
            className="mx-auto mb-3 flex w-full max-w-sm gap-1 rounded-2xl bg-brand-dark/50 p-1 sm:w-fit"
          >
            {SEARCH_MODES.map(({ id, label, icon: Icon }) => {
              const isActive = searchMode === id
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => handleModeChange(id)}
                  className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap transition sm:flex-none sm:text-sm ${
                    isActive
                      ? 'bg-white text-brand shadow-md'
                      : 'text-brand-soft/80 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              )
            })}
          </div>

          {searchMode === 'filters' ? (
            <form onSubmit={handleFilterSubmit}>
              <div
                role="tablist"
                aria-label="Search purpose"
                className="mb-3 flex gap-1 overflow-x-auto rounded-2xl bg-brand-dark/40 p-1 no-scrollbar sm:w-fit"
              >
                {TABS.map(({ id, label, icon: Icon }) => {
                  const isActive = id === activeTab
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => handleTabChange(id)}
                      className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold whitespace-nowrap transition sm:flex-none sm:text-sm ${
                        isActive
                          ? 'bg-brand text-white shadow-md'
                          : 'text-brand-soft/80 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  )
                })}
              </div>

              <div className="relative z-20 grid items-center gap-3 overflow-visible sm:grid-cols-2 lg:grid-cols-12">
                <SearchableSelect
                  className="lg:col-span-2"
                  icon={MapPin}
                  label="City"
                  value={city}
                  options={CITIES}
                  emptyLabel="All Cities"
                  required
                  invalid={Boolean(validationMessage && !city)}
                  onChange={(next) => {
                    setCity(next)
                    setArea('')
                    setValidationMessage('')
                  }}
                />

                <SearchableSelect
                  className="lg:col-span-3"
                  icon={LandPlot}
                  label="Area"
                  value={area}
                  options={areaOptions}
                  emptyLabel="All Areas"
                  allowCustom
                  placeholder="Type or select area…"
                  onChange={(next) => {
                    setArea(next)
                    setValidationMessage('')
                  }}
                />

                <SearchableSelect
                  className="lg:col-span-2"
                  icon={Building2}
                  label="Property type"
                  value={propertyType}
                  options={typeOptions}
                  emptyLabel="All Property Types"
                  required
                  invalid={Boolean(validationMessage && !propertyType)}
                  onChange={handlePropertyTypeChange}
                />

                <div className="flex h-12 flex-col justify-center rounded-xl bg-white px-3.5 shadow-sm sm:col-span-2 lg:col-span-3">
                  <div className="flex items-center justify-between gap-2 leading-none">
                    <span className="flex min-w-0 items-center gap-1.5 text-[10px] font-bold tracking-wide text-slate-500 uppercase">
                      <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
                      <span className="truncate">{tab.priceLabel}</span>
                    </span>
                    <span className="shrink-0 text-xs font-extrabold text-brand">
                      {formatPKR(maxPrice)}
                    </span>
                  </div>
                  <input
                    type="range"
                    className="price-range mt-1.5"
                    min={bounds.min}
                    max={bounds.max}
                    step={bounds.step}
                    value={maxPrice}
                    onChange={(event) => setMaxPrice(Number(event.target.value))}
                    aria-label={tab.priceLabel}
                    style={{
                      background: `linear-gradient(90deg, #01411C ${sliderPercent}%, #E5E7EB ${sliderPercent}%)`,
                    }}
                  />
                </div>

                <button
                  type="submit"
                  className="group flex h-12 items-center justify-center gap-2 rounded-xl bg-brand px-6 text-sm font-bold text-white shadow-lg shadow-brand/30 transition hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-xl sm:col-span-2 lg:col-span-2"
                >
                  <Search className="h-4 w-4 transition-transform group-hover:scale-110" />
                  Search
                </button>
              </div>

              {showRoomFilters ? (
                <div className="mt-3 flex flex-col gap-3 rounded-2xl bg-brand-dark/35 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4 sm:px-4">
                  <p className="text-[11px] font-bold tracking-wide text-brand-soft/80 uppercase sm:shrink-0">
                    Optional
                  </p>

                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white/90">
                      <BedDouble className="h-3.5 w-3.5 text-brand-light" aria-hidden="true" />
                      Bedrooms
                    </span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Bedrooms">
                      {BEDS_OPTIONS.map((option) => {
                        const active = beds === option.value
                        return (
                          <button
                            key={`beds-${option.value || 'any'}`}
                            type="button"
                            onClick={() => setBeds(option.value)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                              active
                                ? 'bg-white text-brand shadow-sm'
                                : 'bg-white/10 text-brand-soft hover:bg-white/20 hover:text-white'
                            }`}
                          >
                            {option.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white/90">
                      <Bath className="h-3.5 w-3.5 text-brand-light" aria-hidden="true" />
                      Bathrooms
                    </span>
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Bathrooms">
                      {BATHS_OPTIONS.map((option) => {
                        const active = baths === option.value
                        return (
                          <button
                            key={`baths-${option.value || 'any'}`}
                            type="button"
                            onClick={() => setBaths(option.value)}
                            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                              active
                                ? 'bg-white text-brand shadow-sm'
                                : 'bg-white/10 text-brand-soft hover:bg-white/20 hover:text-white'
                            }`}
                          >
                            {option.label}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </div>
              ) : null}
            </form>
          ) : (
            <form onSubmit={handleAskSubmit} className="space-y-3">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <p className="text-center text-xs font-medium text-brand-soft/90 sm:text-left sm:text-sm">
                  Type like you text a friend — Roman Urdu or English both work.
                </p>
                <p className="text-center text-[11px] font-semibold tracking-wide text-white/70 uppercase sm:text-right">
                  City + home type = best results
                </p>
              </div>

              <div className="grid items-stretch gap-3 lg:grid-cols-12">
                <label className="relative flex min-h-[4.5rem] items-start gap-3 rounded-2xl bg-white px-4 py-3.5 shadow-md transition focus-within:ring-2 focus-within:ring-brand-light/60 lg:col-span-10">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                    <Wand2 className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="sr-only">Ask Makan</span>
                  <textarea
                    rows={2}
                    value={askQuery}
                    disabled={isUnderstanding}
                    onChange={(event) => {
                      setAskQuery(event.target.value)
                      setValidationMessage('')
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !event.shiftKey) {
                        event.preventDefault()
                        void runAskSearch(askQuery)
                      }
                    }}
                    placeholder='Try: "ghar acha ho hyderabad mai ho" or "Lahore mein 3 bed house under 2 crore"'
                    className="w-full resize-none bg-transparent text-sm font-semibold leading-relaxed text-slate-800 outline-none placeholder:font-medium placeholder:text-slate-400 disabled:opacity-70"
                  />
                </label>

                <button
                  type="submit"
                  disabled={isUnderstanding}
                  className="group flex items-center justify-center gap-2 rounded-2xl bg-brand px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand/30 transition hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-xl disabled:cursor-wait disabled:opacity-90 lg:col-span-2"
                >
                  {isUnderstanding ? (
                    <>
                      <Sparkles className="h-4 w-4 animate-pulse" />
                      Finding…
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4 transition-transform group-hover:scale-110" />
                      Ask
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {ASK_MAKAN_EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    disabled={isUnderstanding}
                    onClick={() => {
                      setAskQuery(example)
                      setValidationMessage('')
                      void runAskSearch(example)
                    }}
                    className="rounded-full bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25 disabled:opacity-60"
                  >
                    {example}
                  </button>
                ))}
              </div>
            </form>
          )}

          {validationMessage && (
            <div
              role="alert"
              className="mt-3 rounded-2xl border border-amber-200/90 bg-amber-50 px-4 py-3.5 text-center shadow-sm"
            >
              <p className="text-sm font-semibold text-amber-950">{validationMessage}</p>
              <p className="mt-1 text-xs font-medium text-amber-800/80">
                Tip: add a city and what you want (house, flat, plot…).
              </p>
            </div>
          )}
        </div>

        {showTrustStrip && (
          <dl className="mx-auto mt-12 grid max-w-2xl grid-cols-2 gap-x-6 gap-y-8 border-t border-white/15 pt-10">
            {HERO_STATS.map((stat) => (
              <AnimatedStat key={stat.label} stat={stat} />
            ))}
          </dl>
        )}
      </div>
    </section>
  )
}
