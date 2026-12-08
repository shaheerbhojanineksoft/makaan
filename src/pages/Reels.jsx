import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  BadgeCheck,
  Clapperboard,
  MapPin,
  MessageCircle,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react'

import { webApi } from '../utils/api'

const LOOP_COPIES = 3

function toWhatsAppDigits(raw) {
  let digits = String(raw || '').replace(/\D/g, '')
  if (!digits) return ''
  if (digits.startsWith('00')) digits = digits.slice(2)
  if (digits.startsWith('0') && digits.length === 11) digits = `92${digits.slice(1)}`
  if (digits.length === 10 && digits.startsWith('3')) digits = `92${digits}`
  return digits
}

function reelWhatsAppHref(reel) {
  const creator = reel?.creator || {}
  const digits = toWhatsAppDigits(creator.whatsapp || creator.phone)
  if (!digits) return ''

  const title = String(reel.title || '').trim() || 'your property reel'
  const location = String(reel.location || '').trim()
  const agency = String(creator.name || 'your agency').trim()
  const message = [
    `Assalam o Alaikum ${agency},`,
    '',
    `I saw your Makaan reel "${title}"${location ? ` (${location})` : ''} and would like more information.`,
    '',
    'Please share details. Thank you.',
  ].join('\n')

  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

function ReelSlide({ reel, active, muted, onToggleMute }) {
  const videoRef = useRef(null)
  const [paused, setPaused] = useState(false)

  // New / newly active reel should autoplay until the user pauses it.
  useEffect(() => {
    if (active) setPaused(false)
  }, [active, reel.video])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return undefined

    video.muted = muted
    video.playsInline = true

    if (!active || paused) {
      video.pause()
      return undefined
    }

    const play = () => {
      video.muted = muted
      const result = video.play()
      if (result?.catch) result.catch(() => {})
    }

    if (video.readyState >= 3) {
      play()
      return undefined
    }

    video.addEventListener('canplay', play, { once: true })
    video.addEventListener('loadeddata', play, { once: true })
    if (video.networkState === HTMLMediaElement.NETWORK_IDLE) video.load()

    return () => {
      video.removeEventListener('canplay', play)
      video.removeEventListener('loadeddata', play)
    }
  }, [active, muted, paused, reel.video])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = muted
  }, [muted])

  function togglePlayPause() {
    if (!active) return
    setPaused((value) => !value)
  }

  const creator = reel.creator || {}
  const whatsappHref = reelWhatsAppHref(reel)
  const title = String(reel.title || '').trim()
  const caption = String(reel.caption || '').trim()
  const location = String(reel.location || '').trim()
  const showCaption = caption && caption.toLowerCase() !== title.toLowerCase()

  return (
    <article className="relative h-full w-full shrink-0 snap-start snap-always overflow-hidden bg-black">
      <video
        ref={videoRef}
        className="absolute inset-0 h-full w-full object-cover"
        src={reel.video}
        poster={reel.poster || reel.thumbnail || undefined}
        muted={muted}
        playsInline
        loop
        preload={active ? 'auto' : 'metadata'}
      />

      <button
        type="button"
        className="absolute inset-0 z-10 cursor-pointer bg-transparent"
        onClick={togglePlayPause}
        aria-label={paused ? 'Play reel' : 'Pause reel'}
      />

      {active && paused ? (
        <div className="pointer-events-none absolute inset-0 z-[15] grid place-items-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-black/45 text-white shadow-lg ring-1 ring-white/25 backdrop-blur-sm">
            <Play className="h-8 w-8 translate-x-0.5 fill-white" aria-hidden="true" />
          </span>
        </div>
      ) : null}

      <div
        className="pointer-events-none absolute inset-0 z-[11] bg-gradient-to-b from-black/35 via-transparent to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[11] h-[48%] bg-gradient-to-t from-black/85 via-black/45 to-transparent"
        aria-hidden="true"
      />

      <div className="absolute inset-x-0 bottom-0 z-20 p-4 pb-5 sm:p-5 sm:pb-6">
        <div className="flex items-end gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3">
              {creator.avatar ? (
                <img
                  src={creator.avatar}
                  alt=""
                  className="h-11 w-11 rounded-full object-cover ring-2 ring-white shadow-[0_4px_14px_rgb(0_0_0/0.35)]"
                />
              ) : (
                <span className="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-sm font-extrabold text-white ring-2 ring-white/90">
                  {(creator.name || 'A').slice(0, 1)}
                </span>
              )}
              <div className="min-w-0">
                <p className="flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-[15px] font-extrabold tracking-tight text-white drop-shadow">
                    {creator.name || 'Agency'}
                  </span>
                  {creator.verified ? (
                    <BadgeCheck className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
                  ) : null}
                </p>
                <p className="truncate text-[11px] font-semibold text-white/70">
                  @{creator.username || 'makaan'}
                  {creator.agentName ? ` · ${creator.agentName}` : ''}
                </p>
              </div>
            </div>

            {title ? (
              <p className="mt-3 line-clamp-2 text-sm font-bold leading-snug text-white drop-shadow">
                {title}
              </p>
            ) : null}

            {showCaption ? (
              <p className="mt-1.5 line-clamp-2 text-[13px] font-medium leading-relaxed text-white/88">
                {caption}
              </p>
            ) : null}

            {location ? (
              <p className="mt-2 flex min-w-0 items-center gap-1.5 text-[11px] font-semibold text-white/70">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-soft" aria-hidden="true" />
                <span className="truncate">{location}</span>
              </p>
            ) : null}

            {whatsappHref ? (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noreferrer"
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-slate-900 shadow-[0_8px_24px_rgb(0_0_0/0.28)] transition hover:scale-[1.02] hover:bg-brand-soft"
              >
                <MessageCircle className="h-4 w-4 text-brand" aria-hidden="true" />
                Get more info on this
              </a>
            ) : (
              <p className="mt-4 text-[11px] font-semibold text-white/55">
                WhatsApp number not available for this agency.
              </p>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-center gap-3 pb-1">
            <button
              type="button"
              onClick={onToggleMute}
              className="grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white shadow-lg ring-1 ring-white/25 backdrop-blur-md transition hover:bg-white/25"
              aria-label={muted ? 'Unmute' : 'Mute'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}

export default function Reels() {
  const navigate = useNavigate()
  const scrollerRef = useRef(null)
  const jumpingRef = useRef(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [muted, setMuted] = useState(true)
  const [reels, setReels] = useState([])
  const [creators, setCreators] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false

    ;(async () => {
      setLoading(true)
      setError('')
      try {
        const data = await webApi('/reels/feed')
        if (cancelled) return
        const items = Array.isArray(data?.items) ? data.items : []
        setReels(items)
        setCreators(Array.isArray(data?.creators) ? data.creators : [])
      } catch (err) {
        if (cancelled) return
        setReels([])
        setCreators([])
        setError(err?.message || 'Could not load reels.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  const feed = useMemo(() => {
    if (!reels.length) return []
    return Array.from({ length: LOOP_COPIES }, (_, copy) =>
      reels.map((reel) => ({
        ...reel,
        key: `${reel.id || reel._id}-${copy}`,
      })),
    ).flat()
  }, [reels])

  const blockSize = reels.length
  const wheelLockRef = useRef(false)
  const activeIndexRef = useRef(0)

  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  const scrollToIndex = useCallback((index, behavior = 'smooth') => {
    const scroller = scrollerRef.current
    if (!scroller || !feed.length) return
    const next = ((index % feed.length) + feed.length) % feed.length
    const slide = scroller.children[next]
    if (!(slide instanceof HTMLElement)) return
    jumpingRef.current = true
    slide.scrollIntoView({ behavior, block: 'start' })
    setActiveIndex(next)
    window.setTimeout(() => {
      jumpingRef.current = false
    }, behavior === 'smooth' ? 420 : 80)
  }, [feed.length])

  const goNext = useCallback(() => {
    scrollToIndex(activeIndexRef.current + 1)
  }, [scrollToIndex])

  const goPrev = useCallback(() => {
    scrollToIndex(activeIndexRef.current - 1)
  }, [scrollToIndex])

  useEffect(() => {
    const scroller = scrollerRef.current
    if (!scroller || !blockSize) return undefined

    const startIndex = blockSize

    const setStart = () => {
      const slide = scroller.children[startIndex]
      if (!(slide instanceof HTMLElement)) return
      jumpingRef.current = true
      scroller.scrollTop = slide.offsetTop
      setActiveIndex(startIndex)
      requestAnimationFrame(() => {
        jumpingRef.current = false
      })
    }

    setStart()
    const t = window.setTimeout(setStart, 50)

    const observer = new IntersectionObserver(
      (entries) => {
        if (jumpingRef.current) return
        const visible = entries
          .filter((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.55)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0]
        if (!visible?.target) return
        const index = Number(visible.target.dataset.reelIndex)
        if (!Number.isNaN(index)) setActiveIndex(index)
      },
      { root: scroller, threshold: [0.55, 0.75] },
    )

    ;[...scroller.children].forEach((child) => observer.observe(child))

    function keepLooping() {
      if (jumpingRef.current) return
      const slideHeight = scroller.clientHeight
      if (!slideHeight) return

      const blockHeight = blockSize * slideHeight
      if (scroller.scrollTop < blockHeight * 0.5) {
        jumpingRef.current = true
        scroller.scrollTop += blockHeight
        requestAnimationFrame(() => {
          jumpingRef.current = false
        })
      } else if (scroller.scrollTop > blockHeight * 1.5) {
        jumpingRef.current = true
        scroller.scrollTop -= blockHeight
        requestAnimationFrame(() => {
          jumpingRef.current = false
        })
      }
    }

    function onWheel(event) {
      if (feed.length <= 1) return
      event.preventDefault()
      if (wheelLockRef.current || jumpingRef.current) return
      if (Math.abs(event.deltaY) < 8) return
      wheelLockRef.current = true
      if (event.deltaY > 0) scrollToIndex(activeIndexRef.current + 1)
      else scrollToIndex(activeIndexRef.current - 1)
      window.setTimeout(() => {
        wheelLockRef.current = false
      }, 480)
    }

    scroller.addEventListener('scroll', keepLooping, { passive: true })
    scroller.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.clearTimeout(t)
      observer.disconnect()
      scroller.removeEventListener('scroll', keepLooping)
      scroller.removeEventListener('wheel', onWheel)
    }
  }, [blockSize, feed.length, scrollToIndex])

  useEffect(() => {
    function onKeyDown(event) {
      if (event.key === 'ArrowDown' || event.key === 'PageDown' || event.key === 'j') {
        event.preventDefault()
        goNext()
      } else if (event.key === 'ArrowUp' || event.key === 'PageUp' || event.key === 'k') {
        event.preventDefault()
        goPrev()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNext, goPrev])

  function goBack() {
    if (window.history.length > 1) navigate(-1)
    else navigate('/', { replace: true })
  }

  const playerStyle = {
    height: '100%',
    maxHeight: '100%',
    aspectRatio: '9 / 16',
    width: 'auto',
    maxWidth: '100%',
  }

  return (
    <section className="fixed inset-0 z-[80] flex flex-col bg-slate-950 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <div className="flex shrink-0 items-center gap-3 bg-white px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={goBack}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-base font-bold text-slate-800 transition hover:bg-slate-50"
        >
          <ArrowLeft className="h-5 w-5" />
          Back
        </button>
        <p className="text-base font-bold text-slate-500">Reels</p>
      </div>

      <div className="relative flex min-h-0 flex-1 overflow-hidden bg-slate-950">
        <aside className="z-10 hidden w-[32rem] shrink-0 overflow-y-auto border-r border-white/10 bg-slate-950 p-6 text-white xl:block">
          <p className="text-sm font-extrabold tracking-[0.16em] text-brand-soft uppercase">
            Creators
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold text-white">Top Creators</h2>
          <p className="mt-1.5 text-base text-white/60">Agencies leading Makaan Reels this week.</p>

          {creators.length > 0 ? (
            <ul className="mt-6 space-y-4">
              {creators.map((creator, index) => (
                <li key={creator.id}>
                  <Link
                    to={`/agents/${creator.id}`}
                    className="flex min-h-[6.5rem] items-center gap-4 rounded-2xl border border-white/10 bg-white/5 px-5 py-5 transition hover:bg-white/10"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-base font-extrabold text-white">
                      {index + 1}
                    </span>
                    {creator.avatar ? (
                      <img
                        src={creator.avatar}
                        alt=""
                        className="h-16 w-16 shrink-0 rounded-full object-cover ring-2 ring-white/20"
                      />
                    ) : (
                      <span className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-white/10 text-lg font-bold text-white">
                        {(creator.agency || 'A').slice(0, 1)}
                      </span>
                    )}
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-xl font-extrabold text-white">{creator.agency}</p>
                      <p className="truncate text-base font-semibold text-white/70">{creator.name}</p>
                      {creator.city ? (
                        <p className="truncate text-base text-white/50">{creator.city}</p>
                      ) : null}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-6 text-base font-semibold text-white/45">
              Creators appear when reels are live.
            </p>
          )}
        </aside>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {creators.length > 0 ? (
            <div className="shrink-0 border-b border-white/10 px-3 py-2 xl:hidden">
              <ul className="flex gap-2 overflow-x-auto [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {creators.map((creator, index) => (
                  <li key={creator.id} className="shrink-0">
                    <Link
                      to={`/agents/${creator.id}`}
                      className="flex w-[9.5rem] items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-2 py-1.5"
                    >
                      <span className="grid h-5 w-5 place-items-center rounded-md bg-brand text-[10px] font-extrabold text-white">
                        {index + 1}
                      </span>
                      <p className="truncate text-[11px] font-extrabold text-white">
                        {creator.agency}
                      </p>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex min-h-0 flex-1 items-center justify-center p-2 sm:p-4">
            {loading ? (
              <div
                style={playerStyle}
                className="flex flex-col items-center justify-center rounded-[1.75rem] bg-black text-center text-white shadow-2xl"
              >
                <Clapperboard className="h-8 w-8 animate-pulse text-brand-soft" />
                <p className="mt-3 text-sm font-bold">Loading reels…</p>
              </div>
            ) : error ? (
              <div className="max-w-sm rounded-2xl border border-rose-200 bg-rose-50 px-6 py-10 text-center">
                <p className="text-sm font-semibold text-rose-700">{error}</p>
              </div>
            ) : !feed.length ? (
              <div className="max-w-sm rounded-2xl border border-dashed border-white/20 bg-white/5 px-6 py-14 text-center">
                <Clapperboard className="mx-auto h-8 w-8 text-brand-soft" />
                <p className="mt-3 font-display text-lg font-bold text-white">No reels yet</p>
                <p className="mt-1 text-sm text-white/60">
                  When agencies publish active reels, they will play here in a continuous loop.
                </p>
              </div>
            ) : (
              <div
                style={playerStyle}
                className="relative overflow-hidden rounded-[1.75rem] bg-black shadow-[0_24px_80px_rgb(0_0_0/0.55)] ring-1 ring-white/10"
              >
                <div
                  ref={scrollerRef}
                  className="h-full touch-pan-y snap-y snap-mandatory overflow-y-auto overscroll-y-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
                >
                  {feed.map((reel, index) => (
                    <div key={reel.key} data-reel-index={index} className="h-full">
                      <ReelSlide
                        reel={reel}
                        active={activeIndex === index}
                        muted={muted}
                        onToggleMute={() => setMuted((v) => !v)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
