import { useSys, vfs } from '../../lib/store'
import { PKG, PACKAGES, type Pkg } from '../../lib/packages'
import { C } from '../../lib/ansi'
import type { Command, Ctx } from '../types'

const mib = (n: number) => `${n.toFixed(2)} MiB`

function bar(ctx: Ctx, pct: number) {
  const w = Math.max(10, Math.min(30, Math.floor(ctx.io.cols() / 4)))
  const f = Math.round((pct / 100) * w)
  return `[${'#'.repeat(f)}${'-'.repeat(w - f)}] ${String(Math.round(pct)).padStart(3)}%`
}

async function progress(ctx: Ctx, label: string, sizeText: string, ms: number) {
  const steps = 6
  const width = Math.max(20, Math.min(46, ctx.io.cols() - 50))
  for (let i = 0; i <= steps; i++) {
    const pct = (i / steps) * 100
    const speed = i === 0 ? '0.00 B/s' : `${(3 + Math.random() * 9).toFixed(1)} MiB/s`
    ctx.out(`\r ${label.padEnd(width).slice(0, width)} ${sizeText.padStart(10)} ${speed.padStart(11)} 00:00 ${bar(ctx, pct)}`)
    if (i < steps) await ctx.sleep(ms / steps)
  }
  ctx.out('\n')
}

async function step(ctx: Ctx, label: string, ms = 250) {
  const width = Math.max(30, Math.min(56, ctx.io.cols() - 40))
  for (const pct of [0, 50, 100]) {
    ctx.out(`\r${label.padEnd(width).slice(0, width)} ${bar(ctx, pct)}`)
    if (pct < 100) await ctx.sleep(ms / 2)
  }
  ctx.out('\n')
}

function needRoot(ctx: Ctx) {
  if (!ctx.root) {
    ctx.err(`${C.bred}error:${C.reset} you cannot perform this operation unless you are root.\n`)
    ctx.err(`${C.yellow}hint:${C.reset} put ${C.bold}sudo${C.reset} in front: ${C.bold}sudo pacman ${ctx.args.join(' ')}${C.reset}\n`)
    return true
  }
  return false
}

async function confirm(ctx: Ctx, q: string, noconfirm: boolean): Promise<boolean> {
  if (noconfirm) { ctx.out(`${C.bblue}::${C.reset}${C.bold} ${q} [Y/n] ${C.reset}\n`); return true }
  const a = await ctx.io.readLine(`${C.bblue}::${C.reset}${C.bold} ${q} [Y/n] ${C.reset}`)
  if (a === null) return false
  return a.trim() === '' || /^y/i.test(a.trim())
}

function resolveDeps(names: string[], installed: Record<string, string>): Pkg[] {
  const out: Pkg[] = []
  const seen = new Set<string>()
  const rec = (n: string) => {
    if (seen.has(n)) return
    seen.add(n)
    const p = PKG[n]
    if (!p) return
    for (const d of p.deps ?? []) if (!installed[d]) rec(d)
    out.push(p)
  }
  names.forEach(rec)
  return out
}

