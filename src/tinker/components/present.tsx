import { type CSSProperties, type ReactNode, useId } from 'react'
import { api } from '../api'
import '../css/present.css'
import { Badge, EmptyState, Progress } from './library'

export type Series = 1 | 2 | 3 | 4 | 5 | 6

export interface SimpleColumn {
  id: string
  label: string
  align?: 'left' | 'center' | 'right'
  numeric?: boolean
}

export interface SimpleRow {
  id: string
  cells: Readonly<Record<string, string>>
}

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i

function finite(value: number): number {
  return Number.isFinite(value) ? value : 0
}

function seriesOf(index: number, series?: Series): Series {
  if (series) return series
  return ((index % 6) + 1) as Series
}

function paint(color: string | undefined): CSSProperties | undefined {
  if (!color || !HEX.test(color.trim())) return undefined
  return { '--tl-bar': color.trim() } as CSSProperties
}

function fillOf(value: number, total: number): string {
  if (!(total > 0) || !(value > 0)) return '0%'
  const pct = Math.min(100, (value / total) * 100)
  return `${Math.round(pct * 100) / 100}%`
}

function shownPercent(value: number, total: number): string {
  if (!(total > 0) || !(value > 0)) return '0%'
  return `${Math.round((value / total) * 100)}%`
}

function denominator(scale: BreakdownScale, values: readonly number[], total?: number): number {
  const positive = values.filter((value) => value > 0)
  if (scale === 'max') return positive.length > 0 ? Math.max(...positive) : 0
  if (total !== undefined) return Math.max(total, 0)
  return positive.reduce((sum, value) => sum + value, 0)
}

function chartMax(peak: number): number {
  if (!(peak > 0)) return 1
  const padded = peak * 1.05
  const exp = Math.floor(Math.log10(padded))
  const base = 10 ** exp
  const scaled = padded / base
  const steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]
  const nice = steps.find((step) => step >= scaled) ?? 10
  return nice * base
}

function alignOf(column: SimpleColumn): 'left' | 'center' | 'right' {
  return column.align ?? (column.numeric ? 'right' : 'left')
}

function cellAttrs(column: SimpleColumn): { 'data-align': 'left' | 'center' | 'right'; 'data-numeric'?: '' } {
  return {
    'data-align': alignOf(column),
    'data-numeric': column.numeric ? '' : undefined,
  }
}

