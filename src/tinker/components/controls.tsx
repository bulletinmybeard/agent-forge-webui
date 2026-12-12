import { type ButtonHTMLAttributes, type CSSProperties, type ReactNode, useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { Icon } from './icons'
import { Field } from './layout'

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n))

type ButtonVariant = 'default' | 'primary' | 'secondary' | 'ghost' | 'danger'

export type ControlSize = 'sm' | 'md' | 'lg'

export function Button({
  children,
  variant = 'default',
  size = 'md',
  icon,
  iconPosition = 'start',
  ...rest
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'type'> & {
  children?: ReactNode
  variant?: ButtonVariant
  size?: ControlSize
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
}) {
  const iconOnly = icon != null && (children === undefined || children === null || children === false)
  return (
    <button
      type="button"
      className="tl-btn"
      data-variant={variant}
      data-size={size}
      data-icon-only={iconOnly ? '' : undefined}
      {...rest}
    >
      {iconPosition === 'start' && icon}
      {children}
      {iconPosition === 'end' && icon}
    </button>
  )
}

export function ButtonGroup({ joined = false, children }: { joined?: boolean; children: ReactNode }) {
  return (
    <div className="tl-btn-group" data-joined={joined ? '' : undefined} role={joined ? 'group' : undefined}>
      {children}
    </div>
  )
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  help,
  meta,
  readOnly = false,
  tall = false,
  lines = false,
  errorLine,
  markLine,
  reveal = 0,
}: {
  label: string
  value: string
  onChange?: (value: string) => void
  placeholder?: string
  help?: string
  meta?: ReactNode
  readOnly?: boolean
  tall?: boolean
  /** Line-number gutter. Off by default; it must not grow the field. */
  lines?: boolean
  errorLine?: number
  /** Highlight a line without treating it as an error. Ignored when errorLine is set. */
  markLine?: number
  reveal?: number
}) {
  const area = useRef<HTMLTextAreaElement>(null)
  const wrap = useRef<HTMLDivElement>(null)
  const band = errorLine && errorLine > 0 ? errorLine : markLine && markLine > 0 ? markLine : 0
  const tone = errorLine && errorLine > 0 ? 'bad' : 'mark'
  const marked = band > 0

  const syncScroll = () => {
    const box = area.current
    const frame = wrap.current
    if (!box || !frame || frame.classList.contains('tl-textarea-slot')) return
    const style = getComputedStyle(box)
    frame.style.setProperty('--tl-line', `${Number.parseFloat(style.lineHeight)}px`)
    frame.style.setProperty('--tl-pad', `${Number.parseFloat(style.paddingTop)}px`)
    frame.style.setProperty('--tl-scroll', `${box.scrollTop}px`)
  }

  // reveal is a click counter. The line number often stays the same.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reveal retriggers the scroll
  useEffect(() => {
    const box = area.current
    const frame = wrap.current
    if (!box || !frame || !marked) return
    const style = getComputedStyle(box)
    const lineHeight = Number.parseFloat(style.lineHeight)
    const padTop = Number.parseFloat(style.paddingTop)
    frame.style.setProperty('--tl-line', `${lineHeight}px`)
    frame.style.setProperty('--tl-pad', `${padTop}px`)
    frame.style.setProperty('--tl-bad-line', String(band))
    const top = padTop + (band - 1) * lineHeight
    box.scrollTop = Math.max(0, top - box.clientHeight / 3)
    frame.style.setProperty('--tl-scroll', `${box.scrollTop}px`)
  }, [band, marked, reveal])

  return (
    <Field label={label} help={help} meta={meta}>
      {(id) => (
        // The slot stays mounted. Swapping in the error frame used to replace
        // the textarea and drop the caret.
        <div
          ref={wrap}
          className={marked ? 'tl-textarea-wrap' : 'tl-textarea-slot'}
          data-tall={tall ? '' : undefined}
          data-lines={lines ? '' : undefined}
          data-bad={tone === 'bad' && marked ? String(band) : undefined}
          data-mark={tone === 'mark' && marked ? String(band) : undefined}
        >
          {marked ? <div className="tl-line-bad" aria-hidden="true" /> : null}
          <textarea
            ref={area}
            id={id}
            className="tl-textarea"
            data-tall={tall ? '' : undefined}
            value={value}
            placeholder={placeholder}
            readOnly={readOnly}
            onChange={(event) => onChange?.(event.target.value)}
            onScroll={syncScroll}
          />
        </div>
      )}
    </Field>
  )
}

