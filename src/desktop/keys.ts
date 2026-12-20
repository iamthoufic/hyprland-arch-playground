import type { Bind } from '../lib/hyprconf'

const NORM: Record<string, string> = { CONTROL: 'CTRL', WIN: 'SUPER', LOGO: 'SUPER', MOD4: 'SUPER', META: 'SUPER', ALT_L: 'ALT', MOD1: 'ALT' }

export function keyName(e: KeyboardEvent): string {
  const c = e.code
  if (c.startsWith('Key')) return c.slice(3)
  if (c.startsWith('Digit')) return c.slice(5)
  if (c.startsWith('Numpad') && /\d$/.test(c)) return c.slice(-1)
  const map: Record<string, string> = {
    Enter: 'RETURN', NumpadEnter: 'RETURN', Space: 'SPACE', Slash: 'SLASH', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', ArrowUp: 'UP', ArrowDown: 'DOWN',
    Escape: 'ESCAPE', Tab: 'TAB', Backspace: 'BACKSPACE', Minus: 'MINUS', Equal: 'EQUAL', Comma: 'COMMA', Period: 'PERIOD', Semicolon: 'SEMICOLON',
    BracketLeft: 'BRACKETLEFT', BracketRight: 'BRACKETRIGHT', Backquote: 'GRAVE', Delete: 'DELETE', Print: 'PRINT',
  }
  return map[c] ?? c.toUpperCase()
}

const ALIAS: Record<string, string> = { ENTER: 'RETURN', SPACE: 'SPACE', '/': 'SLASH', ESC: 'ESCAPE' }

export function eventMods(e: { altKey: boolean; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean }) {
  const m: string[] = []
  if (e.altKey) m.push('ALT')
  if (e.shiftKey) m.push('SHIFT')
  if (e.ctrlKey) m.push('CTRL')
  if (e.metaKey) m.push('SUPER')
  return m.sort()
}

export function normMods(mods: string[]) {
  return [...new Set(mods.map((m) => NORM[m] ?? m))].sort()
}

export function matchBind(binds: Bind[], e: KeyboardEvent): Bind | null {
  const key = keyName(e)
  const mods = eventMods(e).join('+')
  for (const b of binds) {
    const bk = ALIAS[b.key] ?? b.key
    if (bk !== key) continue
    if (normMods(b.mods).join('+') !== mods) continue
    return b
  }
  return null
}

export function prettyMods(mods: string[]) {
  return normMods(mods).map((m) => (m === 'SUPER' ? 'SUPER' : m)).join(' + ')
}
