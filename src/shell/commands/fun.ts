import { useSys } from '../../lib/store'
import { systemStats } from '../../lib/processes'
import { C, stripAnsi } from '../../lib/ansi'
import { uptimeText } from './coreutils'
import type { Command, Ctx } from '../types'

// An original mountain-peak mark (not the official Arch logo) in Arch-ish blue.
const B = '\x1b[38;2;23;147;209m'
const LOGO = [
  '                   ▲',
  '                  ▲▲▲',
  '                 ▲▲▲▲▲',
  '                ▲▲▲▲▲▲▲',
  '               ▲▲▲▲▲▲▲▲▲',
  '              ▲▲▲▲▲▲▲▲▲▲▲',
  '             ▲▲▲▲▲▲ ▲▲▲▲▲▲',
  '            ▲▲▲▲▲▲   ▲▲▲▲▲▲',
  '           ▲▲▲▲▲▲     ▲▲▲▲▲▲',
  '          ▲▲▲▲▲▲  ▲▲▲  ▲▲▲▲▲▲',
  '         ▲▲▲▲▲▲  ▲▲▲▲▲  ▲▲▲▲▲▲',
  '        ▲▲▲▲▲      ▲      ▲▲▲▲▲',
  '       ▲▲▲▲                 ▲▲▲▲',
  '      ▲▲                       ▲▲',
]

function infoLines(ctx: Ctx) {
  const s = useSys.getState()
  const st = systemStats()
  const pk = Object.keys(s.installed).length + 412
  const res = `${window.screen.width}x${window.screen.height}`
  const used = (st.usedMb / 1024).toFixed(2)
  const kv = (k: string, v: string) => `${B}${C.bold}${k}${C.reset}: ${v}`
  return [
    `${B}${C.bold}arch${C.reset}@${B}${C.bold}archlinux${C.reset}`,
    '-----------------',
    kv('OS', 'Arch Linux x86_64'),
    kv('Host', 'Archland Sandbox Laptop'),
    kv('Kernel', `Linux ${s.installed.linux?.includes('6.12.6') ? '6.12.6' : '6.12.4'}-arch1-1`),
    kv('Uptime', uptimeText()),
    kv('Packages', `${pk} (pacman)`),
    kv('Shell', 'bash 5.2.37'),
    kv('Display (eDP-1)', `${res} @ 60 Hz`),
    kv('WM', s.stage === 'desktop' ? 'Hyprland 0.45.2 (Wayland)' : 'none (tty)'),
    kv('Theme', 'Catppuccin-Mocha [GTK3]'),
    kv('Icons', 'Papirus-Dark [GTK3]'),
    kv('Font', 'JetBrains Mono (11pt)'),
    kv('Terminal', ctx.shell.env.TERM === 'linux' ? 'tty1' : 'kitty 0.38.0'),
    kv('CPU', '12th Gen Intel(R) Core(TM) i7-12700H (16) @ 4.70 GHz'),
    kv('GPU', 'Intel Iris Xe Graphics @ 1.40 GHz [Integrated]'),
    kv('Memory', `${used} GiB / 15.50 GiB (${Math.round((st.usedMb / st.totalMb) * 100)}%)`),
    kv('Disk (/)', '61.12 GiB / 467.88 GiB (14%) - ext4'),
    kv('Local IP (wlan0)', '192.168.1.42/24'),
    kv('Locale', 'en_US.UTF-8'),
    '',
    ['\x1b[40m', '\x1b[41m', '\x1b[42m', '\x1b[43m', '\x1b[44m', '\x1b[45m', '\x1b[46m', '\x1b[47m'].map((c) => c + '   ').join('') + C.reset,
  ]
}