export function TextInput({
  label,
  value,
  onChange,
  help,
  error,
  placeholder,
  suffix,
  icon,
  disabled = false,
  mono = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  help?: string
  error?: string
  placeholder?: string
  suffix?: string
  icon?: ReactNode
  disabled?: boolean
  mono?: boolean
}) {
  const message = error ?? help
  const adorned = Boolean(icon || suffix)
  return (
    <Field label={label} help={message} error={Boolean(error)} disabled={disabled}>
      {(id) =>
        adorned ? (
          <div className="tl-control" data-invalid={error ? '' : undefined}>
            {icon && <span className="tl-control-icon">{icon}</span>}
            <input
              id={id}
              className={mono ? 'tl-mono' : undefined}
              type="text"
              value={value}
              placeholder={placeholder}
              disabled={disabled}
              aria-invalid={error ? true : undefined}
              aria-describedby={message ? `${id}-help` : undefined}
              onChange={(e) => onChange(e.target.value)}
            />
            {suffix && <span className="tl-control-suffix">{suffix}</span>}
          </div>
        ) : (
          <input
            id={id}
            className={mono ? 'tl-input tl-mono' : 'tl-input'}
            type="text"
            value={value}
            placeholder={placeholder}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={message ? `${id}-help` : undefined}
            onChange={(e) => onChange(e.target.value)}
          />
        )
      }
    </Field>
  )
}

export function Select<T extends string | number>({
  label,
  options,
  value,
  onChange,
  help,
  disabled = false,
  size,
}: {
  label: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  help?: string
  disabled?: boolean
  size?: ControlSize
}) {
  return (
    <Field label={label} help={help} disabled={disabled}>
      {(id) => (
        <div className="tl-select-wrap" data-size={size}>
          <select
            id={id}
            className="tl-input tl-select"
            data-size={size}
            value={String(value)}
            disabled={disabled}
            onChange={(e) => {
              const raw = e.target.value
              onChange((typeof value === 'number' ? Number(raw) : raw) as T)
            }}
          >
            {options.map((option) => (
              <option key={String(option)} value={String(option)}>
                {String(option)}
              </option>
            ))}
          </select>
          <span className="tl-select-chevron">
            <Icon name="chevron" />
          </span>
        </div>
      )}
    </Field>
  )
}

