import { type CSSProperties, type ReactNode, type RefObject, useEffect, useId, useRef, useState } from 'react'
import { api } from '../api'
import { Button, CopyButton } from './controls'
import { Icon } from './icons'
import { Field } from './layout'

function httpUrl(value: string): string | null {
  try {
    const url = new URL(value)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.href
  } catch {
    return null
  }
}

function usesCommandKey(): boolean {
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
  const platform = nav.userAgentData?.platform || navigator.userAgent || navigator.platform || ''
  return /mac|iphone|ipad|ipod/i.test(platform)
}

function isShift(event: KeyboardEvent): boolean {
  return event.key === 'Shift'
}

function isCommand(event: KeyboardEvent, commandKey: boolean): boolean {
  return commandKey ? event.key === 'Meta' : event.key === 'Control'
}

function openInNewTab(url: string): void {
  const link = document.createElement('a')
  link.href = url
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.hidden = true
  document.body.appendChild(link)
  link.click()
  link.remove()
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

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  help,
}: {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  help?: string
}) {
  const id = useId()
  const atMin = value <= min
  const atMax = value >= max
  return (
    <div className="tl-field">
      <span className="tl-label" id={id}>
        {label}
      </span>
      <fieldset className="tl-stepper" aria-labelledby={id}>
        <button type="button" title="Decrease" aria-label="Fewer" disabled={atMin} onClick={() => onChange(value - 1)}>
          −
        </button>
        <output aria-live="polite">{value}</output>
        <button type="button" title="Increase" aria-label="More" disabled={atMax} onClick={() => onChange(value + 1)}>
          +
        </button>
      </fieldset>
      {help && <p className="tl-help">{help}</p>}
    </div>
  )
}

export interface ComboOption {
  value: string
  label: string
  meta?: string
}

export function Combobox({
  label,
  options,
  value,
  onChange,
  placeholder = 'Search',
  help,
}: {
  label: string
  options: readonly ComboOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  help?: string
}) {
  const [open, setOpen] = useState(false)
  // null means "show the selected label". A string is what the user is typing.
  const [query, setQuery] = useState<string | null>(null)
  const root = useRef<HTMLDivElement>(null)
  const listId = useId()
  useDismiss(
    open,
    () => {
      setOpen(false)
      setQuery(null)
    },
    root,
  )

  const selected = options.find((option) => option.value === value)
  const text = query === null ? (selected?.label ?? '') : query
  const needle = (query ?? '').toLowerCase().replace(/-/g, '')
  const shown = options.filter((option) => option.label.toLowerCase().replace(/-/g, '').includes(needle))

  const pick = (next: string) => {
    onChange(next)
    setQuery(null)
    setOpen(false)
  }

  return (
    <div className="tl-combo" ref={root}>
      <Field label={label}>
        {(id) => (
          <div className="tl-control">
            <input
              id={id}
              type="text"
              role="combobox"
              aria-expanded={open}
              aria-controls={listId}
              autoComplete="off"
              placeholder={placeholder}
              value={text}
              onFocus={() => setOpen(true)}
              onChange={(e) => {
                setQuery(e.target.value)
                setOpen(true)
              }}
            />
            <button
              type="button"
              className="tl-combo-toggle"
              title="Show options"
              aria-label="Show options"
              onClick={() => {
                setOpen((current) => !current)
                setQuery(null)
              }}
            >
              <Icon name="chevron" />
            </button>
          </div>
        )}
      </Field>
      {open && (
        <div id={listId} className="tl-pop" role="listbox">
          {shown.length === 0 && <div className="tl-pop-empty">No match.</div>}
          {shown.map((option) => (
            <div
              key={option.value}
              className="tl-pop-option"
              role="option"
              tabIndex={0}
              aria-selected={option.value === value}
              onClick={() => pick(option.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  pick(option.value)
                }
              }}
            >
              <span>{option.label}</span>
              {option.meta && <span className="tl-pop-meta">{option.meta}</span>}
            </div>
          ))}
        </div>
      )}
      {help && <p className="tl-help">{help}</p>}
    </div>
  )
}

export interface MultiOption {
  value: string
  label: string
}