async function install(ctx: Ctx, names: string[], o: { noconfirm: boolean; needed: boolean; aur?: boolean }): Promise<number> {
  const s = useSys.getState()
  const missing = names.filter((n) => !PKG[n] || (!o.aur && PKG[n].repo === 'aur'))
  if (missing.length) {
    for (const m of missing) {
      ctx.err(`${C.bred}error:${C.reset} target not found: ${m}\n`)
      if (PKG[m]?.repo === 'aur') ctx.err(`${C.yellow}hint:${C.reset} ${m} is in the AUR, not the official repos. Use: ${C.bold}yay -S ${m}${C.reset}\n`)
    }
    return 1
  }
  const targets: string[] = []
  for (const n of names) {
    if (s.installed[n]) {
      if (o.needed) { ctx.out(`${C.byellow}warning:${C.reset} ${n}-${s.installed[n]} is up to date -- skipping\n`); continue }
      ctx.out(`${C.byellow}warning:${C.reset} ${n}-${s.installed[n]} is up to date -- reinstalling\n`)
    }
    targets.push(n)
  }
  if (!targets.length) { ctx.out(' there is nothing to do\n'); return 0 }
  const pkgs = resolveDeps(targets, s.installed)
  ctx.out('resolving dependencies...\n')
  await ctx.sleep(300)
  ctx.out('looking for conflicting packages...\n')
  await ctx.sleep(200)
  const label = pkgs.map((p) => `${p.name}-${p.version}`).join('  ')
  const dl = pkgs.reduce((a, p) => a + p.dl, 0)
  const size = pkgs.reduce((a, p) => a + p.size, 0)
  ctx.out(`\n${C.bold}Packages (${pkgs.length})${C.reset} ${label}\n\n`)
  ctx.out(`${C.bold}Total Download Size:${C.reset}   ${mib(dl).padStart(10)}\n${C.bold}Total Installed Size:${C.reset}  ${mib(size).padStart(10)}\n\n`)
  if (!(await confirm(ctx, 'Proceed with installation?', o.noconfirm))) { ctx.out(''); return 1 }
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Retrieving packages...${C.reset}\n`)
  for (const p of pkgs) await progress(ctx, `${p.name}-${p.version}-x86_64`, mib(p.dl).replace(' ', ' '), Math.min(1600, 250 + p.dl * 12))
  if (pkgs.length > 1) await progress(ctx, `Total (${pkgs.length}/${pkgs.length})`, mib(dl), 200)
  const n = pkgs.length
  await step(ctx, `(${n}/${n}) checking keys in keyring`)
  await step(ctx, `(${n}/${n}) checking package integrity`)
  await step(ctx, `(${n}/${n}) loading package files`)
  await step(ctx, `(${n}/${n}) checking for file conflicts`)
  await step(ctx, `(${n}/${n}) checking available disk space`)
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Processing package changes...${C.reset}\n`)
  for (let i = 0; i < pkgs.length; i++) {
    const p = pkgs[i]
    await step(ctx, `(${i + 1}/${n}) ${s.installed[p.name] ? 'reinstalling' : 'installing'} ${p.name}`, 400)
    useSys.getState().installPkg(p.name)
    if (p.service) ctx.out(`${C.dim}Optional: enable its service with: sudo systemctl enable --now ${p.service}${C.reset}\n`)
  }
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Running post-transaction hooks...${C.reset}\n`)
  await step(ctx, '(1/2) Arming ConditionNeedsUpdate...', 150)
  await step(ctx, `(2/2) ${pkgs.some((p) => p.app) ? 'Updating the desktop file MIME type cache...' : 'Updating the info directory file...'}`, 150)
  return 0
}

async function remove(ctx: Ctx, names: string[], o: { noconfirm: boolean; recursive: boolean }): Promise<number> {
  const s = useSys.getState()
  for (const n of names) {
    if (!s.installed[n]) { ctx.err(`${C.bred}error:${C.reset} target not found: ${n}\n`); return 1 }
    if (PKG[n]?.essential) {
      ctx.err(`${C.bred}error:${C.reset} failed to prepare transaction (could not satisfy dependencies)\n:: removing ${n} breaks dependency '${n}' required by base\n`)
      ctx.err(`${C.yellow}Archland:${C.reset} ${n} is essential to the system, so it can't be removed.\n`)
      return 1
    }
    const dependents = Object.keys(s.installed).filter((x) => PKG[x]?.deps?.includes(n) && !names.includes(x))
    if (dependents.length) {
      ctx.err(`checking dependencies...\n${C.bred}error:${C.reset} failed to prepare transaction (could not satisfy dependencies)\n`)
      dependents.forEach((d) => ctx.err(`:: removing ${n} breaks dependency '${n}' required by ${d}\n`))
      return 1
    }
  }
  const extra = o.recursive
    ? names.flatMap((n) => PKG[n]?.deps ?? []).filter((d) => s.installed[d] && !PKG[d]?.preinstalled && !Object.keys(s.installed).some((x) => !names.includes(x) && PKG[x]?.deps?.includes(d)))
    : []
  const all = [...new Set([...names, ...extra])]
  ctx.out('checking dependencies...\n')
  await ctx.sleep(250)
  const size = all.reduce((a, n) => a + (PKG[n]?.size ?? 0), 0)
  ctx.out(`\n${C.bold}Packages (${all.length})${C.reset} ${all.map((n) => `${n}-${s.installed[n]}`).join('  ')}\n\n${C.bold}Total Removed Size:${C.reset}  ${mib(size)}\n\n`)
  if (!(await confirm(ctx, 'Do you want to remove these packages?', o.noconfirm))) return 1
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Processing package changes...${C.reset}\n`)
  for (let i = 0; i < all.length; i++) {
    await step(ctx, `(${i + 1}/${all.length}) removing ${all[i]}`, 300)
    useSys.getState().removePkg(all[i])
  }
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Running post-transaction hooks...${C.reset}\n`)
  await step(ctx, '(1/1) Arming ConditionNeedsUpdate...', 150)
  return 0
}

