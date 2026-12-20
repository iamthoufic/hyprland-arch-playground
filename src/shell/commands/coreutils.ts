import { vfs, useSys } from '../../lib/store'
import { normalize, basename, dirname, modeString, nodeSize, FsError, HOME, type Node } from '../../lib/fs'
import { C, stripAnsi } from '../../lib/ansi'
import { parseFlags, type Command, type Ctx } from '../types'
import { MAN_PAGES } from './manpages'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export function lsDate(t: number) {
  const d = new Date(t)
  return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export function human(bytes: number) {
  const u = ['', 'K', 'M', 'G', 'T']
  let i = 0
  let n = bytes
  while (n >= 1024 && i < u.length - 1) { n /= 1024; i++ }
  return i === 0 ? String(n) : (n < 10 ? n.toFixed(1) : Math.round(n).toString()) + u[i]
}

const p = (ctx: Ctx, path: string) => normalize(path, ctx.cwd)

export function colorName(name: string, n: Node, color: boolean) {
  if (!color) return name
  if (n.type === 'dir') return `${C.bblue}${name}${C.reset}`
  if (n.content.startsWith('-> ')) return `${C.bcyan}${name}${C.reset}`
  if (n.mode & 0o100) return `${C.bgreen}${name}${C.reset}`
  if (/\.(png|jpe?g|gif|svg|webp)$/i.test(name)) return `${C.bmagenta}${name}${C.reset}`
  if (/\.(zip|tar|gz|xz|zst)$/i.test(name)) return `${C.bred}${name}${C.reset}`
  return name
}

/** Lay out names in columns like GNU ls. */
export function columns(items: string[], width: number): string {
  if (!items.length) return ''
  const lens = items.map((s) => stripAnsi(s).length)
  for (let cols = Math.min(items.length, 12); cols >= 1; cols--) {
    const rows = Math.ceil(items.length / cols)
    const colW: number[] = []
    for (let c = 0; c < cols; c++) {
      let m = 0
      for (let r = 0; r < rows; r++) {
        const i = c * rows + r
        if (i < items.length) m = Math.max(m, lens[i])
      }
      colW.push(m + 2)
    }
    if (colW.reduce((a, b) => a + b, 0) <= width || cols === 1) {
      let out = ''
      for (let r = 0; r < rows; r++) {
        let line = ''
        for (let c = 0; c < cols; c++) {
          const i = c * rows + r
          if (i >= items.length) continue
          line += items[i] + (c < cols - 1 ? ' '.repeat(colW[c] - lens[i]) : '')
        }
        out += line.trimEnd() + '\n'
      }
      return out
    }
  }
  return items.join('\n') + '\n'
}

const ls: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  const all = flags.has('a')
  const almost = flags.has('A')
  const long = flags.has('l')
  const hum = flags.has('h')
  const one = flags.has('1') || !ctx.isTTY
  const color = ctx.isTTY && !flags.has('color=never')
  const recursive = flags.has('R')
  const targets = rest.length ? rest : ['.']
  let code = 0
  const showDir = (path: string, label: string | null) => {
    const node = vfs.get(path)!
    let entries: [string, Node][] = node.type === 'dir' ? Object.entries(node.children) : [[label ?? basename(path), node]]
    if (node.type === 'dir' && path === '/root' && !ctx.root) {
      ctx.err(`ls: cannot open directory '${label ?? path}': Permission denied\n`)
      code = 2
      return
    }
    if (!(all || almost)) entries = entries.filter(([n]) => !n.startsWith('.'))
    entries.sort((a, b) => a[0].replace(/^\./, '').localeCompare(b[0].replace(/^\./, '')))
    if (flags.has('t')) entries.sort((a, b) => b[1].mtime - a[1].mtime)
    if (flags.has('S')) entries.sort((a, b) => nodeSize(b[1]) - nodeSize(a[1]))
    if (flags.has('r')) entries.reverse()
    if (all && node.type === 'dir') entries = [['.', node], ['..', vfs.get(dirname(path))!], ...entries]
    if (label !== null) ctx.out(`${label}:\n`)
    if (long) {
      const total = entries.reduce((a, [, n]) => a + Math.ceil(nodeSize(n) / 4096) * 4, 0)
      if (node.type === 'dir') ctx.out(`total ${total}\n`)
      const sizes = entries.map(([, n]) => (hum ? human(nodeSize(n)) : String(nodeSize(n))))
      const sw = Math.max(...sizes.map((s) => s.length), 1)
      entries.forEach(([name, n], i) => {
        const links = n.type === 'dir' ? Object.values(n.children).filter((c) => c.type === 'dir').length + 2 : 1
        const link = n.type === 'file' && n.content.startsWith('-> ') ? ' -> ' + n.content.slice(3).trim() : ''
        const isLink = !!link
        const mode = isLink ? 'l' + modeString(n).slice(1) : modeString(n)
        ctx.out(`${mode} ${String(links).padStart(2)} ${n.owner.padEnd(4)} ${n.owner.padEnd(4)} ${sizes[i].padStart(sw)} ${lsDate(n.mtime)} ${colorName(name, n, color)}${link}\n`)
      })
    } else {
      const names = entries.map(([name, n]) => colorName(name, n, color))
      ctx.out(one ? names.map((x) => x + '\n').join('') : columns(names, ctx.io.cols()))
    }
    if (recursive && node.type === 'dir') {
      for (const [name, n] of entries) {
        if (n.type === 'dir' && name !== '.' && name !== '..') {
          ctx.out('\n')
          showDir(normalize(name, path), (label ?? '.') + '/' + name)
        }
      }
    }
  }
  const files = targets.filter((t) => vfs.get(p(ctx, t))?.type === 'file')
  const dirs = targets.filter((t) => vfs.get(p(ctx, t))?.type === 'dir')
  for (const t of targets) if (!vfs.exists(p(ctx, t))) { ctx.err(`ls: cannot access '${t}': No such file or directory\n`); code = 2 }
  if (files.length) {
    if (long) files.forEach((f) => showDir(p(ctx, f), f))
    else ctx.out(columns(files.map((f) => colorName(f, vfs.get(p(ctx, f))!, color)), ctx.io.cols()))
  }
  dirs.forEach((d, i) => {
    if (i > 0 || files.length) ctx.out('\n')
    showDir(p(ctx, d), targets.length > 1 || recursive ? d : null)
  })
  if (flags.has('a')) useSys.getState().markEvent('ls-a')
  if (long) useSys.getState().markEvent('ls-l')
  return code
}

