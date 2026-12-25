import { memo, useRef } from 'react'
import { useSys, type Win } from '../lib/store'
import type { Rect } from '../lib/layout'
import { normMods } from './keys'
import { Terminal } from '../terminal/Terminal'
import { Files } from '../apps/Files'
import { Mousepad } from '../apps/Mousepad'
import { Settings } from '../apps/Settings'
import { Tutor } from '../apps/Tutor'
import { Firefox } from '../apps/Firefox'
import { Calculator } from '../apps/Calculator'
import { Rices } from '../apps/Rices'
import { Commands } from '../apps/Commands'

function AppBody({ win, focused }: { win: Win; focused: boolean }) {
  const close = () => useSys.getState().closeWindow(win.id)
  switch (win.app) {
    case 'kitty': return <Terminal winId={win.id} mode="kitty" initialCmd={win.props.cmd} initialCwd={win.props.cwd} prefill={win.props.prefill} focused={focused} onExit={close} />
    case 'thunar': return <Files win={win} focused={focused} />
    case 'mousepad': return <Mousepad win={win} focused={focused} />
    case 'settings': return <Settings win={win} />
    case 'tutor': return <Tutor win={win} />
    case 'firefox': return <Firefox win={win} focused={focused} />
    case 'calculator': return <Calculator focused={focused} />
    case 'rices': return <Rices />
    case 'commands': return <Commands focused={focused} />
  }
}
const MemoBody = memo(AppBody, (a, b) => a.win.id === b.win.id && a.focused === b.focused && a.win.props === b.win.props)

export function WindowFrame({ win, rect, offset, hidden, focused }: { win: Win; rect: Rect; offset: number; hidden: boolean; focused: boolean }) {
  const config = useSys((s) => s.config)
  const drag = useRef<{ mode: 'move' | 'resize'; sx: number; sy: number; r: Rect } | null>(null)
  const b = win.fullscreen ? 0 : config.border_size
  const radius = win.fullscreen ? 0 : config.rounding

  const onMouseDown = (e: React.MouseEvent) => {
    const s = useSys.getState()
    s.focusWindow(win.id)
    const mods = normMods(s.config.mouseMod).join('+')
    const pressed = [e.altKey && 'ALT', e.ctrlKey && 'CTRL', e.metaKey && 'SUPER', e.shiftKey && 'SHIFT'].filter(Boolean).sort().join('+')
    if (pressed !== mods || win.fullscreen) return
    e.preventDefault()
    e.stopPropagation()
    const mode = e.button === 2 ? 'resize' : 'move'
    if (!win.floating) {
      // dragging a tiled window: swap it with the one under the cursor on drop (move)
      // or adjust the split (resize)
      drag.current = { mode, sx: e.clientX, sy: e.clientY, r: rect }
    } else drag.current = { mode, sx: e.clientX, sy: e.clientY, r: { ...rect } }
    const onMove = (ev: MouseEvent) => {
      const d = drag.current
      if (!d) return
      const dx = ev.clientX - d.sx, dy = ev.clientY - d.sy
      const w = useSys.getState().windows[win.id]
      if (!w) return
      if (w.floating) {
        if (d.mode === 'move') useSys.getState().setFloatRect(win.id, { ...d.r, x: d.r.x + dx, y: d.r.y + dy })
        else useSys.getState().setFloatRect(win.id, { ...d.r, w: Math.max(220, d.r.w + dx), h: Math.max(140, d.r.h + dy) })
      } else if (d.mode === 'resize') {
        useSys.getState().resizeActive(dx, dy)
        d.sx = ev.clientX
        d.sy = ev.clientY
      }
    }
    const onUp = (ev: MouseEvent) => {
      const d = drag.current
      drag.current = null
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
      document.body.classList.remove('dragging')
      if (d && d.mode === 'move' && !win.floating) {
        // find tiled window under cursor and swap
        const el = document.elementsFromPoint(ev.clientX, ev.clientY).find((x) => (x as HTMLElement).dataset?.win && (x as HTMLElement).dataset.win !== win.id) as HTMLElement | undefined
        const s = useSys.getState()
        const target = el?.dataset.win
        const t = s.trees[win.ws]
        if (target && t && !s.windows[target]?.floating) {
          import('../lib/layout').then(({ swapLeaves }) => useSys.setState({ trees: { ...useSys.getState().trees, [win.ws]: swapLeaves(t, win.id, target) } }))
        }
      }
      useSys.getState().markEvent('mousedrag')
    }
    document.body.classList.add('dragging')
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const opacity = focused ? config.active_opacity : config.inactive_opacity
  return (
    <div
      className={`win app-${win.app} ${focused ? 'focused' : ''} ${win.floating ? 'floating' : ''} ${win.fullscreen ? 'fullscreen' : ''} ${config.blur ? 'blur' : ''}`}
      data-win={win.id}
      style={{
        left: rect.x, top: rect.y, width: rect.w, height: rect.h,
        transform: `translateX(${offset}px)`,
        visibility: hidden ? 'hidden' : 'visible',
        borderRadius: radius,
        opacity,
        zIndex: win.fullscreen ? 60 : win.floating ? 30 + (focused ? 5 : 0) : 10,
      }}
      onMouseDownCapture={onMouseDown}
      onMouseEnter={() => {
        const s = useSys.getState()
        if (s.config.follow_mouse && !drag.current && !document.body.classList.contains('dragging') && !s.launcherOpen) s.focusWindow(win.id)
      }}
      onContextMenu={(e) => e.altKey && e.preventDefault()}
    >
      <div className="win-content" style={{ inset: b, borderRadius: Math.max(0, radius - b) }}>
        <MemoBody win={win} focused={focused} />
      </div>
      {b > 0 && (
        <div
          className="win-border"
          style={{ padding: b, borderRadius: radius, background: focused ? config.activeBorder : config.inactiveBorder }}
        />
      )}
    </div>
  )
}
