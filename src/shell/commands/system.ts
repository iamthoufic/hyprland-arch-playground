import { useSys, vfs, type Service } from '../../lib/store'
import { listProcesses, systemStats } from '../../lib/processes'
import { powerAction } from '../../lib/power'
import { C } from '../../lib/ansi'
import { PKG } from '../../lib/packages'
import { normalize } from '../../lib/fs'
import { parseFlags, type Command, type Ctx } from '../types'

const ps: Command = (ctx) => {
  const procs = listProcesses()
  const aux = ctx.args.some((a) => /a|x|e/.test(a.replace(/^-/, '')))
  const mine = aux ? procs : procs.filter((p) => p.user === 'arch' && ['bash'].includes(p.name)).concat([{ pid: 4242, user: 'arch', name: 'ps', cmd: 'ps', cpu: 0, mem: 0, rssMb: 4, kind: 'system' }])
  if (aux) {
    ctx.out('USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND\n')
    for (const p of mine) ctx.out(`${p.user.padEnd(8)} ${String(p.pid).padStart(7)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${String(p.rssMb * 4096).padStart(6)} ${String(p.rssMb * 1024).padStart(5)} ${p.kind === 'window' ? 'pts/0   ' : '?       '} ${p.kind === 'window' ? 'Sl' : 'Ss'}   09:41   0:0${Math.floor(p.cpu)} ${p.cmd}\n`)
  } else {
    ctx.out('    PID TTY          TIME CMD\n')
    for (const p of mine) ctx.out(`${String(p.pid).padStart(7)} pts/0    00:00:00 ${p.name}\n`)
  }
  return 0
}

function signalPid(ctx: Ctx, pid: number, name: string): boolean {
  const procs = listProcesses()
  const p = procs.find((x) => x.pid === pid)
  if (!p) { ctx.err(`${name}: (${pid}) - No such process\n`); return false }
  if (p.user !== 'arch' && !ctx.root) { ctx.err(`${name}: (${pid}) - Operation not permitted\n`); return false }
  const s = useSys.getState()
  if (p.pid === 1) {
    ctx.err(`${C.bred}Kernel panic - not syncing: Attempted to kill init!${C.reset}\n`)
    setTimeout(() => powerAction('reboot'), 1500)
    return true
  }
  if (p.name === 'Hyprland') { setTimeout(() => s.exitHyprland(), 200); return true }
  if (p.name === 'waybar') { s.setUi({ waybar: false }); s.killPid(p.pid); return true }
  if (p.kind === 'service') {
    const svc = Object.entries({ NetworkManager: 'NetworkManager', bluetoothd: 'bluetooth', sshd: 'sshd', dockerd: 'docker' }).find(([n]) => n === p.name)?.[1]
    if (svc && s.services[svc]) s.setServices({ ...s.services, [svc]: { ...s.services[svc], active: false } })
    return true
  }
  s.killPid(p.pid)
  s.markEvent('kill')
  return true
}

const kill: Command = (ctx) => {
  const args = ctx.args.filter((a) => !/^-(\d+|[A-Z]+|9|15|KILL|TERM)$/.test(a))
  if (ctx.args[0] === '-l') { ctx.out(' 1) SIGHUP\t 2) SIGINT\t 3) SIGQUIT\t 9) SIGKILL\t15) SIGTERM\t19) SIGSTOP\n'); return 0 }
  if (!args.length) { ctx.err('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid ...\n'); return 2 }
  let code = 0
  for (const a of args) {
    const pid = Number(a)
    if (!Number.isInteger(pid)) { ctx.err(`bash: kill: ${a}: arguments must be process or job IDs\n`); code = 1; continue }
    if (!signalPid(ctx, pid, 'kill')) code = 1
  }
  return code
}

