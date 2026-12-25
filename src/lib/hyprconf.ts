// hyprland.conf: default text, parser and value updater.
import { THEMES, THEMED_WALLPAPERS, BARS, themeById, type BarStyle, type BarPos } from './themes'

export const DEFAULT_HYPR_CONF = `# ~/.config/hypr/hyprland.conf
# Archland sandbox. Edit this file, save it, then run:  hyprctl reload
# Wiki-style docs: run \`man hyprland\` in a terminal.

################
### MONITORS ###
################
monitor = ,preferred,auto,1

###################
### MY PROGRAMS ###
###################
$terminal = kitty
$fileManager = thunar
$menu = wofi --show drun
$browser = firefox

#################
### AUTOSTART ###
#################
exec-once = waybar
exec-once = mako

#####################
### LOOK AND FEEL ###
#####################
general {
    gaps_in = 5
    gaps_out = 10
    border_size = 2
    col.active_border = rgba(33ccffee) rgba(00ff99ee) 45deg
    col.inactive_border = rgba(595959aa)
    layout = dwindle
}

decoration {
    rounding = 12
    active_opacity = 1.0
    inactive_opacity = 0.92
    blur {
        enabled = true
        size = 3
    }
}

animations {
    enabled = yes
}

dwindle {
    preserve_split = true
}

input {
    kb_layout = us
    follow_mouse = 1
}

misc {
    # These four are sandbox shortcuts. On a real system the wallpaper comes from
    # hyprpaper, the bar from waybar, and colours from each app's own config.
    # Run \`rice list\` to see complete looks.
    wallpaper = 7
    theme = catppuccin-mocha
    bar = pills
    bar_position = top
}

###################
### KEYBINDINGS ###
###################
# In a browser on Windows, the Windows (SUPER) key is grabbed by Windows itself,
# so this sandbox uses ALT as the main modifier. Set it to SUPER if yours works.
$mainMod = ALT

bind = $mainMod, Q, exec, $terminal
bind = $mainMod, RETURN, exec, $terminal
bind = $mainMod, C, killactive,
bind = $mainMod, M, exit,
bind = $mainMod, E, exec, $fileManager
bind = $mainMod, B, exec, $browser
bind = $mainMod, V, togglefloating,
bind = $mainMod, R, exec, $menu
bind = $mainMod, D, exec, $menu
bind = $mainMod, J, togglesplit,
bind = $mainMod, F, fullscreen,
bind = $mainMod, L, exec, hyprlock
bind = $mainMod, SLASH, exec, archland-cheatsheet
bind = $mainMod, T, exec, archland-tutor
bind = $mainMod, H, exec, archland-commands
bind = $mainMod, G, exec, archland-rices
bind = $mainMod, S, exec, archland-settings

# Move focus with mainMod + arrow keys
bind = $mainMod, left, movefocus, l
bind = $mainMod, right, movefocus, r
bind = $mainMod, up, movefocus, u
bind = $mainMod, down, movefocus, d

# Swap windows with mainMod + SHIFT + arrow keys
bind = $mainMod SHIFT, left, movewindow, l
bind = $mainMod SHIFT, right, movewindow, r
bind = $mainMod SHIFT, up, movewindow, u
bind = $mainMod SHIFT, down, movewindow, d

# Resize with mainMod + CTRL + arrow keys
binde = $mainMod CTRL, left, resizeactive, -40 0
binde = $mainMod CTRL, right, resizeactive, 40 0
binde = $mainMod CTRL, up, resizeactive, 0 -40
binde = $mainMod CTRL, down, resizeactive, 0 40

# Switch workspaces with mainMod + [0-9]
bind = $mainMod, 1, workspace, 1
bind = $mainMod, 2, workspace, 2
bind = $mainMod, 3, workspace, 3
bind = $mainMod, 4, workspace, 4
bind = $mainMod, 5, workspace, 5
bind = $mainMod, 6, workspace, 6
bind = $mainMod, 7, workspace, 7
bind = $mainMod, 8, workspace, 8
bind = $mainMod, 9, workspace, 9
bind = $mainMod, 0, workspace, 10

# Move active window to a workspace with mainMod + SHIFT + [0-9]
bind = $mainMod SHIFT, 1, movetoworkspace, 1
bind = $mainMod SHIFT, 2, movetoworkspace, 2
bind = $mainMod SHIFT, 3, movetoworkspace, 3
bind = $mainMod SHIFT, 4, movetoworkspace, 4
bind = $mainMod SHIFT, 5, movetoworkspace, 5
bind = $mainMod SHIFT, 6, movetoworkspace, 6
bind = $mainMod SHIFT, 7, movetoworkspace, 7
bind = $mainMod SHIFT, 8, movetoworkspace, 8
bind = $mainMod SHIFT, 9, movetoworkspace, 9
bind = $mainMod SHIFT, 0, movetoworkspace, 10

# Scroll through existing workspaces with mainMod + scroll
bind = $mainMod, mouse_down, workspace, e+1
bind = $mainMod, mouse_up, workspace, e-1

# Move/resize windows with mainMod + LMB/RMB and dragging
bindm = $mainMod, mouse:272, movewindow
bindm = $mainMod, mouse:273, resizewindow

##############################
### WINDOWS AND WORKSPACES ###
##############################
windowrulev2 = float, class:^(org.gnome.Calculator)$
`

