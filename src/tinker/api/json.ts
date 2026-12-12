type Json = null | boolean | number | string | Json[] | { [key: string]: Json }

function parse(input: string): { ok: true; value: Json } | { ok: false } {
  if (typeof input !== 'string') return { ok: false }
  try {
    return { ok: true, value: JSON.parse(input) as Json }
  } catch {
    return { ok: false }
  }
}

export function isValid(input: string): boolean {
  return parse(input).ok
}

export function format(input: string, indent = 2): string | null {
  const parsed = parse(input)
  return parsed.ok ? JSON.stringify(parsed.value, null, indent) : null
}

export function minify(input: string): string | null {
  const parsed = parse(input)
  return parsed.ok ? JSON.stringify(parsed.value) : null
}

function sortValue(value: Json): Json {
  if (Array.isArray(value)) return value.map(sortValue)
  if (value !== null && typeof value === 'object') {
    const out: { [key: string]: Json } = {}
    for (const key of Object.keys(value).sort()) {
      const child = value[key]
      if (child !== undefined) out[key] = sortValue(child)
    }
    return out
  }
  return value
}

export function sortKeys(input: string, indent = 2): string | null {
  const parsed = parse(input)
  return parsed.ok ? JSON.stringify(sortValue(parsed.value), null, indent) : null
}

const NEEDS_QUOTING = /[",\r\n]/

function csvField(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value)
  return NEEDS_QUOTING.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function toCsv(rows: readonly Record<string, unknown>[]): string {
  if (!Array.isArray(rows) || rows.length === 0) return ''
  const columns: string[] = []
  for (const row of rows) {
    for (const key of Object.keys(row)) if (!columns.includes(key)) columns.push(key)
  }
  const lines = [columns.map(csvField).join(',')]
  for (const row of rows) lines.push(columns.map((c) => csvField(row[c])).join(','))
  return lines.join('\r\n')
}

export function fromCsv(input: string): Record<string, string>[] {
  if (typeof input !== 'string' || input.trim() === '') return []
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let i = 0; i < input.length; i++) {
    const c = input[i] ?? ''
    if (quoted) {
      if (c === '"' && input[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') {
        quoted = false
      } else {
        field += c
      }
      continue
    }
    if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && input[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  row.push(field)
  rows.push(row)

  const [rawHeader, ...body] = rows
  if (!rawHeader) return []

  // Duplicate headers would otherwise silently lose a column.
  const seen = new Set<string>()
  const reserved = new Set(rawHeader)
  const header = rawHeader.map((name) => {
    let next = name
    let count = 2
    while (seen.has(next) || (next !== name && reserved.has(next))) next = `${name}_${count++}`
    seen.add(next)
    return next
  })

  return (
    body
      // Only the empty row a trailing newline leaves behind is dropped. A row of
      // genuinely empty fields is data.
      .filter(
        (cells, index) =>
          !(/[\r\n]$/.test(input) && index === body.length - 1 && cells.length === 1 && cells[0] === ''),
      )
      .map((cells) => {
        const out: Record<string, string> = {}
        cells.forEach((cell, i) => {
          // Cells past the header width keep their value under a generated key
          // rather than being thrown away.
          let key = header[i] ?? `column_${i + 1}`
          if (header[i] === undefined) {
            let suffix = 2
            while (header.includes(key) || Object.prototype.hasOwnProperty.call(out, key)) {
              key = `column_${i + 1}_${suffix++}`
            }
          }
          out[key] = cell
        })
        for (const name of header) if (!(name in out)) out[name] = ''
        return out
      })
  )
}
