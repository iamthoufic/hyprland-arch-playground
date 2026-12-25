// Applies rices by editing ~/.config/hypr/hyprland.conf, the same file the user edits by hand.
import { useSys, vfs, confPath } from './store'
import { setConfValue, getConfValue } from './hyprconf'
import { HOME } from './fs'
import { RICES, themeById, applyTheme, type Rice, type Theme } from './themes'

const PREV = HOME + '/.config/hypr/rice-previous.conf'
const KITTY = HOME + '/.config/kitty/current-theme.conf'

type Edit = [section: string[], key: string, value: string]
const LOOK: [string[], string, string][] = [
  [['general'], 'gaps_in', '5'], [['general'], 'gaps_out', '10'], [['general'], 'border_size', '2'],
  [['general'], 'col.active_border', 'rgba(33ccffee) rgba(00ff99ee) 45deg'], [['general'], 'col.inactive_border', 'rgba(595959aa)'],
  [['decoration'], 'rounding', '10'], [['decoration'], 'inactive_opacity', '0.92'], [['decoration', 'blur'], 'enabled', 'true'],
  [['misc'], 'theme', 'catppuccin-mocha'], [['misc'], 'bar', 'pills'], [['misc'], 'bar_position', 'top'], [['misc'], 'wallpaper', '1'],
]

const hex = (c: string) => c.slice(1)
export const borderValue = (t: Theme) => `rgba(${hex(t.accent[0])}ee) rgba(${hex(t.accent[1])}ee) 45deg`
const inactiveValue = (t: Theme) => `rgba(${hex(t.p.surface1)}aa)`

export function editConf(edits: Edit[]) {
  let text = vfs.read(confPath())
  for (const [s, k, v] of edits) text = setConfValue(text, s, k, v)
  vfs.write(confPath(), text)
  useSys.getState().reloadConfig()
}

export const themeEdits = (id: string): Edit[] => {
  const t = themeById(id)
  return [[['misc'], 'theme', id], [['general'], 'col.active_border', borderValue(t)], [['general'], 'col.inactive_border', inactiveValue(t)]]
}

function riceEdits(r: Rice): Edit[] {
  return [
    ...themeEdits(r.theme),
    [['general'], 'gaps_in', `${r.gaps_in}`], [['general'], 'gaps_out', `${r.gaps_out}`], [['general'], 'border_size', `${r.border}`],
    [['decoration'], 'rounding', `${r.rounding}`], [['decoration'], 'inactive_opacity', `${r.inactive}`], [['decoration', 'blur'], 'enabled', `${r.blur}`],
    [['misc'], 'bar', r.bar], [['misc'], 'bar_position', r.pos], [['misc'], 'wallpaper', `${r.wall}`],
  ]
}

/** The rice whose every look setting matches the current config, if any. */
export function currentRice(text: string): Rice | undefined {
  const same = (a: string, b: string) => a === b || (a !== '' && Number(a) === Number(b))
  return RICES.find((r) => riceEdits(r).every(([s, k, v]) => same(getConfValue(text, s, k) ?? '', v)))
}

export function applyRice(r: Rice) {
  const text = vfs.read(confPath())
  // remember only the look, so undo never touches keybinds edited in between
  if (currentRice(text)?.id !== r.id) {
    vfs.write(PREV, LOOK.map(([s, k, d]) => `${s.join(':')}:${k} = ${getConfValue(text, s, k) ?? d}`).join('\n') + '\n')
  }
  editConf(riceEdits(r))
  try { vfs.write(KITTY, kittyColors(themeById(r.theme))) } catch { /* the user removed ~/.config/kitty */ }
  useSys.getState().markEvent('rice-apply')
}

export const canUndo = () => vfs.exists(PREV)
export function undoRice(): boolean {
  if (!canUndo()) return false
  const lines = vfs.read(PREV).split('\n')
  editConf(LOOK.map(([s, k, d]) => {
    const pre = `${s.join(':')}:${k} = `
    return [s, k, lines.find((l) => l.startsWith(pre))?.slice(pre.length) ?? d] as Edit
  }))
  vfs.remove(PREV)
  return true
}

function kittyColors(t: Theme) {
  const p = t.p
  const c = [p.surface1, p.red, p.green, p.yellow, p.blue, p.pink, p.teal, p.subtext]
  return [
    `# ${t.name}`, `foreground ${p.text}`, `background ${p.base}`, `cursor ${p.text}`, `selection_background ${p.surface2}`,
    ...c.map((x, i) => `color${i} ${x}`), ...c.map((x, i) => `color${i + 8} ${i === 0 ? p.surface2 : x}`),
  ].join('\n') + '\n'
}

/** Config for a real machine: only options that exist outside the sandbox. */
export function exportRice(r: Rice): string {
  const t = themeById(r.theme)
  return `# ${r.name} (${t.name}), exported from Archland
# --- add to ~/.config/hypr/hyprland.conf ---
general {
    gaps_in = ${r.gaps_in}
    gaps_out = ${r.gaps_out}
    border_size = ${r.border}
    col.active_border = ${borderValue(t)}
    col.inactive_border = ${inactiveValue(t)}
}
decoration {
    rounding = ${r.rounding}
    inactive_opacity = ${r.inactive}
    blur {
        enabled = ${r.blur}
    }
}

# --- save as ~/.config/kitty/current-theme.conf, ---
# --- then add "include current-theme.conf" to kitty.conf ---
${kittyColors(t)}`
}

// keep the page's colours in step with the config
applyTheme(useSys.getState().config.theme)
useSys.subscribe((s, p) => {
  if (s.config.theme !== p.config.theme) applyTheme(s.config.theme)
})
