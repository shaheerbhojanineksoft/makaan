import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlignLeft,
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  CalendarCheck,
  Check,
  ChevronDown,
  Clock3,
  FileText,
  ListChecks,
  MapPin,
  Maximize,
  Mail,
  MessageCircle,
  Phone,
  SearchX,
  Send,
  UserRound,
} from 'lucide-react'

import Badge from '../components/ui/Badge'
import FavoriteButton from '../components/FavoriteButton'
import ListingQuerySubmitted, {
  hasListingQuerySubmitted,
  markListingQuerySubmitted,
} from '../components/ListingQuerySubmitted'
import SectionHeading from '../components/ui/SectionHeading'
import { formatMonthYear, formatPKR } from '../utils/format'
import { FAVORITE_KINDS } from '../utils/favorites'
import { webApi } from '../utils/api'
import { useSession } from '../utils/session'

const AVATAR_FALLBACK =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><rect fill="#e8f0ec" width="128" height="128"/><circle cx="64" cy="48" r="24" fill="#1f6b4a"/><path fill="#1f6b4a" d="M20 112c8-28 28-40 44-40s36 12 44 40"/></svg>`,
  )

function dash(value, fallback = '—') {
  const text = (value ?? '').toString().trim()
  return text || fallback
}

function normalizeProperty(row) {
  if (!row || typeof row !== 'object') return null
  if (row.kind && row.kind !== 'constructed_property') return null

  const id = String(row.id || row._id || '').trim()
  if (!id) return null

  const purposeRaw = String(row.purpose || 'sell').toLowerCase()
  const purpose = purposeRaw === 'rent' ? 'rent' : 'sell'
  const agent = row.agent && typeof row.agent === 'object' ? row.agent : {}

  return {
    id,
    title: dash(row.title, 'Property'),
    location: dash(row.location, 'Location not set'),
    city: String(row.city || '').trim(),
    purpose,
    propertyType: dash(row.propertyType, 'Property'),
    price: Number(row.price) || 0,
    beds: Number(row.beds ?? row.bedrooms) || 0,
    baths: Number(row.baths ?? row.bathrooms) || 0,
    area: dash(row.area || (typeof row.size === 'string' ? row.size : ''), '—'),
    image: String(row.image || row.images?.[0] || '').trim(),
    images: Array.isArray(row.images) ? row.images.filter(Boolean) : [],
    listedAt: row.listedAt || row.createdOn || null,
    description: dash(row.description || row.about, 'Details coming soon.'),
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    agentId: String(row.agentId || row.agencyId || agent.id || '').trim(),
    agent: {
      id: String(agent.id || row.agentId || row.agencyId || '').trim(),
      name: dash(agent.name, 'Agent'),
      agency: dash(agent.agency, 'Agency'),
      avatar: String(agent.avatar || '').trim() || AVATAR_FALLBACK,
      phone: String(agent.phone || '').trim(),
      email: String(agent.email || '').trim(),
      whatsapp: String(agent.whatsapp || agent.phone || '').trim(),
      responseTime: dash(agent.responseTime, 'Usually within a day'),
    },
  }
}

const PANEL_CLASS =
  'rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-7'
const FIELD_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none'

const CONTACT_TIMES = [
  'Any time',
  'Morning (9 AM - 12 PM)',
  'Afternoon (12 PM - 4 PM)',
  'Evening (4 PM - 8 PM)',
]

function accountDefaults(account = {}) {
  return {
    name: String(account.fullname || account.name || '').trim(),
    email: String(account.email || '').trim(),
    phone: String(account.phoneNumber || account.phone || '').trim(),
  }
}

function DetailSection({ icon: Icon, title, children }) {
  return (
    <section className={PANEL_CLASS}>
      <h2 className="flex items-center gap-3 font-display text-base font-bold text-slate-900">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </section>
  )
}

function DetailRow({ icon: Icon, label, value }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">{label}</p>
        <p className="mt-0.5 text-sm font-semibold break-words text-slate-800">{value}</p>
      </div>
    </li>
  )
}

function PropertyInformation({ property }) {
  return (
    <div className="mt-6 space-y-6">
      <DetailSection icon={AlignLeft} title="About This Property">
        <p className="text-sm leading-relaxed text-slate-600">{property.description}</p>
      </DetailSection>

      <DetailSection icon={FileText} title="Property Specifications">
        <ul className="grid gap-4 sm:grid-cols-2">
          <DetailRow icon={Building2} label="Property Type" value={property.propertyType} />
          {property.beds > 0 && (
            <DetailRow icon={BedDouble} label="Bedrooms" value={property.beds} />
          )}
          <DetailRow icon={Bath} label="Bathrooms" value={property.baths} />
          <DetailRow icon={Maximize} label="Area" value={property.area} />
          <DetailRow
            icon={Building2}
            label="Purpose"
            value={property.purpose === 'rent' ? 'For Rent' : 'For Sale'}
          />
          <DetailRow
            icon={CalendarCheck}
            label="Listed"
            value={formatMonthYear(property.listedAt)}
          />
        </ul>
      </DetailSection>

      <DetailSection icon={ListChecks} title="Property Highlights">
        {property.highlights?.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {property.highlights.map((highlight) => (
              <li
                key={highlight}
                className="flex items-start gap-2.5 text-sm font-medium text-slate-700"
              >
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                {highlight}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">No highlights listed yet.</p>
        )}
      </DetailSection>
    </div>
  )
}

function EnquiryForm({ property }) {
  const session = useSession()
  const defaults = useMemo(
    () => accountDefaults(session.account),
    [session.account],
  )
  const [name, setName] = useState(defaults.name)
  const [email, setEmail] = useState(defaults.email)
  const [phone, setPhone] = useState(defaults.phone)
  const [preferredTime, setPreferredTime] = useState(CONTACT_TIMES[0])
  const [message, setMessage] = useState('')
  const [submitted, setSubmitted] = useState(() => hasListingQuerySubmitted(property.id))
  const [statusReady, setStatusReady] = useState(() => !session.accessToken)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const hasToken = Boolean(session.accessToken)
  const agencyName = property.agent?.agency || 'the agency'

  useEffect(() => {
    setName(defaults.name)
    setEmail(defaults.email)
    setPhone(defaults.phone)
  }, [defaults.name, defaults.email, defaults.phone])

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      if (hasListingQuerySubmitted(property.id)) {
        setSubmitted(true)
        setStatusReady(true)
        return
      }

      if (!hasToken) {
        setStatusReady(true)
        return
      }

      setStatusReady(false)
      try {
        const status = await webApi(
          `/client-queries/status/${encodeURIComponent(property.id)}`,
          { auth: true },
        )
        if (cancelled) return
        if (status?.alreadySubmitted) {
          markListingQuerySubmitted(property.id)
          setSubmitted(true)
        }
      } catch {
        // keep form available if status check fails
      } finally {
        if (!cancelled) setStatusReady(true)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [property.id, hasToken])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const agencyId = String(property.agentId || property.agent?.id || '').trim()
    if (!agencyId || !property.id) {
      setError('Missing agency or property details for this listing.')
      return
    }

    setLoading(true)
    try {
      await webApi('/client-queries', {
        method: 'POST',
        auth: hasToken,
        body: JSON.stringify({
          fullName: name.trim(),
          phoneNumber: phone.trim(),
          emailAddress: email.trim(),
          message: message.trim(),
          bestTimeToCall: preferredTime,
          termsAndCondition: true,
          agencyInfo: {
            id: agencyId,
            name: property.agent?.agency || 'Agency',
            ownerName: property.agent?.name || '',
          },
          propertyInfo: {
            id: property.id,
            title: property.title,
            purpose: property.purpose === 'rent' ? 'rent' : 'sell',
          },
        }),
      })
      markListingQuerySubmitted(property.id)
      setSubmitted(true)
    } catch (err) {
      if (err?.status === 409 || err?.data?.alreadySubmitted) {
        markListingQuerySubmitted(property.id)
        setSubmitted(true)
        return
      }
      setError(err?.message || 'Could not submit your query. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  if (!statusReady) {
    return (
      <div className={PANEL_CLASS}>
        <p className="text-sm font-semibold text-slate-500">Checking your enquiry status…</p>
      </div>
    )
  }

  if (submitted) {
    return <ListingQuerySubmitted agencyName={agencyName} listingLabel="property" />
  }

  return (
    <form onSubmit={handleSubmit} className={PANEL_CLASS}>
      <input type="hidden" name="propertyId" value={property.id} />
      <input type="hidden" name="propertyTitle" value={property.title} />

      <h2 className="font-display text-xl font-extrabold text-slate-900">Submit Your Query</h2>
      <span className="mt-3 block h-1.5 w-16 rounded-full bg-brand" aria-hidden="true" />
      <p className="mt-4 text-sm leading-relaxed text-slate-600">
        Leave your details and {agencyName} will get back to you about this property.
      </p>

      <div className="mt-5 flex items-center gap-3 rounded-2xl bg-brand-soft p-3.5 ring-1 ring-brand/10">
        <img
          src={property.agent?.avatar || AVATAR_FALLBACK}
          alt={property.agent?.name || 'Agent'}
          loading="lazy"
          className="h-11 w-11 shrink-0 rounded-full bg-white object-cover ring-2 ring-white"
        />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-slate-900">
            {property.agent?.agency || 'Agency'}
          </p>
          <p className="truncate text-[11px] font-medium text-slate-500">
            {property.agent?.name || 'Agent'}
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-bold tracking-wide text-slate-600 uppercase">
            Full Name
          </span>
          <input
            name="name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ahmed Raza"
            className={FIELD_CLASS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-bold tracking-wide text-slate-600 uppercase">
            Phone Number
          </span>
          <input
            name="phone"
            type="tel"
            required
            inputMode="tel"
            autoComplete="tel"
            pattern="[0-9+()\s-]{7,20}"
            title="Enter a valid phone number"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+92 300 0000000"
            className={FIELD_CLASS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-bold tracking-wide text-slate-600 uppercase">
            Email Address <span className="font-medium normal-case text-slate-400">Optional</span>
          </span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={FIELD_CLASS}
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-bold tracking-wide text-slate-600 uppercase">
            Best Time to Call
          </span>
          <span className="relative block">
            <select
              name="preferredTime"
              value={preferredTime}
              onChange={(e) => setPreferredTime(e.target.value)}
              className={`${FIELD_CLASS} appearance-none pr-10`}
            >
              {CONTACT_TIMES.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </span>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-bold tracking-wide text-slate-600 uppercase">
            Message <span className="font-medium normal-case text-slate-400">Optional</span>
          </span>
          <textarea
            name="message"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask about the property or request a visit."
            className={`${FIELD_CLASS} resize-y`}
          />
        </label>
        <label className="flex items-start gap-3 text-xs leading-relaxed font-medium text-slate-600">
          <input
            name="consent"
            type="checkbox"
            required
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-brand"
          />
          I agree to be contacted by {agencyName} about this property.
        </label>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand/25 transition hover:-translate-y-0.5 hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-70"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {loading ? 'Submitting…' : 'Submit Query'}
      </button>
      <p className="mt-4 flex items-center justify-center gap-2 text-center text-[11px] font-semibold text-slate-500">
        <UserRound className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        Your details stay private.
      </p>
      {error ? (
        <p
          role="alert"
          className="mt-5 rounded-xl bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 ring-1 ring-rose-200"
        >
          {error}
        </p>
      ) : null}
    </form>
  )
}

function AgencyPanel({ agent, property }) {
  if (!agent) return null

  const phone = String(agent.phone || agent.whatsapp || '').trim()
  const whatsappNumber = phone.replace(/\D/g, '')
  const whatsappLink = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `I would like more details about ${property.title}.`,
      )}`
    : null

  return (
    <section className={PANEL_CLASS}>
      <h2 className="font-display text-base font-bold text-slate-900">Or Contact the Agency</h2>
      <ul className="mt-4 space-y-4">
        <DetailRow icon={Building2} label="Agency" value={dash(agent.agency)} />
        <DetailRow icon={UserRound} label="Listing Agent" value={dash(agent.name)} />
        <DetailRow
          icon={Clock3}
          label="Typical Response"
          value={dash(agent.responseTime, 'Usually within a day')}
        />
        <DetailRow icon={Phone} label="Phone" value={dash(phone)} />
        <DetailRow icon={Mail} label="Email" value={dash(agent.email)} />
      </ul>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {phone ? (
          <a
            href={`tel:${phone}`}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-brand/20 bg-white px-4 py-3 text-sm font-bold text-brand transition hover:bg-brand-soft"
          >
            <Phone className="h-4 w-4" aria-hidden="true" />
            Call Now
          </a>
        ) : null}
        {whatsappLink ? (
          <a
            href={whatsappLink}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-3 text-sm font-bold text-white shadow-lg shadow-[#25D366]/25 transition hover:bg-[#1EBE57]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            WhatsApp
          </a>
        ) : null}
      </div>
    </section>
  )
}