const mkdir: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  if (!rest.length) { ctx.err('mkdir: missing operand\n'); return 1 }
  let code = 0
  for (const d of rest) {
    try {
      vfs.mkdir(p(ctx, d), { parents: flags.has('p'), root: ctx.root })
      if (flags.has('v')) ctx.out(`mkdir: created directory '${d}'\n`)
    } catch (e) {
      ctx.err(`mkdir: ${(e as Error).message}\n`)
      code = 1
    }
  }
  return code
}

const rmdir: Command = (ctx) => {
  let code = 0
  for (const d of ctx.args) {
    const n = vfs.get(p(ctx, d))
    if (!n) { ctx.err(`rmdir: failed to remove '${d}': No such file or directory\n`); code = 1; continue }
    if (n.type !== 'dir') { ctx.err(`rmdir: failed to remove '${d}': Not a directory\n`); code = 1; continue }
    try { vfs.remove(p(ctx, d), { dirOnly: true, root: ctx.root }) } catch (e) { ctx.err(`rmdir: ${(e as Error).message}\n`); code = 1 }
  }
  return code
}

const touch: Command = (ctx) => {
  const { rest } = parseFlags(ctx.args)
  if (!rest.length) { ctx.err('touch: missing file operand\n'); return 1 }
  let code = 0
  for (const f of rest) {
    try { vfs.touch(p(ctx, f), ctx.root) } catch (e) { ctx.err(`touch: ${(e as Error).message.replace(/^.*?: /, `cannot touch '${f}': `)}\n`); code = 1 }
  }
  return code
}

const cp: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  if (rest.length < 2) { ctx.err(`cp: missing destination file operand after '${rest[0] ?? ''}'\n`); return 1 }
  const dest = rest[rest.length - 1]
  const srcs = rest.slice(0, -1)
  if (srcs.length > 1 && !vfs.isDir(p(ctx, dest))) { ctx.err(`cp: target '${dest}': Not a directory\n`); return 1 }
  let code = 0
  for (const s of srcs) {
    try {
      vfs.copy(p(ctx, s), p(ctx, dest), { recursive: flags.has('r') || flags.has('R') || flags.has('a'), root: ctx.root })
      if (flags.has('v')) ctx.out(`'${s}' -> '${dest}'\n`)
    } catch (e) { ctx.err(`cp: ${(e as Error).message}\n`); code = 1 }
  }
  return code
}

const mv: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  if (rest.length < 2) { ctx.err(`mv: missing destination file operand after '${rest[0] ?? ''}'\n`); return 1 }
  const dest = rest[rest.length - 1]
  const srcs = rest.slice(0, -1)
  if (srcs.length > 1 && !vfs.isDir(p(ctx, dest))) { ctx.err(`mv: target '${dest}': Not a directory\n`); return 1 }
  let code = 0
  for (const s of srcs) {
    try {
      vfs.move(p(ctx, s), p(ctx, dest), ctx.root)
      if (flags.has('v')) ctx.out(`renamed '${s}' -> '${dest}'\n`)
    } catch (e) { ctx.err(`mv: ${(e as Error).message}\n`); code = 1 }
  }
  return code
}

