import { useSys } from '../lib/store'
import { normMods } from './keys'
import type { Bind } from '../lib/hyprconf'

function describe(b: Bind): string {
  const a = b.arg
  switch (b.dispatcher) {
    case 'exec':
      if (/wofi|rofi/.test(a)) return 'App launcher (wofi)'
      if (a === 'kitty') return 'Terminal (kitty)'
      if (a === 'thunar') return 'File manager (Thunar)'
      if (a === 'firefox') return 'Web browser (Firefox)'
      if (a === 'hyprlock') return 'Lock screen'
      if (a === 'archland-cheatsheet') return 'This cheat sheet'
      if (a === 'archland-tutor') return 'Archland Tutor (missions)'
      if (a === 'archland-settings') return 'Hyprland Settings'
      return `Run: ${a}`
    case 'killactive': return 'Close focused window'
    case 'exit': return 'Exit Hyprland (log out to TTY)'
    case 'togglefloating': return 'Toggle floating'
    case 'fullscreen': return 'Toggle fullscreen'
    case 'togglesplit': return 'Toggle split direction'
    case 'movefocus': return `Focus ${({ l: 'left', r: 'right', u: 'up', d: 'down' } as any)[a]}`
    case 'movewindow': return `Swap window ${({ l: 'left', r: 'right', u: 'up', d: 'down' } as any)[a]}`
    case 'resizeactive': return `Resize (${a})`
    case 'workspace': return /^e/.test(a) ? `Workspace ${a.includes('+') ? 'next' : 'previous'}` : `Go to workspace ${a}`
    case 'movetoworkspace': return `Move window to workspace ${a}`
    default: return `${b.dispatcher} ${a}`
  }
}

const KEY_LABEL: Record<string, string> = { RETURN: 'Enter', SLASH: '/', LEFT: '←', RIGHT: '→', UP: '↑', DOWN: '↓', SPACE: 'Space', MOUSE_DOWN: 'Scroll ↓', MOUSE_UP: 'Scroll ↑' }

export function CheatSheet() {
  const config = useSys((s) => s.config)
  const binds = config.binds
  // collapse workspace 1-10 groups
  const rows: { keys: string; what: string }[] = []
  const seen = new Set<string>()
  for (const b of binds) {
    const mods = normMods(b.mods).join(' + ')
    if (b.dispatcher === 'workspace' && /^\d+$/.test(b.arg)) {
      if (!seen.has('ws' + mods)) { seen.add('ws' + mods); rows.push({ keys: `${mods} + 1…0`, what: 'Go to workspace 1–10' }) }
      continue
    }
    if (b.dispatcher === 'movetoworkspace' && /^\d+$/.test(b.arg)) {
      if (!seen.has('mws' + mods)) { seen.add('mws' + mods); rows.push({ keys: `${mods} + 1…0`, what: 'Move window to workspace 1–10' }) }
      continue
    }
    if (['movefocus', 'movewindow', 'resizeactive'].includes(b.dispatcher)) {
      const k = b.dispatcher + mods
      if (!seen.has(k)) { seen.add(k); rows.push({ keys: `${mods} + ←↑→↓`, what: b.dispatcher === 'movefocus' ? 'Move focus' : b.dispatcher === 'movewindow' ? 'Swap windows' : 'Resize window' }) }
      continue
    }
    rows.push({ keys: `${mods} + ${KEY_LABEL[b.key] ?? b.key}`, what: describe(b) })
  }
  const mm = normMods(config.mouseMod).join(' + ')
  rows.push({ keys: `${mm} + Left-drag`, what: 'Move window (swap if tiled)' })
  rows.push({ keys: `${mm} + Right-drag`, what: 'Resize window' })

  return (
    <div className="overlay" onMouseDown={() => useSys.getState().setUi({ cheatOpen: false })}>
      <div className="cheat" onMouseDown={(e) => e.stopPropagation()}>
        <div className="cheat-head">
          <h2>Keybindings</h2>
          <span>read live from <code>~/.config/hypr/hyprland.conf</code> · Esc to close</span>
        </div>
        <div className="cheat-grid">
          {rows.map((r, i) => (
            <div className="cheat-row" key={i}>
              <span className="cheat-keys">{r.keys.split(' + ').map((k, j) => <kbd key={j}>{k}</kbd>)}</span>
              <span>{r.what}</span>
            </div>
          ))}
        </div>
        <div className="cheat-foot">
          Terminal: <kbd>Tab</kbd> complete · <kbd>↑</kbd>/<kbd>↓</kbd> history · <kbd>Ctrl</kbd>+<kbd>C</kbd> cancel · <kbd>Ctrl</kbd>+<kbd>L</kbd> clear · <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>/<kbd>V</kbd> copy/paste
        </div>
      </div>
    </div>
  )
}
