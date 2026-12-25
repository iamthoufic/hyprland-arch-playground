// Colour palettes, wallpapers and "rices" (complete looks).
// Palettes follow the published open-source colour schemes; a few in-between shades are derived.
// The rices themselves are original presets, not copies of anyone's dotfiles.

export type Palette = Record<
  'base' | 'mantle' | 'crust' | 'surface0' | 'surface1' | 'surface2' | 'overlay0' | 'overlay1' | 'text' | 'subtext' |
  'blue' | 'lavender' | 'sapphire' | 'teal' | 'green' | 'yellow' | 'peach' | 'red' | 'mauve' | 'pink', string>

const KEYS: (keyof Palette)[] = ['base', 'mantle', 'crust', 'surface0', 'surface1', 'surface2', 'overlay0', 'overlay1', 'text', 'subtext', 'blue', 'lavender', 'sapphire', 'teal', 'green', 'yellow', 'peach', 'red', 'mauve', 'pink']
const pal = (s: string) => Object.fromEntries(s.trim().split(/\s+/).map((h, i) => [KEYS[i], '#' + h])) as Palette

export type Theme = { id: string; name: string; light?: boolean; accent: [string, string]; p: Palette }

export const THEMES: Theme[] = [
  { id: 'catppuccin-mocha', name: 'Catppuccin Mocha', accent: ['#33ccff', '#00ff99'], p: pal('1e1e2e 181825 11111b 313244 45475a 585b70 6c7086 7f849c cdd6f4 a6adc8 89b4fa b4befe 74c7ec 94e2d5 a6e3a1 f9e2af fab387 f38ba8 cba6f7 f5c2e7') },
  { id: 'tokyo-night', name: 'Tokyo Night', accent: ['#7aa2f7', '#bb9af7'], p: pal('1a1b26 16161e 0f0f14 292e42 3b4261 414868 565f89 737aa2 c0caf5 a9b1d6 7aa2f7 b4c2f0 7dcfff 73daca 9ece6a e0af68 ff9e64 f7768e bb9af7 c0a0f0') },
  { id: 'gruvbox', name: 'Gruvbox Dark', accent: ['#fe8019', '#fabd2f'], p: pal('282828 1d2021 141617 3c3836 504945 665c54 7c6f64 928374 ebdbb2 d5c4a1 83a598 d5c4a1 83a598 8ec07c b8bb26 fabd2f fe8019 fb4934 d3869b d3869b') },
  { id: 'nord', name: 'Nord', accent: ['#88c0d0', '#81a1c1'], p: pal('2e3440 292e39 242933 3b4252 434c5e 4c566a 616e88 7b88a1 eceff4 d8dee9 81a1c1 d8dee9 88c0d0 8fbcbb a3be8c ebcb8b d08770 bf616a b48ead b48ead') },
  { id: 'rose-pine', name: 'Rosé Pine', accent: ['#ebbcba', '#c4a7e7'], p: pal('191724 16141f 0f0e17 26233a 403d52 524f67 6e6a86 908caa e0def4 b5b0d0 9ccfd8 c4a7e7 3e8fb0 9ccfd8 3e8fb0 f6c177 ebbcba eb6f92 c4a7e7 ebbcba') },
  { id: 'dracula', name: 'Dracula', accent: ['#bd93f9', '#ff79c6'], p: pal('282a36 21222c 191a21 343746 44475a 565a75 6272a4 7d8bb8 f8f8f2 d6d6e0 8be9fd bd93f9 8be9fd 8be9fd 50fa7b f1fa8c ffb86c ff5555 bd93f9 ff79c6') },
  { id: 'everforest', name: 'Everforest', accent: ['#a7c080', '#83c092'], p: pal('2d353b 272e33 1e2326 343f44 475258 56635f 7a8478 859289 d3c6aa c1b999 7fbbb3 d3c6aa 7fbbb3 83c092 a7c080 dbbc7f e69875 e67e80 d699b6 d699b6') },
  { id: 'kanagawa', name: 'Kanagawa', accent: ['#7e9cd8', '#ffa066'], p: pal('1f1f28 1a1a22 16161d 2a2a37 363646 54546d 727169 8a8980 dcd7ba c8c093 7e9cd8 9cabca 7fb4ca 7aa89f 98bb6c e6c384 ffa066 e46876 957fb8 d27e99') },
  { id: 'catppuccin-latte', name: 'Catppuccin Latte', light: true, accent: ['#8839ef', '#ea76cb'], p: pal('eff1f5 e6e9ef dce0e8 ccd0da bcc0cc acb0be 7c7f93 6c6f85 4c4f69 5c5f77 1e66f5 7287fd 209fb5 179299 40a02b df8e1d fe640b d20f39 8839ef ea76cb') },
  { id: 'mono', name: 'Monochrome', accent: ['#ededed', '#8a8a8a'], p: pal('121212 0d0d0d 080808 222222 333333 444444 6a6a6a 858585 ededed b5b5b5 d6d6d6 e2e2e2 bdbdbd c6c6c6 cfcfcf dedede c9c9c9 e07a7a c4c4c4 d0d0d0') },
]
export const themeById = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0]