const rm: Command = async (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  const force = flags.has('f')
  const rec = flags.has('r') || flags.has('R') || flags.has('recursive')
  if (!rest.length) { if (!force) ctx.err('rm: missing operand\n'); return force ? 0 : 1 }
  let code = 0
  for (const f of rest) {
    const path = p(ctx, f)
    if (path === '/' || (rec && (path === '/usr' || path === '/etc' || path === '/home'))) {
      if (path === '/' && !flags.has('no-preserve-root')) {
        ctx.err(`rm: it is dangerous to operate recursively on '/'\nrm: use --no-preserve-root to override this failsafe\n`)
        code = 1
        continue
      }
      if (ctx.root) {
        ctx.err(`${C.yellow}Archland:${C.reset} nice try 😅 Deleting ${path} would wreck a real system, so the sandbox refuses.\n`)
        code = 1
        continue
      }
    }
    if (!vfs.exists(path)) {
      if (!force) { ctx.err(`rm: cannot remove '${f}': No such file or directory\n`); code = 1 }
      continue
    }
    if (flags.has('i')) {
      const a = await ctx.io.readLine(`rm: remove '${f}'? `)
      if (!a || !/^y/i.test(a)) continue
    }
    try {
      vfs.remove(path, { recursive: rec, root: ctx.root })
      if (flags.has('v')) ctx.out(`removed '${f}'\n`)
    } catch (e) { ctx.err(`rm: ${(e as Error).message}\n`); code = 1 }
  }
  return code
}

function readInputs(ctx: Ctx, files: string[], cmd: string): string[] | null {
  if (!files.length || (files.length === 1 && files[0] === '-')) return [ctx.stdin ?? '']
  const out: string[] = []
  for (const f of files) {
    const path = p(ctx, f)
    const n = vfs.get(path)
    if (!n) { ctx.err(`${cmd}: ${f}: No such file or directory\n`); return null }
    if (n.type === 'dir') { ctx.err(`${cmd}: ${f}: Is a directory\n`); return null }
    if (!ctx.root && (n.mode & 0o004) === 0 && n.owner === 'root') { ctx.err(`${cmd}: ${f}: Permission denied\n`); return null }
    out.push(n.content)
  }
  return out
}

const cat: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  if (!rest.length && ctx.stdin === null) {
    ctx.err("cat: reading from the keyboard isn't supported here. Try: cat <file>\n")
    return 1
  }
  let code = 0
  const files = rest.length ? rest : ['-']
  let lineNo = 1
  for (const f of files) {
    const inputs = readInputs(ctx, f === '-' ? [] : [f], 'cat')
    if (!inputs) { code = 1; continue }
    let text = inputs[0]
    if (flags.has('n')) text = text.split('\n').map((l, i, arr) => (i === arr.length - 1 && l === '' ? '' : `${String(lineNo++).padStart(6)}\t${l}`)).join('\n')
    ctx.out(text)
  }
  return code
}

function headTail(tail: boolean): Command {
  return (ctx) => {
    const { values, rest, flags } = parseFlags(ctx.args, ['n'])
    let n = 10
    const numFlag = [...flags].find((f) => /^\d+$/.test(f))
    if (values.n) n = parseInt(values.n.replace('+', ''))
    else if (numFlag) n = Number(numFlag)
    const all = ctx.args.find((a) => /^-\d+$/.test(a))
    if (all) n = Number(all.slice(1))
    if (flags.has('f') && tail) ctx.err('tail: -f (follow) is not supported in the sandbox, showing last lines\n')
    const inputs = readInputs(ctx, rest, tail ? 'tail' : 'head')
    if (!inputs) return 1
    inputs.forEach((text, i) => {
      if (rest.length > 1) ctx.out(`${i ? '\n' : ''}==> ${rest[i]} <==\n`)
      const lines = text.replace(/\n$/, '').split('\n')
      const sel = tail ? lines.slice(-n) : lines.slice(0, n)
      if (text) ctx.out(sel.join('\n') + '\n')
    })
    return 0
  }
}

const wc: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  const inputs = readInputs(ctx, rest, 'wc')
  if (!inputs) return 1
  const only = flags.has('l') || flags.has('w') || flags.has('c') || flags.has('m')
  let tl = 0, tw = 0, tc = 0
  inputs.forEach((t, i) => {
    const l = (t.match(/\n/g) ?? []).length
    const w = t.split(/\s+/).filter(Boolean).length
    const c = new Blob([t]).size
    tl += l; tw += w; tc += c
    const cols: number[] = []
    if (!only || flags.has('l')) cols.push(l)
    if (!only || flags.has('w')) cols.push(w)
    if (!only || flags.has('c') || flags.has('m')) cols.push(c)
    const width = only && cols.length === 1 ? 0 : 7
    ctx.out(cols.map((x) => String(x).padStart(width)).join(' ') + (rest[i] ? ' ' + rest[i] : '') + '\n')
  })
  if (inputs.length > 1) ctx.out(`${String(tl).padStart(7)} ${String(tw).padStart(7)} ${String(tc).padStart(7)} total\n`)
  return 0
}

