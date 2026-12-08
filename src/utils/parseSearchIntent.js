/**
 * Rule-based natural-language → same search payload as Filters tab.
 * Ask Makan → parse → POST /properties/search (buy|rent + city/area/type/budget[/beds|/baths]).
 */

import { CITIES, PRICE, PROPERTY_TYPES } from '../data/filters'

const LAKH = 100_000
const CRORE = 10_000_000

const PURPOSE_PATTERNS = [
  {
    purpose: 'rent',
    pattern:
      /\b(rent|rental|lease|kiraya|kiraye|کرایہ|for\s+rent|to\s+rent|monthly)\b/i,
  },
  {
    purpose: 'buy',
    pattern:
      /\b(buy|purchase|sale|sell|own|investment|for\s+sale|to\s+buy|kharid|booking|book)\b/i,
  },
]

/** Canonical UI types — must match HeroSearch PROPERTY_TYPES / search API. */
const TYPE_ALIASES = [
  { type: 'Studio Apartment', pattern: /\b(studio\s+apartment|studio\s+flat|studio)\b/i },
  { type: 'Penthouse', pattern: /\bpenthouse\b/i },
  { type: 'Duplex', pattern: /\bduplex\b/i },
  { type: 'Farmhouse', pattern: /\b(farm\s*house|farmhouse)\b/i },
  { type: 'Apartment', pattern: /\b(flat|apartment|appart?ment|appartment)\b/i },
  {
    type: 'Bungalow',
    pattern: /\b(house|home|villa|bangla|bungalow|ghar|makan|makaan)\b/i,
  },
  { type: 'Shop', pattern: /\b(shop|store|dukaan)\b/i },
  { type: 'Office', pattern: /\b(office|workspace)\b/i },
  { type: 'Portion', pattern: /\bportion\b/i },
  { type: 'Building', pattern: /\b(building|plaza)\b/i },
  {
    type: 'Plot',
    pattern:
      /\b(residential\s+plot|commercial\s+plot|plot\s+residential|plot\s+commercial|plots?|zameen|land)\b/i,
  },
]

/** Known area / society tokens — matched as the area value (substring search on location). */
const AREA_HINTS = [
  'north nazimabad',
  'model town',
  'sohrab goth',
  'bahria town',
  'free zone',
  'crescent bay',
  'gulshan',
  'gulberg',
  'clifton',
  'defence',
  'bahria',
  'johar',
  'emaar',
  'dha',
  'f-11',
  'f-10',
  'f-8',
  'f-7',
  'f-6',
  'g-11',
  'i-8',
]

const FILLER_WORDS =
  /\b(?:mein|main|mai|me|mn|m|in|for|the|a|an|of|and|or|with|near|paas|ke|ki|ka|ko|se|pe|par|per|ho|hai|hain|he|tha|thi|ye|yeh|woh|wo|bhi|to|toh|aur|ya|jo|kya|kyu|kyun|ab|phir|phr|bas|sirf|wala|wali|wale|ilaqe|ilaqa|area|ander|under|below|upto|within|tak|mil|mile|jaye|jayega|jayein|agar|please|chahiye|chaiye|mujhe|mujh|chahye|dikhao|dikha|do|koi|acha|achha|best|nice|good|project|booking|budget|max|around|about)\b/gi

const MONEY_CHUNK =
  /\b(?:under|below|upto|up\s+to|max|budget|within|se\s+kam|tak|ke)?\s*[\d.,]+\s*(?:crore|cr|lac|lakh|lacs|lakhs|k)?(?:\s*(?:ke|ki|ka))?(?:\s*(?:ander|under|tak|below))?\b/gi

function detectPurpose(text) {
  for (const { purpose, pattern } of PURPOSE_PATTERNS) {
    if (pattern.test(text)) return purpose
  }
  return 'buy'
}

function detectCity(text) {
  const lower = text.toLowerCase()
  return CITIES.find((city) => lower.includes(city.toLowerCase())) ?? ''
}

function detectPropertyType(text) {
  for (const { type, pattern } of TYPE_ALIASES) {
    if (!PROPERTY_TYPES.includes(type)) continue
    if (pattern.test(text)) return type
  }
  return ''
}

function detectBeds(text) {
  const match =
    text.match(/\b(\d+)\s*(?:bed(?:room)?s?|br|bhk)\b/i) ||
    text.match(/\b(\d+)\s*bed\b/i)
  if (!match) return null
  const beds = Number(match[1])
  return Number.isFinite(beds) && beds > 0 ? beds : null
}

