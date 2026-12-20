import { useSys, APP_META } from './store'

export type Proc = { pid: number; user: string; cmd: string; name: string; cpu: number; mem: number; rssMb: number; kind: 'system' | 'window' | 'service' | 'desktop' }

const SYSTEM: Omit<Proc, 'cpu' | 'mem'>[] = [
  { pid: 1, user: 'root', name: 'systemd', cmd: '/sbin/init', rssMb: 12, kind: 'system' },
  { pid: 2, user: 'root', name: 'kthreadd', cmd: '[kthreadd]', rssMb: 0, kind: 'system' },
  { pid: 214, user: 'root', name: 'systemd-journal', cmd: '/usr/lib/systemd/systemd-journald', rssMb: 18, kind: 'system' },
  { pid: 251, user: 'root', name: 'systemd-udevd', cmd: '/usr/lib/systemd/systemd-udevd', rssMb: 9, kind: 'system' },
  { pid: 402, user: 'dbus', name: 'dbus-broker', cmd: '/usr/bin/dbus-broker-launch --scope system', rssMb: 5, kind: 'system' },
  { pid: 418, user: 'root', name: 'NetworkManager', cmd: '/usr/bin/NetworkManager --no-daemon', rssMb: 21, kind: 'service' },
  { pid: 431, user: 'root', name: 'systemd-logind', cmd: '/usr/lib/systemd/systemd-logind', rssMb: 8, kind: 'system' },
  { pid: 702, user: 'root', name: 'login', cmd: 'login -- arch', rssMb: 4, kind: 'system' },
  { pid: 715, user: 'arch', name: 'systemd', cmd: '/usr/lib/systemd/systemd --user', rssMb: 11, kind: 'system' },
  { pid: 731, user: 'arch', name: 'bash', cmd: '-bash', rssMb: 5, kind: 'system' },
  { pid: 740, user: 'arch', name: 'Hyprland', cmd: 'Hyprland', rssMb: 182, kind: 'desktop' },
  { pid: 761, user: 'arch', name: 'pipewire', cmd: '/usr/bin/pipewire', rssMb: 14, kind: 'system' },
  { pid: 763, user: 'arch', name: 'wireplumber', cmd: '/usr/bin/wireplumber', rssMb: 22, kind: 'system' },
  { pid: 790, user: 'arch', name: 'waybar', cmd: 'waybar', rssMb: 64, kind: 'desktop' },
  { pid: 791, user: 'arch', name: 'mako', cmd: 'mako', rssMb: 12, kind: 'desktop' },
]

const SERVICE_PIDS: Record<string, [number, string, string]> = {
  bluetooth: [905, 'bluetoothd', '/usr/lib/bluetooth/bluetoothd'],
  sshd: [912, 'sshd', 'sshd: /usr/bin/sshd -D [listener]'],
  docker: [930, 'dockerd', '/usr/bin/dockerd -H fd://'],
}

function jitter(seed: number, base: number, spread: number) {
  const t = Date.now() / 1500
  return Math.max(0, base + Math.sin(t + seed * 1.7) * spread + Math.random() * spread * 0.4)
}

export function listProcesses(): Proc[] {
  const s = useSys.getState()
  const killed = new Set(s.killedPids)
  const out: Proc[] = []
  const desktop = s.stage === 'desktop'
  for (const p of SYSTEM) {
    if (killed.has(p.pid)) continue
    if (p.kind === 'desktop' && !desktop) continue
    if (p.name === 'waybar' && !s.waybar) continue
    if (p.name === 'NetworkManager' && !s.services.NetworkManager?.active) continue
    out.push({ ...p, cpu: jitter(p.pid, p.name === 'Hyprland' ? 2.5 : 0.1, p.name === 'Hyprland' ? 2 : 0.2), mem: (p.rssMb / 15872) * 100 })
  }
  for (const [svc, [pid, name, cmd]] of Object.entries(SERVICE_PIDS)) {
    if (s.services[svc]?.active && !killed.has(pid)) out.push({ pid, user: 'root', name, cmd, rssMb: 9, cpu: jitter(pid, 0.1, 0.2), mem: 0.06, kind: 'service' })
  }
  for (const w of Object.values(s.windows)) {
    const rss = w.app === 'firefox' ? 410 : w.app === 'kitty' ? 96 : 58
    out.push({ pid: w.pid, user: 'arch', name: APP_META[w.app].cls.split('.').pop()!.toLowerCase(), cmd: APP_META[w.app].cls, rssMb: rss, cpu: jitter(w.pid, w.app === 'firefox' ? 3 : 0.6, 1), mem: (rss / 15872) * 100, kind: 'window' })
  }
  return out.sort((a, b) => a.pid - b.pid)
}

export function systemStats() {
  const procs = listProcesses()
  const usedMb = 1240 + procs.reduce((a, p) => a + p.rssMb, 0)
  const cpu = Math.min(100, 3 + procs.reduce((a, p) => a + p.cpu, 0))
  return { totalMb: 15872, usedMb, cpu, procs }
}