const chmod: Command = (ctx) => {
  const { rest } = parseFlags(ctx.args.map((a) => (/^[-+][rwx]+$/.test(a) ? '\0' + a : a)))
  const args = rest.map((a) => a.replace(/^\0/, ''))
  const allArgs = ctx.args.filter((a) => a !== '-R' && a !== '-v')
  const modeArg = allArgs[0]
  const files = allArgs.slice(1)
  if (!modeArg || !files.length) { ctx.err(`chmod: missing operand\n`); return 1 }
  void args
  let code = 0
  for (const f of files) {
    const n = vfs.get(p(ctx, f))
    if (!n) { ctx.err(`chmod: cannot access '${f}': No such file or directory\n`); code = 1; continue }
    let mode = n.mode
    if (/^[0-7]{3,4}$/.test(modeArg)) mode = parseInt(modeArg, 8)
    else {
      for (const clause of modeArg.split(',')) {
        const m = clause.match(/^([ugoa]*)([+\-=])([rwx]*)$/)
        if (!m) { ctx.err(`chmod: invalid mode: '${modeArg}'\n`); return 1 }
        const who = m[1] || 'a'
        let bits = 0
        for (const ch of m[3]) bits |= ch === 'r' ? 4 : ch === 'w' ? 2 : 1
        let mask = 0
        if (who.includes('u') || who.includes('a')) mask |= bits << 6
        if (who.includes('g') || who.includes('a')) mask |= bits << 3
        if (who.includes('o') || who.includes('a')) mask |= bits
        if (m[2] === '+') mode |= mask
        else if (m[2] === '-') mode &= ~mask
        else mode = mask
      }
    }
    try { vfs.chmod(p(ctx, f), mode, ctx.root) } catch (e) { ctx.err(`chmod: ${(e as Error).message}\n`); code = 1 }
  }
  useSys.getState().markEvent('chmod')
  return code
}

const chown: Command = (ctx) => {
  const [owner, ...files] = ctx.args.filter((a) => !a.startsWith('-'))
  if (!owner || !files.length) { ctx.err('chown: missing operand\n'); return 1 }
  if (!ctx.root) { ctx.err(`chown: changing ownership of '${files[0]}': Operation not permitted\n`); return 1 }
  for (const f of files) {
    const n = vfs.get(p(ctx, f))
    if (!n) { ctx.err(`chown: cannot access '${f}': No such file or directory\n`); return 1 }
    n.owner = owner.split(':')[0]
  }
  vfs.changed()
  return 0
}

const grep: Command = (ctx) => {
  const { flags, rest, values } = parseFlags(ctx.args, ['e'])
  const pattern = values.e ?? rest.shift()
  if (pattern === undefined) { ctx.err('Usage: grep [OPTION]... PATTERNS [FILE]...\n'); return 2 }
  let re: RegExp
  try {
    re = new RegExp(flags.has('F') ? pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : pattern.replace(/\\\|/g, '|'), flags.has('i') ? 'gi' : 'g')
  } catch {
    ctx.err('grep: Invalid regular expression\n')
    return 2
  }
  const color = ctx.isTTY
  let files = rest
  if (flags.has('r') || flags.has('R')) {
    const roots = files.length ? files : ['.']
    files = []
    for (const r of roots) vfs.walk(p(ctx, r), (path, n) => { if (n.type === 'file') files.push(path) })
  }
  const multi = files.length > 1
  let matched = false
  const inputs: [string, string][] = files.length ? [] : [['', ctx.stdin ?? '']]
  for (const f of files) {
    const n = vfs.get(p(ctx, f))
    if (!n) { ctx.err(`grep: ${f}: No such file or directory\n`); continue }
    if (n.type === 'dir') { ctx.err(`grep: ${f}: Is a directory\n`); continue }
    inputs.push([f, n.content])
  }
  for (const [name, text] of inputs) {
    const lines = text.replace(/\n$/, '').split('\n')
    let count = 0
    lines.forEach((line, i) => {
      re.lastIndex = 0
      const hit = re.test(line)
      if (hit === flags.has('v')) return
      matched = true
      count++
      if (flags.has('c') || flags.has('l') || flags.has('q')) return
      re.lastIndex = 0
      const shown = color && !flags.has('v') ? line.replace(re, (m) => `${C.bred}${m}${C.reset}`) : line
      const prefix = (multi ? (color ? `${C.magenta}${name}${C.cyan}:${C.reset}` : name + ':') : '') + (flags.has('n') ? (color ? `${C.green}${i + 1}${C.cyan}:${C.reset}` : `${i + 1}:`) : '')
      ctx.out(prefix + shown + '\n')
    })
    if (flags.has('c')) ctx.out((multi ? name + ':' : '') + count + '\n')
    if (flags.has('l') && count) ctx.out(name + '\n')
  }
  useSys.getState().markEvent('grep' + (ctx.stdin !== null ? '-pipe' : ''))
  return matched ? 0 : 1
}