export function applyTheme(id: string) {
  const t = themeById(id)
  const r = document.documentElement.style
  for (const k of KEYS) r.setProperty('--' + k, t.p[k])
  r.setProperty('--accent1', t.accent[0])
  r.setProperty('--accent2', t.accent[1])
  r.setProperty('color-scheme', t.light ? 'light' : 'dark')
  document.documentElement.dataset.light = t.light ? '1' : ''
}

// ------------------------------------------------------------------ wallpapers
const svg = (body: string, defs = '') =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${body}</svg>`)}") center / cover no-repeat`

function mix(a: string, b: string, t: number) {
  const n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16)
  return '#' + [0, 1, 2].map((i) => Math.round(n(a, i) * (1 - t) + n(b, i) * t).toString(16).padStart(2, '0')).join('')
}

/** A jagged or rolling ridge line, always the same for a given seed. */
function ridge(seed: number, y: number, amp: number, step: number, smooth: boolean) {
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  const pts: [number, number][] = []
  for (let x = -step; x <= 1600 + step; x += step) pts.push([x, y + (rnd() - 0.5) * amp * 2])
  let d = `M${pts[0][0]} ${pts[0][1].toFixed(0)}`
  for (let i = 1; i < pts.length; i++) {
    const [x, yy] = pts[i], [px, py] = pts[i - 1]
    d += smooth ? `C${px + step / 2} ${py.toFixed(0)} ${x - step / 2} ${yy.toFixed(0)} ${x} ${yy.toFixed(0)}` : `L${x} ${yy.toFixed(0)}`
  }
  return d + 'V900H-200Z'
}

const peaks = (t: Theme) => {
  const { p, accent: [a, b] } = t
  const far = mix(p.base, a, 0.38), near = t.light ? mix(p.surface1, a, 0.3) : p.crust
  const layer = (i: number) => mix(far, near, i / 4)
  return svg(
    `<rect width="1600" height="900" fill="url(#s)"/><circle cx="1130" cy="330" r="250" fill="url(#h)"/><circle cx="1130" cy="330" r="82" fill="${mix(b, '#ffffff', 0.25)}" opacity=".9"/>` +
    [[7, 480, 90, 110], [23, 560, 85, 95], [91, 640, 75, 85], [55, 730, 60, 75], [12, 810, 40, 60]].map(([sd, y, am, st], i) => `<path d="${ridge(sd, y, am, st, false)}" fill="${layer(i)}"/>`).join(''),
    `<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p.crust}"/><stop offset=".45" stop-color="${mix(p.base, a, 0.18)}"/><stop offset=".7" stop-color="${mix(p.base, b, 0.45)}"/></linearGradient><radialGradient id="h"><stop offset="0" stop-color="${b}" stop-opacity=".45"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient>`,
  )
}
const dunes = (t: Theme) => {
  const { p, accent: [a, b] } = t
  return svg(
    `<rect width="1600" height="900" fill="${p.base}"/>` +
    [[31, 300, 0.12], [77, 420, 0.24], [19, 540, 0.38], [63, 660, 0.54], [42, 780, 0.72]].map(([sd, y, m], i) => `<path d="${ridge(sd, y, 95, 320, true)}" fill="${mix(p.base, i % 2 ? a : b, m)}"/>`).join(''),
  )
}
const contours = (t: Theme) => {
  const { p, accent: [a, b] } = t
  const ring = (cx: number, cy: number, n: number, c: string) => Array.from({ length: n }, (_, i) => `<ellipse cx="${cx}" cy="${cy}" rx="${60 + i * 62}" ry="${38 + i * 44}" transform="rotate(${-18 + i * 2.4} ${cx} ${cy})" stroke="${c}" stroke-opacity="${(0.55 - i * 0.032).toFixed(2)}"/>`).join('')
  return svg(`<rect width="1600" height="900" fill="${p.mantle}"/><g fill="none" stroke-width="1.6">${ring(1240, 260, 15, a)}${ring(260, 760, 12, b)}</g>`)
}
const glow = (t: Theme) => {
  const { p, accent: [a, b] } = t
  return `radial-gradient(ellipse at 18% 12%, ${mix(p.base, a, 0.42)} 0%, transparent 52%), radial-gradient(ellipse at 88% 84%, ${mix(p.base, b, 0.42)} 0%, transparent 55%), linear-gradient(150deg, ${p.mantle}, ${p.crust})`
}

