import { vfs, useSys } from '../lib/store'
import { HOME, normalize, prettyPath, FsError, basename } from '../lib/fs'
import { C } from '../lib/ansi'
import { providerOf, PKG } from '../lib/packages'
import { parse, ParseError, type Word, type SimpleCmd, type Pipeline } from './parser'
import { Aborted, type Ctx, type TermIO } from './types'
import { COMMANDS } from './commands'
import { WINDOWS_HINTS } from './commands/windowsHints'

export const PASSWORD = 'arch'

export class Shell {
  cwd = HOME
  env: Record<string, string>
  aliases: Record<string, string> = {}
  status = 0
  rootShell = false
  io: TermIO
  private abort: AbortController | null = null
  running = false
  jobs = 0
  onCwd?: () => void

  constructor(io: TermIO) {
    this.io = io
    this.env = {
      HOME, USER: 'arch', LOGNAME: 'arch', SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin',
      TERM: io.headless ? 'dumb' : 'xterm-kitty', LANG: 'en_US.UTF-8', EDITOR: 'nano', HOSTNAME: 'archlinux',
      XDG_SESSION_TYPE: 'wayland', XDG_CURRENT_DESKTOP: 'Hyprland', HYPRLAND_INSTANCE_SIGNATURE: 'a1b2c3d4_1734567890',
      PWD: HOME, OLDPWD: HOME,
    }
    this.loadBashrc()
  }