const killall: Command = (ctx) => {
  const names = ctx.args.filter((a) => !a.startsWith('-'))
  let code = 0
  for (const n of names) {
    const hits = listProcesses().filter((p) => p.name.toLowerCase() === n.toLowerCase() || (ctx.name === 'pkill' && p.cmd.toLowerCase().includes(n.toLowerCase())))
    if (!hits.length) {
      if (ctx.name === 'killall') ctx.err(`${n}: no process found\n`)
      code = 1
      continue
    }
    for (const h of hits) signalPid(ctx, h.pid, ctx.name)
  }
  return code
}

const pgrep: Command = (ctx) => {
  const n = ctx.args.filter((a) => !a.startsWith('-'))[0] ?? ''
  const hits = listProcesses().filter((p) => p.name.includes(n) || (ctx.args.includes('-f') && p.cmd.includes(n)))
  hits.forEach((h) => ctx.out(ctx.args.includes('-l') ? `${h.pid} ${h.name}\n` : `${h.pid}\n`))
  return hits.length ? 0 : 1
}

const free: Command = (ctx) => {
  const { usedMb, totalMb } = systemStats()
  const h = ctx.args.includes('-h')
  const m = ctx.args.includes('-m')
  const fmt = (mb: number) => (h ? (mb >= 1024 ? (mb / 1024).toFixed(1) + 'Gi' : Math.round(mb) + 'Mi') : m ? String(Math.round(mb)) : String(Math.round(mb * 1024)))
  const cache = 2380
  const freeMb = totalMb - usedMb - cache
  ctx.out(`               total        used        free      shared  buff/cache   available\n`)
  ctx.out(`Mem:     ${fmt(totalMb).padStart(11)} ${fmt(usedMb).padStart(11)} ${fmt(freeMb).padStart(11)} ${fmt(310).padStart(11)} ${fmt(cache).padStart(11)} ${fmt(totalMb - usedMb).padStart(11)}\n`)
  ctx.out(`Swap:    ${fmt(4096).padStart(11)} ${fmt(0).padStart(11)} ${fmt(4096).padStart(11)}\n`)
  return 0
}

const lsblk: Command = (ctx) => {
  ctx.out(`NAME        MAJ:MIN RM   SIZE RO TYPE MOUNTPOINTS\nnvme0n1     259:0    0 476.9G  0 disk \n├─nvme0n1p1 259:1    0     1G  0 part /boot\n├─nvme0n1p2 259:2    0 467.9G  0 part /\n└─nvme0n1p3 259:3    0     8G  0 part [SWAP]\n`)
  return 0
}
const lscpu: Command = (ctx) => {
  ctx.out(`Architecture:             x86_64\n  CPU op-mode(s):         32-bit, 64-bit\n  Byte Order:             Little Endian\nCPU(s):                   16\nVendor ID:                GenuineIntel\n  Model name:             12th Gen Intel(R) Core(TM) i7-12700H\n    Thread(s) per core:   2\n    Core(s) per socket:   8\n    CPU max MHz:          4700.0000\n    CPU min MHz:          400.0000\nVirtualization features:\n  Virtualization:         VT-x\nCaches (sum of all):\n  L1d:                    544 KiB (14 instances)\n  L2:                     11.5 MiB (8 instances)\n  L3:                     24 MiB (1 instance)\n`)
  return 0
}

// ---------------------------------------------------------------- systemctl
const SERVICE_DESC: Record<string, string> = {
  NetworkManager: 'Network Manager', bluetooth: 'Bluetooth service', sshd: 'OpenSSH Daemon', docker: 'Docker Application Container Engine',
  'systemd-timesyncd': 'Network Time Synchronization', 'systemd-journald': 'Journal Service', dbus: 'D-Bus System Message Bus',
}
function svcName(n: string) {
  return n.replace(/\.service$/, '')
}
function knownService(n: string) {
  const s = useSys.getState()
  if (s.services[n]) return true
  return false
}