export function MultiSelect({
  label,
  options,
  value,
  onChange,
  placeholder = 'Choose',
  prefix = '',
}: {
  label: string
  options: readonly MultiOption[]
  value: readonly string[]
  onChange: (value: string[]) => void
  placeholder?: string
  prefix?: string
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const labelId = useId()
  useDismiss(open, () => setOpen(false), root)

  const toggle = (item: string) =>
    onChange(value.includes(item) ? value.filter((entry) => entry !== item) : [...value, item])

  return (
    <div className="tl-combo" ref={root}>
      <span className="tl-label" id={labelId}>
        {label}
      </span>
      <div className="tl-multi">
        <button
          type="button"
          className="tl-multi-toggle"
          aria-expanded={open}
          title={open ? 'Hide choices' : 'Show choices'}
          aria-label={label}
          onClick={() => setOpen((current) => !current)}
        >
          {value.length === 0 && <span className="tl-multi-placeholder">{placeholder}</span>}
          <Icon name="chevron" />
        </button>
        <span className="tl-chips">
          {value.map((item) => (
            <span className="tl-chip" key={item}>
              {prefix}
              {item}
              <button
                type="button"
                title={`Remove ${item}`}
                aria-label={`Remove ${item}`}
                onClick={(event) => {
                  event.stopPropagation()
                  toggle(item)
                }}
              >
                <Icon name="close" />
              </button>
            </span>
          ))}
        </span>
      </div>
      {open && (
        <div className="tl-pop" role="listbox" aria-multiselectable="true" aria-labelledby={labelId}>
          {options.map((option) => (
            <label className="tl-multi-option" key={option.value}>
              <input type="checkbox" checked={value.includes(option.value)} onChange={() => toggle(option.value)} />
              {prefix}
              {option.label}
            </label>
          ))}
        </div>
      )}
    </div>
  )
}

export interface CheckItem {
  id: string
  label: string
  hint?: string
  checked: boolean
  disabled?: boolean
}

export function CheckboxGroup({
  legend,
  options,
  onToggle,
}: {
  legend: string
  options: readonly CheckItem[]
  onToggle: (id: string, checked: boolean) => void
}) {
  const checked = options.filter((option) => option.checked).length
  const enabled = options.filter((option) => !option.disabled)
  const all = enabled.length > 0 && enabled.every((option) => option.checked)
  const showAll = options.length >= 3
  return (
    <fieldset className="tl-checks">
      <legend>{legend}</legend>
      {showAll && (
        <label className="tl-checks-all">
          <input
            type="checkbox"
            checked={all}
            disabled={enabled.length === 0}
            onChange={() => {
              const next = !all
              for (const option of enabled) onToggle(option.id, next)
            }}
          />
          <span>Select all</span>
          <span className="tl-checks-count">
            {checked} of {options.length}
          </span>
        </label>
      )}
      {options.map((option) => (
        <label className="tl-check" key={option.id}>
          <input
            type="checkbox"
            checked={option.checked}
            disabled={option.disabled}
            onChange={(event) => onToggle(option.id, event.target.checked)}
          />
          <span className="tl-check-copy">
            <span>{option.label}</span>
            {option.hint && <span className="tl-help">{option.hint}</span>}
          </span>
        </label>
      ))}
    </fieldset>
  )
}

export function RadioGroup({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string
  options: readonly { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  const name = useId()
  return (
    <fieldset className="tl-field">
      <legend className="tl-label">{legend}</legend>
      {options.map((option) => (
        <label className="tl-radio" key={option.value}>
          <input type="radio" name={name} checked={option.value === value} onChange={() => onChange(option.value)} />
          <span>{option.label}</span>
        </label>
      ))}
    </fieldset>
  )
}

export function Switch({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  const id = useId()
  return (
    <div className="tl-switch-row">
      <span className="tl-check-copy">
        <span className="tl-label" id={id}>
          {label}
        </span>
        {description && <span className="tl-help">{description}</span>}
      </span>
      <button
        type="button"
        className="tl-switch"
        role="switch"
        title={checked ? `Turn off ${label}` : `Turn on ${label}`}
        aria-checked={checked}
        aria-labelledby={id}
        onClick={() => onChange(!checked)}
      >
        <span className="tl-switch-knob" />
      </button>
    </div>
  )
}

function tabHash(): string {
  if (typeof window === 'undefined') return ''
  return decodeURIComponent(window.location.hash.replace(/^#/, ''))
}

function writeTabHash(id: string, firstId: string | undefined): void {
  const url = new URL(window.location.href)
  url.hash = !firstId || id === firstId ? '' : id
  const next = `${url.pathname}${url.search}${url.hash}`
  const now = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (next !== now) history.pushState(null, '', next)
}

export function Tabs({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string
  tabs: readonly { id: string; label: string; panel: ReactNode; disabled?: boolean; comingSoon?: boolean }[]
  value: string
  onChange: (id: string) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const open = (tab: { disabled?: boolean; comingSoon?: boolean }) => !tab.disabled && !tab.comingSoon
  const current = tabs.find((tab) => tab.id === value && open(tab)) ?? tabs.find(open) ?? tabs[0]
  const tabKey = tabs.map((tab) => `${tab.id}:${tab.disabled ? 1 : 0}:${tab.comingSoon ? 1 : 0}`).join('|')

  useEffect(() => {
    const apply = (scroll: boolean) => {
      const id = tabHash()
      const part = tabKey.split('|').find((item) => item.startsWith(`${id}:`))
      if (!id || !part || part.slice(id.length) !== ':0:0') return
      onChangeRef.current(id)
      if (!scroll || !root.current) return
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      root.current.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
    }
    // Kept state restores in the same commit. The hash is the explicit request, so it runs after that.
    const timer = window.setTimeout(() => apply(true), 0)
    const onHash = () => {
      if (!tabHash()) {
        const first = tabKey.split('|').find((item) => item.endsWith(':0:0'))
        if (first) onChangeRef.current(first.slice(0, -4))
        return
      }
      apply(true)
    }
    window.addEventListener('hashchange', onHash)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('hashchange', onHash)
    }
  }, [tabKey])

  return (
    <div ref={root} className="tl-tabs-block">
      <div className="tl-tabs" role="tablist" aria-label={label}>
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={tab.id}
            type="button"
            className="tl-tab"
            role="tab"
            disabled={tab.disabled || tab.comingSoon}
            title={tab.comingSoon ? 'Not ready yet' : tab.disabled ? 'Nothing to show' : undefined}
            data-soon={tab.comingSoon ? '' : undefined}
            aria-selected={tab.id === current?.id}
            onClick={() => {
              if (!open(tab)) return
              onChange(tab.id)
              writeTabHash(tab.id, tabs[0]?.id)
            }}
          >
            {tab.label}
            {tab.comingSoon ? <span className="tl-tab-soon">Soon</span> : null}
          </button>
        ))}
      </div>
      <div className="tl-tabpanel" role="tabpanel">
        {current?.panel}
      </div>
    </div>
  )
}

export function TagInput({
  label,
  value,
  onChange,
  placeholder = 'Add',
  help,
}: {
  label: string
  value: readonly string[]
  onChange: (value: string[]) => void
  placeholder?: string
  help?: string
}) {
  const [draft, setDraft] = useState('')

  const add = (raw: string) => {
    const next = raw.trim().replace(/,$/, '').trim()
    setDraft('')
    if (!next || value.includes(next)) return
    onChange([...value, next])
  }

  return (
    <Field label={label} help={help}>
      {(id) => (
        <div className="tl-control tl-tagbox">
          {value.map((tag) => (
            <span className="tl-chip tl-tag" key={tag}>
              {tag}
              <button
                type="button"
                title={`Remove ${tag}`}
                aria-label={`Remove ${tag}`}
                onClick={() => onChange(value.filter((item) => item !== tag))}
              >
                <Icon name="close" />
              </button>
            </span>
          ))}
          <input
            id={id}
            type="text"
            value={draft}
            placeholder={placeholder}
            onChange={(event) => {
              const next = event.target.value
              if (next.endsWith(',')) add(next)
              else setDraft(next)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                add(draft)
              } else if (event.key === 'Backspace' && draft === '' && value.length > 0) {
                onChange(value.slice(0, -1))
              }
            }}
          />
        </div>
      )}
    </Field>
  )
}

export function ToggleChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { id: string; label: string }[]
  value: readonly string[]
  onChange: (value: string[]) => void
}) {
  return (
    <div className="tl-field">
      <fieldset className="tl-toggles" aria-label={label}>
        {options.map((option) => {
          const on = value.includes(option.id)
          return (
            <button
              key={option.id}
              type="button"
              className="tl-toggle"
              aria-pressed={on}
              onClick={() => onChange(on ? value.filter((id) => id !== option.id) : [...value, option.id])}
            >
              {on && <Icon name="check" />}
              {option.label}
            </button>
          )
        })}
      </fieldset>
      <p className="tl-help">
        {value.length} of {options.length} on
      </p>
    </div>
  )
}

