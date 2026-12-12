export type Format = 'hex' | 'base64' | 'base64url'

const SIZES: Record<Format, (bytes: number) => number> = {
  hex: (n) => n * 2,
  base64: (n) => Math.ceil(n / 3) * 4,
  base64url: (n) => Math.ceil((n * 4) / 3),
}

const safe = (bytes: Uint8Array): Uint8Array => (bytes instanceof Uint8Array ? bytes : new Uint8Array(0))

export function hex(bytes: Uint8Array): string {
  let out = ''
  for (const b of safe(bytes)) out += b.toString(16).padStart(2, '0')
  return out
}

export function base64(bytes: Uint8Array): string {
  let binary = ''
  for (const b of safe(bytes)) binary += String.fromCharCode(b)
  return btoa(binary)
}

export function base64url(bytes: Uint8Array): string {
  return base64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function encodedLength(format: Format, bytes: number): number {
  const size = SIZES[format]
  if (!size || !Number.isFinite(bytes) || bytes < 0) return 0
  return size(Math.floor(bytes))
}