function serviceStatus(ctx: Ctx, n: string) {
  const s = useSys.getState()
  const svc = s.services[n]
  if (!svc) {
    const pkg = Object.values(PKG).find((p) => p.service === n)
    ctx.err(`Unit ${n}.service could not be found.\n`)
    if (pkg) ctx.err(`${C.yellow}hint:${C.reset} install it first: ${C.bold}sudo pacman -S ${pkg.name}${C.reset}\n`)
    return 4
  }
  const dot = svc.active ? `${C.bgreen}●${C.reset}` : '○'
  const since = new Date(svc.since).toUTCString()
  ctx.out(`${dot} ${n}.service - ${SERVICE_DESC[n] ?? n}\n`)
  ctx.out(`     Loaded: loaded (/usr/lib/systemd/system/${n}.service; ${svc.enabled ? `${C.bgreen}enabled${C.reset}` : `${C.byellow}disabled${C.reset}`}; preset: disabled)\n`)
  ctx.out(`     Active: ${svc.active ? `${C.bgreen}active (running)${C.reset} since ${since}` : 'inactive (dead)'}\n`)
  if (svc.active) {
    const pid = listProcesses().find((p) => p.kind === 'service' && p.cmd.toLowerCase().includes(n.toLowerCase().slice(0, 4)))?.pid ?? 600
    ctx.out(`   Main PID: ${pid} (${n === 'bluetooth' ? 'bluetoothd' : n})\n      Tasks: 3 (limit: 18888)\n     Memory: 8.4M (peak: 9.1M)\n        CPU: 112ms\n     CGroup: /system.slice/${n}.service\n             └─${pid} /usr/bin/${n}\n`)
  }
  return svc.active ? 0 : 3
}

const systemctl: Command = async (ctx) => {
  const { flags, rest } = parseFlags(ctx.args)
  const [verb, ...units] = rest
  const s = useSys.getState()
  if (!verb || verb === 'list-units') {
    ctx.out('  UNIT                               LOAD   ACTIVE SUB     DESCRIPTION\n')
    for (const [n, svc] of Object.entries(s.services)) if (svc.active || flags.has('all')) ctx.out(`  ${(n + '.service').padEnd(34)} loaded ${svc.active ? 'active  running' : 'inactive dead  '} ${SERVICE_DESC[n] ?? n}\n`)
    ctx.out(`\nLegend: LOAD   → Reflects whether the unit definition was properly loaded.\n        ACTIVE → The high-level unit activation state.\n`)
    return 0
  }
  if (verb === 'list-unit-files') {
    ctx.out('UNIT FILE                          STATE    PRESET\n')
    for (const [n, svc] of Object.entries(s.services)) ctx.out(`${(n + '.service').padEnd(34)} ${svc.enabled ? 'enabled ' : 'disabled'} disabled\n`)
    return 0
  }
  if (['poweroff', 'reboot', 'suspend', 'halt'].includes(verb)) {
    if (verb === 'suspend') { s.setUi({ locked: true }); return 0 }
    powerAction(verb === 'reboot' ? 'reboot' : 'poweroff')
    return 0
  }
  if (verb === 'daemon-reload') return ctx.root ? 0 : (ctx.err('Failed to reload daemon: Access denied\n'), 1)
  if (!units.length) { ctx.err(`Too few arguments.\n`); return 1 }
  const names = units.map(svcName)
  if (verb === 'status') {
    let code = 0
    for (const n of names) code = serviceStatus(ctx, n) || code
    useSys.getState().markEvent('systemctl-status')
    return code
  }
  if (verb === 'is-active') { names.forEach((n) => ctx.out((s.services[n]?.active ? 'active' : 'inactive') + '\n')); return names.every((n) => s.services[n]?.active) ? 0 : 3 }
  if (verb === 'is-enabled') { names.forEach((n) => ctx.out((s.services[n]?.enabled ? 'enabled' : s.services[n] ? 'disabled' : 'not-found') + '\n')); return names.every((n) => s.services[n]?.enabled) ? 0 : 1 }
  if (!['start', 'stop', 'restart', 'enable', 'disable'].includes(verb)) { ctx.err(`Unknown command verb '${verb}'.\n`); return 1 }
  for (const n of names) if (!knownService(n)) {
    const pkg = Object.values(PKG).find((p) => p.service === n)
    ctx.err(`Failed to ${verb} ${n}.service: Unit ${n}.service not found.\n`)
    if (pkg) ctx.err(`${C.yellow}hint:${C.reset} install it first: ${C.bold}sudo pacman -S ${pkg.name}${C.reset}\n`)
    return 5
  }
  if (!ctx.root) {
    // polkit asks for the password, like on a real desktop
    ctx.out(`${C.bold}==== AUTHENTICATING FOR org.freedesktop.systemd1.manage-units ====${C.reset}\nAuthentication is required to ${verb} '${names[0]}.service'.\nAuthenticating as: arch\n`)
    const ok = await ctx.shell.authenticate(ctx, 'Password: ')
    if (!ok) { ctx.err('polkit-agent-helper-1: pam_authenticate failed: Authentication failure\n'); return 1 }
    ctx.out(`${C.bold}==== AUTHENTICATION COMPLETE ====${C.reset}\n`)
  }
  const services = { ...useSys.getState().services }
  const now = flags.has('now')
  for (const n of names) {
    const cur: Service = { ...services[n] }
    if (verb === 'start' || verb === 'restart') { cur.active = true; cur.since = Date.now() }
    if (verb === 'stop') cur.active = false
    if (verb === 'enable') {
      if (!cur.enabled) ctx.out(`Created symlink '/etc/systemd/system/multi-user.target.wants/${n}.service' → '/usr/lib/systemd/system/${n}.service'.\n`)
      cur.enabled = true
      if (now) { cur.active = true; cur.since = Date.now() }
    }
    if (verb === 'disable') {
      if (cur.enabled) ctx.out(`Removed '/etc/systemd/system/multi-user.target.wants/${n}.service'.\n`)
      cur.enabled = false
      if (now) cur.active = false
    }
    services[n] = cur
    useSys.getState().markEvent(`svc-${verb}:${n}`)
  }
  useSys.getState().setServices(services)
  return 0
}