const STRENGTH = ['', 'Weak', 'Fair', 'Good', 'Strong'] as const

export function strengthScore(value: string): 0 | 1 | 2 | 3 | 4 {
  if (!value) return 0
  let score = 0
  if (value.length >= 8) score += 1
  if (value.length >= 14) score += 1
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1
  if (/[0-9]/.test(value) || /[^A-Za-z0-9]/.test(value)) score += 1
  return Math.max(1, Math.min(4, score)) as 1 | 2 | 3 | 4
}

export function StrengthMeter({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  const score = strengthScore(value)
  return (
    <div className="tl-field">
      <Field label={label}>
        <input
          className="tl-input tl-mono"
          type="text"
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
        />
      </Field>
      <div className="tl-meter" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <span key={step} data-on={step <= score ? '' : undefined} data-tone={score || undefined} />
        ))}
      </div>
      <p className="tl-help tl-meter-label" data-tone={score || undefined}>
        {value ? `${STRENGTH[score]} · ${value.length} characters` : 'Empty'}
      </p>
    </div>
  )
}

export function Progress({
  label,
  value,
  max = 100,
  detail,
  tone,
  meta,
}: {
  label: string
  value: number
  max?: number
  detail?: string
  tone?: 'success' | 'warning' | 'danger'
  meta?: ReactNode
}) {
  const id = useId()
  const pct = max <= 0 ? 0 : Math.max(0, Math.min(100, Math.round((value / max) * 100)))
  return (
    <div className="tl-field">
      <div className="tl-field-head">
        <span className="tl-label" id={id}>
          {label}
        </span>
        <span className="tl-progress-aside">
          {meta}
          <span className="tl-meta">{pct}%</span>
        </span>
      </div>
      <div
        className="tl-progress"
        data-tone={tone}
        role="progressbar"
        aria-labelledby={id}
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={detail ? `${pct}%, ${detail}` : `${pct}%`}
      >
        <span style={{ '--tl-fill': `${pct}%` } as CSSProperties} />
      </div>
      {detail && <p className="tl-help">{detail}</p>}
    </div>
  )
}

