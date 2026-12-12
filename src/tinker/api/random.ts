// Everything here draws from the platform CSPRNG. A tool reaching for
// Math.random to make a token is a realistic and serious bug, so the correct
// primitive is the easy one to reach.

// getRandomValues refuses more than 65536 bytes per call, so longer requests
// are filled a chunk at a time.
const MAX_CHUNK = 65536

export function bytes(length: number): Uint8Array {
  const size = Number.isFinite(length) ? Math.max(0, Math.floor(length)) : 0
  const out = new Uint8Array(size)
  for (let offset = 0; offset < size; offset += MAX_CHUNK) {
    crypto.getRandomValues(out.subarray(offset, Math.min(offset + MAX_CHUNK, size)))
  }
  return out
}

function hex(b: Uint8Array): string {
  let out = ''
  for (const byte of b) out += byte.toString(16).padStart(2, '0')
  return out
}

function format(b: Uint8Array): string {
  const h = hex(b)
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`
}

export function uuid(version: 4 | 7 = 4): string {
  // An unsupported version would otherwise be written straight into the
  // version nibble, producing a well-formed but meaningless UUID.
  const v = version === 7 ? 7 : 4
  const b = bytes(16)
  if (v === 7) {
    const ms = Date.now()
    // 48-bit big-endian timestamp, so hex order matches creation order.
    b[0] = (ms / 2 ** 40) & 0xff
    b[1] = (ms / 2 ** 32) & 0xff
    b[2] = (ms / 2 ** 24) & 0xff
    b[3] = (ms / 2 ** 16) & 0xff
    b[4] = (ms / 2 ** 8) & 0xff
    b[5] = ms & 0xff
  }
  b[6] = ((b[6] ?? 0) & 0x0f) | (v << 4)
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80
  return format(b)
}

export function pick<T>(items: readonly T[]): T | undefined {
  if (!Array.isArray(items) || items.length === 0) return undefined
  return items[randomIndex(items.length)]
}

export function shuffle<T>(items: readonly T[]): T[] {
  if (!Array.isArray(items)) return []
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomIndex(i + 1)
    const left = out[i]
    const right = out[j]
    if (left === undefined || right === undefined) continue
    out[i] = right
    out[j] = left
  }
  return out
}

// Rejection sampling, so the result is uniform rather than modulo-biased.
function randomIndex(bound: number): number {
  const limit = Math.floor(0x100000000 / bound) * bound
  const buf = new Uint32Array(1)
  let value: number
  do {
    crypto.getRandomValues(buf)
    value = buf[0] ?? 0
  } while (value >= limit)
  return value % bound
}
