import { type CSSProperties, type RefObject, useEffect, useId, useRef, useState } from 'react'
import { api } from '../api'
import '../css/data-table.css'

export type DataBadgeTone = 'info' | 'success' | 'redirect' | 'warning' | 'danger'
export type DataKind = 'mono' | 'strong' | 'muted' | 'meta' | 'badge'
export type DataSearch = 'prefix' | 'fuzzy' | 'includes'
export type DataDensity = 'comfortable' | 'compact'

export interface DataColumn<T> {
  id: string
  label: string
  width?: string
  kind?: DataKind
  locked?: boolean
  search?: DataSearch
  wrap?: boolean
  value: (row: T) => string | number
  badge?: (row: T) => { text: string; tone: DataBadgeTone }
}

export interface DataFilter<T> {
  ariaLabel: string
  value: (row: T) => string
  order?: readonly string[]
}

export interface DataTableProps<T> {
  caption: string
  rows: readonly T[]
  columns: readonly DataColumn<T>[]
  rowId: (row: T) => string
  rowLabel?: (row: T) => string
  search?: boolean
  searchLabel?: string
  searchPlaceholder?: string
  searchHint?: string
  filter?: DataFilter<T>
  columnsMenu?: boolean
  dragReorder?: boolean
  selection?: boolean
  pagination?: boolean
  pageSizes?: readonly number[]
  densityToggle?: boolean
  density?: DataDensity
  emptyTitle?: string
  emptyDetail?: string
  download?: { label: string; onClick: () => void }
  onDownloadSelection?: (rows: readonly T[]) => void
}

const DEFAULT_SIZES = [5, 10, 25] as const

interface Scored<T> {
  row: T
  score: number
  hits: number[]
  hitColumn: string | null
}

function useDismiss(open: boolean, onClose: () => void, ref: RefObject<HTMLElement | null>) {
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close.current()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, ref])
}

function subsequence(text: string, query: string): { score: number; hits: number[] } | null {
  const hits: number[] = []
  let index = 0
  for (let at = 0; at < text.length && index < query.length; at++) {
    if (text[at] === query[index]) {
      hits.push(at)
      index += 1
    }
  }
  if (index !== query.length || hits.length === 0) return null
  const end = hits[hits.length - 1]
  const start = hits[0]
  if (end === undefined || start === undefined) return null
  return { score: 3 - Math.min(end - start, 40) / 40, hits }
}

// Prefix on a code column outranks a name hit, which outranks a scattered
// letter match, which outranks a hit that only lives in another column.
function scoreRow<T>(query: string, row: T, columns: readonly DataColumn<T>[]): Scored<T> {
  if (!query) return { row, score: 1, hits: [], hitColumn: null }
  let best: Scored<T> = { row, score: 0, hits: [], hitColumn: null }
  const keep = (next: Scored<T>) => {
    if (next.score > best.score) best = next
  }
  for (const column of columns) {
    if (!column.search) continue
    const text = String(column.value(row)).toLowerCase()
    if (column.search === 'prefix') {
      if (text.startsWith(query)) keep({ row, score: 6, hits: [], hitColumn: null })
      continue
    }
    if (column.search === 'includes') {
      if (text.includes(query)) keep({ row, score: 1, hits: [], hitColumn: null })
      continue
    }
    const at = text.indexOf(query)
    if (at === 0) keep({ row, score: 5, hits: range(at, query.length), hitColumn: column.id })
    else if (at > 0) keep({ row, score: 4, hits: range(at, query.length), hitColumn: column.id })
    else {
      const loose = subsequence(text, query)
      if (loose) keep({ row, score: loose.score, hits: loose.hits, hitColumn: column.id })
    }
  }
  return best
}

function range(start: number, length: number): number[] {
  return Array.from({ length }, (_, index) => start + index)
}

function compare(a: string | number, b: string | number): number {
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b))
}