const journalctl: Command = (ctx) => {
  const { values } = parseFlags(ctx.args, ['u', 'n'])
  const host = 'archlinux'
  const d = new Date()
  const t = (off: number) => {
    const x = new Date(d.getTime() - off * 1000)
    return `${x.toLocaleString('en-US', { month: 'short' })} ${String(x.getDate()).padStart(2, '0')} ${x.toTimeString().slice(0, 8)}`
  }
  let lines: string[]
  if (values.u) {
    const n = svcName(values.u)
    const s = useSys.getState()
    if (!s.services[n]) { ctx.out('-- No entries --\n'); return 0 }
    lines = [`${t(900)} ${host} systemd[1]: Starting ${SERVICE_DESC[n] ?? n}...`, `${t(899)} ${host} ${n}[600]: <info> starting ${n}`, `${t(898)} ${host} systemd[1]: Started ${SERVICE_DESC[n] ?? n}.`]
    if (!s.services[n].active) lines.push(`${t(60)} ${host} systemd[1]: Stopping ${SERVICE_DESC[n] ?? n}...`, `${t(59)} ${host} systemd[1]: ${n}.service: Deactivated successfully.`)
  } else {
    lines = [
      `${t(3000)} ${host} kernel: Linux version 6.12.4-arch1-1 (linux@archlinux) (gcc (GCC) 14.2.1 20240910)`,
      `${t(2999)} ${host} kernel: Command line: BOOT_IMAGE=/vmlinuz-linux root=UUID=b7d1e2c4 rw quiet`,
      `${t(2990)} ${host} systemd[1]: systemd 256.8-1-arch running in system mode`,
      `${t(2988)} ${host} systemd[1]: Reached target Local File Systems.`,
      `${t(2985)} ${host} systemd[1]: Started Network Manager.`,
      `${t(2980)} ${host} systemd-logind[431]: New session 1 of user arch.`,
      `${t(2970)} ${host} Hyprland[740]: [LOG] Hyprland init finished.`,
      ...vfs.read('/var/log/pacman.log').trim().split('\n').slice(-5).map((l) => `${t(30)} ${host} pacman[1999]: ${l.replace(/^\[[^\]]+\] /, '')}`),
    ]
  }
  if (values.n) lines = lines.slice(-Number(values.n))
  ctx.out(lines.join('\n') + '\n')
  return 0
}

