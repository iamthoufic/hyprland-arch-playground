import { create } from 'zustand'
import { VFS, HOME, normalize, type DirNode } from './fs'
import { buildInitialFs, BIN_STUB } from './initialFs'
import { DEFAULT_INSTALLED, PKG } from './packages'
import { parseHyprConf, type HyprConfig } from './hyprconf'
import {
  insertLeaf, removeLeaf, computeRects, neighbour, swapLeaves, toggleSplit, resizeLeaf, leaves,
  type LNode, type Rect,
} from './layout'

export type AppId = 'kitty' | 'thunar' | 'mousepad' | 'settings' | 'tutor' | 'firefox' | 'calculator' | 'commands' | 'rices'
export type Stage = 'boot' | 'login' | 'tty' | 'starting' | 'desktop' | 'shutdown' | 'off'

export type Win = {
  id: string
  app: AppId
  title: string
  cls: string
  ws: number
  floating: boolean
  fullscreen: boolean
  frect: Rect | null
  pid: number
  props: Record<string, any>
  createdAt: number
}

export type Notification = { id: number; title: string; body: string; app: string; urgency: 'low' | 'normal' | 'critical' }

export type Service = { enabled: boolean; active: boolean; since: number }

const STORAGE_KEY = 'archland:v1'
const CONF_PATH = HOME + '/.config/hypr/hyprland.conf'

export const APP_META: Record<AppId, { name: string; cls: string; pkg: string; icon: string; desc: string; float?: boolean; size?: [number, number] }> = {
  kitty: { name: 'kitty', cls: 'kitty', pkg: 'kitty', icon: 'terminal', desc: 'Terminal emulator' },
  thunar: { name: 'Thunar File Manager', cls: 'thunar', pkg: 'thunar', icon: 'folder', desc: 'Browse the file system' },
  mousepad: { name: 'Mousepad', cls: 'org.xfce.mousepad', pkg: 'mousepad', icon: 'file-text', desc: 'Simple text editor' },
  settings: { name: 'Hyprland Settings', cls: 'archland-settings', pkg: 'archland-tools', icon: 'settings', desc: 'Gaps, borders, wallpaper, keybinds' },
  commands: { name: 'Command Reference', cls: 'archland-commands', pkg: 'archland-tools', icon: 'book-open', desc: 'Every useful command, with examples (F1)' },
  rices: { name: 'Rice Gallery', cls: 'archland-rices', pkg: 'archland-tools', icon: 'palette', desc: 'Change the whole look: themes, bars, wallpapers' },
  tutor: { name: 'Archland Tutor', cls: 'archland-tutor', pkg: 'archland-tools', icon: 'graduation-cap', desc: 'Guided practice missions' },
  firefox: { name: 'Firefox', cls: 'firefox', pkg: 'firefox', icon: 'globe', desc: 'Web browser' },
  calculator: { name: 'Calculator', cls: 'org.gnome.Calculator', pkg: 'gnome-calculator', icon: 'calculator', desc: 'Perform calculations', float: true, size: [340, 470] },
}

export const DEFAULT_SERVICES: Record<string, Service> = {
  NetworkManager: { enabled: true, active: true, since: Date.now() },
  'systemd-timesyncd': { enabled: true, active: true, since: Date.now() },
  'systemd-journald': { enabled: true, active: true, since: Date.now() },
  dbus: { enabled: true, active: true, since: Date.now() },
}

// ------------------------------------------------------------------ persistence
type Saved = {
  fs: DirNode
  installed: Record<string, string>
  services: Record<string, Service>
  events: Record<string, number>
  missionsDone: string[]
  history: string[]
  skipBoot: boolean
  volume: number
  synced: boolean
  upgraded: boolean
  muted?: boolean
  holdEsc?: boolean
  session?: Session
  savedAt?: number
}

/** Open windows and workspace layout, restored after a page reload. */
type Session = {
  windows: Record<string, Win>
  focusOrder: string[]
  trees: Record<number, LNode | null>
  activeWs: number
  focused: string | null
}

function load(): Partial<Saved> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}
const saved = load()
export const vfs = new VFS(saved.fs ?? buildInitialFs())