export function FileDrop({
  accept,
  multiple = false,
  onFiles,
  title = 'Drop a file or browse',
  detail = 'Read locally.',
}: {
  accept?: string
  multiple?: boolean
  onFiles: (files: File[]) => void
  title?: ReactNode
  detail?: string
}) {
  const [over, setOver] = useState(false)
  const take = (list: FileList | null) => {
    const files = list ? Array.from(list) : []
    if (files.length > 0) onFiles(multiple ? files : files.slice(0, 1))
  }
  return (
    <label
      className="tl-drop"
      data-over={over ? '' : undefined}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        take(event.dataTransfer.files)
      }}
    >
      <span className="tl-drop-link">
        <Icon name="upload" size={24} />
      </span>
      <span className="tl-drop-title">{title}</span>
      <span className="tl-help">{detail}</span>
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={(event) => {
          take(event.target.files)
          event.target.value = ''
        }}
      />
    </label>
  )
}

export function Notice({
  tone,
  title,
  detail,
}: {
  tone: 'info' | 'success' | 'warning' | 'danger'
  title?: string
  detail?: ReactNode
}) {
  return (
    <div className="tl-notice" role="status" data-tone={tone}>
      {title ? <span className="tl-notice-dot" /> : null}
      <span className="tl-notice-copy">
        {title ? <span className="tl-notice-title">{title}</span> : null}
        {detail ? <span className={title ? 'tl-notice-detail' : 'tl-notice-text'}>{detail}</span> : null}
      </span>
    </div>
  )
}

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: 'neutral' | 'success' | 'danger'
  children: ReactNode
}) {
  return (
    <span className="tl-badge" data-tone={tone === 'neutral' ? undefined : tone}>
      {children}
    </span>
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="tl-kbd">{children}</kbd>
}

export function OpenLinkHint() {
  const [command, setCommand] = useState<boolean | null>(null)
  useEffect(() => {
    const commandKey = usesCommandKey()
    setCommand(commandKey)
    let listening = false
    let windowFocused = document.hasFocus()
    let visible = document.visibilityState === 'visible'
    let shiftDown = false
    let commandDown = false
    const paint = () => {
      if (shiftDown && commandDown) document.documentElement.dataset.openLinks = ''
      else delete document.documentElement.dataset.openLinks
    }
    const mark = (event: KeyboardEvent) => {
      if (event.repeat) return
      if (isShift(event)) shiftDown = true
      else if (isCommand(event, commandKey)) commandDown = true
      else return
      paint()
    }
    const unmark = (event: KeyboardEvent) => {
      if (isShift(event)) shiftDown = false
      else if (isCommand(event, commandKey)) commandDown = false
      else return
      paint()
    }
    const clear = () => {
      shiftDown = false
      commandDown = false
      delete document.documentElement.dataset.openLinks
    }
    const listen = () => {
      if (listening) return
      listening = true
      document.addEventListener('keydown', mark)
      document.addEventListener('keyup', unmark)
    }
    const silence = () => {
      if (!listening) return
      listening = false
      document.removeEventListener('keydown', mark)
      document.removeEventListener('keyup', unmark)
      clear()
    }
    const sync = () => {
      if (windowFocused && visible) listen()
      else silence()
    }
    const onFocus = () => {
      windowFocused = true
      sync()
    }
    const onBlur = () => {
      windowFocused = false
      sync()
    }
    const onVisibility = () => {
      visible = document.visibilityState === 'visible'
      sync()
    }
    const open = (event: MouseEvent) => {
      const chord = event.shiftKey && (commandKey ? event.metaKey : event.ctrlKey)
      if (!windowFocused || !visible || !chord) return
      const target = event.target
      if (!(target instanceof Element)) return
      const node = target.closest('[data-open-url]')
      if (!node) return
      const url = httpUrl(node.getAttribute('data-open-url') ?? '')
      if (!url) return
      event.preventDefault()
      event.stopPropagation()
      openInNewTab(url)
    }
    sync()
    window.addEventListener('focus', onFocus)
    window.addEventListener('blur', onBlur)
    document.addEventListener('visibilitychange', onVisibility)
    document.addEventListener('click', open)
    return () => {
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('visibilitychange', onVisibility)
      document.removeEventListener('click', open)
      silence()
    }
  }, [])
  if (command === null) return null
  return (
    <p className="tl-open-hint">
      Hold <Kbd>Shift</Kbd> <Kbd>{command ? '⌘' : 'Ctrl'}</Kbd> and click a link to open it.
    </p>
  )
}

export function CopyField({ label, value, help }: { label: string; value: string; help?: ReactNode }) {
  const id = useId()
  return (
    <div className="tl-field">
      <label className="tl-label" htmlFor={id}>
        {label}
      </label>
      <div className="tl-copy-row">
        <input
          id={id}
          className="tl-input tl-mono"
          readOnly
          value={value}
          aria-describedby={help ? `${id}-help` : undefined}
        />
        <CopyButton text={value} quiet size="md" />
      </div>
      {help ? (
        <p className="tl-help" id={`${id}-help`}>
          {help}
        </p>
      ) : null}
    </div>
  )
}

export function KeyValueTable({
  rows,
}: {
  rows: readonly { key: string; value: string; copy?: boolean; open?: boolean }[]
}) {
  const seen = new Map<string, number>()
  const keyed = rows.map((row) => {
    const pair = `${row.key}\u0000${row.value}`
    const count = (seen.get(pair) ?? 0) + 1
    seen.set(pair, count)
    return { ...row, id: `${pair}\u0000${count}` }
  })
  const showCopy = keyed.some((row) => row.copy !== false)
  return (
    <dl className="tl-kv" data-copy={showCopy ? undefined : 'off'}>
      {keyed.map((row) => {
        const empty = row.value === ''
        const href = row.open ? httpUrl(row.value) : null
        return (
          <div className="tl-kv-row" data-empty={empty ? '' : undefined} key={row.id}>
            <dt>{row.key}</dt>
            <dd data-tl="result-value">
              {href ? (
                <a href={href} target="_blank" rel="noopener noreferrer">
                  {row.value}
                </a>
              ) : (
                row.value
              )}
            </dd>
            {showCopy ? row.copy === false || empty ? <span /> : <CopyButton text={row.value} quiet /> : null}
          </div>
        )
      })}
    </dl>
  )
}

export function CodeBlock({ filename, code }: { filename?: string; code: string }) {
  const lines = code.replace(/\n$/, '').split('\n')
  const numbered = lines.map((line, index) => ({ line, no: index + 1 }))
  return (
    <figure className="tl-code">
      <figcaption>
        <span>{filename}</span>
        <CopyButton text={code} label="Copy" size="sm" />
      </figcaption>
      <pre>
        {numbered.map((item) => (
          <span className="tl-code-line" key={item.no}>
            <span className="tl-code-no" aria-hidden="true">
              {item.no}
            </span>
            <span>{item.line.length === 0 ? ' ' : item.line}</span>
          </span>
        ))}
      </pre>
    </figure>
  )
}

export interface DiffLine {
  kind: 'add' | 'del' | 'same'
  text: string
}

export type DiffLayout = 'inline' | 'side-by-side'

const DIFF_MARK = { add: '+', del: '−', same: ' ' } as const

type SideCell = { kind: 'add' | 'del' | 'same' | 'empty'; text: string }
type DiffPair = { id: number; left: SideCell; right: SideCell }

export function DiffView({ lines, layout = 'inline' }: { lines: readonly DiffLine[]; layout?: DiffLayout }) {
  const removed = lines.filter((line) => line.kind === 'del').length
  const added = lines.filter((line) => line.kind === 'add').length
  return (
    <div className="tl-field">
      <div className="tl-diff-summary">
        <span>
          <span data-kind="del">−{removed}</span> removed
        </span>
        <span>
          <span data-kind="add">+{added}</span> added
        </span>
      </div>
      {layout === 'side-by-side' ? <SideBySide lines={lines} /> : <Inline lines={lines} />}
    </div>
  )
}

function Inline({ lines }: { lines: readonly DiffLine[] }) {
  return (
    <pre className="tl-diff">
      {lines
        .map((line, index) => ({ ...line, no: index + 1 }))
        .map((line) => (
          <span className="tl-diff-line" data-kind={line.kind} key={line.no}>
            <span className="tl-diff-mark" aria-hidden="true">
              {DIFF_MARK[line.kind]}
            </span>
            <span>{line.text}</span>
          </span>
        ))}
    </pre>
  )
}

function SideBySide({ lines }: { lines: readonly DiffLine[] }) {
  return (
    <div className="tl-diff-sides">
      {sidePairs(lines).map((pair) => (
        <div className="tl-diff-pair" key={pair.id}>
          <DiffCell cell={pair.left} />
          <DiffCell cell={pair.right} />
        </div>
      ))}
    </div>
  )
}

function DiffCell({ cell }: { cell: SideCell }) {
  if (cell.kind === 'empty') return <span className="tl-diff-line" data-kind="empty" />
  return (
    <span className="tl-diff-line" data-kind={cell.kind}>
      <span className="tl-diff-mark" aria-hidden="true">
        {DIFF_MARK[cell.kind]}
      </span>
      <span>{cell.text}</span>
    </span>
  )
}

// A run of removals and additions is one change. The shorter side is padded so the next unchanged line shares a row.
function sidePairs(lines: readonly DiffLine[]): DiffPair[] {
  const pairs: DiffPair[] = []
  let id = 0
  let index = 0
  while (index < lines.length) {
    const line = lines[index]
    if (!line) break
    if (line.kind === 'same') {
      const text = line.text
      pairs.push({ id, left: { kind: 'same', text }, right: { kind: 'same', text } })
      id += 1
      index += 1
      continue
    }
    const removed: string[] = []
    const added: string[] = []
    while (index < lines.length && lines[index]?.kind !== 'same') {
      const current = lines[index]
      if (!current) break
      if (current.kind === 'del') removed.push(current.text)
      else added.push(current.text)
      index += 1
    }
    const height = Math.max(removed.length, added.length)
    for (let row = 0; row < height; row += 1) {
      const gone = removed[row]
      const came = added[row]
      pairs.push({
        id,
        left: gone === undefined ? { kind: 'empty', text: '' } : { kind: 'del', text: gone },
        right: came === undefined ? { kind: 'empty', text: '' } : { kind: 'add', text: came },
      })
      id += 1
    }
  }
  return pairs
}

function cssToHex(value: string): string | null {
  const match = value.match(/rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/)
  if (!match) return null
  return api.color.rgbToHex({ r: Number(match[1]), g: Number(match[2]), b: Number(match[3]) })
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const [background, setBackground] = useState('#0b0f14')
  useEffect(() => {
    const parsed = cssToHex(getComputedStyle(document.body).backgroundColor)
    if (parsed) setBackground(parsed)
  }, [])
  const ratio = api.color.contrast(value, background)
  const swatch = /^#[0-9a-f]{6}$/i.test(value) ? value : '#000000'
  return (
    <Field label={label} help={ratio === null ? 'Enter a 6-digit hex' : `Contrast on bg: ${ratio.toFixed(2)}:1`}>
      {(id) => (
        <div className="tl-control tl-color">
          <input
            id={id}
            type="color"
            value={swatch}
            title="Pick a colour"
            aria-label="Pick colour"
            onChange={(event) => onChange(event.target.value)}
          />
          <input
            type="text"
            title="Hex value"
            aria-label="Hex value"
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      )}
    </Field>
  )
}

export function DateField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Field label={label}>
      <input
        className="tl-input tl-datetime"
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <Field label={label}>
      <input
        className="tl-input tl-datetime"
        type="time"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </Field>
  )
}