const shutdownCmd: Command = (ctx) => {
  if (!ctx.root && ctx.name !== 'shutdown' && false) return 1
  if (ctx.name === 'reboot' || ctx.args.includes('-r')) powerAction('reboot')
  else powerAction('poweroff')
  return 0
}

const hostnamectl: Command = (ctx) => {
  ctx.out(`     Static hostname: archlinux\n           Icon name: computer-laptop\n             Chassis: laptop 💻\n          Machine ID: 3f6a9c1e2b4d4e8f9a0b1c2d3e4f5a6b\n    Operating System: Arch Linux\n              Kernel: Linux 6.12.4-arch1-1\n        Architecture: x86-64\n     Hardware Vendor: Archland\n      Hardware Model: Sandbox Laptop\n`)
  return 0
}
const timedatectl: Command = (ctx) => {
  const d = new Date()
  ctx.out(`               Local time: ${d.toString().slice(0, 24)}\n           Universal time: ${d.toUTCString()}\n                Time zone: ${Intl.DateTimeFormat().resolvedOptions().timeZone}\nSystem clock synchronized: yes\n              NTP service: active\n`)
  return 0
}

// ---------------------------------------------------------------- network
const ip: Command = (ctx) => {
  const sub = ctx.args[0] ?? ''
  const net = useSys.getState().services.NetworkManager?.active
  if (/^a(ddr(ess)?)?$/.test(sub) || sub === '') {
    if (!sub) { ctx.err('Usage: ip [ OPTIONS ] OBJECT { COMMAND | help }\n       try: ip a\n'); return 1 }
    ctx.out(`1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000\n    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00\n    inet ${C.magenta}127.0.0.1${C.reset}/8 scope host lo\n       valid_lft forever preferred_lft forever\n`)
    ctx.out(`2: ${C.cyan}wlan0${C.reset}: <BROADCAST,MULTICAST${net ? ',UP,LOWER_UP' : ''}> mtu 1500 qdisc noqueue state ${net ? `${C.green}UP${C.reset}` : `${C.red}DOWN${C.reset}`} group default qlen 1000\n    link/ether ${C.yellow}3c:a9:f4:12:7b:e0${C.reset} brd ff:ff:ff:ff:ff:ff\n`)
    if (net) ctx.out(`    inet ${C.magenta}192.168.1.42${C.reset}/24 brd 192.168.1.255 scope global dynamic noprefixroute wlan0\n       valid_lft 85622sec preferred_lft 85622sec\n`)
    return 0
  }
  if (/^r(oute)?$/.test(sub)) { if (net) ctx.out('default via 192.168.1.1 dev wlan0 proto dhcp src 192.168.1.42 metric 600\n192.168.1.0/24 dev wlan0 proto kernel scope link src 192.168.1.42 metric 600\n'); return 0 }
  if (/^l(ink)?$/.test(sub)) { ctx.out(`1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 state UNKNOWN\n2: wlan0: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state ${net ? 'UP' : 'DOWN'}\n`); return 0 }
  ctx.err(`Object "${sub}" is unknown, try "ip help".\n`)
  return 1
}

const HOSTS: Record<string, string> = { 'archlinux.org': '95.217.163.246', 'wiki.archlinux.org': '95.217.163.246', 'google.com': '142.250.74.110', 'github.com': '140.82.121.3', 'hyprland.org': '104.21.32.1', localhost: '127.0.0.1', '1.1.1.1': '1.1.1.1', '8.8.8.8': '8.8.8.8' }

