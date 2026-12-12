export interface Rgb {
  r: number
  g: number
  b: number
}

export interface Hsl {
  h: number
  s: number
  l: number
}

const clamp255 = (n: number): number => (Number.isFinite(n) ? Math.min(255, Math.max(0, Math.round(n))) : 0)

export function hexToRgb(input: string): Rgb | null {
  const hex = typeof input === 'string' ? input.trim().replace(/^#/, '') : ''
  const full = hex.length === 3 ? hex.replace(/./g, (c) => c + c) : hex
  if (!/^[0-9a-f]{6}$/i.test(full)) return null
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  }
}

const channels = (rgb: Rgb): [number, number, number] =>
  rgb && typeof rgb === 'object' ? [rgb.r, rgb.g, rgb.b] : [0, 0, 0]

export function rgbToHex(rgb: Rgb): string {
  return (
    '#' +
    channels(rgb)
      .map((c) => clamp255(c).toString(16).padStart(2, '0'))
      .join('')
  )
}

export function rgbToHsl(rgb: Rgb): Hsl {
  const [r, g, b] = channels(rgb)
  const rn = clamp255(r) / 255
  const gn = clamp255(g) / 255
  const bn = clamp255(b) / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const delta = max - min
  const l = (max + min) / 2

  let h = 0
  if (delta !== 0) {
    if (max === rn) h = ((gn - bn) / delta) % 6
    else if (max === gn) h = (bn - rn) / delta + 2
    else h = (rn - gn) / delta + 4
    h *= 60
    if (h < 0) h += 360
  }
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1))
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) }
}

// WCAG 2.1 relative luminance.
function luminance({ r, g, b }: Rgb): number {
  const channel = (value: number): number => {
    const c = clamp255(value) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrast(foreground: string, background: string): number | null {
  const a = hexToRgb(foreground)
  const b = hexToRgb(background)
  if (!a || !b) return null
  const la = luminance(a)
  const lb = luminance(b)
  const light = Math.max(la, lb)
  const dark = Math.min(la, lb)
  return (light + 0.05) / (dark + 0.05)
}
