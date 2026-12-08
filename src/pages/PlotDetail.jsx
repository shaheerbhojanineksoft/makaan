import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  AlignLeft,
  ArrowLeft,
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CalendarCheck,
  Check,
  ChevronDown,
  Clock3,
  FileText,
  Hash,
  ListChecks,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Ruler,
  SearchX,
  Send,
  ShieldCheck,
  SquareStack,
  UserRound,
  Wallet,
} from 'lucide-react'

import Badge from '../components/ui/Badge'
import FavoriteButton from '../components/FavoriteButton'
import ListingQuerySubmitted, {
  hasListingQuerySubmitted,
  markListingQuerySubmitted,
} from '../components/ListingQuerySubmitted'
import PlotCard from '../components/PlotCard'
import SectionHeading from '../components/ui/SectionHeading'
import { FAVORITE_KINDS } from '../utils/favorites'
import { formatMonthYear, formatPKR } from '../utils/format'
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

function normalizePlot(row) {
  if (!row || typeof row !== 'object') return null
  if (row.kind && row.kind !== 'plot') return null

  const id = String(row.id || row._id || '').trim()
  if (!id) return null

  const images = Array.isArray(row.gallery)
    ? row.gallery.filter(Boolean)
    : Array.isArray(row.images)
      ? row.images.filter(Boolean)
      : []
  const image = String(row.image || images[0] || '').trim()
  const agent = row.agent && typeof row.agent === 'object' ? row.agent : {}

  const purposeRaw = String(row.purpose || 'sell').toLowerCase()

  return {
    id,
    title: dash(row.title, 'Plot'),
    location: dash(row.location, 'Location not set'),
    city: String(row.city || '').trim(),
    purpose: purposeRaw === 'rent' ? 'rent' : 'sell',
    size: dash(
      typeof row.size === 'string' ? row.size : '',
      '—',
    ),
    plotType: dash(row.plotType || row.propertyType, 'Plot'),
    price: Number(row.price) || 0,
    pricePerUnit: dash(row.pricePerUnit),
    image,
    gallery: images.length ? images : image ? [image] : [],
    tags: Array.isArray(row.tags) ? row.tags : [],
    agentId: String(row.agentId || row.agencyId || agent.id || '').trim(),
    plotNumber: dash(row.plotNumber || row.plotNo),
    block: dash(row.block || row.projectName),
    dimensions: dash(row.dimensions),
    possession:
      typeof row.possession === 'boolean'
        ? row.possession
          ? 'Possession available'
          : 'Possession pending'
        : dash(row.possession, 'Possession pending'),
    ownership: dash(row.ownership),
    developmentCharges: dash(row.developmentCharges),
    listedOn: row.listedOn || row.listedAt || row.createdOn || null,
    updatedOn: row.updatedOn || row.modifiedOn || null,
    description: dash(row.description || row.about, 'Details coming soon.'),
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    features: Array.isArray(row.features) ? row.features : [],
    nearby: Array.isArray(row.nearby) ? row.nearby : [],
    documents: Array.isArray(row.documents) ? row.documents : [],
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

/**
 * Plot detail screen — `/plots/:id`.
 *
 * Opened by tapping any card in the home page "Exclusive Featured Plots"
 * section. The layout follows the brief for that flow:
 *
 *   1. plot information down the left (gallery, summary, specs, highlights)
 *   2. a query form for the listing agency pinned alongside it on the right
 *   3. "Explore More Plots" as the final block of the page
 *
 * The shared Navbar and Footer render around this screen like any other route.
 */

const FIELD_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brand focus:ring-2 focus:ring-brand/20 focus:outline-none'

const PANEL_CLASS =
  'rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-7'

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

/** Labelled form control wrapper. */
function Field({ label, htmlFor, hint, children }) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold tracking-wide text-slate-600 uppercase">{label}</span>
        {hint && <span className="text-[11px] font-medium text-slate-400">{hint}</span>}
      </span>
      {children}
    </label>
  )
}

/** Titled panel used for every block of plot information on the left column. */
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

/** Icon + label + value row shared by the spec list and the agency panel. */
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

/** Compact headline statistic inside the price strip. */
function Stat({ icon: Icon, label, value }) {
  return (
    <li>
      <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-slate-400 uppercase">
        <Icon className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
        {label}
      </p>
      <p className="mt-1 text-sm font-bold text-slate-800">{value}</p>
    </li>
  )
}