export type Bind = { mods: string[]; key: string; dispatcher: string; arg: string; repeat: boolean; line: number }

export type HyprConfig = {
  gaps_in: number
  gaps_out: number
  border_size: number
  activeBorder: string // css background
  inactiveBorder: string
  rounding: number
  active_opacity: number
  inactive_opacity: number
  blur: boolean
  animations: boolean
  follow_mouse: boolean
  wallpaper: number
  theme: string
  bar: BarStyle
  barPos: BarPos
  mainMod: string
  vars: Record<string, string>
  binds: Bind[]
  mouseMod: string[]
  floatClasses: string[]
  errors: string[]
}

function rgbaToCss(tok: string): string | null {
  const m = tok.match(/^rgba?\(([0-9a-fA-F]{6})([0-9a-fA-F]{2})?\)$/)
  if (m) {
    const hex = m[1]
    const a = m[2] ? parseInt(m[2], 16) / 255 : 1
    const r = parseInt(hex.slice(0, 2), 16), g = parseInt(hex.slice(2, 4), 16), b = parseInt(hex.slice(4, 6), 16)
    return `rgba(${r},${g},${b},${a.toFixed(2)})`
  }
  const m2 = tok.match(/^0x([0-9a-fA-F]{2})([0-9a-fA-F]{6})$/)
  if (m2) return `#${m2[2]}${m2[1]}`
  return null
}

function colorValue(v: string): string | null {
  const parts = v.trim().split(/\s+/)
  let angle = '45deg'
  const colors: string[] = []
  for (const p of parts) {
    if (/^-?\d+deg$/.test(p)) angle = p
    else {
      const c = rgbaToCss(p)
      if (!c) return null
      colors.push(c)
    }
  }
  if (!colors.length) return null
  if (colors.length === 1) return colors[0]
  return `linear-gradient(${angle}, ${colors.join(', ')})`
}

const truthy = (v: string) => ['1', 'yes', 'true', 'on'].includes(v.trim().toLowerCase())

