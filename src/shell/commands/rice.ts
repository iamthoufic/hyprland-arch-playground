import { C } from '../../lib/ansi'
import { vfs, confPath } from '../../lib/store'
import { RICES, themeById } from '../../lib/themes'
import { applyRice, undoRice, currentRice, exportRice } from '../../lib/rice'
import type { Command } from '../types'

const dot = (hex: string) => `\x1b[38;2;${parseInt(hex.slice(1, 3), 16)};${parseInt(hex.slice(3, 5), 16)};${parseInt(hex.slice(5, 7), 16)}m●${C.reset}`
const USAGE = `usage: rice list            show every look
       rice apply <name>    switch to one, e.g. rice apply nord
       rice random          surprise me
       rice undo            go back to the look you had before
       rice export <name>   print a config for a real machine
(rice is an Archland helper. Real systems use dotfiles from GitHub.)
`

export const rice: Command = (ctx) => {
  const [sub, name] = ctx.args
  if (!vfs.exists(confPath())) { ctx.err('rice: ~/.config/hypr/hyprland.conf not found\n'); return 1 }
  const cur = currentRice(vfs.read(confPath()))
  if (!sub || sub === '-h' || sub === '--help') { ctx.out(USAGE); return 0 }
  if (sub === 'list' || sub === 'ls') {
    for (const r of RICES) {
      const t = themeById(r.theme)
      ctx.out(`${cur?.id === r.id ? `${C.bgreen}*${C.reset}` : ' '} ${C.bold}${r.id.padEnd(10)}${C.reset} ${[t.accent[0], t.accent[1], t.p.red, t.p.green, t.p.blue].map(dot).join('')}  ${r.name.padEnd(16)} ${C.dim}${t.name}${C.reset}\n`)
    }
    return 0
  }
  if (sub === 'undo') {
    if (undoRice()) { ctx.out('Restored your previous look.\n'); return 0 }
    ctx.err('rice: nothing to undo\n')
    return 1
  }
  if (sub !== 'apply' && sub !== 'export' && sub !== 'random') { ctx.err(`rice: unknown command '${sub}'\n${USAGE}`); return 1 }
  const others = RICES.filter((r) => r.id !== cur?.id)
  const r = sub === 'random' ? others[Math.floor(Math.random() * others.length)] : RICES.find((x) => x.id === name)
  if (!r) { ctx.err(name ? `rice: no look called '${name}'. Try: rice list\n` : `rice: which one? Try: rice list\n`); return 1 }
  if (sub === 'export') { ctx.out(exportRice(r)); return 0 }
  applyRice(r)
  ctx.out(`${C.green}✔${C.reset} ${C.bold}${r.name}${C.reset} (${themeById(r.theme).name}). Undo with: rice undo\n`)
  return 0
}
