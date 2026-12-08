import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import SectionHeading from './ui/SectionHeading'
import PlotCard from './PlotCard'
import { webApi } from '../utils/api'
import { useSession } from '../utils/session'

export default function FeaturedPlots() {
  const session = useSession()
  const [plots, setPlots] = useState([])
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

        const data = await webApi(`/plots/discover?${params.toString()}`, {
          auth: canAuth,
        })
        if (cancelled) return

        const items = Array.isArray(data?.items)
          ? data.items
          : Array.isArray(data)
            ? data
            : []
        setPlots(items)
      } catch (err) {
        if (cancelled) return
        setPlots([])
        setError(err?.message || 'Could not load plots.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [userCity, canAuth])

  return (
    <section id="featured-plots" className="bg-white py-16 sm:py-20 lg:py-24">
      <div className="mx-auto max-w-[90rem] px-4 sm:px-6 lg:px-8">
        <SectionHeading
          title="Discover Your Plots"
          description="Corner, park-facing and commercial plots in Pakistan's most in-demand societies — verified ownership, transparent per-square-yard pricing."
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

        {loading ? (
          <p className="mt-12 text-sm font-semibold text-slate-500">Loading plots…</p>
        ) : error ? (
          <div className="mt-12 rounded-2xl border border-rose-200 bg-rose-50 px-6 py-8 text-center">
            <p className="text-sm font-semibold text-rose-700">{error}</p>
          </div>
        ) : plots.length === 0 ? (
          <div className="mt-12 rounded-2xl border border-slate-200/80 bg-offwhite px-6 py-12 text-center">
            <p className="text-sm font-semibold text-slate-500">No plots available yet.</p>
          </div>
        ) : (
          <div className="mt-12 grid auto-rows-fr grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {plots.map((plot) => (
              <PlotCard key={plot.id || plot._id} plot={plot} />
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
