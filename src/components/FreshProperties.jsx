import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import PropertyCard from './PropertyCard'
import { webApi } from '../utils/api'
import { useSession } from '../utils/session'

export default function FreshProperties() {
  const session = useSession()
  const [properties, setProperties] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const userCity =
    session.role === 'user' ? String(session.account?.city || '').trim() : ''
  const canAuth = session.role === 'user' && Boolean(session.accessToken)

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const params = new URLSearchParams({ limit: '8' })
        if (userCity) params.set('city', userCity)

        const data = await webApi(`/properties/fresh?${params.toString()}`, {
          auth: canAuth,
        })
        if (cancelled) return

        const items = Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data)
            ? data
            : []
        setProperties(items)
      } catch (err) {
        if (cancelled) return
        setProperties([])
        setError(err?.message || 'Could not load listings.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userCity, canAuth])

  return (
    <section id="fresh-properties" className="bg-brand-soft py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          eyebrow="Just Listed"
          description="The newest homes, apartments and commercial spaces uploaded to the portal — most added within the last seven days."
          action={
            <Link
              to="/properties"
              className="inline-flex items-center gap-1.5 rounded-xl border border-brand/20 bg-white px-5 py-2.5 text-sm font-bold text-brand transition hover:bg-brand hover:text-white"
            >
              See all new listings
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          }
        />

        {loading ? (
          <p className="mt-12 text-sm font-semibold text-slate-500">Loading listings…</p>
        ) : error ? (
          <div className="mt-12 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 text-center">
            <p className="text-sm font-semibold text-rose-700">{error}</p>
          </div>
        ) : properties.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-500">No constructed listings yet.</p>
          </div>
        ) : (
          <div className="mt-12 grid auto-rows-fr grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {properties.map((property) => (
              <PropertyCard key={property.id || property._id} property={property} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