async function sync(ctx: Ctx, force: boolean) {
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Synchronizing package databases...${C.reset}\n`)
  const s = useSys.getState()
  if (s.synced && !force) {
    ctx.out(' core is up to date\n extra is up to date\n')
    return
  }
  await progress(ctx, 'core', '116.9 KiB', 500)
  await progress(ctx, 'extra', '7.9 MiB', 900)
  useSys.getState().setSynced({ synced: true })
}

async function upgrade(ctx: Ctx, noconfirm: boolean) {
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Starting full system upgrade...${C.reset}\n`)
  await ctx.sleep(400)
  const s = useSys.getState()
  const ups = PACKAGES.filter((p) => p.newVersion && s.installed[p.name] && s.installed[p.name] !== p.newVersion)
  if (!ups.length) {
    ctx.out(' there is nothing to do\n')
    useSys.getState().markEvent('pacman-syu')
    return 0
  }
  ctx.out('resolving dependencies...\nlooking for conflicting packages...\n\n')
  ctx.out(`${C.bold}Packages (${ups.length})${C.reset} ${ups.map((p) => `${p.name}-${p.newVersion}`).join('  ')}\n\n`)
  const dl = ups.reduce((a, p) => a + p.dl, 0)
  ctx.out(`${C.bold}Total Download Size:${C.reset}   ${mib(dl).padStart(10)}\n${C.bold}Total Installed Size:${C.reset}  ${mib(ups.reduce((a, p) => a + p.size, 0)).padStart(10)}\n${C.bold}Net Upgrade Size:${C.reset}        ${mib(3.21).padStart(10)}\n\n`)
  if (!(await confirm(ctx, 'Proceed with installation?', noconfirm))) return 1
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Retrieving packages...${C.reset}\n`)
  for (const p of ups) await progress(ctx, `${p.name}-${p.newVersion}-x86_64`, mib(p.dl), Math.min(1800, 300 + p.dl * 5))
  const n = ups.length
  await step(ctx, `(${n}/${n}) checking keys in keyring`)
  await step(ctx, `(${n}/${n}) checking package integrity`)
  await step(ctx, `(${n}/${n}) loading package files`)
  await step(ctx, `(${n}/${n}) checking for file conflicts`)
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Processing package changes...${C.reset}\n`)
  for (let i = 0; i < ups.length; i++) {
    await step(ctx, `(${i + 1}/${n}) upgrading ${ups[i].name}`, 450)
    useSys.getState().installPkg(ups[i].name, ups[i].newVersion)
  }
  ctx.out(`${C.bblue}::${C.reset}${C.bold} Running post-transaction hooks...${C.reset}\n`)
  await step(ctx, '(1/4) Arming ConditionNeedsUpdate...', 150)
  await step(ctx, '(2/4) Updating module dependencies...', 250)
  await step(ctx, '(3/4) Updating linux initcpios...', 700)
  ctx.out(`==> Building image from preset: /etc/mkinitcpio.d/linux.preset: 'default'\n==> Image generation successful\n`)
  await step(ctx, '(4/4) Reloading system manager configuration...', 150)
  if (ups.some((p) => p.name === 'linux')) ctx.out(`${C.dim}A new kernel was installed: reboot to use it (run ${C.reset}${C.bold}reboot${C.reset}${C.dim}).${C.reset}\n`)
  useSys.getState().setSynced({ upgraded: true })
  useSys.getState().markEvent('pacman-syu')
  return 0
}

