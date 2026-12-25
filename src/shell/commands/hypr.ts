import { useSys, vfs, APP_META, confPath, type AppId } from '../../lib/store'
import { computeRects } from '../../lib/layout'
import { parseHyprConf, setConfValue } from '../../lib/hyprconf'
import { normalize } from '../../lib/fs'
import { C } from '../../lib/ansi'
import type { Command, Ctx } from '../types'

function needWayland(ctx: Ctx): boolean {
  if (useSys.getState().stage !== 'desktop') {
    ctx.err(`${ctx.name}: cannot open display: Failed to connect to a Wayland compositor\n${C.yellow}hint:${C.reset} start the desktop first by running ${C.bold}Hyprland${C.reset}\n`)
    return false
  }
  return true
}

function launch(app: AppId, props: Record<string, any> = {}): Command {
  return (ctx) => {
    if (!needWayland(ctx)) return 1
    const extra = { ...props }
    if (app === 'kitty') {
      const ei = ctx.args.indexOf('-e')
      if (ei >= 0) extra.cmd = ctx.args.slice(ei + 1).join(' ')
      else if (ctx.args[0] && !ctx.args[0].startsWith('-')) extra.cmd = ctx.args.join(' ')
    }
    if (app === 'thunar' && ctx.args[0]) extra.path = normalize(ctx.args[0], ctx.cwd)
    if (app === 'mousepad' && ctx.args[0]) extra.path = normalize(ctx.args[0], ctx.cwd)
    if (app === 'firefox' && ctx.args[0]) extra.url = ctx.args[0]
    const id = useSys.getState().openApp(app, extra)
    if (!id) { ctx.err(`${ctx.name}: failed to start\n`); return 1 }
    return 0
  }
}

function rectsNow() {
  const s = useSys.getState()
  const c = s.config
  const a = s.area
  const area = { x: a.x + c.gaps_out, y: a.y + c.gaps_out, w: a.w - 2 * c.gaps_out, h: a.h - 2 * c.gaps_out }
  const out: Record<string, { x: number; y: number; w: number; h: number }> = {}
  for (let ws = 1; ws <= 10; ws++) Object.assign(out, computeRects(s.trees[ws] ?? null, area, c.gaps_in))
  return out
}

const KEYWORD_SECTIONS: Record<string, [string[], string]> = {}
function splitKeyword(k: string): [string[], string] {
  if (KEYWORD_SECTIONS[k]) return KEYWORD_SECTIONS[k]
  const parts = k.split(':')
  return [parts.slice(0, -1), parts[parts.length - 1]]
}