function PropertyNotFound({ id }) {
  return (
    <section className="flex min-h-[70vh] items-center justify-center bg-brand-soft px-4 py-20">
      <div className="mx-auto max-w-xl text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand text-white shadow-xl shadow-brand/25">
          <SearchX className="h-8 w-8" />
        </span>
        <p className="mt-6 text-xs font-extrabold tracking-wider text-brand uppercase">
          Property Unavailable
        </p>
        <h1 className="mt-4 font-display text-3xl font-extrabold text-slate-900 sm:text-4xl">
          This Property Is No Longer Listed
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-slate-600">
          We could not find a property with the reference {id}.
        </p>
        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-dark"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Home
        </Link>
      </div>
    </section>
  )
}

export default function PropertyDetail() {
  const { id } = useParams()
  const [property, setProperty] = useState(null)
  const [moreProperties, setMoreProperties] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      if (!id) {
        setProperty(null)
        setError('Missing property id')
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')
      setProperty(null)

      try {
        const row = await webApi(`/properties/public/${encodeURIComponent(id)}`)
        if (cancelled) return

        const normalized = normalizeProperty(row)
        if (!normalized) {
          setError('Property not found')
          return
        }
        setProperty(normalized)

        try {
          const fresh = await webApi('/properties/fresh?limit=8')
          if (cancelled) return
          const items = Array.isArray(fresh?.items)
            ? fresh.items
            : Array.isArray(fresh)
              ? fresh
              : []
          setMoreProperties(
            items
              .filter((item) => String(item.id || item._id) !== normalized.id)
              .slice(0, 3)
              .map((item) => ({
                id: String(item.id || item._id),
                title: item.title,
                location: item.location,
                propertyType: item.propertyType,
                price: item.price,
                purpose: item.purpose,
                image: item.image || item.images?.[0] || '',
              })),
          )
        } catch {
          if (!cancelled) setMoreProperties([])
        }
      } catch (err) {
        if (cancelled) return
        setProperty(null)
        setError(err?.message || 'Could not load property.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) {
    return (
      <section className="flex min-h-[50vh] items-center justify-center bg-brand-soft px-4 py-20">
        <p className="text-sm font-semibold text-slate-500">Loading property details…</p>
      </section>
    )
  }

  if (!property) return <PropertyNotFound id={id || error} />

  const agent = property.agent
  const isRent = property.purpose === 'rent'

  return (
    <>
      <section className="relative isolate overflow-hidden bg-white pb-16 sm:pb-20 lg:pb-24">
        <div
          className="pointer-events-none absolute -top-32 -left-24 -z-10 h-80 w-80 rounded-full bg-brand/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-brand transition hover:bg-brand-soft"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Fresh Properties
            </Link>
          </div>

          <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-8 xl:gap-12">
            <div className="lg:col-span-7 xl:col-span-8">
              <div className="relative overflow-hidden rounded-3xl bg-brand-soft shadow-glass ring-1 ring-slate-900/10">
                {property.image ? (
                  <img
                    src={property.image}
                    alt={property.title}
                    className="aspect-16/10 w-full object-cover"
                  />
                ) : (
                  <div className="aspect-16/10 w-full bg-gradient-to-br from-brand/30 via-brand-soft to-white" />
                )}
                <div
                  className="absolute inset-0 bg-gradient-to-t from-brand/50 via-transparent to-transparent"
                  aria-hidden="true"
                />
                <span className="absolute top-4 left-4 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold text-brand backdrop-blur">
                  {property.propertyType}
                </span>
                <FavoriteButton
                  kind={FAVORITE_KINDS.property}
                  id={property.id}
                  size="md"
                  className="absolute top-4 right-4"
                />
                <span className="absolute right-4 bottom-4 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold text-slate-700 backdrop-blur">
                  Added {formatMonthYear(property.listedAt)}
                </span>
              </div>

              <div className="mt-8">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="green" icon={Building2}>
                    {property.propertyType}
                  </Badge>
                  <Badge variant="green">{isRent ? 'For Rent' : 'For Sale'}</Badge>
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                    Ref {property.id}
                  </span>
                </div>
                <h1 className="mt-4 font-display text-3xl leading-tight font-extrabold text-balance text-slate-900 sm:text-4xl">
                  {property.title}
                </h1>
                <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-500">
                  <MapPin className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  {property.location}
                </p>

                <div className="mt-6 grid gap-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:grid-cols-[1.1fr_1fr] sm:items-center">
                  <div>
                    <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                      {isRent ? 'Monthly Rent' : 'Demand Price'}
                    </p>
                    <p className="font-display text-3xl font-extrabold text-brand">
                      {formatPKR(property.price)}
                      {isRent && (
                        <span className="ml-1 text-sm font-bold text-slate-400">/month</span>
                      )}
                    </p>
                  </div>
                  <ul className="grid grid-cols-2 gap-3 border-t border-dashed border-slate-200 pt-5 sm:gap-4 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
                    {property.beds > 0 && (
                      <li className="text-sm font-bold text-slate-800">
                        <BedDouble className="mr-1.5 inline h-4 w-4 text-brand" aria-hidden="true" />
                        {property.beds} Beds
                      </li>
                    )}
                    <li className="text-sm font-bold text-slate-800">
                      <Bath className="mr-1.5 inline h-4 w-4 text-brand" aria-hidden="true" />
                      {property.baths} Baths
                    </li>
                    <li className="text-sm font-bold text-slate-800">
                      <Maximize className="mr-1.5 inline h-4 w-4 text-brand" aria-hidden="true" />
                      {property.area}
                    </li>
                    <li className="text-sm font-bold text-slate-800">
                      <Clock3 className="mr-1.5 inline h-4 w-4 text-brand" aria-hidden="true" />
                      New Listing
                    </li>
                  </ul>
                </div>
              </div>

              <PropertyInformation property={property} />
            </div>

            <aside className="lg:col-span-5 xl:col-span-4">
              <div className="space-y-6 lg:sticky lg:top-24">
                <EnquiryForm property={property} />
                <AgencyPanel agent={agent} property={property} />
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className="bg-brand-soft py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Keep Exploring"
            title="More Fresh Properties"
            description="Explore other recently added homes and properties."
            action={
              <Link
                to="/properties"
                className="inline-flex items-center gap-1.5 rounded-xl border border-brand/20 bg-white px-5 py-2.5 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"
              >
                Browse all properties
              </Link>
            }
          />
          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {moreProperties.map((other) => (
              <article
                key={other.id}
                className="group overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-card transition hover:-translate-y-1"
              >
                <Link to={`/properties/${other.id}`} className="block">
                  <img
                    src={other.image}
                    alt={other.title}
                    loading="lazy"
                    className="aspect-16/10 w-full object-cover transition duration-500 group-hover:scale-[1.02]"
                  />
                  <div className="p-5">
                    <p className="text-xs font-bold text-brand">{other.propertyType}</p>
                    <h3 className="mt-2 font-display font-bold text-slate-900 group-hover:text-brand">
                      {other.title}
                    </h3>
                    <p className="mt-2 text-sm font-medium text-slate-500">{other.location}</p>
                    <p className="mt-4 font-display text-lg font-extrabold text-brand">
                      {formatPKR(other.price)}
                      {other.purpose === 'rent' && (
                        <span className="text-xs font-bold text-slate-400"> /month</span>
                      )}
                    </p>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