function search(ctx: Ctx, terms: string[], localOnly: boolean, includeAur: boolean) {
  const s = useSys.getState()
  const re = terms.map((t) => new RegExp(t, 'i'))
  let found = false
  for (const p of PACKAGES) {
    if (p.repo === 'aur' && !includeAur) continue
    if (localOnly && !s.installed[p.name]) continue
    if (!re.every((r) => r.test(p.name) || r.test(p.desc))) continue
    found = true
    const inst = s.installed[p.name] ? ` ${C.bcyan}[installed]${C.reset}` : ''
    const repoCol = p.repo === 'aur' ? C.bmagenta : C.bmagenta
    ctx.out(`${localOnly ? `${C.bmagenta}local/` : repoCol + p.repo + '/'}${C.reset}${C.bold}${p.name}${C.reset} ${C.bgreen}${s.installed[p.name] ?? p.version}${C.reset}${localOnly ? '' : inst}\n    ${p.desc}\n`)
  }
  useSys.getState().markEvent('pacman-ss')
  return found ? 0 : 1
}

function info(ctx: Ctx, names: string[], local: boolean) {
  const s = useSys.getState()
  for (const n of names) {
    const p = PKG[n]
    if (!p || (local && !s.installed[n]) || (!local && p.repo === 'aur')) {
      ctx.err(`${C.bred}error:${C.reset} package '${n}' was not found\n`)
      return 1
    }
    const rows: [string, string][] = [
      ...(local ? [] : [['Repository', p.repo] as [string, string]]),
      ['Name', p.name],
      ['Version', s.installed[n] ?? p.version],
      ['Description', p.desc],
      ['Architecture', 'x86_64'],
      ['URL', p.url ?? `https://archlinux.org/packages/${p.repo}/x86_64/${p.name}/`],
      ['Depends On', p.deps?.join('  ') || 'None'],
      ['Installed Size', mib(p.size)],
      ...(local ? [['Install Reason', p.preinstalled ? 'Explicitly installed' : 'Explicitly installed'] as [string, string]] : [['Download Size', mib(p.dl)] as [string, string]]),
    ]
    for (const [k, v] of rows) ctx.out(`${C.bold}${k.padEnd(16)}${C.reset}: ${v}\n`)
    ctx.out('\n')
  }
  return 0
}