const hyprctl: Command = (ctx) => {
  const s = useSys.getState()
  const json = ctx.args.includes('-j')
  const args = ctx.args.filter((a) => a !== '-j')
  const [sub, ...rest] = args
  if (s.stage !== 'desktop' && sub !== 'version' && sub) {
    ctx.err('HYPRLAND_INSTANCE_SIGNATURE not set! (is hyprland running?)\n')
    return 1
  }
  switch (sub) {
    case undefined:
    case 'help':
      ctx.out(`usage: hyprctl [flags] [<command> [args]]\n\ncommands:\n    activewindow    activeworkspace   binds   clients\n    dispatch        keyword           monitors   notify\n    reload          version           workspaces\n\nflags:\n    -j              output in JSON\n`)
      return 0
    case 'version':
      ctx.out(`Hyprland 0.45.2 built from branch  at commit 12f9a0d0b93f691d4d9923716557154d74777b0a  (version: bump to 0.45.2).\nDate: Tue Nov 19 2024\nTag: v0.45.2, commits: 5451\n\nflags set:\nsystemd\n`)
      return 0
    case 'reload': {
      const errs = s.reloadConfig()
      useSys.getState().markEvent('hypr-reload')
      if (errs.length) {
        s.notify('Hyprland config error', errs.slice(0, 3).join('\n'), { app: 'Hyprland', urgency: 'critical' })
        ctx.out(`ok\n${C.byellow}Config has ${errs.length} error(s):${C.reset}\n${errs.map((e) => '  ' + e).join('\n')}\n`)
      } else ctx.out('ok\n')
      return 0
    }
    case 'clients': {
      const rects = rectsNow()
      const wins = Object.values(s.windows)
      if (json) {
        ctx.out(JSON.stringify(wins.map((w) => {
          const r = w.floating && w.frect ? w.frect : rects[w.id] ?? { x: 0, y: 0, w: 0, h: 0 }
          return { address: '0x' + (0x5a1e0000 + w.pid).toString(16), at: [Math.round(r.x), Math.round(r.y)], size: [Math.round(r.w), Math.round(r.h)], workspace: { id: w.ws, name: String(w.ws) }, floating: w.floating, fullscreen: w.fullscreen ? 1 : 0, pid: w.pid, class: w.cls, title: w.title, focusHistoryID: [...s.focusOrder].reverse().indexOf(w.id) }
        }), null, 2) + '\n')
        return 0
      }
      for (const w of wins) {
        const r = w.floating && w.frect ? w.frect : rects[w.id] ?? { x: 0, y: 0, w: 0, h: 0 }
        ctx.out(`Window ${(0x5a1e0000 + w.pid).toString(16)} -> ${w.title}:\n\tmapped: 1\n\thidden: 0\n\tat: ${Math.round(r.x)},${Math.round(r.y)}\n\tsize: ${Math.round(r.w)},${Math.round(r.h)}\n\tworkspace: ${w.ws} (${w.ws})\n\tfloating: ${w.floating ? 1 : 0}\n\tfullscreen: ${w.fullscreen ? 1 : 0}\n\tclass: ${w.cls}\n\ttitle: ${w.title}\n\tpid: ${w.pid}\n\tfocusHistoryID: ${[...s.focusOrder].reverse().indexOf(w.id)}\n\n`)
      }
      if (!wins.length) ctx.out('\n')
      return 0
    }
    case 'activewindow': {
      const w = s.focused ? s.windows[s.focused] : null
      if (!w) { ctx.out('Invalid\n'); return 0 }
      ctx.out(json ? JSON.stringify({ class: w.cls, title: w.title, pid: w.pid, workspace: { id: w.ws }, floating: w.floating }, null, 2) + '\n' : `Window ${(0x5a1e0000 + w.pid).toString(16)} -> ${w.title}:\n\tworkspace: ${w.ws} (${w.ws})\n\tfloating: ${w.floating ? 1 : 0}\n\tclass: ${w.cls}\n\ttitle: ${w.title}\n\tpid: ${w.pid}\n\n`)
      return 0
    }
    case 'workspaces':
    case 'activeworkspace': {
      const ids = sub === 'activeworkspace' ? [s.activeWs] : [...new Set([s.activeWs, ...Object.values(s.windows).map((w) => w.ws)])].sort((a, b) => a - b)
      const data = ids.map((id) => {
        const ws = Object.values(s.windows).filter((w) => w.ws === id)
        const last = [...s.focusOrder].reverse().map((x) => s.windows[x]).find((w) => w?.ws === id)
        return { id, name: String(id), monitor: 'eDP-1', windows: ws.length, hasfullscreen: ws.some((w) => w.fullscreen), lastwindowtitle: last?.title ?? '' }
      })
      if (json) { ctx.out(JSON.stringify(sub === 'activeworkspace' ? data[0] : data, null, 2) + '\n'); return 0 }
      for (const d of data) ctx.out(`workspace ID ${d.id} (${d.name}) on monitor eDP-1:\n\tmonitorID: 0\n\twindows: ${d.windows}\n\thasfullscreen: ${d.hasfullscreen ? 1 : 0}\n\tlastwindowtitle: ${d.lastwindowtitle}\n\n`)
      return 0
    }
    case 'monitors': {
      const w = window.innerWidth, h = window.innerHeight
      ctx.out(`Monitor eDP-1 (ID 0):\n\t${w}x${h}@60.00000 at 0x0\n\tdescription: Archland Virtual Display (your browser window)\n\tmake: Archland\n\tmodel: Browser\n\tactive workspace: ${s.activeWs} (${s.activeWs})\n\treserved: 0 40 0 0\n\tscale: 1.00\n\ttransform: 0\n\tfocused: yes\n\tdpmsStatus: 1\n\tvrr: false\n\n`)
      return 0
    }
    case 'binds': {
      for (const b of s.config.binds) ctx.out(`bind\n\tmodmask: ${b.mods.join('+')}\n\tkey: ${b.key}\n\tdispatcher: ${b.dispatcher}\n\targ: ${b.arg}\n\n`)
      return 0
    }
    case 'dispatch': {
      const [d, ...a] = rest
      if (!d) { ctx.err('dispatch: missing dispatcher\n'); return 1 }
      const err = s.dispatch(d.toLowerCase(), a.join(' '))
      useSys.getState().markEvent('hyprctl-dispatch')
      if (err) { ctx.out(err + '\n'); return 1 }
      ctx.out('ok\n')
      return 0
    }
    case 'keyword': {
      const [key, ...v] = rest
      if (!key || !v.length) { ctx.err('keyword: usage: hyprctl keyword <name> <value>\n'); return 1 }
      const [section, k] = splitKeyword(key)
      let text: string
      try { text = vfs.read(confPath()) } catch { text = '' }
      const modified = setConfValue(text, section, k, v.join(' '))
      const cfg = parseHyprConf(modified)
      if (modified === text) { ctx.out(`config option <${key}> does not exist.\n`); return 1 }
      useSys.setState({ config: cfg })
      useSys.getState().markEvent('hypr-keyword')
      ctx.out(`ok\n${C.dim}(runtime only: \`hyprctl reload\` restores what's in hyprland.conf)${C.reset}\n`)
      return 0
    }
    case 'notify': {
      const [, , , ...msg] = rest
      s.notify('Hyprland', msg.join(' ') || rest.join(' '), { app: 'Hyprland' })
      ctx.out('ok\n')
      return 0
    }
    case 'kill':
      ctx.out('ok\n(click a window to kill it is not simulated; use ALT+C)\n')
      return 0
    default:
      ctx.err(`unknown request\n`)
      return 1
  }
}