export function parseHyprConf(text: string): HyprConfig {
  const cfg: HyprConfig = {
    gaps_in: 5, gaps_out: 10, border_size: 2,
    activeBorder: 'linear-gradient(45deg, rgba(51,204,255,0.93), rgba(0,255,153,0.93))',
    inactiveBorder: 'rgba(89,89,89,0.67)',
    rounding: 10, active_opacity: 1, inactive_opacity: 0.92, blur: true, animations: true,
    follow_mouse: true, wallpaper: 1, theme: 'catppuccin-mocha', bar: 'pills', barPos: 'top', mainMod: 'ALT', vars: {}, binds: [], mouseMod: ['ALT'], floatClasses: [], errors: [],
  }
  const stack: string[] = []
  const lines = text.split('\n')
  lines.forEach((raw, idx) => {
    const lineNo = idx + 1
    const line = raw.replace(/(^|\s)#.*$/, '').trim()
    if (!line) return
    if (line.endsWith('{')) {
      stack.push(line.slice(0, -1).trim())
      return
    }
    if (line === '}') {
      if (!stack.length) cfg.errors.push(`line ${lineNo}: unexpected '}'`)
      stack.pop()
      return
    }
    const eq = line.indexOf('=')
    if (eq < 0) {
      cfg.errors.push(`line ${lineNo}: invalid line "${line}"`)
      return
    }
    let key = line.slice(0, eq).trim()
    let val = line.slice(eq + 1).trim()
    if (key.startsWith('$')) {
      cfg.vars[key] = val.replace(/\$\w+/g, (v) => cfg.vars[v] ?? v)
      return
    }
    val = val.replace(/\$\w+/g, (v) => cfg.vars[v] ?? v)
    const full = [...stack, key].join(':')
    const num = (min: number, max: number) => {
      const n = Number(val)
      if (Number.isNaN(n) || n < min || n > max) {
        cfg.errors.push(`line ${lineNo}: invalid value "${val}" for ${full}`)
        return null
      }
      return n
    }
    switch (full) {
      case 'general:gaps_in': { const n = num(0, 100); if (n !== null) cfg.gaps_in = n; break }
      case 'general:gaps_out': { const n = num(0, 200); if (n !== null) cfg.gaps_out = n; break }
      case 'general:border_size': { const n = num(0, 20); if (n !== null) cfg.border_size = n; break }
      case 'general:col.active_border': { const c = colorValue(val); if (c) cfg.activeBorder = c; else cfg.errors.push(`line ${lineNo}: invalid color "${val}"`); break }
      case 'general:col.inactive_border': { const c = colorValue(val); if (c) cfg.inactiveBorder = c; else cfg.errors.push(`line ${lineNo}: invalid color "${val}"`); break }
      case 'decoration:rounding': { const n = num(0, 60); if (n !== null) cfg.rounding = n; break }
      case 'decoration:active_opacity': { const n = num(0.1, 1); if (n !== null) cfg.active_opacity = n; break }
      case 'decoration:inactive_opacity': { const n = num(0.1, 1); if (n !== null) cfg.inactive_opacity = n; break }
      case 'decoration:blur:enabled': cfg.blur = truthy(val); break
      case 'animations:enabled': cfg.animations = truthy(val); break
      case 'input:follow_mouse': cfg.follow_mouse = val.trim() !== '0'; break
      case 'misc:wallpaper': { const n = num(1, WALLPAPERS.length + THEMED_WALLPAPERS.length); if (n !== null) cfg.wallpaper = Math.round(n); break }
      case 'misc:theme': if (THEMES.some((t) => t.id === val)) cfg.theme = val; else cfg.errors.push(`line ${lineNo}: unknown theme "${val}"`); break
      case 'misc:bar': if ((BARS as readonly string[]).includes(val)) cfg.bar = val as BarStyle; else cfg.errors.push(`line ${lineNo}: bar must be one of ${BARS.join(', ')}`); break
      case 'misc:bar_position': if (val === 'top' || val === 'bottom') cfg.barPos = val; else cfg.errors.push(`line ${lineNo}: bar_position must be top or bottom`); break
      case 'bind':
      case 'binde':
      case 'bindm': {
        const parts = val.split(',').map((s) => s.trim())
        if (parts.length < 3) {
          cfg.errors.push(`line ${lineNo}: bind needs at least MODS, KEY, DISPATCHER`)
          break
        }
        const mods = parts[0].toUpperCase().split(/[\s+_]+/).filter(Boolean)
        if (key === 'bindm') {
          if (parts[1] === 'mouse:272') cfg.mouseMod = mods
          break
        }
        cfg.binds.push({ mods, key: parts[1].toUpperCase(), dispatcher: parts[2].toLowerCase(), arg: parts.slice(3).join(',').trim(), repeat: key === 'binde', line: lineNo })
        break
      }
      case 'windowrulev2': {
        const m = val.match(/^float\s*,\s*class:\^?\(?([^)$]+)\)?\$?/)
        if (m) cfg.floatClasses.push(m[1])
        break
      }
      default:
        // accepted but not simulated (monitor, exec-once, layout, input:kb_layout...)
        break
    }
  })
  if (stack.length) cfg.errors.push(`missing '}' for section "${stack.join(':')}"`)
  cfg.mainMod = (cfg.vars['$mainMod'] ?? 'ALT').toUpperCase()
  return cfg
}