const find: Command = (ctx) => {
  const args = [...ctx.args]
  const roots: string[] = []
  while (args.length && !args[0].startsWith('-')) roots.push(args.shift()!)
  if (!roots.length) roots.push('.')
  let name: RegExp | null = null
  let type: string | null = null
  let maxdepth = Infinity
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-name' || args[i] === '-iname') {
      const pat = args[++i] ?? ''
      name = new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', args[i - 1] === '-iname' ? 'i' : '')
    } else if (args[i] === '-type') type = args[++i]
    else if (args[i] === '-maxdepth') maxdepth = Number(args[++i])
    else { ctx.err(`find: unknown predicate '${args[i]}'\n`); return 1 }
  }
  for (const r of roots) {
    const base = p(ctx, r)
    if (!vfs.exists(base)) { ctx.err(`find: '${r}': No such file or directory\n`); continue }
    const baseDepth = base === '/' ? 0 : base.split('/').length - 1
    vfs.walk(base, (path, n) => {
      const depth = (path === '/' ? 0 : path.split('/').length - 1) - baseDepth
      if (depth > maxdepth) return
      if (path.startsWith('/proc') && base === '/') return
      if (type && ((type === 'f' && n.type !== 'file') || (type === 'd' && n.type !== 'dir'))) return
      if (name && !name.test(basename(path))) return
      const shown = r === '.' ? (path === base ? '.' : './' + path.slice(base === '/' ? 1 : base.length + 1)) : r.replace(/\/$/, '') + path.slice(base.length)
      ctx.out(shown + '\n')
    })
  }
  useSys.getState().markEvent('find')
  return 0
}

const tree: Command = (ctx) => {
  const { flags, rest, values } = parseFlags(ctx.args, ['L'])
  const root = rest[0] ?? '.'
  const base = p(ctx, root)
  const n = vfs.get(base)
  if (!n || n.type !== 'dir') { ctx.err(`${root} [error opening dir]\n`); return 2 }
  const max = values.L ? Number(values.L) : Infinity
  let dirs = 0, files = 0
  ctx.out(`${ctx.isTTY ? C.bblue : ''}${root}${ctx.isTTY ? C.reset : ''}\n`)
  const rec = (node: Node, prefix: string, depth: number) => {
    if (node.type !== 'dir' || depth > max) return
    const entries = Object.entries(node.children).filter(([k]) => flags.has('a') || !k.startsWith('.')).sort((a, b) => a[0].localeCompare(b[0]))
    entries.forEach(([k, c], i) => {
      const lastE = i === entries.length - 1
      ctx.out(prefix + (lastE ? '└── ' : '├── ') + colorName(k, c, ctx.isTTY) + '\n')
      if (c.type === 'dir') { dirs++; rec(c, prefix + (lastE ? '    ' : '│   '), depth + 1) } else files++
    })
  }
  rec(n, '', 1)
  ctx.out(`\n${dirs} director${dirs === 1 ? 'y' : 'ies'}, ${files} file${files === 1 ? '' : 's'}\n`)
  return 0
}

const stat: Command = (ctx) => {
  for (const f of ctx.args) {
    const n = vfs.get(p(ctx, f))
    if (!n) { ctx.err(`stat: cannot statx '${f}': No such file or directory\n`); return 1 }
    const d = new Date(n.mtime).toISOString().replace('T', ' ').slice(0, 19)
    ctx.out(`  File: ${f}\n  Size: ${nodeSize(n)}\t\tBlocks: 8          IO Block: 4096   ${n.type === 'dir' ? 'directory' : 'regular file'}\nDevice: 8,2\tInode: ${1000 + f.length * 37}      Links: 1\nAccess: (0${n.mode.toString(8)}/${modeString(n)})  Uid: (${n.owner === 'root' ? '    0/    root' : ' 1000/    arch'})   Gid: (${n.owner === 'root' ? '    0/    root' : ' 1000/    arch'})\nModify: ${d}.000000000 +0000\n`)
  }
  return 0
}

const file: Command = (ctx) => {
  for (const f of ctx.args) {
    const n = vfs.get(p(ctx, f))
    if (!n) { ctx.out(`${f}: cannot open \`${f}' (No such file or directory)\n`); continue }
    let kind = 'ASCII text'
    if (n.type === 'dir') kind = 'directory'
    else if (n.content.startsWith('\x7fELF')) kind = 'ELF 64-bit LSB pie executable, x86-64, dynamically linked'
    else if (n.content.startsWith('PNG')) kind = 'PNG image data, 3840 x 2160, 8-bit/color RGBA'
    else if (n.content.startsWith('MZ')) kind = 'PE32+ executable (GUI) x86-64, for MS Windows'
    else if (n.content.startsWith('#!/bin/bash')) kind = 'Bourne-Again shell script, ASCII text executable'
    else if (n.content.startsWith('-> ')) kind = `symbolic link to ${n.content.slice(3).trim()}`
    else if (!n.content) kind = 'empty'
    ctx.out(`${f}: ${kind}\n`)
  }
  return 0
}

