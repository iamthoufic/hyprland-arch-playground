import { useEffect, useMemo } from 'react'
import { useSys } from '../lib/store'
import { computeRects, type Rect } from '../lib/layout'
import { wallpaperCss } from '../lib/hyprconf'
import { matchBind, normMods, eventMods } from './keys'
import { Waybar, BAR_RESERVED } from './Waybar'
import { WindowFrame } from './WindowFrame'
import { Launcher } from './Launcher'
import { Notifications } from './Notifications'
import { CheatSheet } from './CheatSheet'
import { LockScreen } from './LockScreen'
import { PowerMenu } from './PowerMenu'
import { MissionWatcher } from '../apps/missions'
import { Welcome } from './Welcome'
import { keysCaptured, isBrowserShortcut, toggleFullscreen } from '../lib/fullscreen'

export function Desktop() {
  const windows = useSys((s) => s.windows)
  const trees = useSys((s) => s.trees)
  const config = useSys((s) => s.config)
  const area = useSys((s) => s.area)
  const activeWs = useSys((s) => s.activeWs)
  const prevWs = useSys((s) => s.prevWs)
  const focused = useSys((s) => s.focused)
  const waybar = useSys((s) => s.waybar)
  const locked = useSys((s) => s.locked)
  const launcherOpen = useSys((s) => s.launcherOpen)
  const cheatOpen = useSys((s) => s.cheatOpen)
  const powerOpen = useSys((s) => s.powerOpen)

  // screen area minus the bar
  useEffect(() => {
    const update = () => {
      const bar = useSys.getState().waybar ? BAR_RESERVED[config.bar] : 0
      useSys.getState().setArea({ x: 0, y: config.barPos === 'top' ? bar : 0, w: window.innerWidth, h: window.innerHeight - bar })
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [waybar, config.bar, config.barPos])

  // report config errors on start
  useEffect(() => {
    const s = useSys.getState()
    if (s.config.errors.length) s.notify('Hyprland config error', s.config.errors.slice(0, 3).join('\n'), { app: 'Hyprland', urgency: 'critical' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // global keybinds from hyprland.conf
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useSys.getState()
      const captured = keysCaptured()
      // in fullscreen capture mode, keep browser shortcuts (Ctrl+W, Alt+F4, F5…) out of the way
      if (captured && isBrowserShortcut(e)) e.preventDefault()
      if (e.key === 'F11') {
        e.preventDefault()
        toggleFullscreen()
        return
      }
      if (s.locked) return
      if (e.key === 'F1') {
        e.preventDefault()
        s.dispatch('exec', 'archland-commands')
        s.markEvent('keybind')
        return
      }
      if (e.key === 'Alt' || e.key === 'Meta') {
        e.preventDefault() // stop the browser from focusing its menu
        return
      }
      if (e.key === 'Escape' && (s.cheatOpen || s.powerOpen)) {
        s.setUi({ cheatOpen: false, powerOpen: false })
        return
      }
      let b = matchBind(s.config.binds, e)
      // with the keyboard captured, the real Windows key works as the main modifier too
      if (!b && captured && e.metaKey && !e.altKey && s.config.mainMod === 'ALT') {
        b = matchBind(s.config.binds, { code: e.code, key: e.key, altKey: true, metaKey: false, ctrlKey: e.ctrlKey, shiftKey: e.shiftKey } as KeyboardEvent)
      }
      // configs saved before these helpers existed have no bind for them
      if (!b && !e.shiftKey && !e.ctrlKey && (e.altKey || (captured && e.metaKey)) && s.config.mainMod === 'ALT' && (e.code === 'KeyG' || e.code === 'KeyH')) {
        e.preventDefault()
        s.dispatch('exec', e.code === 'KeyG' ? 'archland-rices' : 'archland-commands')
        return
      }
      if (!b) return
      e.preventDefault()
      e.stopPropagation()
      if (e.repeat && !b.repeat) return
      if (s.launcherOpen && b.dispatcher === 'exec' && /wofi|rofi/.test(b.arg)) {
        s.setUi({ launcherOpen: false })
        return
      }
      if (s.launcherOpen) s.setUi({ launcherOpen: false })
      const err = s.dispatch(b.dispatcher, b.arg)
      if (err) s.notify('Hyprland', `${err} (hyprland.conf line ${b.line})`, { app: 'Hyprland', urgency: 'critical' })
      s.markEvent('keybind')
    }
    const onWheel = (e: WheelEvent) => {
      const s = useSys.getState()
      const mods = eventMods(e).join('+')
      const bind = s.config.binds.find((b) => (b.key === (e.deltaY > 0 ? 'MOUSE_DOWN' : 'MOUSE_UP')) && normMods(b.mods).join('+') === mods)
      if (!bind) return
      e.preventDefault()
      s.dispatch(bind.dispatcher, bind.arg)
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt' || (e.key === 'Meta' && keysCaptured())) e.preventDefault()
    }
    window.addEventListener('keydown', onKey, true)
    window.addEventListener('keyup', onKeyUp, true)
    window.addEventListener('wheel', onWheel, { passive: false, capture: true })
    return () => {
      window.removeEventListener('keydown', onKey, true)
      window.removeEventListener('keyup', onKeyUp, true)
      window.removeEventListener('wheel', onWheel, true)
    }
  }, [])

  const rects = useMemo(() => {
    const inner = { x: area.x + config.gaps_out, y: area.y + config.gaps_out, w: area.w - 2 * config.gaps_out, h: area.h - 2 * config.gaps_out }
    const out: Record<string, Rect> = {}
    for (const ws of Object.keys(trees)) Object.assign(out, computeRects(trees[Number(ws)] ?? null, inner, config.gaps_in))
    return out
  }, [trees, area, config.gaps_in, config.gaps_out])

  const W = window.innerWidth
  const list = Object.values(windows).sort((a, b) => a.createdAt - b.createdAt)
  const wall = useMemo(() => wallpaperCss(config.wallpaper, config.theme), [config.wallpaper, config.theme])
  const anyFullscreen = list.some((w) => w.ws === activeWs && w.fullscreen)

  return (
    <div className={`desktop bar-${config.barPos} ${config.animations ? 'anim' : 'noanim'}`} style={{ background: wall }} onContextMenu={(e) => e.preventDefault()}>
      <MissionWatcher />
      {waybar && <Waybar hidden={anyFullscreen} />}
      {list.map((w) => {
        let rect: Rect
        if (w.fullscreen) rect = { x: 0, y: 0, w: W, h: window.innerHeight }
        else if (w.floating && w.frect) rect = w.frect
        else rect = rects[w.id] ?? { x: area.x + 20, y: area.y + 20, w: 400, h: 300 }
        let offset = 0
        let hidden = false
        if (w.ws !== activeWs) {
          if (w.ws === prevWs) offset = w.ws < activeWs ? -W : W
          else { offset = w.ws < activeWs ? -W : W; hidden = true }
        }
        return <WindowFrame key={w.id} win={w} rect={rect} offset={offset} hidden={hidden} focused={focused === w.id} />
      })}
      {list.filter((w) => w.ws === activeWs).length === 0 && <EmptyHint />}
      <Notifications />
      {launcherOpen && <Launcher />}
      {cheatOpen && <CheatSheet />}
      {powerOpen && <PowerMenu />}
      {locked && <LockScreen />}
      {!locked && <Welcome />}
    </div>
  )
}

function EmptyHint() {
  const mod = useSys((s) => s.config.mainMod)
  const ws = useSys((s) => s.activeWs)
  return (
    <div className="empty-hint">
      <div className="eh-ws">Workspace {ws} is empty. Open something:</div>
      <div className="eh-keys">
        <span><kbd>{mod}</kbd>+<kbd>Q</kbd> terminal</span>
        <span><kbd>{mod}</kbd>+<kbd>R</kbd> app launcher</span>
        <span><kbd>{mod}</kbd>+<kbd>E</kbd> files</span>
        <span><kbd>{mod}</kbd>+<kbd>T</kbd> tutor</span>
        <span><kbd>{mod}</kbd>+<kbd>/</kbd> all shortcuts</span>
        <span><kbd>F1</kbd> command reference</span>
        <span><kbd>{mod}</kbd>+<kbd>G</kbd> change the look</span>
        <span><kbd>F11</kbd> fullscreen</span>
      </div>
    </div>
  )
}