/** Replace `key = value` inside a section of the conf (keeps comments and layout). */
export function setConfValue(text: string, section: string[], key: string, value: string): string {
  const lines = text.split('\n')
  const stack: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].replace(/(^|\s)#.*$/, '').trim()
    if (t.endsWith('{')) { stack.push(t.slice(0, -1).trim()); continue }
    if (t === '}') {
      if (stack.join(':') === section.join(':')) {
        // key not found inside the section: insert it
        lines.splice(i, 0, '    '.repeat(stack.length) + `${key} = ${value}`)
        return lines.join('\n')
      }
      stack.pop()
      continue
    }
    if (stack.join(':') === section.join(':')) {
      const m = lines[i].match(/^(\s*)([\w.]+)(\s*=\s*)(.*)$/)
      if (m && m[2] === key) {
        lines[i] = `${m[1]}${key}${m[3]}${value}`
        return lines.join('\n')
      }
    }
  }
  // the whole section is missing: add it at the end
  const open = section.map((s, i) => '    '.repeat(i) + s + ' {')
  const close = section.map((_, i) => '    '.repeat(i) + '}').reverse()
  return [text.replace(/\n*$/, ''), '', ...open, '    '.repeat(section.length) + `${key} = ${value}`, ...close, ''].join('\n')
}

/** Read the raw text of `key` inside a section, or null. */
export function getConfValue(text: string, section: string[], key: string): string | null {
  const stack: string[] = []
  for (const raw of text.split('\n')) {
    const t = raw.replace(/(^|\s)#.*$/, '').trim()
    if (t.endsWith('{')) stack.push(t.slice(0, -1).trim())
    else if (t === '}') stack.pop()
    else if (stack.join(':') === section.join(':')) {
      const eq = t.indexOf('=')
      if (eq > 0 && t.slice(0, eq).trim() === key) return t.slice(eq + 1).trim()
    }
  }
  return null
}

export function setConfVar(text: string, name: string, value: string): string {
  const re = new RegExp(`^(\\s*\\${name}\\s*=\\s*).*$`, 'm')
  return re.test(text) ? text.replace(re, `$1${value}`) : `${name} = ${value}\n` + text
}

export const WALLPAPERS: { name: string; css: string }[] = [
  { name: 'Hypr Aurora', css: 'radial-gradient(ellipse at 20% 15%, #3b2d6b 0%, transparent 55%), radial-gradient(ellipse at 85% 80%, #0e4b6b 0%, transparent 50%), radial-gradient(ellipse at 70% 20%, #6b2d5c 0%, transparent 45%), linear-gradient(160deg, #11111b 0%, #181825 60%, #0b0b12 100%)' },
  { name: 'Mocha Waves', css: 'repeating-radial-gradient(circle at 110% 120%, #1e1e2e 0 40px, #232338 40px 80px), linear-gradient(#1e1e2e,#1e1e2e)' },
  { name: 'Neon Dusk', css: 'linear-gradient(180deg, rgba(17,17,27,0) 55%, #11111b 100%), radial-gradient(circle at 50% 110%, #f5c2e7 0%, #cba6f7 18%, #45475a 40%, transparent 60%), linear-gradient(180deg, #1e1e2e, #302d41)' },
  { name: 'Arctic Blue', css: 'radial-gradient(ellipse at top left, #1d4e89 0%, transparent 60%), radial-gradient(ellipse at bottom right, #00b4d8 0%, transparent 55%), linear-gradient(135deg, #03045e, #0b132b)' },
  { name: 'Forest Mist', css: 'radial-gradient(ellipse at 30% 30%, #2d6a4f 0%, transparent 55%), radial-gradient(ellipse at 80% 70%, #1b4332 0%, transparent 60%), linear-gradient(160deg, #081c15, #0b0f0d)' },
  { name: 'Ember', css: 'radial-gradient(circle at 75% 25%, #fab387 0%, #eba0ac 12%, transparent 40%), radial-gradient(circle at 20% 90%, #f38ba8 0%, transparent 45%), linear-gradient(140deg, #1e1e2e, #2a1b2e)' },
]

export const wallpaperNames = () => [...WALLPAPERS, ...THEMED_WALLPAPERS].map((w) => w.name)
/** CSS background for wallpaper n (from 1), drawn in the given theme's colours. */
export function wallpaperCss(n: number, theme: string): string {
  if (n <= WALLPAPERS.length) return (WALLPAPERS[n - 1] ?? WALLPAPERS[0]).css
  return (THEMED_WALLPAPERS[n - WALLPAPERS.length - 1] ?? THEMED_WALLPAPERS[0]).make(themeById(theme))
}