const ln: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  if (rest.length < 2) { ctx.err('ln: missing file operand\n'); return 1 }
  const [target, link] = rest
  if (!flags.has('s')) {
    try { vfs.copy(p(ctx, target), p(ctx, link), { root: ctx.root }) } catch (e) { ctx.err(`ln: ${(e as Error).message}\n`); return 1 }
    return 0
  }
  try { vfs.write(p(ctx, link), `-> ${target}\n`, { root: ctx.root }) } catch (e) { ctx.err(`ln: ${(e as Error).message}\n`); return 1 }
  return 0
}

const which: Command = (ctx) => {
  let code = 0
  for (const a of ctx.args) {
    if (vfs.exists('/usr/bin/' + a)) ctx.out(`/usr/bin/${a}\n`)
    else { ctx.err(`which: no ${a} in (/usr/local/bin:/usr/bin:/bin)\n`); code = 1 }
  }
  return code
}

const sortCmd: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  const inputs = readInputs(ctx, rest, 'sort')
  if (!inputs) return 1
  let lines = inputs.join('').replace(/\n$/, '').split('\n')
  if (flags.has('n')) lines.sort((a, b) => parseFloat(a) - parseFloat(b))
  else lines.sort((a, b) => (flags.has('f') ? a.toLowerCase().localeCompare(b.toLowerCase()) : a < b ? -1 : a > b ? 1 : 0))
  if (flags.has('r')) lines.reverse()
  if (flags.has('u')) lines = [...new Set(lines)]
  ctx.out(lines.join('\n') + '\n')
  return 0
}

const uniq: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  const inputs = readInputs(ctx, rest, 'uniq')
  if (!inputs) return 1
  const lines = inputs.join('').replace(/\n$/, '').split('\n')
  const out: [string, number][] = []
  for (const l of lines) {
    if (out.length && out[out.length - 1][0] === l) out[out.length - 1][1]++
    else out.push([l, 1])
  }
  for (const [l, c] of out) {
    if (flags.has('d') && c < 2) continue
    ctx.out((flags.has('c') ? String(c).padStart(7) + ' ' : '') + l + '\n')
  }
  return 0
}

const tr: Command = (ctx) => {
  const del = ctx.args[0] === '-d'
  const args = del ? ctx.args.slice(1) : ctx.args
  const expand = (s: string) => {
    if (s === '[:lower:]') return 'abcdefghijklmnopqrstuvwxyz'
    if (s === '[:upper:]') return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    return s.replace(/(.)-(.)/g, (_, a: string, b: string) => {
      let r = ''
      for (let c = a.charCodeAt(0); c <= b.charCodeAt(0); c++) r += String.fromCharCode(c)
      return r
    }).replace(/\\n/g, '\n')
  }
  const a = expand(args[0] ?? '')
  const b = expand(args[1] ?? '')
  const text = ctx.stdin ?? ''
  let out = ''
  for (const ch of text) {
    const i = a.indexOf(ch)
    if (i < 0) out += ch
    else if (!del) out += b[Math.min(i, b.length - 1)] ?? ''
  }
  ctx.out(out)
  return 0
}

const cut: Command = (ctx) => {
  const { values, rest } = parseFlags(ctx.args, ['d', 'f', 'c'])
  const inputs = readInputs(ctx, rest, 'cut')
  if (!inputs) return 1
  const range = (spec: string) => {
    const idx = new Set<number>()
    for (const part of spec.split(',')) {
      const [a, b] = part.split('-')
      const start = a ? Number(a) : 1
      const end = part.includes('-') ? (b ? Number(b) : 999) : start
      for (let i = start; i <= end; i++) idx.add(i)
    }
    return idx
  }
  for (const line of inputs.join('').replace(/\n$/, '').split('\n')) {
    if (values.c) {
      const r = range(values.c)
      ctx.out([...line].filter((_, i) => r.has(i + 1)).join('') + '\n')
    } else if (values.f) {
      const d = values.d ?? '\t'
      const r = range(values.f)
      ctx.out(line.split(d).filter((_, i) => r.has(i + 1)).join(d) + '\n')
    } else {
      ctx.err('cut: you must specify a list of bytes, characters, or fields\n')
      return 1
    }
  }
  return 0
}

const tee: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  const text = ctx.stdin ?? ''
  for (const f of rest) {
    try {
      vfs.write(p(ctx, f), text, { append: flags.has('a'), root: ctx.root })
    } catch (e) {
      ctx.err(`tee: ${f}: Permission denied\n`)
      ctx.out(text)
      return 1
    }
  }
  ctx.out(text)
  useSys.getState().markEvent('tee' + (ctx.root ? '-root' : ''))
  return 0
}

