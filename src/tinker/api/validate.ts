const str = (s: string): string => (typeof s === 'string' ? s : '')

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/
const V4 = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/
const V6 =
  /^(([\da-f]{1,4}:){7}[\da-f]{1,4}|([\da-f]{1,4}:){1,7}:|([\da-f]{1,4}:){1,6}:[\da-f]{1,4}|([\da-f]{1,4}:){1,5}(:[\da-f]{1,4}){1,2}|([\da-f]{1,4}:){1,4}(:[\da-f]{1,4}){1,3}|([\da-f]{1,4}:){1,3}(:[\da-f]{1,4}){1,4}|([\da-f]{1,4}:){1,2}(:[\da-f]{1,4}){1,5}|[\da-f]{1,4}:(:[\da-f]{1,4}){1,6}|:((:[\da-f]{1,4}){1,7}|:))$/i

export function email(input: string): boolean {
  return EMAIL.test(str(input))
}

export function url(input: string): boolean {
  const s = str(input)
  if (s === '') return false
  try {
    const parsed = new URL(s)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function ip(input: string): boolean {
  const s = str(input)
  return V4.test(s) || V6.test(s)
}

export function cidr(input: string): boolean {
  const s = str(input)
  const slash = s.lastIndexOf('/')
  if (slash < 1) return false
  const addr = s.slice(0, slash)
  const prefix = s.slice(slash + 1)
  if (!/^\d{1,3}$/.test(prefix)) return false
  const bits = Number(prefix)
  if (V4.test(addr)) return bits <= 32
  if (V6.test(addr)) return bits <= 128
  return false
}
