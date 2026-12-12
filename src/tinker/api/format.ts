const UNITS = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'] as const

export function bytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '0 B'
  let n = value
  let unit = 0
  while (n >= 1024 && unit < UNITS.length - 1) {
    n /= 1024
    unit++
  }
  let rounded = Math.round(n * 10) / 10
  // Rounding can reach the next unit: 1048575 B is 1023.999... KiB, which
  // rounds to 1024 KiB and should read 1 MiB.
  if (rounded >= 1024 && unit < UNITS.length - 1) {
    rounded = Math.round((rounded / 1024) * 10) / 10
    unit++
  }
  return `${rounded} ${UNITS[unit]}`
}

export function duration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 1000) return '0s'
  let seconds = Math.floor(ms / 1000)
  const days = Math.floor(seconds / 86400)
  seconds -= days * 86400
  const hours = Math.floor(seconds / 3600)
  seconds -= hours * 3600
  const minutes = Math.floor(seconds / 60)
  seconds -= minutes * 60

  const parts: string[] = []
  if (days) parts.push(`${days}d`)
  if (hours) parts.push(`${hours}h`)
  if (minutes) parts.push(`${minutes}m`)
  parts.push(`${seconds}s`)
  return parts.join(' ')
}

// Fixed to en-US so the output is the same for every visitor, and because
// hand-rolled grouping renders anything past 1e20 in exponent form.
export function number(value: number, decimals?: number): string {
  if (!Number.isFinite(value)) return '0'
  return value.toLocaleString('en-US', {
    minimumFractionDigits: decimals ?? 0,
    maximumFractionDigits: decimals ?? 20,
  })
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0')

// Always UTC. A tools site that renders a different string per visitor is a
// support problem, and the tools here are for inspecting data, not scheduling.
export function date(input: Date | number): string {
  if (input === null || input === undefined) return ''
  const d = input instanceof Date ? input : new Date(input)
  if (Number.isNaN(d.getTime())) return ''
  return (
    `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`
  )
}
