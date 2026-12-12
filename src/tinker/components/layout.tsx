import { cloneElement, isValidElement, type ReactElement, type ReactNode, useId } from 'react'
import { api } from '../api'

export function Stack({ gap = 4, children }: { gap?: number; children: ReactNode }) {
  return <div className={`tl-stack tl-gap-${gap}`}>{children}</div>
}

export function Row({ gap = 3, children }: { gap?: number; children: ReactNode }) {
  return <div className={`tl-row tl-gap-${gap}`}>{children}</div>
}

export function Col({ children }: { children: ReactNode }) {
  return <div className="tl-grow">{children}</div>
}

export function Field({
  label,
  help,
  error = false,
  meta,
  disabled = false,
  children,
}: {
  label: string
  help?: string
  error?: boolean
  meta?: ReactNode
  disabled?: boolean
  children: ReactNode | ((id: string) => ReactNode)
}) {
  const id = useId()
  const helpId = `${id}-help`
  const control =
    typeof children === 'function'
      ? children(id)
      : isValidElement(children)
        ? cloneElement(
            children as ReactElement<{ id?: string; 'aria-describedby'?: string; 'aria-invalid'?: boolean }>,
            {
              id,
              'aria-describedby': help ? helpId : undefined,
              'aria-invalid': error || undefined,
            },
          )
        : children
  return (
    <div className="tl-field" data-disabled={disabled ? '' : undefined}>
      <div className="tl-field-head">
        <label className="tl-label" htmlFor={id}>
          {label}
        </label>
        {meta}
      </div>
      {control}
      {help && (
        <p className={error ? 'tl-help tl-danger' : 'tl-help'} id={helpId}>
          {help}
        </p>
      )}
    </div>
  )
}

export function OptionGroup({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: ReactNode
}) {
  return (
    <div className="tl-panel">
      <p className="tl-label">{title}</p>
      {description && <p className="tl-help">{description}</p>}
      {children}
    </div>
  )
}

export function Counts({ label, value }: { label: string; value: string }) {
  const { chars, words } = api.text.counts(value)
  return (
    <output className="tl-help" aria-label={`${label} counts`}>
      {chars} chars - {words} words
    </output>
  )
}

export function TwoPane({ children }: { children: ReactNode }) {
  return <div className="tl-two-pane">{children}</div>
}

export function StatusLine({
  children,
  tone = 'muted',
  onClick,
}: {
  children: ReactNode
  tone?: 'muted' | 'danger' | 'success'
  onClick?: () => void
}) {
  const className = tone === 'muted' ? 'tl-help' : `tl-help tl-${tone}`
  if (!onClick) return <p className={className}>{children}</p>
  return (
    <button type="button" className={`${className} tl-error-jump`} title="Jump to this line" onClick={onClick}>
      {children}
    </button>
  )
}
