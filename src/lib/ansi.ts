// Minimal ANSI SGR parser for terminal rendering.

export type Span = { text: string; fg?: string; bg?: string; bold?: boolean; dim?: boolean; italic?: boolean; underline?: boolean; inverse?: boolean }

const BASE = ['var(--surface1)', 'var(--red)', 'var(--green)', 'var(--yellow)', 'var(--blue)', 'var(--pink)', 'var(--teal)', 'var(--subtext)']
const BRIGHT = ['var(--surface2)', 'var(--red)', 'var(--green)', 'var(--yellow)', 'var(--blue)', 'var(--pink)', 'var(--teal)', 'var(--subtext)']

export const C = {
  reset: '\x1b[0m', bold: '\x1b[1m', dim: '\x1b[2m', italic: '\x1b[3m', ul: '\x1b[4m', inv: '\x1b[7m',
  red: '\x1b[31m', green: '\x1b[32m', yellow: '\x1b[33m', blue: '\x1b[34m', magenta: '\x1b[35m', cyan: '\x1b[36m', white: '\x1b[37m', gray: '\x1b[90m',
  bred: '\x1b[1;31m', bgreen: '\x1b[1;32m', byellow: '\x1b[1;33m', bblue: '\x1b[1;34m', bmagenta: '\x1b[1;35m', bcyan: '\x1b[1;36m', bwhite: '\x1b[1;37m',
}

export function stripAnsi(s: string) {
  return s.replace(/\x1b\[[0-9;]*m/g, '')
}

export function parseAnsi(line: string): Span[] {
  const spans: Span[] = []
  let cur: Span = { text: '' }
  const re = /\x1b\[([0-9;]*)m/g
  let last = 0
  let m: RegExpExecArray | null
  const push = (t: string) => {
    if (!t) return
    spans.push({ ...cur, text: t })
  }
  while ((m = re.exec(line))) {
    push(line.slice(last, m.index))
    last = re.lastIndex
    const codes = m[1] === '' ? [0] : m[1].split(';').map(Number)
    for (let i = 0; i < codes.length; i++) {
      const c = codes[i]
      if (c === 0) cur = { text: '' }
      else if (c === 1) cur.bold = true
      else if (c === 2) cur.dim = true
      else if (c === 3) cur.italic = true
      else if (c === 4) cur.underline = true
      else if (c === 7) cur.inverse = true
      else if (c === 22) { cur.bold = false; cur.dim = false }
      else if (c === 39) cur.fg = undefined
      else if (c === 49) cur.bg = undefined
      else if (c >= 30 && c <= 37) cur.fg = BASE[c - 30]
      else if (c >= 90 && c <= 97) cur.fg = BRIGHT[c - 90]
      else if (c >= 40 && c <= 47) cur.bg = BASE[c - 40]
      else if ((c === 38 || c === 48) && codes[i + 1] === 2) {
        const col = `rgb(${codes[i + 2]},${codes[i + 3]},${codes[i + 4]})`
        if (c === 38) cur.fg = col
        else cur.bg = col
        i += 4
      }
    }
  }
  push(line.slice(last))
  return spans
}
