import { Link } from 'react-router-dom'
import { Bath, BedDouble, Clock3, MapPin, Maximize } from 'lucide-react'

import Badge from './ui/Badge'
import FavoriteButton from './FavoriteButton'
import { FAVORITE_KINDS } from '../utils/favorites'
import { formatPKR, postedAgo } from '../utils/format'

function SpecItem({ icon: Icon, label }) {
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <Icon className="h-3.5 w-3.5 shrink-0 text-brand" aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  )
}

export default function PropertyCard({ property }) {
  const isRent = property.purpose === 'rent'
  const image =
    property.image || (Array.isArray(property.images) ? property.images[0] : '') || ''
  const area =
    property.area ||
    (typeof property.size === 'string'
      ? property.size
      : property.size
        ? `${property.size.unit ?? ''} ${property.size.area || ''}`.trim()
        : '')
  const agentAgency = property.agent?.agency || property.agency || ''
  const agentName = property.agent?.name || property.agentName || ''
  const baths = Number(property.baths ?? property.bathrooms) || 0
  const beds = Number(property.beds ?? property.bedrooms) || 0

  return (
    <article className="group relative flex h-full min-h-[22rem] min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition duration-300 hover:-translate-y-1.5 hover:border-brand/30 hover:shadow-xl hover:shadow-brand/10">
      <Link
        to={`/properties/${property.id || property._id}`}
        aria-label={`View details for ${property.title}`}
        className="absolute inset-0 z-10 rounded-2xl"
      />

      <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden rounded-t-2xl bg-brand-soft">
        {image ? (
          <img
            src={image}
            alt={property.title}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
        ) : null}
        <FavoriteButton
          kind={FAVORITE_KINDS.property}
          id={property.id || property._id}
          size="sm"
          className="absolute top-3 left-3"
        />
        <span className="absolute top-3 right-3 rounded-full bg-brand/90 px-2.5 py-1 text-[10px] font-extrabold tracking-wide text-white uppercase backdrop-blur">
          For {isRent ? 'Rent' : 'Sale'}
        </span>
        {property.listedAt || property.createdOn ? (
          <p className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-slate-600 backdrop-blur">
            <Clock3 className="h-3 w-3 text-brand" aria-hidden="true" />
            {postedAgo(property.listedAt || property.createdOn)}
          </p>
        ) : null}
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col p-4">
        <div className="flex min-h-[3.25rem] min-w-0 items-start justify-between gap-3">
          <h3 className="min-w-0 flex-1 font-display text-lg leading-snug font-bold text-slate-900 transition line-clamp-2 group-hover:text-brand">
            {property.title}
          </h3>
          {property.propertyType ? (
            <Badge variant="green" className="mt-0.5 shrink-0 !text-xs">
              {property.propertyType}
            </Badge>
          ) : null}
        </div>

        <p className="mt-1.5 flex min-h-[1.25rem] min-w-0 items-center gap-1.5 text-sm font-medium text-slate-500">
          <MapPin className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <span className="min-w-0 truncate">
            {[property.location, property.city].filter(Boolean).join(', ')}
          </span>
        </p>

        <div className="mt-3.5 flex min-h-[2.75rem] flex-wrap items-center gap-x-4 gap-y-2 border-y border-dashed border-slate-200 py-3 text-[11px] font-semibold text-slate-600">
          {beds > 0 && <SpecItem icon={BedDouble} label={`${beds} Beds`} />}
          {baths > 0 && <SpecItem icon={Bath} label={`${baths} Baths`} />}
          {area ? <SpecItem icon={Maximize} label={area} /> : null}
        </div>

        <div className="mt-auto flex min-h-[3.75rem] items-end justify-between gap-3 pt-4">
          <div className="min-w-0">
            <p className="font-display text-lg leading-none font-extrabold text-brand">
              {formatPKR(property.price)}
              {isRent && <span className="text-xs font-bold text-slate-400"> /month</span>}
            </p>
            <p className="mt-1 h-4 truncate text-[10px] font-medium text-slate-400">
              {[agentAgency, agentName].filter(Boolean).join(' · ') || '\u00A0'}
            </p>
          </div>
          <span className="shrink-0 rounded-xl bg-brand-soft px-4 py-2.5 text-xs font-bold text-brand ring-1 ring-brand/15 transition group-hover:bg-brand group-hover:text-white">
            View Details
          </span>
        </div>
      </div>
    </article>
  )
}