const ping: Command = async (ctx) => {
  const { values, rest } = parseFlags(ctx.args, ['c'])
  const host = rest[0]
  if (!host) { ctx.err('ping: usage error: Destination address required\n'); return 1 }
  const net = useSys.getState().services.NetworkManager?.active
  const addr = HOSTS[host] ?? (/^\d+\.\d+\.\d+\.\d+$/.test(host) ? host : null)
  if (!addr || (!net && host !== 'localhost')) {
    ctx.err(`ping: ${host}: ${net ? 'Name or service not known' : 'Temporary failure in name resolution'}\n`)
    if (!net) ctx.err(`${C.yellow}hint:${C.reset} NetworkManager is stopped. Try: ${C.bold}sudo systemctl start NetworkManager${C.reset}\n`)
    return 2
  }
  const count = values.c ? Number(values.c) : Infinity
  ctx.out(`PING ${host} (${addr}) 56(84) bytes of data.\n`)
  let sent = 0
  const times: number[] = []
  const summary = () => {
    const min = Math.min(...times), max = Math.max(...times), avg = times.reduce((a, b) => a + b, 0) / (times.length || 1)
    ctx.out(`\n--- ${host} ping statistics ---\n${sent} packets transmitted, ${times.length} received, 0% packet loss, time ${sent * 1001}ms\n`)
    if (times.length) ctx.out(`rtt min/avg/max/mdev = ${min.toFixed(3)}/${avg.toFixed(3)}/${max.toFixed(3)}/${((max - min) / 2).toFixed(3)} ms\n`)
  }
  try {
    while (sent < count) {
      const t = host === 'localhost' ? 0.03 + Math.random() * 0.03 : 12 + Math.random() * 18
      times.push(t)
      sent++
      ctx.out(`64 bytes from ${host === addr ? addr : `${host} (${addr})`}: icmp_seq=${sent} ttl=${host === 'localhost' ? 64 : 54} time=${t.toFixed(host === 'localhost' ? 3 : 1)} ms\n`)
      if (sent < count) await ctx.sleep(1000)
    }
  } catch (e) {
    ctx.out('^C')
    summary()
    useSys.getState().markEvent('ping-ctrlc')
    throw e
  }
  summary()
  return 0
}