const fetch = (neo: boolean): Command => (ctx) => {
  const info = infoLines(ctx)
  const logo = LOGO
  const w = Math.max(...logo.map((l) => l.length)) + 4
  const narrow = ctx.io.cols() < 80
  const rows = Math.max(logo.length, info.length)
  for (let i = 0; i < rows; i++) {
    const l = narrow ? '' : (logo[i] ?? '').padEnd(w)
    ctx.out(`${narrow ? '' : B + C.bold}${l}${C.reset}${info[i] ?? ''}\n`)
  }
  if (neo) ctx.out(`${C.dim}(neofetch is unmaintained; fastfetch is the modern replacement)${C.reset}\n`)
  useSys.getState().markEvent(neo ? 'neofetch' : 'fastfetch')
  return 0
}

const cowsay: Command = (ctx) => {
  const text = ctx.args.join(' ') || (ctx.stdin ?? '').trim() || 'Moo! I use Arch, btw.'
  const lines: string[] = []
  const words = text.split(/\s+/)
  let cur = ''
  for (const w of words) {
    if ((cur + ' ' + w).trim().length > 38) { lines.push(cur); cur = w } else cur = (cur + ' ' + w).trim()
  }
  if (cur) lines.push(cur)
  const width = Math.max(...lines.map((l) => l.length))
  let out = ' ' + '_'.repeat(width + 2) + '\n'
  if (lines.length === 1) out += `< ${lines[0]} >\n`
  else lines.forEach((l, i) => {
    const [a, b] = i === 0 ? ['/', '\\'] : i === lines.length - 1 ? ['\\', '/'] : ['|', '|']
    out += `${a} ${l.padEnd(width)} ${b}\n`
  })
  out += ' ' + '-'.repeat(width + 2) + '\n'
  out += '        \\   ^__^\n         \\  (oo)\\_______\n            (__)\\       )\\/\\\n                ||----w |\n                ||     ||\n'
  ctx.out(out)
  return 0
}

const FIG: Record<string, string[]> = {
  A: [' _  ', '/_\\ ', '/ \\ '], B: ['__ ', '|_)', '|_)'], C: [' __', '/  ', '\\__'], D: ['__ ', '| \\', '|_/'], E: [' __', '|_ ', '|__'],
  F: [' __', '|_ ', '|  '], G: [' __ ', '/ _ ', '\\_| '], H: ['    ', '|__|', '|  |'], I: ['___', ' | ', '_|_'], J: ['   ', '  |', '\\_|'],
  K: ['   ', '|_/', '| \\'], L: ['   ', '|  ', '|__'], M: ['    ', '|\\/|', '|  |'], N: ['    ', '|\\ |', '| \\|'], O: [' __ ', '/  \\', '\\__/'],
  P: [' __ ', '|__)', '|   '], Q: [' __ ', '/  \\', '\\_\\/'], R: [' __ ', '|__)', '| \\ '], S: [' __', '(_ ', '__)'], T: ['___', ' | ', ' | '],
  U: ['    ', '|  |', '|__|'], V: ['    ', '\\  /', ' \\/ '], W: ['      ', '\\    /', ' \\/\\/ '], X: ['   ', '\\_/', '/ \\'], Y: ['   ', '\\_/', ' | '],
  Z: ['__', ' /', '/_'], ' ': ['  ', '  ', '  '], '!': [' ', '|', '.'], '0': [' _ ', '| |', '|_|'], '1': ['  ', '/|', ' |'], '2': ['_ ', ' )', '/_'],
  '3': ['_ ', '_)', '_)'], '4': ['   ', '|_|', '  |'], '5': [' _', '|_', ' _)'], '6': [' _ ', '|_ ', '|_)'], '7': ['__', ' /', '/ '], '8': [' _ ', '(_)', '(_)'], '9': [' _ ', '(_|', '  |'],
}

const figlet: Command = (ctx) => {
  const text = (ctx.args.join(' ') || 'Archland').toUpperCase()
  const rows = ['', '', '']
  for (const ch of text) {
    const g = FIG[ch] ?? FIG[' ']
    for (let i = 0; i < 3; i++) rows[i] += g[i] + ' '
  }
  ctx.out(rows.join('\n') + '\n')
  return 0
}

export const fun: Record<string, Command> = {
  fastfetch: fetch(false),
  neofetch: fetch(true),
  cowsay,
  figlet,
}

void stripAnsi