export function Accordion({ items }: { items: readonly { title: string; body: ReactNode; open?: boolean }[] }) {
  return (
    <div className="tl-accordion">
      {items.map((item) => (
        <details key={item.title} open={item.open}>
          <summary>
            {item.title}
            <span className="tl-chevron">
              <Icon name="chevron" />
            </span>
          </summary>
          <p>{item.body}</p>
        </details>
      ))}
    </div>
  )
}

export function Tooltip({ tip, label }: { tip: string; label: string }) {
  const id = useId()
  return (
    <span className="tl-tip">
      <button type="button" className="tl-help-btn" aria-label={label} aria-describedby={id}>
        ?
      </button>
      <span id={id} className="tl-tipbox" role="tooltip">
        {tip}
      </span>
    </span>
  )
}

export type MenuEntry = { label: string; onSelect?: () => void; danger?: boolean } | { separator: true }

export function Menu({ label, items }: { label: string; items: readonly MenuEntry[] }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useDismiss(open, () => setOpen(false), root)
  return (
    <div className="tl-menu" ref={root}>
      <Button
        aria-haspopup="menu"
        aria-expanded={open}
        icon={<Icon name="chevron" />}
        iconPosition="end"
        onClick={() => setOpen((current) => !current)}
      >
        {label}
      </Button>
      {open && (
        <div className="tl-pop" role="menu">
          {items
            .map((item, index) => ({ item, no: index }))
            .map(({ item, no }) =>
              'separator' in item ? (
                <hr className="tl-menu-sep" key={`sep-${no}`} />
              ) : (
                <button
                  key={item.label}
                  type="button"
                  role="menuitem"
                  className="tl-pop-option"
                  data-danger={item.danger ? '' : undefined}
                  onClick={() => {
                    item.onSelect?.()
                    setOpen(false)
                  }}
                >
                  {item.label}
                </button>
              ),
            )}
        </div>
      )}
    </div>
  )
}