export const pacman: Command = async (ctx) => {
  const args = ctx.args
  if (!args.length) {
    ctx.err(`${C.bred}error:${C.reset} no operation specified (use -h for help)\n`)
    return 1
  }
  const ops = args.filter((a) => a.startsWith('-') && !a.startsWith('--')).join('').replace(/-/g, '')
  const long = args.filter((a) => a.startsWith('--'))
  const targets = args.filter((a) => !a.startsWith('-'))
  const noconfirm = long.includes('--noconfirm')
  const needed = long.includes('--needed')
  const op = ops[0] ?? (long.includes('--sync') ? 'S' : long.includes('--remove') ? 'R' : long.includes('--query') ? 'Q' : long.includes('--help') ? 'h' : '')
  const mods = ops.slice(1)

  if (op === 'h' || long.includes('--help')) {
    ctx.out(`usage:  pacman <operation> [...]\noperations:\n    pacman {-h --help}\n    pacman {-V --version}\n    pacman {-Q --query}    [options] [package(s)]\n    pacman {-R --remove}   [options] <package(s)>\n    pacman {-S --sync}     [options] [package(s)]\n\ncommon:\n    -S <pkg>    install      -Syu      update everything\n    -Ss <word>  search       -Si <pkg> info about a package\n    -R <pkg>    remove       -Rns <pkg> remove + unused deps + configs\n    -Q          list installed   -Qi <pkg> info   -Ql <pkg> files   -Qe explicit\n`)
    return 0
  }
  if (op === 'V') {
    ctx.out(`\n .--.                  Pacman v7.0.0 - libalpm v15.0.0\n/ _.-' .-.  .-.  .-.   Copyright (C) 2006-2024 Pacman Development Team\n\\  '-. '-'  '-'  '-'   Copyright (C) 2002-2006 Judd Vinet\n '--'\n                       This program may be freely redistributed under\n                       the terms of the GNU General Public License.\n\n`)
    return 0
  }
  if (op === 'S') {
    if (mods.includes('s')) return search(ctx, targets, false, false)
    if (mods.includes('i')) return info(ctx, targets, false)
    if (mods.includes('c')) {
      if (needRoot(ctx)) return 1
      ctx.out(`\nPackages to keep:\n  All locally installed packages\n\nCache directory: /var/cache/pacman/pkg/\n:: Do you want to remove all other packages from cache? [Y/n] y\nremoving old packages from cache...\n\nDatabase directory: /var/lib/pacman/\n:: Do you want to remove unused repositories? [Y/n] y\nremoving unused sync repositories...\n`)
      return 0
    }
    if (needRoot(ctx)) return 1
    if (mods.includes('y')) await sync(ctx, (mods.match(/y/g) ?? []).length > 1)
    if (mods.includes('u')) {
      const r = await upgrade(ctx, noconfirm)
      if (r || !targets.length) return r
    }
    if (!targets.length) {
      if (!mods.includes('y')) { ctx.err(`${C.bred}error:${C.reset} no targets specified (use -h for help)\n`); return 1 }
      return 0
    }
    if (!useSys.getState().synced && !mods.includes('y')) {
      // pacman still works, but warn like a real user would discover
      ctx.out(`${C.dim}(tip: run "sudo pacman -Syu" first on a real system so the package database is fresh)${C.reset}\n`)
    }
    return install(ctx, targets, { noconfirm, needed })
  }
  if (op === 'R') {
    if (!targets.length) { ctx.err(`${C.bred}error:${C.reset} no targets specified (use -h for help)\n`); return 1 }
    if (needRoot(ctx)) return 1
    return remove(ctx, targets, { noconfirm, recursive: mods.includes('s') })
  }
  if (op === 'Q') {
    const s = useSys.getState()
    if (mods.includes('s')) return search(ctx, targets, true, true)
    if (mods.includes('i')) return info(ctx, targets, true)
    if (mods.includes('l')) {
      for (const t of targets) {
        const p = PKG[t]
        if (!p || !s.installed[t]) { ctx.err(`${C.bred}error:${C.reset} package '${t}' was not found\n`); return 1 }
        for (const b of p.bins ?? []) ctx.out(`${t} /usr/bin/${b}\n`)
        ctx.out(`${t} /usr/share/licenses/${t}/\n${t} /usr/share/doc/${t}/\n`)
      }
      return 0
    }
    if (mods.includes('u')) {
      const ups = PACKAGES.filter((p) => p.newVersion && s.installed[p.name] && s.installed[p.name] !== p.newVersion)
      if (!s.synced) return 1
      ups.forEach((p) => ctx.out(`${p.name} ${s.installed[p.name]} -> ${p.newVersion}\n`))
      return ups.length ? 0 : 1
    }
    let names = Object.keys(s.installed).sort()
    if (targets.length) {
      for (const t of targets) {
        if (s.installed[t]) ctx.out(`${C.bold}${t}${C.reset} ${C.bgreen}${s.installed[t]}${C.reset}\n`)
        else { ctx.err(`${C.bred}error:${C.reset} package '${t}' was not found\n`); return 1 }
      }
      return 0
    }
    if (mods.includes('m')) names = names.filter((n) => PKG[n]?.repo === 'aur')
    if (mods.includes('q')) names.forEach((n) => ctx.out(n + '\n'))
    else names.forEach((n) => ctx.out(`${C.bold}${n}${C.reset} ${C.bgreen}${s.installed[n]}${C.reset}\n`))
    useSys.getState().markEvent('pacman-q')
    return 0
  }
  if (op === 'U' || op === 'D' || op === 'F' || op === 'T') {
    ctx.err(`${C.yellow}Archland:${C.reset} pacman -${op} isn't simulated. Try -S, -R, -Q, -Ss, -Syu.\n`)
    return 1
  }
  ctx.err(`pacman: invalid option -- '${ops || args[0]}'\n`)
  return 1
}