const startHyprland: Command = async (ctx) => {
  const s = useSys.getState()
  if (s.stage === 'desktop') {
    ctx.err(`${C.byellow}[WARN]${C.reset} Hyprland is already running (instance ${ctx.shell.env.HYPRLAND_INSTANCE_SIGNATURE}).\n`)
    return 1
  }
  ctx.out(`${C.dim}[LOG] Welcome to Hyprland!\n[LOG] Hyprland version: 0.45.2\n[LOG] Creating the backend...${C.reset}\n`)
  await ctx.sleep(300)
  useSys.getState().reloadConfig()
  useSys.getState().setStage('starting')
  return 0
}

const notifySend: Command = (ctx) => {
  const args = ctx.args.filter((a, i, arr) => !a.startsWith('-') && !(arr[i - 1] && /^-(u|t|i|a)$/.test(arr[i - 1])))
  const ui = ctx.args.indexOf('-u')
  const urgency = (ui >= 0 ? ctx.args[ui + 1] : 'normal') as 'low' | 'normal' | 'critical'
  if (!args.length) { ctx.err('No summary specified.\n'); return 1 }
  if (useSys.getState().stage !== 'desktop') { ctx.err('GDBus.Error: org.freedesktop.Notifications was not provided by any .service files\n'); return 1 }
  useSys.getState().notify(args[0], args.slice(1).join(' '), { urgency: ['low', 'normal', 'critical'].includes(urgency) ? urgency : 'normal' })
  useSys.getState().markEvent('notify-send')
  return 0
}