function restoreSession(sess: Session | undefined): Session {
  const empty: Session = { windows: {}, focusOrder: [], trees: {}, activeWs: 1, focused: null }
  if (!sess || typeof sess !== 'object' || !sess.windows) return empty
  const windows: Record<string, Win> = {}
  for (const [id, w] of Object.entries(sess.windows)) {
    // `kitty -e cmd` windows would re-run their command; reopen them as plain terminals instead
    const { cmd: _cmd, prefill: _prefill, ...props } = w.props ?? {}
    windows[id] = { ...w, props }
    const n = parseInt(id.slice(1), 10)
    if (n >= nextWin) nextWin = n + 1
    if (w.pid >= nextPid) nextPid = w.pid + 1
  }
  const ok = (id: string | null) => (id && windows[id] ? id : null)
  return {
    windows,
    focusOrder: (sess.focusOrder ?? []).filter((id) => windows[id]),
    trees: sess.trees ?? {},
    activeWs: sess.activeWs ?? 1,
    focused: ok(sess.focused),
  }
}

let saveTimer: number | undefined
let warnedQuota = false
function snapshot(): Saved {
  const s = useSys.getState()
  return {
    fs: vfs.root, installed: s.installed, services: s.services, events: s.events, missionsDone: s.missionsDone,
    history: s.history.slice(-500), skipBoot: s.skipBoot, volume: s.volume, muted: s.muted, holdEsc: s.holdEsc, synced: s.synced,
    upgraded: s.upgraded, savedAt: Date.now(),
    session: { windows: s.windows, focusOrder: s.focusOrder, trees: s.trees, activeWs: s.activeWs, focused: s.focused },
  }
}
/** Write everything to this device's localStorage right now. */
export function flushSave() {
  clearTimeout(saveTimer)
  saveTimer = undefined
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot()))
  } catch {
    if (!warnedQuota) {
      warnedQuota = true
      useSys.getState().notify('Storage full', 'Your browser refused to save more data. Delete some big files, or export a backup from Settings.', { urgency: 'critical' })
    }
  }
}
export function scheduleSave() {
  clearTimeout(saveTimer)
  saveTimer = window.setTimeout(flushSave, 400)
}
export function resetSandbox() {
  clearTimeout(saveTimer)
  resetting = true
  localStorage.removeItem(STORAGE_KEY)
  location.reload()
}
let resetting = false