  loadBashrc() {
    try {
      const rc = vfs.read(HOME + '/.bashrc')
      for (const line of rc.split('\n')) {
        const m = line.match(/^\s*alias\s+([\w.-]+)=(['"])(.*)\2\s*$/)
        if (m) this.aliases[m[1]] = m[3]
        const e = line.match(/^\s*export\s+([A-Za-z_]\w*)=(['"]?)(.*)\2\s*$/)
        if (e) this.env[e[1]] = e[3]
      }
    } catch { /* no bashrc */ }
  }

  get user() {
    return this.rootShell ? 'root' : 'arch'
  }

  promptText(): string {
    const dir = this.cwd === HOME ? '~' : basename(this.cwd)
    const shownDir = this.rootShell && this.cwd === '/root' ? '~' : dir
    if (this.rootShell) return `[${C.bred}root${C.reset}@archlinux ${shownDir}]# `
    return `${C.reset}[${C.bgreen}arch${C.reset}@${C.bblue}archlinux${C.reset} ${C.bold}${shownDir}${C.reset}]$ `
  }

  title(): string {
    return `${this.user}@archlinux:${prettyPath(this.cwd)}`
  }

  interrupt() {
    this.abort?.abort()
  }

  setCwd(p: string) {
    this.env.OLDPWD = this.cwd
    this.cwd = p
    this.env.PWD = p
    this.onCwd?.()
  }

  // ------------------------------------------------------------------ expansion
  private async expandWord(w: Word, ctx: { root: boolean }): Promise<string[]> {
    // returns possibly several words (word splitting / globs)
    let fields: string[] = ['']
    let globbable = false
    let sawUnquotedExpansion = false
    for (let pi = 0; pi < w.length; pi++) {
      const p = w[pi]
      let val = ''
      if (p.t === 's') {
        val = p.v
        if (!p.q && pi === 0 && (val === '~' || val.startsWith('~/'))) val = HOME + val.slice(1)
        if (!p.q && /[*?]/.test(val)) globbable = true
        fields[fields.length - 1] += val
        continue
      }
      if (p.t === 'var') val = this.getVar(p.name)
      else val = (await this.capture(p.cmd, ctx.root)).replace(/\n+$/, '')
      if (p.q) fields[fields.length - 1] += val
      else {
        sawUnquotedExpansion = true
        const pieces = val.split(/\s+/)
        fields[fields.length - 1] += pieces[0]
        for (const x of pieces.slice(1)) fields.push(x)
      }
    }
    if (sawUnquotedExpansion) fields = fields.filter((f, i) => f !== '' || (fields.length === 1 && i === 0 && w.some((p) => p.q)))
    if (globbable) {
      const out: string[] = []
      for (const f of fields) {
        const g = this.glob(f)
        if (g.length) out.push(...g)
        else out.push(f)
      }
      return out
    }
    return fields
  }

  getVar(name: string) {
    if (name === '?') return String(this.status)
    if (name === '$') return '731'
    if (name === '0') return 'bash'
    if (name === '#') return '0'
    if (name === 'RANDOM') return String(Math.floor(Math.random() * 32768))
    if (name === 'PWD') return this.cwd
    if (name === 'UID') return this.rootShell ? '0' : '1000'
    return this.env[name] ?? ''
  }

  glob(pattern: string): string[] {
    const abs = pattern.startsWith('/')
    const parts = pattern.split('/').filter((x, i) => x !== '' || i === 0)
    let bases: string[] = [abs ? '/' : this.cwd]
    let rel: string[] = ['']
    const start = abs ? 1 : 0
    for (let i = start; i < parts.length; i++) {
      const seg = parts[i]
      const nextB: string[] = []
      const nextR: string[] = []
      bases.forEach((b, bi) => {
        if (!/[*?]/.test(seg)) {
          const p = normalize(seg, b)
          if (vfs.exists(p)) { nextB.push(p); nextR.push(rel[bi] + (rel[bi] || abs ? (rel[bi] ? '/' : '') : '') + seg) }
          return
        }
        const re = new RegExp('^' + seg.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$')
        const node = vfs.get(b)
        if (!node || node.type !== 'dir') return
        for (const name of Object.keys(node.children).sort()) {
          if (name.startsWith('.') && !seg.startsWith('.')) continue
          if (re.test(name)) {
            nextB.push(normalize(name, b))
            nextR.push(rel[bi] + (rel[bi] ? '/' : '') + name)
          }
        }
      })
      bases = nextB
      rel = nextR
    }
    if (abs) return bases
    return rel
  }

  // ------------------------------------------------------------------ running
  async run(line: string): Promise<number> {
    if (!line.trim()) return this.status
    this.abort = new AbortController()
    this.running = true
    try {
      // history expansion: !! and !n
      if (line.includes('!!')) {
        const h = useSys.getState().history
        const prev = h[h.length - 1] ?? ''
        line = line.replace(/!!/g, prev)
        this.io.write(line + '\n')
      }
      const lists = parse(line)
      for (const ao of lists) {
        if (ao.background) {
          this.jobs++
          const pid = 3000 + Math.floor(Math.random() * 900)
          this.io.write(`[${this.jobs}] ${pid}\n`)
          void this.runAndOr(ao.first, ao.rest).finally(() => this.jobs--)
          continue
        }
        await this.runAndOr(ao.first, ao.rest)
      }
    } catch (e) {
      if (e instanceof ParseError) {
        this.io.write(`bash: ${e.message}\n`)
        this.status = 2
      } else if (e instanceof Aborted) {
        this.status = 130
      } else {
        this.io.write(`bash: internal error: ${(e as Error).message}\n`)
        this.status = 1
        console.error(e)
      }
    } finally {
      this.running = false
      this.abort = null
    }
    return this.status
  }

  private async runAndOr(first: Pipeline, rest: { op: '&&' | '||'; p: Pipeline }[]) {
    this.status = await this.runPipeline(first)
    for (const r of rest) {
      if (r.op === '&&' && this.status !== 0) continue
      if (r.op === '||' && this.status === 0) continue
      this.status = await this.runPipeline(r.p)
    }
  }

  private async runPipeline(p: Pipeline): Promise<number> {
    let input: string | null = null
    let status = 0
    for (let i = 0; i < p.cmds.length; i++) {
      const last = i === p.cmds.length - 1
      let buf = ''
      status = await this.runSimple(p.cmds[i], input, last ? null : (s) => (buf += s), this.rootShell)
      input = buf
    }
    return p.negate ? (status === 0 ? 1 : 0) : status
  }

  /** Run a command and capture its stdout (for $(...)). */
  async capture(line: string, root = false): Promise<string> {
    let buf = ''
    const lists = parse(line)
    for (const ao of lists) {
      const pipe = ao.first
      let input: string | null = null
      for (let i = 0; i < pipe.cmds.length; i++) {
        let b = ''
        await this.runSimple(pipe.cmds[i], input, (s) => (b += s), root || this.rootShell)
        input = b
      }
      buf += input ?? ''
    }
    return buf
  }

  async runSimple(cmd: SimpleCmd, stdin: string | null, pipeOut: ((s: string) => void) | null, root: boolean): Promise<number> {
    const signal = this.abort?.signal ?? new AbortController().signal
    const ctxRoot = { root }
    const argv: string[] = []
    for (const w of cmd.words) argv.push(...(await this.expandWord(w, ctxRoot)))
    // assignments only
    if (!argv.length) {
      for (const [k, w] of cmd.assigns) this.env[k] = (await this.expandWord(w, ctxRoot)).join(' ')
      return 0
    }
    // alias expansion
    if (this.aliases[argv[0]]) {
      const expanded = this.aliases[argv[0]]
      const rest = argv.slice(1).map((a) => (/[\s'"$]/.test(a) ? `'${a.replace(/'/g, `'\\''`)}'` : a)).join(' ')
      const sub = parse(expanded + (rest ? ' ' + rest : ''))[0]
      if (sub && sub.first.cmds.length === 1 && sub.first.cmds[0].words.length) {
        const inner = sub.first.cmds[0]
        const innerArgv: string[] = []
        for (const w of inner.words) innerArgv.push(...(await this.expandWord(w, ctxRoot)))
        argv.splice(0, argv.length, ...innerArgv)
        cmd = { ...cmd, redirects: [...inner.redirects, ...cmd.redirects] }
      }
    }

    // redirects
    let outFile: { path: string; append: boolean } | null = null
    let errFile: { path: string; append: boolean } | null = null
    let errToOut = false
    let errNull = false
    let outNull = false
    for (const r of cmd.redirects) {
      if (r.op === '2>&1') { errToOut = true; continue }
      const target = (await this.expandWord(r.target!, ctxRoot)).join(' ')
      const path = normalize(target, this.cwd)
      if (r.op === '<') {
        try {
          stdin = vfs.read(path)
        } catch (e) {
          this.io.write(`bash: ${target}: No such file or directory\n`)
          return 1
        }
        continue
      }
      if (path === '/dev/null') {
        if (r.op === '2>' || r.op === '2>>') errNull = true
        else if (r.op === '&>') { outNull = true; errNull = true }
        else outNull = true
        continue
      }
      // the *shell* opens the file, so sudo does not apply here (like real bash)
      const append = r.op === '>>' || r.op === '2>>'
      try {
        if (vfs.isDir(path)) throw new FsError(`${target}: Is a directory`)
        if (!append || !vfs.exists(path)) vfs.write(path, '', { root: this.rootShell })
      } catch (e) {
        this.io.write(`bash: ${(e as Error).message.includes('Permission') ? target + ': Permission denied' : (e as Error).message}\n`)
        return 1
      }
      if (r.op === '2>' || r.op === '2>>') errFile = { path, append: true }
      else if (r.op === '&>') { outFile = { path, append: true }; errToOut = true }
      else outFile = { path, append: true }
    }

    let outBuf = ''
    let errBuf = ''
    const toTerm = !pipeOut && !outFile && !outNull
    const out = (s: string) => {
      if (outNull) return
      if (pipeOut) pipeOut(s)
      else if (outFile) outBuf += s
      else this.io.write(s)
    }
    const err = (s: string) => {
      if (errNull) return
      if (errToOut) return out(s)
      if (errFile) errBuf += s
      else this.io.write(s)
    }

    for (const [k, w] of cmd.assigns) this.env[k] = (await this.expandWord(w, ctxRoot)).join(' ')

    const ctx: Ctx = {
      name: argv[0],
      args: argv.slice(1),
      stdin,
      isTTY: toTerm,
      out,
      err,
      root,
      cwd: this.cwd,
      shell: this,
      io: this.io,
      signal,
      sleep: (ms) =>
        new Promise((res, rej) => {
          if (signal.aborted) return rej(new Aborted())
          const t = setTimeout(res, ms)
          signal.addEventListener('abort', () => {
            clearTimeout(t)
            rej(new Aborted())
          }, { once: true })
        }),
    }

    let code = 0
    try {
      code = await this.exec(ctx)
    } catch (e) {
      if (e instanceof Aborted) code = 130
      else if (e instanceof FsError) {
        err(`${ctx.name}: ${e.message}\n`)
        code = 1
      } else throw e
    } finally {
      try {
        if (outFile && outBuf) vfs.write(outFile.path, outBuf, { append: true, root: this.rootShell })
        if (errFile && errBuf) vfs.write(errFile.path, errBuf, { append: true, root: this.rootShell })
      } catch { /* ignore */ }
    }
    if (code === 130) throw new Aborted()
    return code
  }

  /** Find & run the program named by ctx.name. */
  async exec(ctx: Ctx): Promise<number> {
    const name = ctx.name
    const s = useSys.getState()
    s.markEvent('cmd:' + name)

    // scripts / paths
    if (name.includes('/')) {
      const p = normalize(name, this.cwd)
      const n = vfs.get(p)
      if (!n) { ctx.err(`bash: ${name}: No such file or directory\n`); return 127 }
      if (n.type === 'dir') { ctx.err(`bash: ${name}: Is a directory\n`); return 126 }
      if (!(n.mode & 0o100)) { ctx.err(`bash: ${name}: Permission denied\n`); return 126 }
      if (p.startsWith('/usr/bin/') || p.startsWith('/bin/')) return this.exec({ ...ctx, name: basename(p) })
      return this.runScript(p, ctx)
    }

    const builtin = BUILTINS[name]
    if (builtin) return builtin(ctx, this)

    const impl = COMMANDS[name]
    const installed = vfs.exists('/usr/bin/' + name)
    if (installed) {
      if (impl) return impl(ctx)
      ctx.err(`${name}: this program is installed, but Archland doesn't simulate it yet.\n`)
      return 1
    }
    // not installed
    const hint = WINDOWS_HINTS[name.toLowerCase()]
    ctx.err(`bash: ${name}: command not found\n`)
    if (hint) ctx.err(`${C.yellow}hint:${C.reset} ${hint}\n`)
    else {
      const prov = providerOf(name) ?? PKG[name]
      if (prov) ctx.err(`${C.yellow}hint:${C.reset} '${name}' is in the ${C.bold}${prov.name}${C.reset} package. Install it with: ${C.bold}${prov.repo === 'aur' ? 'yay -S' : 'sudo pacman -S'} ${prov.name}${C.reset}\n`)
    }
    s.markEvent('notfound')
    return 127
  }

  async runScript(path: string, ctx: Ctx): Promise<number> {
    const text = vfs.read(path)
    let code = 0
    for (const raw of text.split('\n')) {
      const line = raw.trim()
      if (!line || line.startsWith('#')) continue
      const lists = parse(line)
      for (const ao of lists) {
        let input: string | null = null
        for (const c of ao.first.cmds) {
          let b = ''
          const last = c === ao.first.cmds[ao.first.cmds.length - 1]
          code = await this.runSimple(c, input, last ? (s) => ctx.out(s) : (s) => (b += s), ctx.root)
          input = b
        }
        this.status = code
      }
    }
    useSys.getState().markEvent('script')
    return code
  }

  /** Ask for the sudo password (cached for 5 minutes, like real sudo). */
  async authenticate(ctx: Ctx, prompt = '[sudo] password for arch: '): Promise<boolean> {
    const s = useSys.getState()
    if (this.rootShell || Date.now() < s.sudoUntil) return true
    if (this.io.headless) {
      ctx.err('sudo: a terminal is required to read the password\n')
      return false
    }
    for (let i = 0; i < 3; i++) {
      const pw = await this.io.readLine(prompt, { hidden: true })
      if (pw === null) throw new Aborted()
      if (pw === PASSWORD) {
        s.touchSudo()
        return true
      }
      if (i < 2) ctx.err('Sorry, try again.\n')
    }
    ctx.err('sudo: 3 incorrect password attempts\n')
    return false
  }
}

// ------------------------------------------------------------------ builtins
type Builtin = (ctx: Ctx, sh: Shell) => Promise<number> | number

const BUILTINS: Record<string, Builtin> = {
  cd: (ctx, sh) => {
    let target = ctx.args[0] ?? HOME
    if (target === '-') {
      target = sh.env.OLDPWD
      ctx.out(target + '\n')
    }
    const p = normalize(target, sh.cwd)
    const n = vfs.get(p)
    if (!n) { ctx.err(`bash: cd: ${target}: No such file or directory\n`); return 1 }
    if (n.type !== 'dir') { ctx.err(`bash: cd: ${target}: Not a directory\n`); return 1 }
    if (p === '/root' && !sh.rootShell) { ctx.err(`bash: cd: ${target}: Permission denied\n`); return 1 }
    sh.setCwd(p)
    return 0
  },
  pwd: (ctx, sh) => {
    ctx.out(sh.cwd + '\n')
    return 0
  },
  echo: (ctx) => {
    let args = ctx.args
    let newline = true
    let escapes = false
    while (args[0] && /^-[neE]+$/.test(args[0])) {
      if (args[0].includes('n')) newline = false
      if (args[0].includes('e')) escapes = true
      args = args.slice(1)
    }
    let text = args.join(' ')
    if (escapes) text = text.replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\e|\\033/g, '\x1b')
    ctx.out(text + (newline ? '\n' : ''))
    return 0
  },
  export: (ctx, sh) => {
    if (!ctx.args.length) {
      for (const [k, v] of Object.entries(sh.env)) ctx.out(`declare -x ${k}="${v}"\n`)
      return 0
    }
    for (const a of ctx.args) {
      const i = a.indexOf('=')
      if (i > 0) sh.env[a.slice(0, i)] = a.slice(i + 1)
    }
    return 0
  },
  unset: (ctx, sh) => {
    for (const a of ctx.args) delete sh.env[a]
    return 0
  },
  alias: (ctx, sh) => {
    if (!ctx.args.length) {
      for (const [k, v] of Object.entries(sh.aliases)) ctx.out(`alias ${k}='${v}'\n`)
      return 0
    }
    for (const a of ctx.args) {
      const i = a.indexOf('=')
      if (i > 0) sh.aliases[a.slice(0, i)] = a.slice(i + 1)
      else if (sh.aliases[a]) ctx.out(`alias ${a}='${sh.aliases[a]}'\n`)
      else { ctx.err(`bash: alias: ${a}: not found\n`); return 1 }
    }
    return 0
  },
  unalias: (ctx, sh) => {
    for (const a of ctx.args) delete sh.aliases[a]
    return 0
  },
  history: (ctx) => {
    const s = useSys.getState()
    if (ctx.args[0] === '-c') {
      useSys.setState({ history: [] })
      return 0
    }
    const h = s.history
    const n = Number(ctx.args[0]) || h.length
    h.slice(-n).forEach((c, i) => ctx.out(`${String(h.length - Math.min(n, h.length) + i + 1).padStart(5)}  ${c}\n`))
    return 0
  },
  clear: (ctx) => {
    if (ctx.isTTY) ctx.io.clear()
    else ctx.out('\x1b[H\x1b[2J')
    return 0
  },
  exit: (ctx, sh) => {
    if (sh.rootShell) {
      sh.rootShell = false
      sh.setCwd(HOME)
      ctx.out('logout\n')
      return 0
    }
    ctx.io.close()
    return 0
  },
  logout: (ctx, sh) => BUILTINS.exit(ctx, sh),
  true: () => 0,
  false: () => 1,
  ':': () => 0,
  type: (ctx, sh) => {
    let code = 0
    for (const a of ctx.args) {
      if (sh.aliases[a]) ctx.out(`${a} is aliased to \`${sh.aliases[a]}'\n`)
      else if (BUILTINS[a]) ctx.out(`${a} is a shell builtin\n`)
      else if (vfs.exists('/usr/bin/' + a)) ctx.out(`${a} is /usr/bin/${a}\n`)
      else { ctx.err(`bash: type: ${a}: not found\n`); code = 1 }
    }
    return code
  },
  source: async (ctx, sh) => {
    const f = ctx.args[0]
    if (!f) { ctx.err('bash: source: filename argument required\n'); return 2 }
    const p = normalize(f, sh.cwd)
    if (p === HOME + '/.bashrc') {
      sh.loadBashrc()
      return 0
    }
    if (!vfs.exists(p)) { ctx.err(`bash: ${f}: No such file or directory\n`); return 1 }
    return sh.runScript(p, ctx)
  },
  '.': (ctx, sh) => BUILTINS.source(ctx, sh),
  bash: async (ctx, sh) => {
    const f = ctx.args.find((a) => !a.startsWith('-'))
    if (!f) { ctx.out("You're already in bash! (Archland doesn't nest shells.)\n"); return 0 }
    const p = normalize(f, sh.cwd)
    if (!vfs.exists(p)) { ctx.err(`bash: ${f}: No such file or directory\n`); return 127 }
    return sh.runScript(p, ctx)
  },
  sh: (ctx, sh) => BUILTINS.bash(ctx, sh),
  help: (ctx) => {
    ctx.out(HELP_TEXT)
    return 0
  },
  sudo: async (ctx, sh) => {
    const args = [...ctx.args]
    if (!args.length) { ctx.err('usage: sudo [-i] command [args...]\n'); return 1 }
    if (args[0] === '-k') { useSys.setState({ sudoUntil: 0 }); return 0 }
    const wantsShell = args[0] === '-i' || args[0] === '-s' || (args[0] === 'su' && args.length <= 2) || (args[0] === 'bash' && args.length === 1)
    if (args[0] === '-v') return (await sh.authenticate(ctx)) ? 0 : 1
    if (!(await sh.authenticate(ctx))) return 1
    useSys.getState().markEvent('sudo')
    if (wantsShell) {
      sh.rootShell = true
      sh.setCwd('/root')
      return 0
    }
    if (args[0] === '-u') args.splice(0, 2)
    if (args[0] === 'cd') { ctx.err("sudo: cd: command not found\n(cd is a shell builtin. Use 'sudo -i' to get a root shell.)\n"); return 1 }
    return sh.exec({ ...ctx, name: args[0], args: args.slice(1), root: true })
  },
  su: (ctx) => {
    ctx.err("su: Authentication failure\n(The root account is locked on this system. Use 'sudo -i' instead.)\n")
    return 1
  },
}

export const BUILTIN_NAMES = Object.keys(BUILTINS)

const HELP_TEXT = `${C.bold}Archland bash${C.reset}, a simulated GNU bash for practising Arch Linux.

${C.bblue}Moving around${C.reset}     pwd  ls -la  cd <dir>  cd ..  cd ~  cd -  tree
${C.bblue}Files${C.reset}             touch  mkdir -p  cp -r  mv  rm -r  rmdir  cat  less  head  tail
                  nano <file>  mousepad <file>  chmod +x  stat  file  find  ln -s
${C.bblue}Text${C.reset}              echo  grep -i  wc -l  sort  uniq  cut  tr  tee  rev
${C.bblue}Packages${C.reset}          sudo pacman -Syu | -S <pkg> | -Rns <pkg> | -Ss <query> | -Qi <pkg>
                  yay -S <aur-pkg>
${C.bblue}System${C.reset}            systemctl status|start|stop|enable <svc>  journalctl -u <svc>
                  ps aux  kill <pid>  killall <name>  btop  free -h  df -h  uname -a
                  lsblk  lscpu  ip a  ping archlinux.org  reboot  poweroff
${C.bblue}Hyprland${C.reset}          hyprctl clients|workspaces|dispatch|keyword|reload  notify-send
${C.bblue}Shell${C.reset}             cmd1 | cmd2   > file   >> file   2>/dev/null   &&   ||   ;   &
                  $VAR  $(cmd)  *.txt  ~  alias  export  history  !!  type  which
${C.bblue}Keys${C.reset}              Tab complete · ↑/↓ history · Ctrl+C cancel · Ctrl+L clear
                  Ctrl+A/E start/end · Ctrl+U/K cut line · Ctrl+W delete word

Run ${C.bold}tldr <command>${C.reset} for quick examples, ${C.bold}man <command>${C.reset} for the full manual.
Press ${C.bold}F1${C.reset} for the searchable Command Reference, ${C.bold}ALT+T${C.reset} for guided missions.
`
