import { useState } from 'react'
import { Heart } from 'lucide-react'
import {
  getUserFavoritesToken,
  toggleFavorite,
  useIsFavorite,
} from '../utils/favorites'
import { getSession } from '../utils/session'

const SIZE = {
  sm: {
    button: 'h-9 w-9',
    icon: 'h-4 w-4',
  },
  md: {
    button: 'h-10 w-10',
    icon: 'h-5 w-5',
  },
  lg: {
    button: 'h-11 w-11',
    icon: 'h-5 w-5',
  },
}

/**
 * Heart toggle for listings / agencies.
 * Calls makaan-webapi add/remove favourite when a user is signed in.
 *
 * @param {{ kind: string, id: string, size?: 'sm'|'md'|'lg', className?: string, label?: string }} props
 */
export default function FavoriteButton({
  kind,
  id,
  size = 'md',
  className = '',
  label,
}) {
  const active = useIsFavorite(kind, id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dims = SIZE[size] ?? SIZE.md
  const aria = label || (active ? 'Remove from favourites' : 'Save to favourites')

  async function handleClick(event) {
    event.preventDefault()
    event.stopPropagation()
    if (busy || !kind || !id) return

    const session = getSession()
    if (session.role !== 'user' || !getUserFavoritesToken()) {
      setError(
        session.role && session.role !== 'user'
          ? 'Favourites need a User login. Sign out and choose Sign in as User.'
          : 'Please sign in as a User to save favourites.',
      )
      return
    }

    setBusy(true)
    setError('')
    try {
      await toggleFavorite(kind, id)
    } catch (err) {
      setError(err?.message || 'Could not update favourite.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className={`relative z-20 inline-grid ${className}`}>
      <button
        type="button"
        aria-label={aria}
        aria-pressed={active}
        disabled={busy}
        title={error || aria}
        onClick={handleClick}
        className={`grid shrink-0 ${dims.button} place-items-center rounded-full bg-white shadow-md ring-1 ring-slate-200/90 backdrop-blur transition hover:scale-105 disabled:cursor-wait disabled:opacity-70 ${
          active
            ? 'text-rose-500 ring-rose-200'
            : 'text-slate-400 hover:text-rose-500'
        }`}
      >
        <Heart
          className={`${dims.icon} ${active ? 'fill-rose-500 text-rose-500' : ''}`}
          aria-hidden="true"
        />
      </button>
      {error ? (
        <span
          className="absolute top-full left-1/2 z-30 mt-1 w-max max-w-[14rem] -translate-x-1/2 rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow-lg"
          role="alert"
        >
          {error}
        </span>
      ) : null}
    </span>
  )
}