/** Size of the saved data in bytes. */
export function savedBytes(): number {
  return new Blob([localStorage.getItem(STORAGE_KEY) ?? '']).size
}
/** Download the whole sandbox as a JSON file. */
export function exportBackup() {
  flushSave()
  const blob = new Blob([JSON.stringify({ archland: 1, data: snapshot() })], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `archland-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
/** Replace the sandbox with a backup file. Returns an error message, or null on success (page reloads). */
export async function importBackup(file: File): Promise<string | null> {
  let parsed: any
  try {
    parsed = JSON.parse(await file.text())
  } catch {
    return 'That file is not valid JSON.'
  }
  const data = parsed?.data
  if (parsed?.archland !== 1 || !data?.fs || data.fs.type !== 'dir') return "That file isn't an Archland backup."
  clearTimeout(saveTimer)
  resetting = true
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    resetting = false
    return 'Your browser has no room to store this backup.'
  }
  location.reload()
  return null
}

function readConf(): string {
  try {
    return vfs.read(CONF_PATH)
  } catch {
    return ''
  }
}

// exec handler is registered by the shell module (avoids an import cycle)
let execHandler: (cmd: string) => void = () => {}
export function registerExecHandler(fn: (cmd: string) => void) {
  execHandler = fn
}

let nextPid = 2200
let nextWin = 1
let nextNotif = 1

type State = {
  stage: Stage
  fsVersion: number
  installed: Record<string, string>
  synced: boolean
  upgraded: boolean
  services: Record<string, Service>
  config: HyprConfig
  windows: Record<string, Win>
  focusOrder: string[]
  trees: Record<number, LNode | null>
  activeWs: number
  prevWs: number
  focused: string | null
  area: Rect
  launcherOpen: boolean
  cheatOpen: boolean
  powerOpen: boolean
  locked: boolean
  waybar: boolean
  notifications: Notification[]
  events: Record<string, number>
  missionsDone: string[]
  history: string[]
  skipBoot: boolean
  volume: number
  muted: boolean
  holdEsc: boolean
  sudoUntil: number
  killedPids: number[]

  setStage: (s: Stage) => void
  reloadConfig: () => string[]
  openApp: (app: AppId, props?: Record<string, any>) => string | null
  closeWindow: (id?: string | null) => void
  focusWindow: (id: string | null) => void
  setTitle: (id: string, title: string) => void
  switchWs: (n: number | string) => void
  moveToWs: (n: number, id?: string | null) => void
  toggleFloating: (id?: string | null) => void
  toggleFullscreen: (id?: string | null) => void
  toggleSplitActive: () => void
  moveFocus: (dir: 'l' | 'r' | 'u' | 'd') => void
  moveWindow: (dir: 'l' | 'r' | 'u' | 'd') => void
  resizeActive: (dx: number, dy: number) => void
  setFloatRect: (id: string, r: Rect) => void
  setArea: (r: Rect) => void
  dispatch: (dispatcher: string, arg: string) => string | null
  notify: (title: string, body?: string, opts?: { app?: string; urgency?: Notification['urgency']; timeout?: number }) => void
  dismiss: (id: number) => void
  markEvent: (e: string) => void
  completeMission: (id: string) => void
  pushHistory: (cmd: string) => void
  setUi: (p: Partial<Pick<State, 'launcherOpen' | 'cheatOpen' | 'powerOpen' | 'locked' | 'waybar' | 'skipBoot' | 'volume' | 'muted' | 'holdEsc'>>) => void
  installPkg: (name: string, version?: string) => void
  removePkg: (name: string) => void
  setServices: (s: Record<string, Service>) => void
  setSynced: (p: { synced?: boolean; upgraded?: boolean }) => void
  touchSudo: () => void
  killPid: (pid: number) => void
  exitHyprland: () => void
}

const isTiled = (w: Win) => !w.floating && !w.fullscreen

export const useSys = create<State>((set, get) => {
  const helpers = {
    rectsFor(ws: number) {
      const s = get()
      const c = s.config
      const a = s.area
      const area = { x: a.x + c.gaps_out, y: a.y + c.gaps_out, w: a.w - 2 * c.gaps_out, h: a.h - 2 * c.gaps_out }
      return computeRects(s.trees[ws] ?? null, area, c.gaps_in)
    },
    wsWindows(ws: number) {
      return Object.values(get().windows).filter((w) => w.ws === ws)
    },
    pickFocusFor(ws: number, exclude?: string): string | null {
      const s = get()
      const cand = s.focusOrder.filter((id) => id !== exclude && s.windows[id]?.ws === ws)
      return cand.length ? cand[cand.length - 1] : null
    },
  }

  const session = restoreSession(saved.session)
  return {
    stage: 'boot',
    fsVersion: 0,
    installed: saved.installed ?? { ...DEFAULT_INSTALLED },
    synced: saved.synced ?? false,
    upgraded: saved.upgraded ?? false,
    services: saved.services ?? structuredClone(DEFAULT_SERVICES),
    config: parseHyprConf(readConf()),
    windows: session.windows,
    focusOrder: session.focusOrder,
    trees: session.trees,
    activeWs: session.activeWs,
    prevWs: session.activeWs,
    focused: session.focused,
    area: { x: 0, y: 40, w: window.innerWidth, h: window.innerHeight - 40 },
    launcherOpen: false,
    cheatOpen: false,
    powerOpen: false,
    locked: false,
    waybar: true,
    notifications: [],
    events: saved.events ?? {},
    missionsDone: saved.missionsDone ?? [],
    history: saved.history ?? [],
    skipBoot: saved.skipBoot ?? false,
    volume: saved.volume ?? 60,
    muted: saved.muted ?? false,
    holdEsc: saved.holdEsc ?? false,
    sudoUntil: 0,
    killedPids: [],

    setStage: (stage) => set({ stage }),

    reloadConfig: () => {
      const config = parseHyprConf(readConf())
      set({ config })
      return config.errors
    },

    openApp: (app, props = {}) => {
      const s = get()
      const meta = APP_META[app]
      if (!s.installed[meta.pkg]) return null
      // helper apps are single-instance: bring the open one forward instead
      if (app === 'commands' || app === 'rices' || app === 'tutor' || app === 'settings') {
        const existing = Object.values(s.windows).find((w) => w.app === app)
        if (existing) {
          if (existing.ws !== s.activeWs) get().switchWs(existing.ws)
          get().focusWindow(existing.id)
          get().markEvent('open:' + app)
          return existing.id
        }
      }
      const id = 'w' + nextWin++
      const floatByRule = s.config.floatClasses.some((c) => {
        try { return new RegExp(c).test(meta.cls) } catch { return c === meta.cls }
      })
      const floating = !!props.floating || floatByRule || !!meta.float
      const [fw, fh] = meta.size ?? [Math.min(820, s.area.w * 0.6), Math.min(540, s.area.h * 0.65)]
      const frect = floating ? { x: s.area.x + (s.area.w - fw) / 2 + (Math.random() * 40 - 20), y: s.area.y + (s.area.h - fh) / 2, w: fw, h: fh } : null
      const win: Win = {
        id, app, title: meta.name, cls: meta.cls, ws: s.activeWs, floating, fullscreen: false, frect,
        pid: nextPid += Math.floor(Math.random() * 40) + 3, props, createdAt: Date.now(),
      }
      const trees = { ...s.trees }
      if (!floating) trees[s.activeWs] = insertLeaf(trees[s.activeWs] ?? null, id, s.focused)
      set({ windows: { ...s.windows, [id]: win }, trees, focused: id, focusOrder: [...s.focusOrder.filter((x) => x !== id), id] })
      get().markEvent('open:' + app)
      return id
    },

    closeWindow: (id) => {
      const s = get()
      const wid = id ?? s.focused
      if (!wid || !s.windows[wid]) return
      const w = s.windows[wid]
      const windows = { ...s.windows }
      delete windows[wid]
      const trees = { ...s.trees, [w.ws]: removeLeaf(s.trees[w.ws] ?? null, wid) }
      const focusOrder = s.focusOrder.filter((x) => x !== wid)
      set({ windows, trees, focusOrder })
      if (s.focused === wid) set({ focused: helpers.pickFocusFor(s.activeWs) })
      get().markEvent('close:' + w.app)
    },

    focusWindow: (id) => {
      const s = get()
      if (id === s.focused) return
      if (id && !s.windows[id]) return
      set({ focused: id, focusOrder: id ? [...s.focusOrder.filter((x) => x !== id), id] : s.focusOrder })
    },

    setTitle: (id, title) => {
      const w = get().windows[id]
      if (w && w.title !== title) set({ windows: { ...get().windows, [id]: { ...w, title } } })
    },

    switchWs: (n) => {
      const s = get()
      let target: number
      if (typeof n === 'string') {
        const m = n.match(/^e([+-]\d+)$/)
        const r = n.match(/^r?([+-]\d+)$/)
        if (n === 'previous') target = s.prevWs
        else if (m || r) {
          const step = Number((m ?? r)![1])
          if (m) {
            const used = [...new Set(Object.values(s.windows).map((w) => w.ws).concat(s.activeWs))].sort((a, b) => a - b)
            const i = used.indexOf(s.activeWs)
            target = used[(i + step + used.length * 10) % used.length]
          } else target = s.activeWs + step
        } else target = Number(n)
      } else target = n
      if (!Number.isFinite(target) || target < 1 || target > 10) return
      if (target === s.activeWs) return
      set({ activeWs: target, prevWs: s.activeWs, focused: helpers.pickFocusFor(target) })
      get().markEvent('ws:' + target)
    },

    moveToWs: (n, id) => {
      const s = get()
      const wid = id ?? s.focused
      if (!wid || n < 1 || n > 10) return
      const w = s.windows[wid]
      if (!w || w.ws === n) return
      const trees = { ...s.trees }
      if (isTiled(w)) {
        trees[w.ws] = removeLeaf(trees[w.ws] ?? null, wid)
        trees[n] = insertLeaf(trees[n] ?? null, wid, null)
      }
      set({ windows: { ...s.windows, [wid]: { ...w, ws: n } }, trees })
      // Hyprland's movetoworkspace follows the window
      set({ activeWs: n, prevWs: s.activeWs, focused: wid })
      get().markEvent('movetows')
    },

    toggleFloating: (id) => {
      const s = get()
      const wid = id ?? s.focused
      if (!wid) return
      const w = s.windows[wid]
      if (!w) return
      const trees = { ...s.trees }
      let frect = w.frect
      if (!w.floating) {
        const r = helpers.rectsFor(w.ws)[wid]
        trees[w.ws] = removeLeaf(trees[w.ws] ?? null, wid)
        frect = frect ?? (r ? { x: r.x + 30, y: r.y + 30, w: Math.max(360, r.w * 0.8), h: Math.max(240, r.h * 0.8) } : { x: 200, y: 150, w: 700, h: 450 })
      } else {
        trees[w.ws] = insertLeaf(trees[w.ws] ?? null, wid, null)
      }
      set({ windows: { ...s.windows, [wid]: { ...w, floating: !w.floating, frect } }, trees })
      get().markEvent('float')
    },

    toggleFullscreen: (id) => {
      const s = get()
      const wid = id ?? s.focused
      if (!wid) return
      const w = s.windows[wid]
      if (!w) return
      set({ windows: { ...s.windows, [wid]: { ...w, fullscreen: !w.fullscreen } } })
      get().markEvent('fullscreen')
    },

    toggleSplitActive: () => {
      const s = get()
      const w = s.focused ? s.windows[s.focused] : null
      if (!w || !isTiled(w)) return
      const t = s.trees[w.ws]
      if (t) set({ trees: { ...s.trees, [w.ws]: toggleSplit(t, w.id) } })
      get().markEvent('togglesplit')
    },

    moveFocus: (dir) => {
      const s = get()
      const rects = helpers.rectsFor(s.activeWs)
      if (!s.focused || !rects[s.focused]) {
        const first = leaves(s.trees[s.activeWs] ?? null)[0]
        if (first) get().focusWindow(first)
        return
      }
      const n = neighbour(rects, s.focused, dir)
      if (n) get().focusWindow(n)
      get().markEvent('movefocus')
    },

    moveWindow: (dir) => {
      const s = get()
      if (!s.focused) return
      const rects = helpers.rectsFor(s.activeWs)
      const n = neighbour(rects, s.focused, dir)
      const t = s.trees[s.activeWs]
      if (n && t) set({ trees: { ...s.trees, [s.activeWs]: swapLeaves(t, s.focused, n) } })
      get().markEvent('movewindow')
    },

    resizeActive: (dx, dy) => {
      const s = get()
      const w = s.focused ? s.windows[s.focused] : null
      if (!w) return
      if (w.floating && w.frect) {
        get().setFloatRect(w.id, { ...w.frect, w: Math.max(200, w.frect.w + dx), h: Math.max(120, w.frect.h + dy) })
        return
      }
      const t = s.trees[w.ws]
      const c = s.config
      const area = { x: s.area.x + c.gaps_out, y: s.area.y + c.gaps_out, w: s.area.w - 2 * c.gaps_out, h: s.area.h - 2 * c.gaps_out }
      if (t) set({ trees: { ...s.trees, [w.ws]: resizeLeaf(t, w.id, dx, dy, area) } })
      get().markEvent('resize')
    },

    setFloatRect: (id, r) => {
      const w = get().windows[id]
      if (w) set({ windows: { ...get().windows, [id]: { ...w, frect: r } } })
    },

    setArea: (r) => set({ area: r }),

    dispatch: (d, arg) => {
      const s = get()
      const a = arg.trim()
      switch (d) {
        case 'exec': execHandler(a); return null
        case 'killactive': s.closeWindow(); return null
        case 'exit': s.exitHyprland(); return null
        case 'togglefloating': s.toggleFloating(); return null
        case 'fullscreen': s.toggleFullscreen(); return null
        case 'togglesplit': s.toggleSplitActive(); return null
        case 'pseudo': return null
        case 'workspace': s.switchWs(/^\d+$/.test(a) ? Number(a) : a); return null
        case 'movetoworkspace':
        case 'movetoworkspacesilent': {
          const n = Number(a)
          if (!n) return 'invalid workspace'
          if (d === 'movetoworkspacesilent' && s.focused) {
            const cur = s.activeWs
            s.moveToWs(n)
            get().switchWs(cur)
          } else s.moveToWs(n)
          return null
        }
        case 'movefocus': if ('lrud'.includes(a)) s.moveFocus(a as any); return null
        case 'movewindow': if ('lrud'.includes(a)) s.moveWindow(a as any); return null
        case 'resizeactive': {
          const [x, y] = a.split(/\s+/).map(Number)
          s.resizeActive(x || 0, y || 0)
          return null
        }
        default:
          return `Invalid dispatcher "${d}"`
      }
    },

    notify: (title, body = '', opts = {}) => {
      const n: Notification = { id: nextNotif++, title, body, app: opts.app ?? 'notify-send', urgency: opts.urgency ?? 'normal' }
      set({ notifications: [...get().notifications.slice(-4), n] })
      const t = opts.timeout ?? (n.urgency === 'critical' ? 9000 : 5000)
      if (t > 0) setTimeout(() => get().dismiss(n.id), t)
    },
    dismiss: (id) => set({ notifications: get().notifications.filter((n) => n.id !== id) }),

    markEvent: (e) => {
      if (get().events[e]) return
      set({ events: { ...get().events, [e]: Date.now() } })
      scheduleSave()
    },
    completeMission: (id) => {
      if (get().missionsDone.includes(id)) return
      set({ missionsDone: [...get().missionsDone, id] })
      scheduleSave()
    },
    pushHistory: (cmd) => {
      const h = get().history
      if (h[h.length - 1] === cmd) return
      set({ history: [...h, cmd].slice(-500) })
      scheduleSave()
    },
    setUi: (p) => {
      set(p as any)
      if ('skipBoot' in p || 'volume' in p) scheduleSave()
    },

    installPkg: (name, version) => {
      const p = PKG[name]
      if (!p) return
      for (const b of p.bins ?? []) vfs.write('/usr/bin/' + b, BIN_STUB, { root: true })
      for (const b of p.bins ?? []) {
        const n = vfs.get('/usr/bin/' + b)
        if (n) n.mode = 0o755
      }
      const services = { ...get().services }
      if (p.service && !services[p.service]) services[p.service] = { enabled: false, active: false, since: Date.now() }
      set({ installed: { ...get().installed, [name]: version ?? p.version }, services })
      vfs.write('/var/log/pacman.log', `[${new Date().toISOString().slice(0, 19)}+0000] [ALPM] installed ${name} (${version ?? p.version})\n`, { append: true, root: true })
      get().markEvent('installed:' + name)
      scheduleSave()
    },
    removePkg: (name) => {
      const p = PKG[name]
      const installed = { ...get().installed }
      delete installed[name]
      for (const b of p?.bins ?? []) {
        try { vfs.remove('/usr/bin/' + b, { root: true }) } catch { /* gone */ }
      }
      const services = { ...get().services }
      if (p?.service) delete services[p.service]
      set({ installed, services })
      // close windows of the removed app
      for (const w of Object.values(get().windows)) if (APP_META[w.app].pkg === name) get().closeWindow(w.id)
      vfs.write('/var/log/pacman.log', `[${new Date().toISOString().slice(0, 19)}+0000] [ALPM] removed ${name} (${p?.version ?? '?'})\n`, { append: true, root: true })
      get().markEvent('removed:' + name)
      scheduleSave()
    },
    setServices: (services) => {
      set({ services })
      scheduleSave()
    },
    setSynced: (p) => {
      set(p)
      scheduleSave()
    },
    touchSudo: () => set({ sudoUntil: Date.now() + 5 * 60_000 }),

    killPid: (pid) => {
      const s = get()
      const w = Object.values(s.windows).find((x) => x.pid === pid)
      if (w) {
        s.closeWindow(w.id)
        return
      }
      set({ killedPids: [...s.killedPids, pid] })
    },

    exitHyprland: () => {
      set({
        windows: {}, trees: {}, focusOrder: [], focused: null, activeWs: 1, launcherOpen: false, cheatOpen: false,
        powerOpen: false, locked: false, waybar: true, killedPids: [], stage: 'tty',
      })
    },
  }
})

// keep fs version in the store so React can react to FS changes
vfs.subscribe(() => {
  useSys.setState({ fsVersion: vfs.version })
  scheduleSave()
})

// save whenever the session layout or anything persistent changes
useSys.subscribe((s, p) => {
  if (
    s.windows !== p.windows || s.trees !== p.trees || s.activeWs !== p.activeWs || s.focused !== p.focused ||
    s.focusOrder !== p.focusOrder || s.installed !== p.installed || s.services !== p.services || s.events !== p.events ||
    s.missionsDone !== p.missionsDone || s.muted !== p.muted || s.holdEsc !== p.holdEsc || s.volume !== p.volume || s.skipBoot !== p.skipBoot ||
    s.synced !== p.synced || s.upgraded !== p.upgraded
  ) scheduleSave()
})

// never lose the last few hundred ms of work when the tab is closed or hidden
const flushIfPending = () => {
  if (saveTimer !== undefined && !resetting) flushSave()
}
window.addEventListener('pagehide', flushIfPending)
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') flushIfPending()
})

// another tab of the sandbox saved: this tab's copy is now out of date
window.addEventListener('storage', (e) => {
  if (e.key !== STORAGE_KEY || resetting) return
  useSys.getState().notify('Opened in another tab', 'Archland was changed in another tab. Reload this tab to pick up those changes, or keep working here to overwrite them.', { urgency: 'critical' })
})

// ask the browser not to evict our data under storage pressure
navigator.storage?.persist?.().catch(() => {})

export function confPath() {
  return CONF_PATH
}
export function resolvePath(p: string, cwd: string) {
  return normalize(p, cwd)
}
