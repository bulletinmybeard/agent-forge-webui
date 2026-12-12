import * as clipboard from './clipboard'
import * as color from './color'
import * as encode from './encode'
import * as file from './file'
import * as format from './format'
import * as hash from './hash'
import * as json from './json'
import * as random from './random'
import * as text from './text'
import * as validate from './validate'

export const api = {
  text,
  encode,
  validate,
  random,
  hash,
  clipboard,
  json,
  format,
  color,
  file,
} as const

export type Api = typeof api
export type { Hsl, Rgb } from './color'
export type { Format } from './encode'
export type { CaseMode, Counts } from './text'