export function Slider({
  label,
  min,
  max,
  value,
  onChange,
  numeric = false,
  help,
  readout,
  maxLabel,
}: {
  label: string
  min: number
  max: number
  value: number
  onChange: (value: number) => void
  numeric?: boolean
  help?: string
  readout?: ReactNode
  maxLabel?: string
}) {
  // The number field holds what was typed, so a partial entry like "4" on the
  // way to "48" is not clamped to min under the cursor. It commits only values
  // that are already in range, and snaps on blur.
  const [draft, setDraft] = useState<string | null>(null)
  const fill = max === min ? 0 : ((value - min) / (max - min)) * 100

  const onRange = (raw: string) => {
    const parsed = Number(raw)
    if (Number.isNaN(parsed)) return
    setDraft(null)
    onChange(clamp(parsed, min, max))
  }

  const onNumber = (raw: string) => {
    setDraft(raw)
    const parsed = Number(raw)
    if (raw.trim() === '' || Number.isNaN(parsed)) return
    if (parsed >= min && parsed <= max) onChange(parsed)
  }

  const commit = () => {
    if (draft === null) return
    const parsed = Number(draft)
    setDraft(null)
    if (draft.trim() !== '' && !Number.isNaN(parsed)) onChange(clamp(parsed, min, max))
  }

  return (
    <Field label={label} help={help} meta={readout ? <span className="tl-meta">{readout}</span> : undefined}>
      {(id) => (
        <div className="tl-slider">
          <div className="tl-slider-row">
            <input
              id={id}
              className="tl-range"
              type="range"
              min={min}
              max={max}
              value={value}
              style={{ '--tl-fill': `${fill}%` } as CSSProperties}
              onChange={(e) => onRange(e.target.value)}
            />
            {numeric && (
              <input
                className="tl-input"
                type="number"
                min={min}
                max={max}
                aria-label={`${label}, exact value`}
                value={draft ?? value}
                onChange={(e) => onNumber(e.target.value)}
                onBlur={commit}
              />
            )}
          </div>
          <div className="tl-slider-scale" data-bare={numeric ? undefined : ''}>
            <span>{min}</span>
            <span>{maxLabel ?? max}</span>
          </div>
        </div>
      )}
    </Field>
  )
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  size,
  disabled,
  disabledTitle,
}: {
  label?: string
  options: readonly T[]
  value: T
  onChange: (value: T) => void
  size?: ControlSize
  disabled?: readonly T[]
  disabledTitle?: string
}) {
  return (
    <div className="tl-segmented" data-size={size} role="radiogroup" aria-label={label}>
      {options.map((option) => {
        const off = disabled?.includes(option) ?? false
        return (
          <button
            key={option}
            type="button"
            className="tl-btn"
            data-size={size}
            aria-pressed={option === value}
            disabled={off}
            title={off ? disabledTitle : undefined}
            onClick={() => {
              if (!off) onChange(option)
            }}
          >
            {option}
          </button>
        )
      })}
    </div>
  )
}

export function Checkbox({
  label,
  hint,
  checked,
  disabled = false,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="tl-check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="tl-check-copy">
        <span>{label}</span>
        {hint && <span className="tl-help">{hint}</span>}
      </span>
    </label>
  )
}

type CopyState = 'idle' | 'copied' | 'failed'

const COPY_LABEL: Record<CopyState, string> = {
  idle: 'Copy',
  copied: 'Copied',
  failed: 'Copy failed',
}

export function CopyButton({
  text,
  label = 'Copy',
  quiet = false,
  size,
}: {
  text: string
  label?: string
  quiet?: boolean
  size?: ControlSize
}) {
  const [state, setState] = useState<CopyState>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const onClick = async () => {
    const ok = await api.clipboard.copy(text)
    setState(ok ? 'copied' : 'failed')
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setState('idle'), 1800)
  }

  const resolvedSize = size ?? (quiet ? 'sm' : 'md')
  const visible = state === 'copied' ? 'Copied' : state === 'failed' ? 'Failed' : label
  const announced = quiet ? (state === 'idle' && label !== 'Copy' ? label : COPY_LABEL[state]) : visible

  return (
    <>
      <button
        type="button"
        className="tl-btn"
        data-variant={quiet ? 'ghost' : 'default'}
        data-size={resolvedSize}
        data-icon-only={quiet ? '' : undefined}
        data-state={state}
        title={announced}
        aria-label={quiet ? announced : undefined}
        onClick={onClick}
      >
        {quiet ? <Icon name="copy" /> : visible}
      </button>
      <span className="tl-sr-only" aria-live="polite">
        {state === 'copied' ? 'Copied to clipboard' : state === 'failed' ? 'Copy failed' : ''}
      </span>
    </>
  )
}

export interface ResultItem {
  id: string
  value: string
  meta?: string
}

export function ResultList({ items }: { items: readonly ResultItem[] }) {
  return (
    <ul className="tl-results">
      {items.map((item) => (
        <li className="tl-result" key={item.id}>
          <div className="tl-result-body">
            {/* data-tl is the contract tool tests query. The tl-* classes are
                styling and may be renamed; these attributes may not. */}
            <div className="tl-result-value" data-tl="result-value">
              {item.value}
            </div>
            {item.meta && (
              <p className="tl-result-meta" data-tl="result-meta">
                {item.meta}
              </p>
            )}
          </div>
          <CopyButton text={item.value} quiet />
        </li>
      ))}
    </ul>
  )
}