const date: Command = (ctx) => {
  const d = new Date()
  const fmt = ctx.args.find((a) => a.startsWith('+'))
  if (fmt) {
    const pad = (n: number) => String(n).padStart(2, '0')
    const out = fmt.slice(1).replace(/%([YmdHMSaAbBjsTFD%])/g, (_, k: string) => {
      switch (k) {
        case 'Y': return String(d.getFullYear())
        case 'm': return pad(d.getMonth() + 1)
        case 'd': return pad(d.getDate())
        case 'H': return pad(d.getHours())
        case 'M': return pad(d.getMinutes())
        case 'S': return pad(d.getSeconds())
        case 'a': return d.toLocaleDateString('en-US', { weekday: 'short' })
        case 'A': return d.toLocaleDateString('en-US', { weekday: 'long' })
        case 'b': return MONTHS[d.getMonth()]
        case 'B': return d.toLocaleDateString('en-US', { month: 'long' })
        case 's': return String(Math.floor(d.getTime() / 1000))
        case 'T': return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
        case 'F': return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
        case 'D': return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${String(d.getFullYear()).slice(2)}`
        default: return '%'
      }
    })
    ctx.out(out + '\n')
    return 0
  }
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  ctx.out(d.toLocaleString('en-US', { weekday: 'short', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true, year: 'numeric' }).replace(/,/g, '') + ` ${tz}\n`)
  return 0
}

const bootTime = Date.now()
const uptime: Command = (ctx) => {
  const mins = Math.floor((Date.now() - bootTime) / 60000) + 47
  const t = new Date().toTimeString().slice(0, 8)
  const up = mins >= 60 ? `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}` : `${mins} min`
  if (ctx.args.includes('-p')) ctx.out(`up ${Math.floor(mins / 60)} hour${Math.floor(mins / 60) === 1 ? '' : 's'}, ${mins % 60} minutes\n`)
  else ctx.out(` ${t} up ${up},  1 user,  load average: 0.${Math.floor(Math.random() * 40 + 10)}, 0.${Math.floor(Math.random() * 30 + 10)}, 0.18\n`)
  return 0
}
export function uptimeText() {
  const mins = Math.floor((Date.now() - bootTime) / 60000) + 47
  return `${Math.floor(mins / 60)} hours, ${mins % 60} mins`
}

const df: Command = (ctx) => {
  const h = ctx.args.includes('-h')
  const rows = [
    ['Filesystem', 'Size', 'Used', 'Avail', 'Use%', 'Mounted on'],
    ['dev', h ? '7.8G' : '8126528', '0', h ? '7.8G' : '8126528', '0%', '/dev'],
    ['run', h ? '7.8G' : '8130864', h ? '1.4M' : '1412', h ? '7.8G' : '8129452', '1%', '/run'],
    ['/dev/nvme0n1p2', h ? '468G' : '490617900', h ? '61G' : '63924108', h ? '384G' : '401698004', '14%', '/'],
    ['tmpfs', h ? '7.8G' : '8130864', h ? '12K' : '12', h ? '7.8G' : '8130852', '1%', '/tmp'],
    ['/dev/nvme0n1p1', h ? '1022M' : '1046512', h ? '142M' : '145012', h ? '881M' : '901500', '14%', '/boot'],
  ]
  if (!h) rows[0][1] = '1K-blocks'
  const w = rows[0].map((_, i) => Math.max(...rows.map((r) => r[i].length)))
  for (const r of rows) ctx.out(r.map((c, i) => (i === 0 || i === 5 ? c.padEnd(w[i]) : c.padStart(w[i]))).join(' ').trimEnd() + '\n')
  return 0
}

const du: Command = (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  const targets = rest.length ? rest : ['.']
  for (const t of targets) {
    const path = p(ctx, t)
    if (!vfs.exists(path)) { ctx.err(`du: cannot access '${t}': No such file or directory\n`); continue }
    const sizeOf = (pp: string) => {
      let sum = 0
      vfs.walk(pp, (_x, n) => (sum += n.type === 'file' ? Math.max(4096, nodeSize(n)) : 4096))
      return sum
    }
    const fmt = (b: number) => (flags.has('h') ? human(b) : String(Math.ceil(b / 1024)))
    if (!flags.has('s')) {
      const n = vfs.get(path)!
      if (n.type === 'dir') for (const k of Object.keys(n.children)) {
        const cp2 = normalize(k, path)
        if (vfs.isDir(cp2)) ctx.out(`${fmt(sizeOf(cp2))}\t${t.replace(/\/$/, '')}/${k}\n`)
      }
    }
    ctx.out(`${fmt(sizeOf(path))}\t${t}\n`)
  }
  return 0
}

const env: Command = (ctx) => {
  for (const [k, v] of Object.entries(ctx.shell.env)) ctx.out(`${k}=${v}\n`)
  return 0
}
const printenv: Command = (ctx) => {
  if (ctx.args.length) {
    for (const a of ctx.args) if (ctx.shell.env[a] !== undefined) ctx.out(ctx.shell.env[a] + '\n')
    return 0
  }
  return env(ctx)
}

const sleep: Command = async (ctx) => {
  const s = parseFloat(ctx.args[0] ?? '')
  if (Number.isNaN(s)) { ctx.err('sleep: missing operand\n'); return 1 }
  await ctx.sleep(s * 1000)
  return 0
}

const yes: Command = async (ctx) => {
  const word = ctx.args.join(' ') || 'y'
  if (!ctx.isTTY) {
    ctx.out((word + '\n').repeat(500))
    return 0
  }
  for (;;) {
    ctx.out((word + '\n').repeat(40))
    await ctx.sleep(30)
  }
}

const seq: Command = (ctx) => {
  const nums = ctx.args.map(Number)
  let [a, step, b] = nums.length === 1 ? [1, 1, nums[0]] : nums.length === 2 ? [nums[0], 1, nums[1]] : nums
  if ([a, step, b].some(Number.isNaN) || step === 0) { ctx.err('seq: invalid argument\n'); return 1 }
  let out = ''
  let count = 0
  for (let i = a; step > 0 ? i <= b : i >= b; i += step) {
    out += i + '\n'
    if (++count > 10000) break
  }
  ctx.out(out)
  return 0
}

const rev: Command = (ctx) => {
  const inputs = readInputs(ctx, ctx.args, 'rev')
  if (!inputs) return 1
  ctx.out(inputs.join('').replace(/\n$/, '').split('\n').map((l) => [...l].reverse().join('')).join('\n') + '\n')
  return 0
}

const man: Command = async (ctx) => {
  const page = ctx.args.filter((a) => !/^\d$/.test(a))[0]
  if (!page) { ctx.err('What manual page do you want?\nFor example, try \'man man\'.\n'); return 1 }
  const text = MAN_PAGES[page] ?? (vfs.exists('/usr/bin/' + page) ? genericMan(page) : null)
  if (!text) { ctx.err(`No manual entry for ${page}\n`); return 16 }
  useSys.getState().markEvent('man')
  if (!ctx.isTTY || ctx.io.headless) { ctx.out(stripAnsi(text)); return 0 }
  await ctx.io.openTui({ type: 'pager', title: `${page.toUpperCase()}(1)`, text })
  return 0
}
function genericMan(page: string) {
  return `${C.bold}NAME${C.reset}\n       ${page} - an installed program\n\n${C.bold}DESCRIPTION${C.reset}\n       Archland ships a short manual for the most common commands only.\n       Try ${C.bold}${page} --help${C.reset}, or read ${C.bold}man help${C.reset} for the list of documented pages.\n`
}

const less: Command = async (ctx) => {
  const { rest } = parseFlags(ctx.args)
  const inputs = readInputs(ctx, rest, 'less')
  if (!inputs) return 1
  const text = inputs.join('')
  if (!ctx.isTTY || ctx.io.headless) { ctx.out(text); return 0 }
  await ctx.io.openTui({ type: 'pager', title: rest[0] ?? '(stdin)', text })
  return 0
}

const simple = (text: string | ((ctx: Ctx) => string)): Command => (ctx) => {
  ctx.out(typeof text === 'string' ? text : text(ctx))
  return 0
}

export const coreutils: Record<string, Command> = {
  ls, dir: ls, mkdir, rmdir, touch, cp, mv, rm, cat, head: headTail(false), tail: headTail(true), wc, chmod, chown,
  grep, find, tree, stat, file, ln, which, sort: sortCmd, uniq, tr, cut, tee, date, uptime, df, du, env, printenv, sleep, yes, seq, rev,
  man, less, more: less,
  whoami: simple((c) => (c.root || c.shell.rootShell ? 'root\n' : 'arch\n')),
  id: simple((c) => (c.root || c.shell.rootShell ? 'uid=0(root) gid=0(root) groups=0(root)\n' : 'uid=1000(arch) gid=1000(arch) groups=1000(arch),998(wheel),3(sys),90(network),96(video),995(audio)\n')),
  groups: simple('arch wheel sys network video audio\n'),
  uname: (ctx) => {
    const { flags } = parseFlags(ctx.args)
    const parts: Record<string, string> = { s: 'Linux', n: 'archlinux', r: '6.12.4-arch1-1', v: '#1 SMP PREEMPT_DYNAMIC Mon, 09 Dec 2024 14:31:57 +0000', m: 'x86_64', o: 'GNU/Linux' }
    if (flags.has('a')) { ctx.out(`${parts.s} ${parts.n} ${parts.r} ${parts.v} ${parts.m} ${parts.o}\n`); return 0 }
    const keys = [...flags].filter((f) => parts[f])
    ctx.out((keys.length ? keys.map((k) => parts[k]) : [parts.s]).join(' ') + '\n')
    return 0
  },
  hostname: simple(() => vfs.read('/etc/hostname')),
  nproc: simple('16\n'),
  basename: simple((c) => basename(c.args[0] ?? '') + '\n'),
  dirname: simple((c) => dirname(c.args[0] ?? '.') + '\n'),
  tty: simple('/dev/pts/0\n'),
}

export { readInputs, HOME as HOME_DIR, FsError }