export function SimpleTable({
  caption,
  columns,
  rows,
  footer = [],
  compact = false,
  dividers = true,
  emptyTitle = 'Nothing to show.',
  emptyDetail,
}: {
  caption: string
  columns: readonly SimpleColumn[]
  rows: readonly SimpleRow[]
  footer?: readonly SimpleRow[]
  compact?: boolean
  dividers?: boolean
  emptyTitle?: string
  emptyDetail?: string
}) {
  const span = Math.max(columns.length, 1)
  return (
    <div className="tl-stable-scroll">
      <table className="tl-stable" data-compact={compact ? '' : undefined} data-dividers={dividers ? undefined : 'off'}>
        <caption className="tl-sr-only">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.id} scope="col" {...cellAttrs(column)}>
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={span}>
                <EmptyState title={emptyTitle} detail={emptyDetail} />
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id}>
                {columns.map((column) => (
                  <td key={column.id} {...cellAttrs(column)}>
                    {row.cells[column.id] ?? ''}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
        {footer.length > 0 && (
          <tfoot>
            {footer.map((row) => (
              <tr key={row.id}>
                {columns.map((column, index) => {
                  const text = row.cells[column.id] ?? ''
                  return index === 0 ? (
                    <th key={column.id} scope="row" {...cellAttrs(column)}>
                      {text}
                    </th>
                  ) : (
                    <td key={column.id} {...cellAttrs(column)}>
                      {text}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tfoot>
        )}
      </table>
    </div>
  )
}

export interface BreakdownItem {
  id: string
  label: string
  value: number
  display?: string
  detail?: string
  series?: Series
  color?: string
}

export type BreakdownScale = 'max' | 'total'

export function BreakdownList({
  label,
  items,
  scale = 'max',
  total,
  percent = false,
}: {
  label: string
  items: readonly BreakdownItem[]
  scale?: BreakdownScale
  total?: number
  percent?: boolean
}) {
  const values = items.map((item) => finite(item.value))
  const whole = denominator(scale, values, total)
  return (
    <ul className="tl-breakdown" aria-label={label}>
      {items.map((item, index) => {
        const value = finite(item.value)
        const width = fillOf(value, whole)
        const shown = item.display ?? api.format.number(value)
        return (
          <li key={item.id}>
            <div className="tl-breakdown-head">
              <span className="tl-breakdown-label">{item.label}</span>
              <span className="tl-breakdown-value">
                {shown}
                {percent && <span className="tl-breakdown-pct">{shownPercent(value, whole)}</span>}
              </span>
            </div>
            <div className="tl-breakdown-track" aria-hidden="true">
              <span
                className="tl-breakdown-fill tl-series"
                data-series={seriesOf(index, item.series)}
                style={{ '--tl-fill': width, ...paint(item.color) } as CSSProperties}
              />
            </div>
            {item.detail ? <p className="tl-help tl-breakdown-detail">{item.detail}</p> : null}
          </li>
        )
      })}
    </ul>
  )
}

export interface DistributionSegment {
  id: string
  label: string
  value: number
  display?: string
  series?: Series
  color?: string
}

export function DistributionBar({
  label,
  segments,
  percent = false,
  showTotal = false,
}: {
  label: string
  segments: readonly DistributionSegment[]
  percent?: boolean
  showTotal?: boolean
}) {
  // A negative value is omitted. It has no share of the whole.
  const kept = segments
    .map((segment, index) => ({ segment, index, value: finite(segment.value) }))
    .filter((item) => item.value >= 0)
  const whole = kept.reduce((sum, item) => sum + item.value, 0)
  return (
    <div className="tl-dist">
      <div className="tl-dist-bar" aria-hidden="true">
        {kept.map((item) => (
          <span
            key={item.segment.id}
            className="tl-dist-seg tl-series"
            data-series={seriesOf(item.index, item.segment.series)}
            style={{ '--tl-fill': fillOf(item.value, whole), ...paint(item.segment.color) } as CSSProperties}
          />
        ))}
      </div>
      <ul className="tl-dist-legend" aria-label={label}>
        {kept.map((item) => {
          const shown = item.segment.display ?? api.format.number(item.value)
          return (
            <li key={item.segment.id}>
              <span
                className="tl-dist-dot tl-series"
                data-series={seriesOf(item.index, item.segment.series)}
                style={paint(item.segment.color)}
              />
              <span className="tl-dist-name">{item.segment.label}</span>
              <span className="tl-dist-value">
                {shown}
                {percent ? ` (${shownPercent(item.value, whole)})` : ''}
              </span>
            </li>
          )
        })}
      </ul>
      {showTotal ? (
        <div className="tl-dist-total">
          <span>Total</span>
          <span>{api.format.number(whole)}</span>
        </div>
      ) : null}
    </div>
  )
}

export type ProgressPhase = 'idle' | 'active' | 'done' | 'failed'

function resolvePhase(state: ProgressPhase | undefined, value: number, max: number): ProgressPhase {
  if (state) return state
  if (!(max > 0) || value <= 0) return 'idle'
  if (value >= max) return 'done'
  return 'active'
}

export function ProgressSummary({
  title,
  value,
  max,
  detail,
  badge,
  state,
  note,
}: {
  title: string
  value: number
  max: number
  detail?: string
  badge?: string
  state?: ProgressPhase
  note?: string
}) {
  const phase = resolvePhase(state, finite(value), finite(max))
  const tone = phase === 'failed' ? 'danger' : phase === 'done' ? 'success' : undefined
  const badgeTone = phase === 'failed' ? 'danger' : phase === 'done' ? 'success' : 'neutral'
  return (
    <div className="tl-progress-summary" data-phase={phase}>
      <Progress
        label={title}
        value={finite(value)}
        max={finite(max)}
        detail={detail}
        tone={tone}
        meta={badge ? <Badge tone={badgeTone}>{badge}</Badge> : undefined}
      />
      {note ? <p className="tl-help">{note}</p> : null}
    </div>
  )
}

export interface BarSeries {
  id: string
  label: string
  series?: Series
  color?: string
}

export interface BarGroup {
  id: string
  label: string
  values: Readonly<Record<string, number>>
}

export function BarChart({
  label,
  series,
  groups,
}: {
  label: string
  series: readonly BarSeries[]
  groups: readonly BarGroup[]
}) {
  const titleId = useId()
  const peak = Math.max(0, ...groups.flatMap((group) => series.map((item) => finite(group.values[item.id] ?? 0))))
  const max = chartMax(peak)
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((step) => max * step)
  const width = 640
  const height = 240
  const padTop = 16
  const padRight = 8
  const padBottom = 32
  const padLeft = Math.max(44, 12 + api.format.number(max).length * 8)
  const innerW = width - padLeft - padRight
  const innerH = height - padTop - padBottom
  const groupW = groups.length > 0 ? innerW / groups.length : innerW
  const inset = Math.min(18, groupW * 0.18)
  const slot = Math.max(groupW - inset * 2, 0)
  const gap = series.length > 1 ? 4 : 0
  const barW = series.length > 0 ? Math.max((slot - gap * (series.length - 1)) / series.length, 0) : 0
  const described = groups
    .map((group) =>
      series
        .map((item) => `${group.label} ${item.label} ${api.format.number(finite(group.values[item.id] ?? 0))}`)
        .join(', '),
    )
    .join('. ')

  return (
    <figure className="tl-chart">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-labelledby={titleId}>
        <title id={titleId}>{groups.length === 0 ? `${label}. Nothing to show.` : `${label}. ${described}`}</title>
        {ticks.map((tick) => {
          const y = padTop + innerH - (tick / max) * innerH
          return (
            <g key={tick}>
              <line
                className={tick === 0 ? 'tl-chart-axis' : 'tl-chart-grid'}
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
              />
              <text className="tl-chart-label" x={padLeft - 8} y={y} textAnchor="end" dominantBaseline="middle">
                {api.format.number(tick)}
              </text>
            </g>
          )
        })}
        {groups.map((group, groupIndex) => {
          const origin = padLeft + groupIndex * groupW
          return (
            <g key={group.id}>
              {series.map((item, seriesIndex) => {
                const value = finite(group.values[item.id] ?? 0)
                const drawn = Math.max(value, 0)
                const barH = (drawn / max) * innerH
                const x = origin + inset + seriesIndex * (barW + gap)
                const y = padTop + innerH - barH
                return (
                  <rect
                    key={item.id}
                    className="tl-chart-bar"
                    data-series={seriesOf(seriesIndex, item.series)}
                    style={paint(item.color)}
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx={3}
                  >
                    <title>{`${group.label} ${item.label} ${api.format.number(value)}`}</title>
                  </rect>
                )
              })}
              <text className="tl-chart-label" x={origin + groupW / 2} y={height - 8} textAnchor="middle">
                {group.label}
              </text>
            </g>
          )
        })}
      </svg>
      {groups.length === 0 ? <p className="tl-help">Nothing to show.</p> : null}
      {series.length > 0 && (
        <ul className="tl-chart-legend">
          {series.map((item, index) => (
            <li key={item.id}>
              <span
                className="tl-dist-dot tl-series"
                data-series={seriesOf(index, item.series)}
                style={paint(item.color)}
              />
              <span className="tl-dist-name">{item.label}</span>
              <span />
            </li>
          ))}
        </ul>
      )}
    </figure>
  )
}

export interface MetricDelta {
  delta: number
  percent: number | null
  direction: 'up' | 'down' | 'flat'
}

export function compareMetric(before: number, after: number): MetricDelta {
  const from = finite(before)
  const to = finite(after)
  const delta = to - from
  const direction = delta === 0 ? 'flat' : delta > 0 ? 'up' : 'down'
  const percent = from === 0 ? (to === 0 ? 0 : null) : (delta / Math.abs(from)) * 100
  return { delta, percent, direction }
}

function metricTone(delta: number, prefer?: 'up' | 'down'): 'success' | 'danger' | undefined {
  if (!prefer || delta === 0) return undefined
  const good = prefer === 'up' ? delta > 0 : delta < 0
  return good ? 'success' : 'danger'
}

export function MetricComparison({
  title,
  before,
  after,
  difference,
  prefer,
  note,
}: {
  title: string
  before: { label: string; display: string; value: number }
  after: { label: string; display: string; value: number }
  difference?: string
  prefer?: 'up' | 'down'
  note?: ReactNode
}) {
  const result = compareMetric(before.value, after.value)
  const amount = difference ?? api.format.number(Math.abs(result.delta))
  const percent = result.percent === null ? '' : ` (${Math.round(Math.abs(result.percent))}%)`
  const line =
    result.direction === 'flat' ? 'No change' : `${result.direction === 'up' ? 'Up' : 'Down'} ${amount}${percent}`
  return (
    <div className="tl-compare">
      <p className="tl-label">{title}</p>
      <div className="tl-compare-grid">
        <div className="tl-compare-figure">
          <span className="tl-help">{before.label}</span>
          <span className="tl-stat-value">{before.display}</span>
        </div>
        <div className="tl-compare-figure">
          <span className="tl-help">{after.label}</span>
          <span className="tl-stat-value">{after.display}</span>
        </div>
      </div>
      <p className="tl-compare-delta" data-tone={metricTone(result.delta, prefer)}>
        {line}
      </p>
      {note ? <p className="tl-help">{note}</p> : null}
    </div>
  )
}