const PAINTABLE = /^(#[0-9a-f]{3,8}|[a-z]+|(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\([^;{}]*\))$/i

export function Swatch({ color }: { color: string }) {
  const paint = PAINTABLE.test(color.trim()) && !/url|expression|image-set|image\(/i.test(color)
  return (
    <span
      className="tl-swatch"
      style={paint ? { backgroundColor: color } : undefined}
      data-empty={paint ? undefined : ''}
      role="img"
      aria-label={color}
    />
  )
}

export function Stats({ items }: { items: readonly { value: string; label: string }[] }) {
  return (
    <div className="tl-stats">
      {items.map((item) => (
        <div className="tl-stat" key={item.label}>
          <span className="tl-stat-value">{item.value}</span>
          <span className="tl-stat-label">{item.label}</span>
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ title, detail }: { title: string; detail?: string }) {
  return (
    <div className="tl-empty">
      <span className="tl-empty-title">{title}</span>
      {detail && <span className="tl-help">{detail}</span>}
    </div>
  )
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div className="tl-loading" role="status" aria-label={label}>
      <span className="tl-loading-label">
        <span className="tl-spin" />
        {label}
      </span>
      <span className="tl-skel" />
      <span className="tl-skel" />
      <span className="tl-skel" />
    </div>
  )
}
