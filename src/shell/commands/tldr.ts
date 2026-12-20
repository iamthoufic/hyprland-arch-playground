import { C } from '../../lib/ansi'
import { REF, findEntry } from '../../lib/commandRef'
import type { Command } from '../types'

// tldr: short, practical examples (the real tool is `pacman -S tldr`).
export const tldr: Command = (ctx) => {
  const q = ctx.args.filter((a) => !a.startsWith('-')).join(' ')
  if (ctx.args.includes('--list') || ctx.args.includes('-l')) {
    for (const cat of REF) ctx.out(`${C.bblue}${C.bold}${cat.title}${C.reset}\n  ${cat.entries.map((e) => e.name).join(', ')}\n`)
    return 0
  }
  if (!q) {
    ctx.out(`usage: tldr <command>     e.g. ${C.bold}tldr grep${C.reset}, ${C.bold}tldr pacman${C.reset}\n       tldr --list         every page\n\nPress ${C.bold}F1${C.reset} for the searchable Command Reference.\n`)
    return 0
  }
  const hit = findEntry(q)
  if (!hit) {
    ctx.err(`tldr: no page for '${q}'. Try ${C.bold}man ${q}${C.reset}, or ${C.bold}tldr --list${C.reset}.\n`)
    return 1
  }
  const { entry } = hit
  let o = `\n  ${C.bold}${C.bgreen}${entry.name}${C.reset}\n\n  ${entry.desc}\n`
  if (entry.win) o += `  ${C.dim}On Windows: ${entry.win}${C.reset}\n`
  if (entry.note) o += `  ${C.yellow}${entry.note}${C.reset}\n`
  o += '\n'
  for (const ex of entry.examples) o += `  ${C.green}- ${ex.d}:${C.reset}\n\n    ${C.bcyan}${ex.c}${C.reset}\n\n`
  ctx.out(o)
  return 0
}