function detectBaths(text) {
  const match = text.match(/\b(\d+)\s*(?:bath(?:room)?s?)\b/i)
  if (!match) return null
  const baths = Number(match[1])
  return Number.isFinite(baths) && baths > 0 ? baths : null
}

/**
 * Parses amounts like "2 crore", "85 lac", "10 cr ke ander", "1.5 cr", "under 50k".
 */
function detectBudget(text, purpose) {
  const lower = text.toLowerCase()

  const crore = lower.match(/([\d.]+)\s*(crore|cr)\b/)
  if (crore) return Math.round(Number(crore[1]) * CRORE)

  const lac = lower.match(/([\d.]+)\s*(lac|lakh|lacs|lakhs)\b/)
  if (lac) return Math.round(Number(lac[1]) * LAKH)

  const thousand = lower.match(
    /(?:under|below|upto|up\s+to|max|budget|within|ander)\s*([\d.]+)\s*k\b/,
  )
  if (thousand) return Math.round(Number(thousand[1]) * 1_000)

  const raw = lower.match(
    /(?:under|below|upto|up\s+to|max|budget|within|ander)\s*([\d,]+)\b/,
  )
  if (raw) {
    const amount = Number(raw[1].replace(/,/g, ''))
    if (Number.isFinite(amount) && amount > 0) return amount
  }

  return PRICE[purpose]?.defaultValue ?? PRICE.buy.defaultValue
}

/**
 * Prefer a clean known area token (e.g. "clifton") so location regex can match
 * "Clifton Block 2". Optionally keep "clifton block 2" when typed that way.
 */
function detectArea(text, city, propertyType) {
  let leftover = text

  if (city) leftover = leftover.replace(new RegExp(city, 'ig'), ' ')
  for (const { pattern } of PURPOSE_PATTERNS) leftover = leftover.replace(pattern, ' ')
  for (const { pattern } of TYPE_ALIASES) leftover = leftover.replace(pattern, ' ')

  leftover = leftover
    .replace(/\b\d+\s*(?:bed(?:room)?s?|br|bhk|bath(?:room)?s?)\b/gi, ' ')
    .replace(MONEY_CHUNK, ' ')
    .replace(FILLER_WORDS, ' ')
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const lower = leftover.toLowerCase()

  for (const hint of AREA_HINTS) {
    if (!lower.includes(hint)) continue

    const structured = lower.match(
      new RegExp(
        `\\b${hint.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\s+block\\s*\\d+)?(?:\\s+phase\\s*\\d+)?`,
        'i',
      ),
    )
    if (structured?.[0]) {
      return structured[0].replace(/\s+/g, ' ').trim()
    }
    return hint
  }

  // Drop lone "block" / "phase" / "sector" / "town" / "scheme" / "enclave" leftovers
  leftover = leftover
    .replace(/\b(?:block|phase|sector|town|scheme|enclave)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const tokens = leftover.split(/\s+/).filter(Boolean)
  // Free-text area only if it looks like a place name (4+ chars), not crumbs like "mai"/"ho"
  const meaningful = tokens.filter((token) => token.length >= 4)
  if (
    meaningful.length > 0 &&
    leftover.toLowerCase() !== String(propertyType || '').toLowerCase()
  ) {
    return meaningful.join(' ').slice(0, 60)
  }
  return ''
}

/**
 * @param {string} query
 * @returns {{
 *   purpose: 'buy'|'rent',
 *   city: string,
 *   area: string,
 *   propertyType: string,
 *   budget: number,
 *   maxPrice: number,
 *   beds: number|null,
 *   baths: number|null,
 *   keyword: string,
 *   query: string,
 *   source: 'ask',
 * }}
 */
export function parseSearchIntent(query) {
  const text = String(query || '').trim()
  const purpose = detectPurpose(text) === 'rent' ? 'rent' : 'buy'
  const city = detectCity(text)
  const propertyType = detectPropertyType(text)
  const budget = detectBudget(text, purpose)
  const beds = detectBeds(text)
  const baths = detectBaths(text)
  const area = detectArea(text, city, propertyType)

  return {
    purpose,
    city,
    area,
    propertyType,
    budget,
    maxPrice: budget,
    beds,
    baths,
    keyword: area,
    query: text,
    source: 'ask',
  }
}

export const ASK_MAKAN_EXAMPLES = [
  'ghar acha ho hyderabad mai ho',
  'Lahore mein 3 bed house under 2 crore',
  'Karachi DHA flat for rent under 1 lac',
  'Islamabad residential plot buy',
]
