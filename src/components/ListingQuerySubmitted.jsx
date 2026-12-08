import { CheckCircle2, Clock3, MessageCircleHeart, ShieldCheck } from 'lucide-react'

const PANEL_CLASS =
  'rounded-3xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-7'

/**
 * Shown instead of the enquiry form after a listing query is submitted
 * (or when the user already queried this listing).
 */
export default function ListingQuerySubmitted({
  agencyName = 'the agency',
  listingLabel = 'listing',
}) {
  return (
    <section className={`${PANEL_CLASS} relative overflow-hidden`} role="status">
      <div
        className="pointer-events-none absolute -top-16 -right-10 h-40 w-40 rounded-full bg-brand/10 blur-2xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-20 -left-12 h-44 w-44 rounded-full bg-emerald-100/70 blur-2xl"
        aria-hidden="true"
      />

      <div className="relative text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-white shadow-lg shadow-brand/30">
          <CheckCircle2 className="h-8 w-8" aria-hidden="true" />
        </span>

        <p className="mt-5 text-[11px] font-extrabold tracking-[0.16em] text-brand uppercase">
          Query received
        </p>
        <h2 className="mt-2 font-display text-2xl font-extrabold text-slate-900">
          The agency will respond shortly
        </h2>
        <span className="mx-auto mt-3 block h-1.5 w-16 rounded-full bg-brand" aria-hidden="true" />
        <p className="mx-auto mt-4 max-w-sm text-sm leading-relaxed text-slate-600">
          Thanks — your enquiry for this {listingLabel} is with{' '}
          <span className="font-bold text-slate-800">{agencyName}</span>. They usually get back soon
          with availability and next steps.
        </p>

        <ul className="mt-7 space-y-3 text-left">
          <li className="flex items-start gap-3 rounded-2xl border border-brand/10 bg-brand-soft/60 px-4 py-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-brand ring-1 ring-brand/15">
              <Clock3 className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">Expect a quick callback</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Keep your phone nearby during your preferred call window.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-3 rounded-2xl border border-brand/10 bg-brand-soft/60 px-4 py-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-brand ring-1 ring-brand/15">
              <MessageCircleHeart className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">One query is enough</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                You have already submitted for this {listingLabel}, so the form is closed here.
              </p>
            </div>
          </li>
          <li className="flex items-start gap-3 rounded-2xl border border-brand/10 bg-brand-soft/60 px-4 py-3">
            <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white text-brand ring-1 ring-brand/15">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-bold text-slate-900">Your details stay private</p>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                Only this listing’s agency can see your contact information.
              </p>
            </div>
          </li>
        </ul>
      </div>
    </section>
  )
}

const STORAGE_PREFIX = 'makan-listing-query-v1:'

export function markListingQuerySubmitted(listingId) {
  const id = String(listingId || '').trim()
  if (!id || typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(
      `${STORAGE_PREFIX}${id}`,
      JSON.stringify({ submittedAt: new Date().toISOString() }),
    )
  } catch {
    // ignore quota / private mode
  }
}

export function hasListingQuerySubmitted(listingId) {
  const id = String(listingId || '').trim()
  if (!id || typeof localStorage === 'undefined') return false
  try {
    return Boolean(localStorage.getItem(`${STORAGE_PREFIX}${id}`))
  } catch {
    return false
  }
}