/** Main gallery with a thumbnail strip; falls back to the card image. */
function PlotGallery({ plot }) {
  const [active, setActive] = useState(0)
  const images = plot.gallery?.length ? plot.gallery : [plot.image]

  return (
    <div>
      <div className="relative overflow-hidden rounded-3xl bg-brand-soft shadow-glass ring-1 ring-slate-900/10">
        <img
          src={images[active]}
          alt={`${plot.title} — image ${active + 1} of ${images.length}`}
          className="aspect-16/10 w-full object-cover"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-brand/60 via-brand/5 to-transparent"
          aria-hidden="true"
        />

        <FavoriteButton
          kind={FAVORITE_KINDS.plot}
          id={plot.id}
          size="md"
          className="absolute top-4 right-4"
        />

        <span className="absolute right-4 bottom-4 rounded-full bg-white/90 px-3 py-1.5 text-[11px] font-bold text-slate-700 backdrop-blur">
          {active + 1} / {images.length}
        </span>

        <div className="absolute bottom-4 left-4 flex flex-wrap gap-1.5">
          {(plot.tags || []).map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold tracking-wide text-brand uppercase backdrop-blur"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>

      {images.length > 1 && (
        <ul className="mt-3 flex gap-2.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden">
          {images.map((image, index) => (
            <li key={`${image}-${index}`} className="w-[38%] shrink-0 sm:w-auto sm:shrink">
              <button
                type="button"
                onClick={() => setActive(index)}
                aria-pressed={index === active}
                aria-label={`Show image ${index + 1} of ${images.length}`}
                className={`block w-full overflow-hidden rounded-xl ring-2 transition ${
                  index === active ? 'ring-brand' : 'ring-transparent hover:ring-brand/40'
                }`}
              >
                <img src={image} alt="" loading="lazy" className="aspect-4/3 w-full object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Headline identity of the plot: badges, title, location and the price strip. */
function PlotSummary({ plot }) {
  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="green" icon={BadgeCheck}>
          Verified Listing
        </Badge>
        <Badge variant="green" icon={Building2}>
          {plot.plotType}
        </Badge>
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
          Ref {plot.id}
        </span>
      </div>

      <h1 className="mt-4 font-display text-3xl leading-tight font-extrabold text-balance text-slate-900 sm:text-4xl">
        {plot.title}
      </h1>

      <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-slate-500">
        <MapPin className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        {plot.location}
      </p>

      <div className="mt-6 grid gap-5 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:grid-cols-[1.1fr_1fr] sm:items-center">
        <div>
          <p className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
            Demand Price
          </p>
          <p className="font-display text-3xl font-extrabold text-brand">
            {formatPKR(plot.price)}
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Ruler className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
            {plot.pricePerUnit}
          </p>
        </div>

        <ul className="grid gap-4 border-t border-dashed border-slate-200 pt-5 sm:grid-cols-2 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6">
          <Stat icon={SquareStack} label="Plot Size" value={plot.size} />
          <Stat icon={Building2} label="Plot Type" value={plot.plotType} />
          <Stat icon={Clock3} label="Possession" value={plot.possession} />
          <Stat icon={CalendarCheck} label="Listed" value={formatMonthYear(plot.listedOn)} />
        </ul>
      </div>
    </div>
  )
}

/** Everything the buyer needs to evaluate the plot, stacked on the left. */
function PlotInformation({ plot }) {
  return (
    <div className="mt-6 space-y-6">
      <DetailSection icon={AlignLeft} title="About This Plot">
        <p className="text-sm leading-relaxed text-slate-600">{plot.description}</p>
      </DetailSection>

      <DetailSection icon={FileText} title="Plot Specifications">
        <ul className="grid gap-4 sm:grid-cols-2">
          <DetailRow icon={Hash} label="Plot Number" value={plot.plotNumber} />
          <DetailRow icon={MapPin} label="Block / Sector" value={plot.block} />
          <DetailRow icon={Ruler} label="Dimensions" value={plot.dimensions} />
          <DetailRow icon={SquareStack} label="Plot Size" value={plot.size} />
          <DetailRow icon={Clock3} label="Possession" value={plot.possession} />
          <DetailRow icon={ShieldCheck} label="Ownership" value={plot.ownership} />
          <DetailRow
            icon={Wallet}
            label="Development Charges"
            value={plot.developmentCharges}
          />
          <DetailRow
            icon={CalendarCheck}
            label="Last Updated"
            value={formatMonthYear(plot.updatedOn)}
          />
        </ul>
      </DetailSection>

      <DetailSection icon={ListChecks} title="Plot Highlights">
        {plot.highlights?.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {plot.highlights.map((highlight) => (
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

/**
 * Right column — the query the listing agency answers.
 *
 * Self-contained: native form constraints, an inline confirmation and the plot
 * reference carried along in hidden fields, so swapping the TODO for a real
 * `POST /api/plots/:id/enquiries` call needs no markup changes.
 */
function EnquiryForm({ plot, agent }) {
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
  const [submitted, setSubmitted] = useState(() => hasListingQuerySubmitted(plot.id))
  const [statusReady, setStatusReady] = useState(() => !session.accessToken)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const agency = agent?.agency || 'the agency'
  const hasToken = Boolean(session.accessToken)

  useEffect(() => {
    setName(defaults.name)
    setEmail(defaults.email)
    setPhone(defaults.phone)
  }, [defaults.name, defaults.email, defaults.phone])

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      if (hasListingQuerySubmitted(plot.id)) {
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
          `/client-queries/status/${encodeURIComponent(plot.id)}`,
          { auth: true },
        )
        if (cancelled) return
        if (status?.alreadySubmitted) {
          markListingQuerySubmitted(plot.id)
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
  }, [plot.id, hasToken])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    const agencyId = String(agent?.id || plot.agentId || '').trim()
    if (!agencyId || !plot.id) {
      setError('Missing agency or plot details for this listing.')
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
            name: agent?.agency || 'Agency',
            ownerName: agent?.name || '',
          },
          propertyInfo: {
            id: plot.id,
            title: plot.title,
            purpose: plot.purpose === 'rent' ? 'rent' : 'sell',
          },
        }),
      })
      markListingQuerySubmitted(plot.id)
      setSubmitted(true)
    } catch (err) {
      if (err?.status === 409 || err?.data?.alreadySubmitted) {
        markListingQuerySubmitted(plot.id)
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
    return <ListingQuerySubmitted agencyName={agency} listingLabel="plot" />
  }

  return (
    <form onSubmit={handleSubmit} className={PANEL_CLASS}>
      <input type="hidden" name="plotId" value={plot.id} />
      <input type="hidden" name="plotTitle" value={plot.title} />

      <h2 className="font-display text-xl font-extrabold text-slate-900">Submit Your Query</h2>
      <span className="mt-3 block h-1.5 w-16 rounded-full bg-brand" aria-hidden="true" />
      <p className="mt-4 text-sm leading-relaxed text-slate-600">
        Share your details and {agency} will get back to you about this plot.
      </p>

      {agent && (
        <div className="mt-5 flex items-center gap-3 rounded-2xl bg-brand-soft p-3.5 ring-1 ring-brand/10">
          <img
            src={agent.avatar}
            alt={agent.name}
            loading="lazy"
            className="h-11 w-11 shrink-0 rounded-full bg-white object-cover ring-2 ring-white"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">{agent.agency}</p>
            <p className="truncate text-[11px] font-medium text-slate-500">{agent.name}</p>
          </div>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-brand ring-1 ring-brand/15">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Verified
          </span>
        </div>
      )}

      <div className="mt-6 space-y-5">
        <Field label="Full Name" htmlFor="plot-name">
          <input
            id="plot-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ahmed Raza"
            className={FIELD_CLASS}
          />
        </Field>

        <Field label="Phone Number" htmlFor="plot-phone">
          <input
            id="plot-phone"
            name="phone"
            type="tel"
            required
            inputMode="tel"
            autoComplete="tel"
            pattern="[0-9+\(\)\s\-]{7,20}"
            title="Enter a valid phone number, e.g. +92 300 0000000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+92 300 0000000"
            className={FIELD_CLASS}
          />
        </Field>

        <Field label="Email Address" htmlFor="plot-email" hint="Optional">
          <input
            id="plot-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className={FIELD_CLASS}
          />
        </Field>

        <Field label="Best Time to Call" htmlFor="plot-time">
          <span className="relative block">
            <select
              id="plot-time"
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
        </Field>

        <Field label="Message" htmlFor="plot-message" hint="Optional">
          <textarea
            id="plot-message"
            name="message"
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Ask about possession, the transfer timeline, a site visit or the payment plan."
            className={`${FIELD_CLASS} resize-y`}
          />
        </Field>

        <label
          htmlFor="plot-consent"
          className="flex items-start gap-3 text-xs leading-relaxed font-medium text-slate-600"
        >
          <input
            id="plot-consent"
            name="consent"
            type="checkbox"
            required
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-brand"
          />
          I agree to be contacted by {agency} about this plot.
        </label>
      </div>

      <button
        type="submit"
        disabled={loading}
        className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-brand/25 transition hover:-translate-y-0.5 hover:bg-brand-dark hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-70"
      >
        <Send className="h-4 w-4" aria-hidden="true" />
        {loading ? 'Submitting…' : 'Submit Query'}
      </button>

      <p className="mt-4 flex items-center justify-center gap-2 text-center text-[11px] font-semibold text-slate-500">
        <BadgeCheck className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
        Your details stay private and are never shared.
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

/** Direct contact channels for buyers who would rather call the agency. */
function AgencyPanel({ agent }) {
  if (!agent) return null

  const phone = String(agent.phone || agent.whatsapp || '').trim()
  const whatsappNumber = phone.replace(/\D/g, '')
  const whatsappLink = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        'I would like more details about a featured plot listed on Pakistan Property Portal.',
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

/** Shown when `/plots/:id` is opened with an id that is no longer listed. */
function PlotNotFound({ id }) {
  return (
    <section className="relative isolate flex min-h-[70vh] items-center justify-center overflow-hidden bg-brand-soft px-4 py-20 sm:px-6">
      <div
        className="pointer-events-none absolute -top-24 -right-24 -z-10 h-72 w-72 rounded-full bg-brand/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="mx-auto max-w-xl text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand text-white shadow-xl shadow-brand/25">
          <SearchX className="h-8 w-8" aria-hidden="true" />
        </span>

        <span className="mt-6 inline-flex items-center rounded-full bg-white px-3 py-1 text-[11px] font-extrabold tracking-wider text-brand uppercase ring-1 ring-brand/15">
          Plot Unavailable
        </span>

        <h1 className="mt-4 font-display text-3xl font-extrabold text-balance text-slate-900 sm:text-4xl">
          This Plot Is No Longer Listed
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-base">
          We could not find a featured plot with the reference {id}. It may have been sold,
          reserved or moved to another section of the portal.
        </p>

        <Link
          to="/"
          className="mt-8 inline-flex items-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand/25 transition hover:-translate-y-0.5 hover:bg-brand-dark"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Featured Plots
        </Link>
      </div>
    </section>
  )
}

export default function PlotDetail() {
  const { id } = useParams()
  const [plot, setPlot] = useState(null)
  const [morePlots, setMorePlots] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      if (!id) {
        setPlot(null)
        setError('Missing plot id')
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')
      setPlot(null)

      try {
        const row = await webApi(`/properties/public/${encodeURIComponent(id)}`)
        if (cancelled) return

        const normalized = normalizePlot(row)
        if (!normalized) {
          setError('Plot not found')
          return
        }
        setPlot(normalized)

        try {
          const discover = await webApi('/plots/discover?limit=8')
          if (cancelled) return
          const items = Array.isArray(discover?.items)
            ? discover.items
            : Array.isArray(discover)
              ? discover
              : []
          setMorePlots(
            items
              .filter((item) => String(item.id || item._id) !== normalized.id)
              .slice(0, 3),
          )
        } catch {
          if (!cancelled) setMorePlots([])
        }
      } catch (err) {
        if (cancelled) return
        setPlot(null)
        setError(err?.message || 'Could not load plot.')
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
        <p className="text-sm font-semibold text-slate-500">Loading plot details…</p>
      </section>
    )
  }

  if (!plot) return <PlotNotFound id={id || error} />

  const agent = plot.agent

  return (
    <>
      <section className="relative isolate overflow-hidden bg-white pb-16 sm:pb-20 lg:pb-24">
        <div
          className="pointer-events-none absolute -top-32 -left-24 -z-10 h-80 w-80 rounded-full bg-brand/10 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute top-40 -right-24 -z-10 h-80 w-80 rounded-full bg-brand-light/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-brand transition hover:bg-brand-soft"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Featured Plots
            </Link>
          </div>

          <div className="mt-8 grid gap-10 lg:grid-cols-12 lg:gap-8 xl:gap-12">
            <div className="lg:col-span-7 xl:col-span-8">
              <PlotGallery plot={plot} />
              <PlotSummary plot={plot} />
              <PlotInformation plot={plot} />
            </div>

            <aside className="lg:col-span-5 xl:col-span-4">
              <div className="space-y-6 lg:sticky lg:top-24">
                <EnquiryForm plot={plot} agent={agent} />
                <AgencyPanel agent={agent} />
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section id="explore-more-plots" className="bg-brand-soft py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <SectionHeading
            eyebrow="Keep Exploring"
            title="Explore More Plots"
            description="Other hand-picked plots from the same verified inventory — open any card for its full detail page."
            action={
              <Link
                to="/plots"
                className="inline-flex items-center gap-1.5 rounded-xl border border-brand/20 bg-white px-5 py-2.5 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"
              >
                Browse all plots
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {morePlots.map((other) => (
              <PlotCard key={other.id || other._id} plot={other} />
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
