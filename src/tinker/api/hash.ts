// WebCrypto digests are async, which is why the tool contract allows promises.

const encoder = new TextEncoder()

function toBytes(input: string | Uint8Array): Uint8Array {
  if (typeof input === 'string') return encoder.encode(input)
  return input instanceof Uint8Array ? input : new Uint8Array(0)
}

async function digest(algorithm: string, input: string | Uint8Array): Promise<string> {
  const buffer = await crypto.subtle.digest(algorithm, toBytes(input) as BufferSource)
  let out = ''
  for (const byte of new Uint8Array(buffer)) out += byte.toString(16).padStart(2, '0')
  return out
}

export const sha1 = (input: string | Uint8Array): Promise<string> => digest('SHA-1', input)
export const sha256 = (input: string | Uint8Array): Promise<string> => digest('SHA-256', input)
export const sha512 = (input: string | Uint8Array): Promise<string> => digest('SHA-512', input)

const TABLE = (() => {
  const table = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[i] = c >>> 0
  }
  return table
})()

export function crc32(input: string | Uint8Array): number {
  const data = toBytes(input)
  let crc = 0xffffffff
  for (const byte of data) crc = (TABLE[(crc ^ byte) & 0xff] ?? 0) ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}