const curl: Command = (ctx) => {
  const url = ctx.args.filter((a) => !a.startsWith('-'))[0]
  if (!url) { ctx.err(`curl: try 'curl --help' or 'curl --manual' for more information\n`); return 2 }
  if (/wttr\.in/.test(url)) {
    ctx.out(`Weather report: Archland\n\n     \\  /       Partly cloudy\n   _ /"".-.     22 °C\n     \\_(   ).   ↗ 11 km/h\n     /(___(__)  10 km\n                0.0 mm\n\n${C.dim}(sandbox: this is pretend weather)${C.reset}\n`)
    return 0
  }
  const host = url.replace(/^https?:\/\//, '').split('/')[0]
  ctx.err(`curl: (6) Could not resolve host: ${host}\n${C.yellow}Archland:${C.reset} the sandbox has no real internet. Try ${C.bold}curl wttr.in${C.reset} for a fake one.\n`)
  return 6
}

const wget: Command = (ctx) => {
  const url = ctx.args.filter((a) => !a.startsWith('-'))[0]
  if (!url) { ctx.err('wget: missing URL\n'); return 1 }
  const host = url.replace(/^https?:\/\//, '').split('/')[0]
  ctx.err(`--${new Date().toISOString().slice(0, 19).replace('T', ' ')}--  ${url}\nResolving ${host} (${host})... failed: Name or service not known.\nwget: unable to resolve host address '${host}'\n`)
  return 4
}

const nmcli: Command = (ctx) => {
  const net = useSys.getState().services.NetworkManager?.active
  if (!net) { ctx.err('Error: NetworkManager is not running.\n'); return 8 }
  const sub = ctx.args.join(' ')
  if (/^d(ev(ice)?)?\s*wifi/.test(sub)) {
    ctx.out(`IN-USE  BSSID              SSID           MODE   CHAN  RATE        SIGNAL  BARS  SECURITY\n*       3C:A9:F4:12:7B:01  ArchNet_5G     Infra  36    540 Mbit/s  87      ▂▄▆█  WPA2\n        A0:12:44:9B:33:20  Neighbor-WiFi  Infra  6     130 Mbit/s  42      ▂▄__  WPA2\n        F2:9C:01:77:AA:10  CoffeeShop     Infra  11    65 Mbit/s   23      ▂___  --\n`)
    return 0
  }
  if (/^d/.test(sub)) {
    ctx.out(`DEVICE  TYPE      STATE                   CONNECTION\nwlan0   wifi      ${C.green}connected${C.reset}               ArchNet_5G\nlo      loopback  connected (externally)  lo\n`)
    return 0
  }
  ctx.out(`wlan0: ${C.green}connected${C.reset} to ArchNet_5G\n        "Intel Wi-Fi 6E AX211"\n        wifi (iwlwifi), 3C:A9:F4:12:7B:E0, hw, mtu 1500\n        ip4 default\n        inet4 192.168.1.42/24\n\nlo: connected (externally) to lo\n\nUse "nmcli device show" to get complete information about known devices.\n`)
  return 0
}

const bluetoothctl: Command = (ctx) => {
  const s = useSys.getState()
  if (!s.services.bluetooth?.active) {
    ctx.err(`Waiting to connect to bluetoothd...\n${C.yellow}hint:${C.reset} the bluetooth service isn't running. Try: ${C.bold}sudo systemctl enable --now bluetooth${C.reset}\n`)
    return 1
  }
  const sub = ctx.args[0]
  if (sub === 'devices') { ctx.out('Device 4C:87:5D:2A:11:09 WH-1000XM5\nDevice D0:03:4B:66:7E:F2 MX Master 3S\n'); return 0 }
  ctx.out(`Agent registered\n[${C.blue}bluetooth${C.reset}]# ${C.dim}(interactive mode isn't simulated; try 'bluetoothctl devices')${C.reset}\n`)
  return 0
}

const ssh: Command = (ctx) => {
  const host = ctx.args.filter((a) => !a.startsWith('-'))[0]
  if (!host) { ctx.err('usage: ssh [-46AaCfGgKkMNnqsTtVvXxYy] destination [command [argument ...]]\n'); return 255 }
  ctx.err(`ssh: Could not resolve hostname ${host.split('@').pop()}: Name or service not known\n${C.dim}(sandbox: no network)${C.reset}\n`)
  return 255
}

const docker: Command = (ctx) => {
  const s = useSys.getState()
  if (!s.services.docker?.active) {
    ctx.err('Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?\n')
    ctx.err(`${C.yellow}hint:${C.reset} ${C.bold}sudo systemctl start docker${C.reset}\n`)
    return 1
  }
  const sub = ctx.args[0]
  if (sub === 'ps') { ctx.out('CONTAINER ID   IMAGE     COMMAND   CREATED   STATUS    PORTS     NAMES\n'); return 0 }
  if (sub === 'images') { ctx.out('REPOSITORY   TAG       IMAGE ID   CREATED   SIZE\n'); return 0 }
  if (sub === '--version' || sub === 'version') { ctx.out('Docker version 27.4.0, build bde2b89\n'); return 0 }
  ctx.err(`Archland: 'docker ${sub ?? ''}' needs the internet to pull images, which the sandbox doesn't have.\n`)
  return 1
}

const git: Command = (ctx) => {
  const sub = ctx.args[0]
  const repoRoot = (() => {
    let d = ctx.cwd
    for (;;) {
      if (vfs.exists(d + (d === '/' ? '' : '/') + '.git')) return d
      if (d === '/') return null
      d = d.slice(0, d.lastIndexOf('/')) || '/'
    }
  })()
  if (!sub || sub === '--help') { ctx.out('usage: git [--version] <command> [<args>]\n\n   init      Create an empty Git repository\n   status    Show the working tree status\n   clone     Clone a repository\n'); return 0 }
  if (sub === '--version' || sub === 'version') { ctx.out('git version 2.47.1\n'); return 0 }
  if (sub === 'init') {
    const target = normalize(ctx.args[1] ?? '.', ctx.cwd)
    vfs.mkdir(target + '/.git', { parents: true })
    vfs.write(target + '/.git/HEAD', 'ref: refs/heads/main\n')
    ctx.out(`Initialized empty Git repository in ${target}/.git/\n`)
    useSys.getState().markEvent('git-init')
    return 0
  }
  if (sub === 'clone') { ctx.err(`Cloning into '${(ctx.args[1] ?? 'repo').split('/').pop()?.replace(/\.git$/, '')}'...\nfatal: unable to access '${ctx.args[1]}': Could not resolve host\n`); return 128 }
  if (!repoRoot) { ctx.err('fatal: not a git repository (or any of the parent directories): .git\n'); return 128 }
  if (sub === 'status') {
    const n = vfs.get(repoRoot)
    const files = n && n.type === 'dir' ? Object.keys(n.children).filter((k) => k !== '.git') : []
    ctx.out(`On branch main\n\nNo commits yet\n\n`)
    if (files.length) ctx.out(`Untracked files:\n  (use "git add <file>..." to include in what will be committed)\n${files.map((f) => `\t${C.red}${f}${C.reset}`).join('\n')}\n\nnothing added to commit but untracked files present (use "git add" to track)\n`)
    else ctx.out('nothing to commit (create/copy files and use "git add" to track)\n')
    return 0
  }
  if (sub === 'log') { ctx.err("fatal: your current branch 'main' does not have any commits yet\n"); return 128 }
  ctx.err(`Archland: 'git ${sub}' isn't simulated (try init, status).\n`)
  return 1
}

const python: Command = (ctx) => {
  if (ctx.args[0] === '--version' || ctx.args[0] === '-V') { ctx.out('Python 3.12.7\n'); return 0 }
  if (ctx.args[0] === '-c') {
    const code = ctx.args[1] ?? ''
    const m = code.match(/^print\((['"])(.*)\1\)$/)
    if (m) { ctx.out(m[2] + '\n'); return 0 }
  }
  ctx.out(`Python 3.12.7 (main, Oct  1 2024, 08:52:12) [GCC 14.2.1 20240910] on linux\n${C.dim}Archland can't run a real Python interpreter. Try: python -c 'print("hi")'${C.reset}\n`)
  return 0
}

const top: Command = async (ctx) => {
  if (!ctx.isTTY || ctx.io.headless) { ctx.out('top: failed tty get\n'); return 1 }
  await ctx.io.openTui({ type: 'htop' })
  return 0
}

export const system: Record<string, Command> = {
  ps, kill, killall, pkill: killall, pgrep, free, lsblk, lscpu, systemctl, journalctl, top,
  reboot: shutdownCmd, poweroff: shutdownCmd, shutdown: shutdownCmd, halt: shutdownCmd,
  hostnamectl, timedatectl, ip, ping, curl, wget, nmcli, bluetoothctl, ssh, docker, git, python, python3: python,
  passwd: async (ctx) => {
    ctx.out('Changing password for arch.\n')
    const cur = await ctx.io.readLine('Current password: ', { hidden: true })
    if (cur === null) return 130
    if (cur !== 'arch') { ctx.err('passwd: Authentication token manipulation error\npasswd: password unchanged\n'); return 10 }
    await ctx.io.readLine('New password: ', { hidden: true })
    await ctx.io.readLine('Retype new password: ', { hidden: true })
    ctx.out(`passwd: password updated successfully\n${C.dim}(sandbox: the password stays "arch" so you can't lock yourself out)${C.reset}\n`)
    return 0
  },
}
