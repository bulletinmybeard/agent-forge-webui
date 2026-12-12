const str = (s: string): string => (typeof s === 'string' ? s : '')

// Zero-width, directional and soft-hyphen marks. These survive copy-paste and
// are what "hidden AI characters" means in practice. Listed as code points so
// the source stays readable -- a literal zero-width character in a regex is
// invisible to whoever reads this next.
const INVISIBLE_CODE_POINTS = [
  0x00ad, 0x200b, 0x200c, 0x200d, 0x200e, 0x200f, 0x2028, 0x2029, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2060,
  0x2061, 0x2062, 0x2063, 0x2064, 0x2066, 0x2067, 0x2068, 0x2069, 0xfeff,
]

const escapeCp = (cp: number): string => `\\u${cp.toString(16).padStart(4, '0')}`
const charClass = (cps: number[]): string => `[${cps.map(escapeCp).join('')}]`

const INVISIBLE = new RegExp(charClass(INVISIBLE_CODE_POINTS), 'g')
const COMBINING = new RegExp(`[${escapeCp(0x0300)}-${escapeCp(0x036f)}]`, 'g')

const DOUBLE_QUOTES = new RegExp(charClass([0x201c, 0x201d, 0x201e, 0x201f]), 'g')
const SINGLE_QUOTES = new RegExp(charClass([0x2018, 0x2019, 0x201a, 0x201b]), 'g')
const EM_DASH = new RegExp(escapeCp(0x2014), 'g')
const EN_DASH = new RegExp(escapeCp(0x2013), 'g')
const ELLIPSIS = new RegExp(escapeCp(0x2026), 'g')

export type CaseMode = 'upper' | 'lower' | 'title' | 'snake' | 'kebab' | 'camel'

export interface Counts {
  chars: number
  words: number
  lines: number
}

const SURROGATE = new RegExp(`[${escapeCp(0xd800)}-${escapeCp(0xdfff)}]`)

export function counts(input: string): Counts {
  const s = str(input)
  if (s === '') return { chars: 0, words: 0, lines: 0 }
  const trimmed = s.trim()
  return {
    // Array.from is the correct count for astral characters but allocates one
    // array element per character, which is ruinous on a multi-megabyte paste.
    // Without a surrogate anywhere, code units and characters agree.
    chars: SURROGATE.test(s) ? Array.from(s).length : s.length,
    words: trimmed === '' ? 0 : trimmed.split(/\s+/).length,
    lines: s.split('\n').length,
  }
}

// Counting without building the stripped copy, for callers that only want the
// number.
export function countInvisible(input: string): number {
  const s = str(input)
  let found = 0
  INVISIBLE.lastIndex = 0
  while (INVISIBLE.exec(s) !== null) found++
  INVISIBLE.lastIndex = 0
  return found
}

export function stripInvisible(input: string): string {
  return str(input).replace(INVISIBLE, '')
}

export function straightenQuotes(input: string): string {
  return str(input)
    .replace(DOUBLE_QUOTES, '"')
    .replace(SINGLE_QUOTES, "'")
    .replace(EM_DASH, '--')
    .replace(EN_DASH, '-')
    .replace(ELLIPSIS, '...')
}

export function collapse(input: string): string {
  return str(input)
    .replace(/[ \t]+/g, ' ')
    .trim()
}

function words(s: string): string[] {
  return s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
}

export function toCase(input: string, mode: CaseMode): string {
  const s = str(input)
  switch (mode) {
    case 'upper':
      return s.toUpperCase()
    case 'lower':
      return s.toLowerCase()
    case 'title':
      return s.replace(/\b\p{L}/gu, (c) => c.toUpperCase())
    case 'snake':
      return words(s)
        .map((w) => w.toLowerCase())
        .join('_')
    case 'kebab':
      return words(s)
        .map((w) => w.toLowerCase())
        .join('-')
    case 'camel':
      return words(s)
        .map((w, i) => (i === 0 ? w.toLowerCase() : `${w.charAt(0).toUpperCase()}${w.slice(1).toLowerCase()}`))
        .join('')
    default:
      // An unknown mode leaves the text alone rather than returning undefined.
      return s
  }
}

export function slugify(input: string): string {
  return str(input)
    .normalize('NFD')
    .replace(COMBINING, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