/** Drawn from the active palette, so they always match the theme. Numbered after the fixed ones. */
export const THEMED_WALLPAPERS: { name: string; make: (t: Theme) => string }[] = [
  { name: 'Peaks', make: peaks },
  { name: 'Dunes', make: dunes },
  { name: 'Contours', make: contours },
  { name: 'Glow', make: glow },
]

// ------------------------------------------------------------------ rices
export const BARS = ['pills', 'islands', 'solid', 'minimal'] as const
export type BarStyle = (typeof BARS)[number]
export type BarPos = 'top' | 'bottom'

export type Rice = {
  id: string; name: string; blurb: string; theme: string
  gaps_in: number; gaps_out: number; border: number; rounding: number; inactive: number
  blur: boolean; bar: BarStyle; pos: BarPos; wall: number
}
const r = (id: string, name: string, theme: string, blurb: string, gaps: [number, number], border: number, rounding: number, inactive: number, bar: BarStyle, pos: BarPos, wall: number, blur = true): Rice =>
  ({ id, name, theme, blurb, gaps_in: gaps[0], gaps_out: gaps[1], border, rounding, inactive, bar, pos, wall, blur })

export const RICES: Rice[] = [
  r('archland', 'Archland', 'catppuccin-mocha', 'The default. Soft pastels, floating pills, cyan-to-green borders.', [5, 10], 2, 12, 0.92, 'pills', 'top', 7),
  r('tokyo', 'Midnight Grid', 'tokyo-night', 'Sharp corners, small gaps and one solid bar. Built for getting work done.', [3, 6], 2, 0, 0.96, 'solid', 'top', 9),
  r('gruvbox', 'Warm Terminal', 'gruvbox', 'Retro oranges and browns with thick borders. Easy on tired eyes.', [4, 8], 3, 4, 0.95, 'solid', 'bottom', 8),
  r('nord', 'Fjord', 'nord', 'Cold blues, wide gaps and thin lines. Quiet and tidy.', [8, 18], 1, 14, 0.94, 'islands', 'top', 7),
  r('rose', 'Rosé Evening', 'rose-pine', 'Big rounded windows, glassy blur and muted pinks.', [7, 16], 2, 20, 0.86, 'islands', 'top', 8),
  r('dracula', 'Night Shift', 'dracula', 'High contrast purple and pink with a glow behind everything.', [5, 12], 2, 10, 0.9, 'pills', 'bottom', 10),
  r('forest', 'Cabin', 'everforest', 'Mossy greens and a bar that nearly disappears.', [6, 14], 2, 8, 0.93, 'minimal', 'top', 7),
  r('kanagawa', 'Ink Wave', 'kanagawa', 'Deep ink blue with a flash of orange, after the woodblock print.', [5, 12], 2, 6, 0.93, 'minimal', 'top', 8),
  r('latte', 'Daylight', 'catppuccin-latte', 'A proper light theme, for bright rooms.', [6, 14], 2, 16, 0.96, 'islands', 'top', 8),
  r('mono', 'No Distractions', 'mono', 'Black, white, no gaps, no blur. Only the work.', [0, 0], 1, 0, 0.9, 'solid', 'top', 9, false),
]

/** Well-known community setups. Facts checked against GitHub, December 2026. */
export const FAMOUS: { name: string; repo: string; stars: string; what: string; like: string }[] = [
  { name: 'Omarchy', repo: 'omacom/omarchy', stars: '49k', what: 'A complete, opinionated Arch + Hyprland system rather than a set of dotfiles. The quickest way to a finished desktop.', like: 'tokyo' },
  { name: 'end-4 / dots-hyprland', repo: 'end-4/dots-hyprland', stars: '17k', what: 'Usability-first dotfiles with rich widgets and sidebars, and colours generated from your wallpaper.', like: 'rose' },
  { name: 'Caelestia', repo: 'caelestia-dots/shell', stars: '14k', what: 'A fluid, morphing desktop shell. Known for its smooth motion.', like: 'latte' },
  { name: 'HyDE', repo: 'HyDE-Project/HyDE', stars: '10k', what: 'A theme-switching environment, and the active successor to prasanthrangan/hyprdots.', like: 'archland' },
  { name: 'ML4W', repo: 'mylinuxforwork/dotfiles', stars: '5k', what: 'A full-featured setup for Arch, Fedora and openSUSE. A gentle start for newcomers.', like: 'nord' },
  { name: 'JaKooLit', repo: 'JaKooLit/Hyprland-Dots', stars: '3.6k', what: 'One set of dotfiles shared by install scripts for several distributions.', like: 'dracula' },
]