const nano: Command = async (ctx) => {
  const f = ctx.args.filter((a) => !a.startsWith('-'))[0]
  if (!ctx.isTTY || ctx.io.headless) { ctx.err('Too many errors from stdin\n'); return 1 }
  const path = f ? normalize(f, ctx.cwd) : ''
  if (path && vfs.isDir(path)) { ctx.err(`nano: "${f}" is a directory\n`); return 1 }
  await ctx.io.openTui({ type: 'nano', path, root: ctx.root, vim: ctx.name === 'vim' || ctx.name === 'vi' })
  useSys.getState().markEvent('nano')
  return 0
}

const tuiCmd = (spec: 'btop' | 'htop' | 'cmatrix' | 'sl'): Command => async (ctx) => {
  if (!ctx.isTTY || ctx.io.headless) { ctx.err(`${ctx.name}: not a terminal\n`); return 1 }
  await ctx.io.openTui({ type: spec })
  useSys.getState().markEvent('tui:' + spec)
  return 0
}

export const hypr: Record<string, Command> = {
  Hyprland: startHyprland,
  hyprland: startHyprland,
  hyprctl,
  hyprlock: (ctx) => {
    if (!needWayland(ctx)) return 1
    useSys.getState().setUi({ locked: true })
    return 0
  },
  waybar: (ctx) => {
    if (!needWayland(ctx)) return 1
    const s = useSys.getState()
    if (s.waybar) { ctx.err('[warning] waybar is already running\n'); return 1 }
    s.setUi({ waybar: true })
    useSys.setState({ killedPids: s.killedPids.filter((p) => p !== 790) })
    ctx.out('[info] Using configuration file /home/arch/.config/waybar/config.jsonc\n[info] Bar configured (width: auto, height: 40) for output: eDP-1\n')
    return 0
  },
  mako: (ctx) => { ctx.err('Failed to acquire service name: File exists\nIs a notification daemon already running?\n'); return 1 },
  wofi: (ctx) => {
    if (!needWayland(ctx)) return 1
    useSys.getState().setUi({ launcherOpen: true })
    return 0
  },
  rofi: (ctx) => { ctx.err(`bash: rofi: command not found\n${C.yellow}hint:${C.reset} this setup uses ${C.bold}wofi --show drun${C.reset}\n`); return 127 },
  'notify-send': notifySend,
  kitty: launch('kitty'),
  thunar: launch('thunar'),
  Thunar: launch('thunar'),
  mousepad: launch('mousepad'),
  firefox: launch('firefox'),
  'gnome-calculator': launch('calculator'),
  'archland-settings': launch('settings'),
  'archland-tutor': launch('tutor'),
  'archland-commands': launch('commands'),
  'archland-rices': launch('rices'),
  'archland-cheatsheet': (ctx) => {
    if (!needWayland(ctx)) return 1
    useSys.getState().setUi({ cheatOpen: !useSys.getState().cheatOpen })
    return 0
  },
  'xdg-open': (ctx) => {
    if (!needWayland(ctx)) return 1
    const t = ctx.args[0]
    if (!t) { ctx.err('xdg-open: file or URL argument missing\n'); return 1 }
    if (/^https?:/.test(t)) return launch('firefox')({ ...ctx, args: [t] })
    const path = normalize(t, ctx.cwd)
    if (vfs.isDir(path)) return launch('thunar')({ ...ctx, args: [path] })
    return launch('mousepad')({ ...ctx, args: [path] })
  },
  nano,
  vim: nano,
  vi: nano,
  btop: tuiCmd('btop'),
  htop: tuiCmd('htop'),
  cmatrix: tuiCmd('cmatrix'),
  sl: tuiCmd('sl'),
}

void APP_META