function compareIds(a: string, b: string): number {
  const left = Number(a)
  const right = Number(b)
  if (Number.isFinite(left) && Number.isFinite(right) && String(left) === a && String(right) === b) return left - right
  return a.localeCompare(b)
}

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function Highlight({ text, hits }: { text: string; hits: readonly number[] }) {
  if (hits.length === 0) return text
  const marked = new Set(hits)
  const parts: { text: string; hit: boolean }[] = []
  for (let index = 0; index < text.length; index++) {
    const hit = marked.has(index)
    const last = parts[parts.length - 1]
    const char = text[index] ?? ''
    if (last && last.hit === hit) last.text += char
    else parts.push({ text: char, hit })
  }
  let offset = 0
  return parts.map((part) => {
    const key = offset
    offset += part.text.length
    return part.hit ? (
      <mark key={key} className="tl-dt-hit">
        {part.text}
      </mark>
    ) : (
      <span key={key}>{part.text}</span>
    )
  })
}

export function DataTable<T>({
  caption,
  rows,
  columns,
  rowId,
  rowLabel,
  search = true,
  searchLabel = 'Search',
  searchPlaceholder = 'Search',
  searchHint,
  filter,
  columnsMenu = true,
  dragReorder = true,
  selection = true,
  pagination = true,
  pageSizes = DEFAULT_SIZES,
  densityToggle = true,
  density: densityDefault = 'comfortable',
  emptyTitle = 'Nothing matches.',
  emptyDetail = 'Try a different search.',
  download,
  onDownloadSelection,
}: DataTableProps<T>) {
  const searchId = useId()
  const pageSizeId = useId()
  const densityId = useId()
  const menuRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [chip, setChip] = useState('all')
  const [sortKey, setSortKey] = useState<string | null>(null)
  const [sortDir, setSortDir] = useState<'asc' | 'desc' | null>(null)
  const [order, setOrder] = useState(() => columns.map((column) => column.id))
  useEffect(() => {
    setOrder((currentOrder) => {
      const ids = columns.map((column) => column.id)
      const next = [
        ...currentOrder.filter((id) => ids.includes(id)),
        ...ids.filter((id) => !currentOrder.includes(id)),
      ]
      return currentOrder.length === next.length && currentOrder.every((id, index) => id === next[index])
        ? currentOrder
        : next
    })
  }, [columns])
  const [hidden, setHidden] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [page, setPage] = useState(0)
  const [perPage, setPerPage] = useState(pageSizes.includes(10) ? 10 : (pageSizes[0] ?? 10))
  const [density, setDensity] = useState<DataDensity>(densityDefault)
  const [menuOpen, setMenuOpen] = useState(false)
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [overKey, setOverKey] = useState<string | null>(null)
  const [copied, setCopied] = useState<'ok' | 'fail' | ''>('')
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const dragRef = useRef<string | null>(null)

  useDismiss(menuOpen, () => setMenuOpen(false), menuRef)
  useEffect(() => () => clearTimeout(copiedTimer.current), [])

  const byId = new Map(columns.map((column) => [column.id, column]))
  const needle = search ? query.trim().toLowerCase() : ''
  const scored = rows.map((row) => scoreRow(needle, row, columns)).filter((entry) => entry.score > 0)
  const activeChip = filter ? chip : 'all'
  let list = scored.filter((entry) => activeChip === 'all' || filter?.value(entry.row) === activeChip)
  if (sortKey && sortDir) {
    const column = byId.get(sortKey)
    const dir = sortDir === 'asc' ? 1 : -1
    list = list.slice().sort((a, b) => (column ? compare(column.value(a.row), column.value(b.row)) * dir : 0))
  } else if (needle) {
    list = list.slice().sort((a, b) => b.score - a.score || compareIds(rowId(a.row), rowId(b.row)))
  }

  const total = list.length
  const pageSize = pagination ? perPage : Math.max(total, 1)
  const pageCount = Math.max(1, Math.ceil(total / pageSize))
  const current = Math.min(page, pageCount - 1)
  const slice = pagination ? list.slice(current * pageSize, current * pageSize + pageSize) : list
  const visible = order.filter((id) => byId.has(id) && !hidden.includes(id))
  const pageIds = slice.map((entry) => rowId(entry.row))
  const pageAll = pageIds.length > 0 && pageIds.every((id) => selected.includes(id))

  const sortBy = (id: string) => {
    // asc -> desc -> off, then the rows fall back to search rank or input order.
    if (sortKey === id && sortDir === 'asc') {
      setSortDir('desc')
    } else if (sortKey === id && sortDir === 'desc') {
      setSortKey(null)
      setSortDir(null)
    } else {
      setSortKey(id)
      setSortDir('asc')
    }
    setPage(0)
  }

  const move = (from: string | null, to: string) => {
    if (!from || from === to) return
    const next = order.filter((id) => id !== from)
    const index = next.indexOf(to)
    if (index < 0) return
    next.splice(index, 0, from)
    setOrder(next)
    setDragKey(null)
    setOverKey(null)
    dragRef.current = null
  }

  const nudge = (id: string, delta: number) => {
    const next = order.slice()
    const index = next.indexOf(id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= next.length) return
    const swapped = next[target]
    if (swapped === undefined) return
    next[index] = swapped
    next[target] = id
    setOrder(next)
  }

  const toggleColumn = (id: string) => {
    const column = byId.get(id)
    if (!column || column.locked) return
    setHidden((currentHidden) =>
      currentHidden.includes(id) ? currentHidden.filter((item) => item !== id) : [...currentHidden, id],
    )
  }

  const toggleRow = (id: string) => {
    setSelected((currentSelected) =>
      currentSelected.includes(id) ? currentSelected.filter((item) => item !== id) : [...currentSelected, id],
    )
  }

  const togglePage = () => {
    setSelected((currentSelected) =>
      pageAll
        ? currentSelected.filter((id) => !pageIds.includes(id))
        : [...currentSelected, ...pageIds.filter((id) => !currentSelected.includes(id))],
    )
  }

  const copyCsv = async () => {
    const chosen = new Set(selected)
    const picked = rows.filter((row) => chosen.has(rowId(row)))
    const head = visible.map((id) => csvCell(byId.get(id)?.label ?? id)).join(',')
    const body = picked.map((row) => visible.map((id) => csvCell(byId.get(id)?.value(row) ?? '')).join(',')).join('\n')
    const ok = await api.clipboard.copy(`${head}\n${body}`)
    setCopied(ok ? 'ok' : 'fail')
    clearTimeout(copiedTimer.current)
    copiedTimer.current = setTimeout(() => setCopied(''), 1500)
  }

  const chipOrder = filter ? (filter.order ?? [...new Set(rows.map((row) => filter.value(row)))]) : []
  const chips = ['all', ...chipOrder]
  const sortColumn = sortKey ? byId.get(sortKey) : undefined
  const captionText =
    sortColumn && sortDir
      ? `${caption}, sorted by ${sortColumn.label} ${sortDir === 'asc' ? 'ascending' : 'descending'}`
      : caption
  const hints = [
    dragReorder ? 'Drag a column header to reorder.' : '',
    'Click a header to sort: ascending, descending, off.',
    search ? (searchHint ?? 'Search matches letters in order.') : '',
  ].filter(Boolean)
  const copyLabel = copied === 'ok' ? 'Copied' : copied === 'fail' ? 'Copy failed' : 'Copy selected'
  const from = total === 0 ? 0 : current * pageSize + 1
  const to = total === 0 ? 0 : Math.min(total, current * pageSize + pageSize)

  return (
    <section className="tl-dt" aria-label={caption} data-density={density === 'compact' ? 'compact' : undefined}>
      <div className="tl-dt-bar">
        <div className="tl-dt-tools">
          {search && (
            <>
              <label className="tl-sr-only" htmlFor={searchId}>
                {searchLabel}
              </label>
              <div className="tl-dt-search">
                <SearchIcon />
                <input
                  id={searchId}
                  type="search"
                  autoComplete="off"
                  value={query}
                  placeholder={searchPlaceholder}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setPage(0)
                  }}
                />
                {query.length > 0 && (
                  <button
                    type="button"
                    className="tl-dt-clear"
                    title="Clear the search"
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery('')
                      setPage(0)
                    }}
                  >
                    <CloseIcon />
                  </button>
                )}
              </div>
            </>
          )}
          {filter && (
            <nav className="tl-dt-filters" aria-label={filter.ariaLabel}>
              {chips.map((name) => {
                const count =
                  name === 'all' ? scored.length : scored.filter((entry) => filter.value(entry.row) === name).length
                return (
                  <button
                    key={name}
                    type="button"
                    className="tl-dt-filter"
                    aria-pressed={activeChip === name}
                    title={name === 'all' ? 'Show every row' : `Show ${name} rows`}
                    onClick={() => {
                      setChip(name)
                      setPage(0)
                    }}
                  >
                    #{name} <span className="tl-dt-filter-count">({count})</span>
                  </button>
                )
              })}
            </nav>
          )}
        </div>

        <div className="tl-dt-actions" ref={menuRef}>
          {densityToggle && (
            <div className="tl-dt-density" role="radiogroup" aria-label="Row density">
              <DensityButton
                name={densityId}
                label="Comfortable rows"
                checked={density === 'comfortable'}
                compact={false}
                onPick={() => setDensity('comfortable')}
              />
              <DensityButton
                name={densityId}
                label="Compact rows"
                checked={density === 'compact'}
                compact
                onPick={() => setDensity('compact')}
              />
            </div>
          )}
          {download && (
            <button type="button" className="tl-dt-btn" onClick={download.onClick}>
              {download.label}
            </button>
          )}
          {columnsMenu && (
            <>
              <button
                type="button"
                className="tl-dt-btn"
                title="Show, hide, and reorder columns"
                aria-haspopup="dialog"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((open) => !open)}
              >
                <ColumnsIcon />
                Columns
                <span className="tl-dt-count">
                  {visible.length}/{order.length}
                </span>
              </button>
              {menuOpen && (
                <div className="tl-dt-menu" role="dialog" aria-label="Columns">
                  <span className="tl-dt-menu-label">Show, hide and reorder</span>
                  {order.map((id, index) => {
                    const column = byId.get(id)
                    if (!column) return null
                    return (
                      <div className="tl-dt-menu-row" key={id}>
                        <label>
                          <input
                            type="checkbox"
                            checked={!hidden.includes(id)}
                            disabled={column.locked}
                            onChange={() => toggleColumn(id)}
                          />
                          {column.label}
                        </label>
                        <button
                          type="button"
                          className="tl-dt-nudge"
                          title={`Move ${column.label} up`}
                          aria-label={`Move ${column.label} up`}
                          disabled={index === 0}
                          onClick={() => nudge(id, -1)}
                        >
                          <Chevron dir="up" />
                        </button>
                        <button
                          type="button"
                          className="tl-dt-nudge"
                          title={`Move ${column.label} down`}
                          aria-label={`Move ${column.label} down`}
                          disabled={index === order.length - 1}
                          onClick={() => nudge(id, 1)}
                        >
                          <Chevron dir="down" />
                        </button>
                      </div>
                    )
                  })}
                  <div className="tl-dt-menu-rule" />
                  <button
                    type="button"
                    className="tl-dt-reset"
                    onClick={() => {
                      setOrder(columns.map((column) => column.id))
                      setHidden([])
                    }}
                  >
                    Reset columns
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {selection && selected.length > 0 && (
        <section className="tl-dt-bulk" aria-label="Selection actions">
          <span>
            <strong>{selected.length}</strong> selected
          </span>
          <div className="tl-dt-bulk-actions">
            <button type="button" className="tl-dt-btn" onClick={copyCsv}>
              {copyLabel}
            </button>
            {onDownloadSelection && (
              <button
                type="button"
                className="tl-dt-btn"
                onClick={() => {
                  const chosen = new Set(selected)
                  onDownloadSelection(rows.filter((row) => chosen.has(rowId(row))))
                }}
              >
                Download selected
              </button>
            )}
            <button
              type="button"
              className="tl-dt-btn"
              data-bare
              title="Clear the selection"
              onClick={() => setSelected([])}
            >
              Clear
            </button>
          </div>
        </section>
      )}

      <div className="tl-dt-frame">
        <div className="tl-dt-scroll">
          <table>
            <caption className="tl-sr-only">{captionText}</caption>
            <thead>
              <tr>
                {selection && (
                  <th scope="col" data-select>
                    <input
                      type="checkbox"
                      title="Select all rows on this page"
                      aria-label="Select all rows on this page"
                      checked={pageAll}
                      onChange={togglePage}
                    />
                  </th>
                )}
                {visible.map((id) => {
                  const column = byId.get(id)
                  if (!column) return null
                  const active = sortKey === id && sortDir != null
                  return (
                    <th
                      key={id}
                      scope="col"
                      aria-sort={active ? (sortDir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      draggable={dragReorder}
                      data-over={dragReorder && overKey === id && dragKey != null && dragKey !== id ? '' : undefined}
                      data-dragging={dragKey === id ? '' : undefined}
                      style={{ '--tl-col': column.width ?? 'auto' } as CSSProperties}
                      onDragStart={(event) => {
                        if (!dragReorder) return
                        dragRef.current = id
                        try {
                          event.dataTransfer.effectAllowed = 'move'
                          event.dataTransfer.setData('text/plain', id)
                        } catch {
                          // Some environments refuse setData outside a real drag.
                        }
                        setDragKey(id)
                      }}
                      onDragOver={(event) => {
                        if (!dragReorder || !dragRef.current) return
                        event.preventDefault()
                        if (overKey !== id) setOverKey(id)
                      }}
                      onDrop={(event) => {
                        if (!dragReorder) return
                        event.preventDefault()
                        let from = dragRef.current
                        try {
                          from = event.dataTransfer.getData('text/plain') || from
                        } catch {
                          // Fall back to the key captured on drag start.
                        }
                        move(from, id)
                      }}
                      onDragEnd={() => {
                        dragRef.current = null
                        setDragKey(null)
                        setOverKey(null)
                      }}
                    >
                      <span className="tl-dt-head">
                        {dragReorder && (
                          <span className="tl-dt-grip" aria-hidden="true" title="Drag to reorder">
                            <GripIcon />
                          </span>
                        )}
                        <button
                          type="button"
                          className="tl-dt-sort"
                          title={`Sort by ${column.label}`}
                          data-active={active ? '' : undefined}
                          onClick={() => sortBy(id)}
                        >
                          {column.label}
                          <span className="tl-dt-sort-icon">
                            <SortIcon dir={active ? sortDir : null} />
                          </span>
                        </button>
                      </span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {slice.length === 0 ? (
                <tr>
                  <td className="tl-dt-empty" colSpan={visible.length + (selection ? 1 : 0)}>
                    <span>
                      <strong>{emptyTitle}</strong>
                      <em>{emptyDetail}</em>
                      <button
                        type="button"
                        className="tl-dt-btn"
                        onClick={() => {
                          setQuery('')
                          setChip('all')
                          setPage(0)
                        }}
                      >
                        Reset search and filters
                      </button>
                    </span>
                  </td>
                </tr>
              ) : (
                slice.map((entry) => {
                  const id = rowId(entry.row)
                  const label = rowLabel?.(entry.row) ?? id
                  return (
                    <tr key={id} data-selected={selected.includes(id) ? '' : undefined}>
                      {selection && (
                        <td data-select>
                          <input
                            type="checkbox"
                            title={`Select ${label}`}
                            aria-label={`Select ${label}`}
                            checked={selected.includes(id)}
                            onChange={() => toggleRow(id)}
                          />
                        </td>
                      )}
                      {visible.map((columnId) => {
                        const column = byId.get(columnId)
                        if (!column) return null
                        const hits = entry.hitColumn === column.id ? entry.hits : []
                        return (
                          <td
                            key={columnId}
                            data-wrap={column.wrap || column.kind === 'muted' ? '' : undefined}
                            style={{ '--tl-col': column.width ?? 'auto' } as CSSProperties}
                          >
                            <Cell column={column} row={entry.row} hits={hits} />
                          </td>
                        )
                      })}
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        {pagination && (
          <div className="tl-dt-pager">
            <div className="tl-dt-pagesize">
              <label htmlFor={pageSizeId}>Rows per page</label>
              <span className="tl-dt-pagesize-wrap">
                <select
                  id={pageSizeId}
                  value={String(perPage)}
                  onChange={(event) => {
                    setPerPage(Number.parseInt(event.target.value, 10) || pageSizes[0] || 10)
                    setPage(0)
                  }}
                >
                  {pageSizes.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
                <Chevron dir="down" />
              </span>
            </div>
            <div className="tl-dt-range">
              <span className="tl-dt-range-label" aria-live="polite">
                {total === 0 ? '0 of 0' : `${from}–${to} of ${total}`}
              </span>
              <div className="tl-dt-turn">
                <button
                  type="button"
                  className="tl-dt-btn"
                  data-icon
                  title="Previous page"
                  aria-label="Previous page"
                  disabled={current === 0}
                  onClick={() => setPage(Math.max(0, current - 1))}
                >
                  <Chevron dir="left" />
                </button>
                <button
                  type="button"
                  className="tl-dt-btn"
                  data-icon
                  title="Next page"
                  aria-label="Next page"
                  disabled={current >= pageCount - 1}
                  onClick={() => setPage(Math.min(pageCount - 1, current + 1))}
                >
                  <Chevron dir="right" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <p className="tl-dt-hint">{hints.join(' ')}</p>
    </section>
  )
}

function Cell<T>({ column, row, hits }: { column: DataColumn<T>; row: T; hits: readonly number[] }) {
  if (column.kind === 'badge' && column.badge) {
    const badge = column.badge(row)
    return (
      <span className="tl-dt-badge" data-tone={badge.tone}>
        {badge.text}
      </span>
    )
  }
  const text = String(column.value(row))
  if (column.kind === 'mono') return <span className="tl-dt-mono">{text}</span>
  if (column.kind === 'meta') return <span className="tl-dt-meta">{text}</span>
  if (column.kind === 'muted') return <span className="tl-dt-muted">{text}</span>
  return (
    <span className="tl-dt-strong">
      <Highlight text={text} hits={hits} />
    </span>
  )
}

function DensityButton({
  name,
  label,
  checked,
  compact,
  onPick,
}: {
  name: string
  label: string
  checked: boolean
  compact: boolean
  onPick: () => void
}) {
  return (
    <label title={label}>
      <input type="radio" name={name} checked={checked} aria-label={label} onChange={onPick} />
      {compact ? <CompactIcon /> : <ComfortIcon />}
    </label>
  )
}

function SearchIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  )
}

function ColumnsIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M9 4v16M15 4v16" />
    </svg>
  )
}

function GripIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="9" cy="6" r="1.8" />
      <circle cx="15" cy="6" r="1.8" />
      <circle cx="9" cy="12" r="1.8" />
      <circle cx="15" cy="12" r="1.8" />
      <circle cx="9" cy="18" r="1.8" />
      <circle cx="15" cy="18" r="1.8" />
    </svg>
  )
}

function ComfortIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  )
}

function CompactIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M4 5h16M4 9.7h16M4 14.3h16M4 19h16" />
    </svg>
  )
}

function Chevron({ dir }: { dir: 'up' | 'down' | 'left' | 'right' }) {
  const path = {
    up: 'm6 15 6-6 6 6',
    down: 'm6 9 6 6 6-6',
    left: 'm15 6-6 6 6 6',
    right: 'm9 6 6 6-6 6',
  }[dir]
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

function SortIcon({ dir }: { dir: 'asc' | 'desc' | null }) {
  const path =
    dir === 'asc' ? 'M12 19V5M6 11l6-6 6 6' : dir === 'desc' ? 'M12 5v14M6 13l6 6 6-6' : 'm7 9 5-5 5 5M7 15l5 5 5-5'
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}