export const yay: Command = async (ctx) => {
  const s = useSys.getState()
  if (ctx.root) {
    ctx.err(` -> Avoid running yay as root/sudo.\n`)
    return 1
  }
  const args = ctx.args
  const targets = args.filter((a) => !a.startsWith('-'))
  const flags = args.filter((a) => a.startsWith('-')).join('')
  const noconfirm = args.includes('--noconfirm')
  if (!args.length || /^-Syu$/.test(flags) && !targets.length) {
    if (!(await ctx.shell.authenticate(ctx))) return 1
    await sync(ctx, false)
    ctx.out(`${C.bblue}::${C.reset}${C.bold} Searching AUR for updates...${C.reset}\n`)
    await ctx.sleep(500)
    ctx.out(' there is nothing to do\n')
    return upgrade({ ...ctx, root: true }, noconfirm)
  }
  if (flags.includes('s') && flags.includes('S')) return search(ctx, targets, false, true)
  if (/-Q/.test(flags) || /-R/.test(flags) || /-Si/.test(flags)) {
    if (/-R/.test(flags) && !(await ctx.shell.authenticate(ctx))) return 1
    return pacman({ ...ctx, root: true, args })
  }
  if (!/^-S/.test(flags) && targets.length) {
    // `yay term` = interactive search
    return search(ctx, targets, false, true)
  }
  const aur = targets.filter((t) => PKG[t]?.repo === 'aur')
  const repo = targets.filter((t) => PKG[t] && PKG[t].repo !== 'aur')
  const missing = targets.filter((t) => !PKG[t])
  if (missing.length) {
    missing.forEach((m) => ctx.err(` -> No AUR package found for ${m}\n`))
    ctx.err(` there is nothing to do\n`)
    return 1
  }
  if (aur.length) {
    ctx.out(`${C.bblue}::${C.reset}${C.bold} Checking for conflicts...${C.reset}\n${C.bblue}::${C.reset}${C.bold} Checking for inner conflicts...${C.reset}\n`)
    ctx.out(`${C.bblue}[Aur:${aur.length}]${C.reset}  ${aur.map((a) => `${a}-${PKG[a].version}`).join('  ')}\n\n`)
    if (!noconfirm) {
      const a = await ctx.io.readLine(`${C.bblue}::${C.reset} PKGBUILD up to date, skipping download: ${aur.join(' ')}\n${C.bblue}  1 ${C.reset}${aur[0]}   ${C.dim}(Build Files Exist)${C.reset}\n${C.bgreen}==>${C.reset} Packages to cleanBuild?\n${C.bgreen}==>${C.reset} [N]one [A]ll [Ab]ort [I]nstalled [No]tInstalled or (1 2 3, 1-3, ^4)\n${C.bgreen}==>${C.reset} `)
      if (a === null || /^ab/i.test(a)) return 1
      const b = await ctx.io.readLine(`${C.bgreen}==>${C.reset} Diffs to show?\n${C.bgreen}==>${C.reset} [N]one [A]ll [Ab]ort [I]nstalled [No]tInstalled or (1 2 3, 1-3, ^4)\n${C.bgreen}==>${C.reset} `)
      if (b === null || /^ab/i.test(b)) return 1
    }
    for (const a of aur) {
      ctx.out(`${C.bgreen}==>${C.reset}${C.bold} Making package: ${a} ${PKG[a].version} (${new Date().toUTCString()})${C.reset}\n`)
      for (const line of ['Checking runtime dependencies...', 'Checking buildtime dependencies...', 'Retrieving sources...', 'Validating source files with sha256sums...', 'Extracting sources...', 'Entering fakeroot environment...', 'Starting package()...', 'Tidying install...', 'Creating package "' + a + '"...', 'Leaving fakeroot environment.']) {
        ctx.out(`${C.bgreen}==>${C.reset}${C.bold} ${line}${C.reset}\n`)
        await ctx.sleep(180)
      }
      ctx.out(`${C.bgreen}==>${C.reset}${C.bold} Finished making: ${a} ${PKG[a].version}${C.reset}\n`)
    }
  }
  if (!(await ctx.shell.authenticate(ctx))) return 1
  return install({ ...ctx, root: true }, [...repo, ...aur], { noconfirm, needed: args.includes('--needed'), aur: true })
}

void vfs
